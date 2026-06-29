#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import { BigNumber } from 'ethers';

import {
  chains,
  getRpcUrl,
  listChains,
  resolveProvider,
  getFeedContract,
  queryFeed,
  formatPrice,
  formatAge,
  formatTimestamp,
  calculateChange,
  isAddress,
} from '@feedguard/core';

const program = new Command();

program
  .name('feedguard')
  .description('FeedGuard — Chainlink Oracle Integration Safety Toolkit')
  .version('1.0.0');

// ============================================================
// Helper: format percent change with color
// ============================================================

function formatPercentChange(change: number): string {
  const sign = change >= 0 ? '+' : '';
  const formatted = `${sign}${change.toFixed(2)}%`;
  if (change > 0) return chalk.green(formatted);
  if (change < 0) return chalk.red(formatted);
  return chalk.gray(formatted);
}

// ============================================================
// Command: price
// ============================================================

program
  .command('price')
  .description('Get current price for a named feed or proxy address')
  .argument('<feed>', 'Feed name (e.g., eth-usd) or 0x-prefixed proxy address')
  .option('--rpc-url <url>', 'RPC URL (default: ETH_RPC_URL env or public endpoint)')
  .option('--chain <chain>', 'Chain name (default: ethereum)', 'ethereum')
  .option('--json', 'Output as JSON')
  .action(async (feed: string, options: { rpcUrl?: string; chain: string; json?: boolean }) => {
    try {
      const rpcUrl = getRpcUrl(options.chain, options.rpcUrl || process.env.ETH_RPC_URL);
      const provider = resolveProvider(rpcUrl);

      let address: string;

      if (!isAddress(feed)) {
        // For the root CLI, feeds are resolved by registry — if no registry,
        // treat as raw address with chain context
        if (feed) {
          address = feed;
        } else {
          console.error(chalk.red(`No feed specified.`));
          process.exit(1);
        }
      } else {
        address = feed;
      }

      if (!isAddress(address)) {
        console.error(
          chalk.red(
            `"${feed}" is not a valid proxy address. Use "feedguard registry generate" to build a feed registry first.`
          )
        );
        process.exit(1);
      }

      const data = await queryFeed(provider, address);

      if (options.json) {
        console.log(
          JSON.stringify(
            {
              feed: data.description,
              price: data.answer.toString(),
              decimals: data.decimals,
              formattedPrice: formatPrice(data.answer, data.decimals),
              updatedAt: data.updatedAt.toNumber(),
              updatedAtHuman: formatAge(data.updatedAt),
              roundId: data.roundId.toString(),
              aggregator: data.aggregator,
            },
            null,
            2
          )
        );
      } else {
        const Table = require('cli-table3');
        const table = new Table({
          style: { head: ['cyan'], border: ['gray'] },
        });

        table.push(
          { [chalk.bold('Feed')]: data.description },
          { [chalk.bold('Price')]: chalk.green(formatPrice(data.answer, data.decimals)) },
          { [chalk.bold('Decimals')]: data.decimals.toString() },
          { [chalk.bold('Updated')]: formatAge(data.updatedAt) },
          { [chalk.bold('Round ID')]: data.roundId.toString() },
          { [chalk.bold('Aggregator')]: data.aggregator }
        );

        console.log(table.toString());
      }
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

// ============================================================
// Command: list
// ============================================================

program
  .command('list')
  .description('List supported chains')
  .option('--json', 'Output as JSON')
  .action((options: { json?: boolean }) => {
    const chainList = listChains();

    if (options.json) {
      console.log(JSON.stringify(chainList, null, 2));
    } else {
      const Table = require('cli-table3');
      const table = new Table({
        head: ['Key', 'Chain', 'RPC URL', 'Currency', 'Chain ID', 'Explorer'],
        style: { head: ['cyan'], border: ['gray'] },
      });

      for (const [key, config] of Object.entries(chainList)) {
        table.push([
          key,
          config.name,
          config.rpcUrl,
          config.currency,
          (config as any).chainId?.toString() || '-',
          config.blockExplorer,
        ]);
      }

      console.log(table.toString());
    }
  });

// ============================================================
// Command: watch
// ============================================================

program
  .command('watch')
  .description('Watch a feed and print price updates')
  .argument('<proxy-address>', 'Feed proxy address')
  .option('--rpc-url <url>', 'RPC URL (default: ETH_RPC_URL env or public endpoint)')
  .option('--interval <seconds>', 'Polling interval in seconds', '30')
  .option('--threshold <percent>', 'Alert on percent change', parseFloat)
  .action(
    async (
      address: string,
      options: { rpcUrl?: string; interval: string; threshold?: number }
    ) => {
      try {
        const rpcUrl = options.rpcUrl || process.env.ETH_RPC_URL || 'https://eth.llamarpc.com';
        const provider = resolveProvider(rpcUrl);

        const contract = getFeedContract(provider, address);
        let feedName: string;
        try {
          feedName = await contract.description();
        } catch {
          feedName = address;
        }

        const intervalMs = parseInt(options.interval, 10) * 1000;
        console.log(chalk.cyan(`\n Watching ${chalk.bold(feedName)} (polling every ${options.interval}s)`));
        console.log(chalk.gray(' Press Ctrl+C to stop\n'));

        let previousAnswer: BigNumber | null = null;
        let previousAnswer1h: BigNumber | null = null;
        let previousTimestamp1h = 0;

        const firstData = await queryFeed(provider, address);
        previousAnswer = firstData.answer;
        previousAnswer1h = firstData.answer;
        previousTimestamp1h = firstData.updatedAt.toNumber();

        printWatchRow(firstData, feedName, 0, 0);

        const interval = setInterval(async () => {
          try {
            const data = await queryFeed(provider, address);

            let change1h = 0;
            if (previousAnswer1h && !data.answer.isZero()) {
              const timeDiff = data.updatedAt.toNumber() - previousTimestamp1h;
              if (timeDiff >= 3600 || timeDiff < 0) {
                change1h = calculateChange(data.answer, previousAnswer1h, data.decimals);
                previousAnswer1h = data.answer;
                previousTimestamp1h = data.updatedAt.toNumber();
              } else {
                try {
                  const roundData = await contract.getRoundData(data.roundId.sub(1));
                  if (roundData && roundData.answer) {
                    change1h = calculateChange(data.answer, roundData.answer, data.decimals);
                  }
                } catch {
                  if (previousAnswer) {
                    change1h = calculateChange(data.answer, previousAnswer, data.decimals);
                  }
                }
              }
            }

            let change24h = 0;
            try {
              const roundData24 = await contract.getRoundData(data.roundId.sub(1));
              if (roundData24 && roundData24.answer) {
                change24h = calculateChange(data.answer, roundData24.answer, data.decimals);
              }
            } catch {
              change24h = 0;
            }

            if (options.threshold !== undefined) {
              const maxChange = Math.max(Math.abs(change1h), Math.abs(change24h));
              if (maxChange >= options.threshold) {
                console.log(
                  chalk.yellow.bold(
                    ` ⚠ ALERT: ${feedName} changed by ${maxChange.toFixed(2)}% (threshold: ${options.threshold}%)`
                  )
                );
              }
            }

            printWatchRow(data, feedName, change1h, change24h);
            previousAnswer = data.answer;
          } catch (error: any) {
            console.error(chalk.red(`\nError: ${error.message}`));
          }
        }, intervalMs);

        process.on('SIGINT', () => {
          clearInterval(interval);
          console.log(chalk.gray('\n👋 Stopped watching.'));
          process.exit(0);
        });
      } catch (error: any) {
        console.error(chalk.red(`Error: ${error.message}`));
        process.exit(1);
      }
    }
  );

// ============================================================
// Helper: print watch row
// ============================================================

function printWatchRow(
  data: { answer: BigNumber; decimals: number; updatedAt: BigNumber; roundId: BigNumber },
  feedName: string,
  change1h: number,
  change24h: number
): void {
  const Table = require('cli-table3');
  const timestamp = formatTimestamp(data.updatedAt.toNumber());
  const price = formatPrice(data.answer, data.decimals);
  const p1h = formatPercentChange(change1h);
  const p24h = formatPercentChange(change24h);

  const table = new Table({
    style: { border: ['gray'] },
    chars: {
      top: '',
      'top-mid': '',
      'top-left': '',
      'top-right': '',
      bottom: '',
      'bottom-mid': '',
      'bottom-left': '',
      'bottom-right': '',
      left: '',
      'left-mid': '',
      mid: '',
      'mid-mid': '',
      right: '',
      'right-mid': '',
      middle: '  ',
    },
  });

  table.push([chalk.gray(timestamp), chalk.green(price), `1h: ${p1h}`, `24h: ${p24h}`]);
  console.log(table.toString());
}

// ============================================================
// Subcommands from packages
// ============================================================

// Registry subcommands: feedguard registry generate, feedguard registry verify
try {
  const { program: registryProgram } = require('@feedguard/registry');
  // The registry program name is "feedguard registry" — attach its commands to root
  for (const cmd of registryProgram.commands) {
    program.addCommand(cmd);
  }
} catch {
  // Registry package not installed — silently skip
}

// Monitor subcommands: feedguard monitor check, feedguard monitor sequencer, feedguard monitor prometheus
try {
  const { program: monitorProgram } = require('@feedguard/monitor');
  for (const cmd of monitorProgram.commands) {
    program.addCommand(cmd);
  }
} catch {
  // Monitor package not installed — silently skip
}

// ============================================================
// Run
// ============================================================

if (require.main === module) {
  program.parse(process.argv);
}

export { program };
