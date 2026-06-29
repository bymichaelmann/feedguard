import { ethers } from 'ethers';
import { aggregatorV3InterfaceABI } from '@feedguard/core';
import { RegistryFeed, RegistryFile, upsertFeed } from './registry';
import { networks, getNetworkByChainId } from './networks';

/**
 * Result of verifying a single feed on-chain.
 */
export interface VerificationResult {
  feed: RegistryFeed;
  /** Whether all on-chain fields matched */
  passed: boolean;
  checks: {
    description: { expected: string; actual: string; match: boolean };
    decimals: { expected: number; actual: number; match: boolean };
    aggregator: { expected: string; actual: string; match: boolean };
    proxyResponds: boolean;
  };
  error?: string;
}

/**
 * Verify a single feed against on-chain data.
 * Fetches description, decimals, and aggregator from the proxy contract
 * and compares them with the registry entry.
 */
export async function verifyFeed(
  provider: ethers.providers.Provider,
  feed: RegistryFeed
): Promise<VerificationResult> {
  const result: VerificationResult = {
    feed,
    passed: false,
    checks: {
      description: { expected: feed.description, actual: '', match: false },
      decimals: { expected: feed.decimals, actual: 0, match: false },
      aggregator: { expected: feed.aggregatorAddress, actual: '', match: false },
      proxyResponds: false,
    },
  };

  try {
    const contract = new ethers.Contract(
      feed.proxyAddress,
      aggregatorV3InterfaceABI,
      provider
    );

    const [onChainDesc, onChainDecimals, onChainAggregator] = await Promise.all([
      contract.description().catch(() => null),
      contract.decimals().catch(() => null),
      contract.aggregator().catch(() => null),
    ]);

    result.checks.proxyResponds = true;

    if (onChainDesc !== null) {
      result.checks.description.actual = onChainDesc;
      result.checks.description.match = onChainDesc === feed.description;
    }

    if (onChainDecimals !== null) {
      result.checks.decimals.actual = onChainDecimals;
      result.checks.decimals.match = onChainDecimals === feed.decimals;
    }

    if (onChainAggregator !== null) {
      result.checks.aggregator.actual = onChainAggregator.toLowerCase();
      result.checks.aggregator.match =
        onChainAggregator.toLowerCase() === feed.aggregatorAddress.toLowerCase();
    }

    result.passed =
      result.checks.description.match &&
      result.checks.decimals.match &&
      result.checks.aggregator.match;
  } catch (err) {
    result.error = (err as Error).message;
  }

  return result;
}

/**
 * Verify all feeds in a registry against on-chain data.
 * Returns a summary of results and updates the registry with verification timestamps.
 */
export async function verifyRegistry(
  registry: RegistryFile,
  rpcUrl?: string
): Promise<{
  total: number;
  passed: number;
  failed: number;
  results: VerificationResult[];
}> {
  const results: VerificationResult[] = [];
  let passed = 0;
  let failed = 0;

  // Group feeds by network so we can use appropriate RPCs
  const byChain = new Map<number, RegistryFeed[]>();
  for (const feed of registry.feeds) {
    const list = byChain.get(feed.chainId) || [];
    list.push(feed);
    byChain.set(feed.chainId, list);
  }

  for (const [chainId, feeds] of byChain.entries()) {
    const network = getNetworkByChainId(chainId);
    const url = rpcUrl || (network?.rpcUrls[0]) || 'https://eth.llamarpc.com';
    const provider = new ethers.providers.JsonRpcProvider(url);

    for (const feed of feeds) {
      const result = await verifyFeed(provider, feed);

      if (result.passed) {
        passed++;
        feed.lastVerified = new Date().toISOString();
        upsertFeed(registry, feed);
      } else {
        failed++;
      }

      results.push(result);
    }
  }

  return { total: registry.feeds.length, passed, failed, results };
}
