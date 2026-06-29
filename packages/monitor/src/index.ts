#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import { FeedStalenessEvaluator } from '@feedguard/core';
import { checkFeedLiveness, batchLivenessCheck, MonitorTarget, summarizeResults } from './checker';
import { checkSequencerUptime, batchSequencerCheck, SEQUENCER_FEEDS } from './sequencer';
import { metricsStore, startPrometheusServer } from './prometheus';

const program = new Command();

program
  .name('feedguard monitor')
  .description('Monitor Chainlink feed liveness and L2 sequencer uptime');

// ============================================================
// Command: check
// ============================================================

program
  .command('check')
  .description('Check liveness of one or more Chainlink feeds')
  .option('--rpc-url <url>', 'RPC URL', process.env.ETH_RPC_URL || 'https://eth.llamarpc.com')
  .option('--feed <address>', 'Feed proxy address (can repeat)', collect, [] as string[])
  .option('--feeds-file <path>', 'JSON file with array of {proxyAddress, name, chain, heartbeat?}')
  .option('--chain <chain>', 'Chain name', 'ethereum')
  .option('--heartbeat <seconds>', 'Custom heartbeat threshold override')
  .option('--json', 'Output as JSON')
  .action(async (options: {
    rpcUrl: string;
    feed: string[];
    feedsFile?: string;
    chain: string;
    heartbeat?: string;
    json?: boolean;
  }) => {
    try {
      let targets: MonitorTarget[] = [];

      if (options.feedsFile) {
        const fs = require('fs');
        const raw = fs.readFileSync(options.feedsFile, 'utf-8');
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
          throw new Error('Feeds file must contain a JSON array');
        }
        targets = parsed.map((f: any, i: number) => ({
          name: f.name || `feed-${i}`,
          proxyAddress: f.proxyAddress || f.proxy_address || f.address,
          chain: f.chain || options.chain,
          heartbeat: f.heartbeat,
        }));
      } else if (options.feed.length > 0) {
        targets = options.feed.map((addr, i) => ({
          name: `feed-${i}`,
          proxyAddress: addr,
          chain: options.chain,
          heartbeat: options.heartbeat ? parseInt(options.heartbeat, 10) : undefined,
        }));
      } else {
        throw new Error('Provide --feed or --feeds-file');
      }

      const evaluator = options.heartbeat
        ? new FeedStalenessEvaluator({ default: parseInt(options.heartbeat, 10) })
        : new FeedStalenessEvaluator();

      console.log(chalk.cyan(`Checking liveness for ${targets.length} feed(s)...\n`));

      const results = await batchLivenessCheck(options.rpcUrl, targets, evaluator);
      const summary = summarizeResults(results);

      // Store in metrics
      metricsStore.updateFeeds(results);

      if (options.json) {
        console.log(
          JSON.stringify(
            {
              summary,
              results: results.map((r) => ({
                name: r.target.name,
                proxyAddress: r.target.proxyAddress,
                chain: r.target.chain,
                description: r.description,
                status: r.staleness.status,
                age: r.staleness.age,
                heartbeat: r.staleness.heartbeat,
                updatedAt: r.updatedAt,
                error: r.error,
              })),
            },
            null,
            2
          )
        );
      } else {
        for (const result of results) {
          const icon =
            result.staleness.status === 'healthy'
              ? chalk.green('✓')
              : result.staleness.status === 'warning'
              ? chalk.yellow('⚠')
              : chalk.red('✗');

          console.log(
            `  ${icon} ${chalk.bold(result.target.name)} [${result.target.chain}] — ` +
              `${result.staleness.status.toUpperCase()} ` +
              chalk.gray(`(age: ${result.staleness.age}s, heartbeat: ${result.staleness.heartbeat}s)`)
          );

          if (result.error) {
            console.log(chalk.red(`     Error: ${result.error}`));
          }
        }

        console.log('');
        console.log(
          chalk.bold(
            `Summary: ${chalk.green(`${summary.healthy} healthy`)}, ` +
              `${chalk.yellow(`${summary.warning} warning`)}, ` +
              `${chalk.red(`${summary.stale} stale, ${summary.dead} dead`)}` +
              (summary.errors > 0 ? chalk.red(`, ${summary.errors} errors`) : '')
          )
        );
      }
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

// ============================================================
// Command: sequencer
// ============================================================

program
  .command('sequencer')
  .description('Check L2 sequencer uptime status')
  .option('--rpc-url <url>', 'RPC URL')
  .option('--chain <chain>', 'Chain to check', 'arbitrum')
  .option('--all', 'Check all known L2 sequencers')
  .option('--json', 'Output as JSON')
  .action(async (options: { rpcUrl?: string; chain: string; all?: boolean; json?: boolean }) => {
    try {
      let chains: string[];

      if (options.all) {
        chains = Object.keys(SEQUENCER_FEEDS);
      } else {
        chains = [options.chain];
      }

      const results: Awaited<ReturnType<typeof checkSequencerUptime>>[] = [];

      for (const chain of chains) {
        const rpcUrl = options.rpcUrl || `https://${chain}.llamarpc.com`;
        const provider = new (require('ethers').ethers.providers.JsonRpcProvider)(rpcUrl);
        const result = await checkSequencerUptime(provider, chain);
        results.push(result);
        metricsStore.updateSequencer(result);
      }

      if (options.json) {
        console.log(JSON.stringify(results, null, 2));
      } else {
        for (const status of results) {
          const icon = status.isUp ? chalk.green('✓ UP') : chalk.red('✗ DOWN');
          const ageStr = status.age > 0 ? `updated ${status.age}s ago` : 'N/A';
          console.log(`  ${icon} ${chalk.bold(status.chain)} ${chalk.gray(`(${ageStr})`)}`);
          if (status.error) {
            console.log(chalk.red(`     Error: ${status.error}`));
          }
        }

        const upCount = results.filter((r) => r.isUp).length;
        console.log(
          chalk.bold(`\n${chalk.green(`${upCount} up`)}, ${chalk.red(`${results.length - upCount} down`)}`)
        );
      }
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

// ============================================================
// Command: prometheus
// ============================================================

program
  .command('prometheus')
  .description('Start Prometheus /metrics HTTP endpoint')
  .option('--port <port>', 'Port to listen on', '9090')
  .action((options: { port: string }) => {
    const port = parseInt(options.port, 10);
    const server = startPrometheusServer(port);

    console.log(chalk.cyan(`Prometheus metrics endpoint: http://localhost:${port}/metrics`));
    console.log(chalk.gray('Press Ctrl+C to stop'));

    process.on('SIGINT', () => {
      console.log(chalk.gray('\nShutting down...'));
      server.close();
      process.exit(0);
    });
  });

// Helper: collect repeated options into array
function collect(value: string, previous: string[]): string[] {
  return previous.concat([value]);
}

export { program };

// Run if called directly
if (require.main === module) {
  program.parse(process.argv);
}
