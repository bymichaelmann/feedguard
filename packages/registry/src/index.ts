#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import * as fs from 'fs';
import { generateRegistry } from './generator';
import { verifyRegistry } from './verifier';
import { loadRegistry, saveRegistry, RegistryFile } from './registry';
import { networks } from './networks';

const program = new Command();

program
  .name('feedguard registry')
  .description('Generate and verify Chainlink feed reference registries');

// ============================================================
// Command: generate
// ============================================================

program
  .command('generate')
  .description('Generate a feed registry from Chainlink reference data')
  .option('--chains <list>', 'Comma-separated chain names', 'ethereum')
  .option('--output <path>', 'Output JSON file path', 'feed-registry.json')
  .action(async (options: { chains: string; output: string }) => {
    try {
      const chainList = options.chains.split(',').map((c) => c.trim()).filter(Boolean);

      console.log(chalk.cyan(`Generating feed registry for chains: ${chainList.join(', ')}`));
      console.log(chalk.gray(`Output: ${options.output}\n`));

      const registry = await generateRegistry(chainList, options.output);

      console.log(chalk.green(`✓ Generated registry with ${registry.feeds.length} feeds`));
      console.log(chalk.gray(`  Saved to ${options.output}`));

      // Print summary by chain
      const byChain = new Map<string, number>();
      for (const feed of registry.feeds) {
        byChain.set(feed.chain, (byChain.get(feed.chain) || 0) + 1);
      }
      for (const [chain, count] of byChain.entries()) {
        console.log(chalk.gray(`  ${chain}: ${count} feeds`));
      }
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

// ============================================================
// Command: verify
// ============================================================

program
  .command('verify')
  .description('Verify registry feeds against on-chain data')
  .argument('<registry-file>', 'Path to registry JSON file')
  .option('--rpc-url <url>', 'RPC URL override')
  .option('--json', 'Output as JSON')
  .action(async (filePath: string, options: { rpcUrl?: string; json?: boolean }) => {
    try {
      console.log(chalk.cyan(`Loading registry from ${filePath}...`));
      const registry = loadRegistry(filePath);

      console.log(chalk.gray(`Verifying ${registry.feeds.length} feeds on-chain...\n`));

      const summary = await verifyRegistry(registry, options.rpcUrl);

      if (options.json) {
        console.log(
          JSON.stringify(
            {
              total: summary.total,
              passed: summary.passed,
              failed: summary.failed,
              results: summary.results.map((r) => ({
                slug: r.feed.slug,
                chain: r.feed.chain,
                passed: r.passed,
                checks: r.checks,
                error: r.error,
              })),
            },
            null,
            2
          )
        );
      } else {
        let passCount = 0;
        let failCount = 0;

        for (const result of summary.results) {
          if (result.passed) {
            passCount++;
            console.log(chalk.green(`  ✓ ${result.feed.slug} [${result.feed.chain}]`));
          } else {
            failCount++;
            const reasons: string[] = [];
            if (!result.checks.description.match)
              reasons.push(
                `description: expected "${result.checks.description.expected}", got "${result.checks.description.actual}"`
              );
            if (!result.checks.decimals.match)
              reasons.push(
                `decimals: expected ${result.checks.decimals.expected}, got ${result.checks.decimals.actual}`
              );
            if (!result.checks.aggregator.match)
              reasons.push(
                `aggregator: expected ${result.checks.aggregator.expected}, got ${result.checks.aggregator.actual}`
              );
            if (!result.checks.proxyResponds) reasons.push('proxy did not respond');
            if (result.error) reasons.push(result.error);

            console.log(
              chalk.red(`  ✗ ${result.feed.slug} [${result.feed.chain}]`) +
                chalk.gray(` — ${reasons.join('; ')}`)
            );
          }
        }

        console.log('');
        console.log(
          chalk.bold(
            `Results: ${chalk.green(`${passCount} passed`)}, ${chalk.red(`${failCount} failed`)}, ${summary.total} total`
          )
        );
      }
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

// ============================================================
// Command: list-networks
// ============================================================

program
  .command('list-networks')
  .description('List configured networks for registry operations')
  .action(() => {
    console.log(chalk.cyan('Configured networks:\n'));
    for (const net of networks) {
      const refStatus = net.referenceUrl ? chalk.green('✓ ref URL') : chalk.yellow('✗ no ref URL');
      console.log(
        `  ${chalk.bold(net.name)} (chainId: ${net.chainId}) ${refStatus}`
      );
      console.log(chalk.gray(`    RPC: ${net.rpcUrls[0]}`));
    }
  });

export { program };

// Run if called directly
if (require.main === module) {
  program.parse(process.argv);
}
