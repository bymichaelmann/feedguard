import * as fs from 'fs';
import * as path from 'path';

/**
 * Canonical registry entry for a single Chainlink feed.
 */
export interface RegistryFeed {
  /** e.g. "ETH / USD" */
  name: string;
  /** e.g. "eth-usd" */
  slug: string;
  /** e.g. "ETH/USD" */
  pair: string;
  /** Proxy contract address */
  proxyAddress: string;
  /** Aggregator contract address */
  aggregatorAddress: string;
  /** Decimals returned by the aggregator */
  decimals: number;
  /** Feed description from the contract */
  description: string;
  /** Chain identifier key */
  chain: string;
  /** Chain numeric ID */
  chainId: number;
  /** Network name */
  networkName: string;
  /** ISO timestamp of last verification */
  lastVerified?: string;
}

/**
 * Full registry file content.
 */
export interface RegistryFile {
  version: string;
  generatedAt: string;
  feeds: RegistryFeed[];
}

/**
 * Load a registry JSON file from disk.
 */
export function loadRegistry(filePath: string): RegistryFile {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    throw new Error(`Registry file not found: ${abs}`);
  }
  const raw = fs.readFileSync(abs, 'utf-8');
  const parsed = JSON.parse(raw) as RegistryFile;

  if (!parsed.version || !Array.isArray(parsed.feeds)) {
    throw new Error(`Invalid registry file: missing version or feeds array`);
  }

  return parsed;
}

/**
 * Save a registry file to disk.
 */
export function saveRegistry(filePath: string, registry: RegistryFile): void {
  const abs = path.resolve(filePath);
  const dir = path.dirname(abs);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(abs, JSON.stringify(registry, null, 2), 'utf-8');
}

/**
 * Create a new, empty registry file.
 */
export function createRegistry(version?: string): RegistryFile {
  return {
    version: version || '1.0.0',
    generatedAt: new Date().toISOString(),
    feeds: [],
  };
}

/**
 * Find a feed in the registry by slug and chain.
 */
export function findFeed(
  registry: RegistryFile,
  slug: string,
  chain?: string
): RegistryFeed | undefined {
  return registry.feeds.find(
    (f) => f.slug === slug && (!chain || f.chain === chain)
  );
}

/**
 * Get all feeds for a specific chain.
 */
export function getFeedsByChain(registry: RegistryFile, chain: string): RegistryFeed[] {
  return registry.feeds.filter((f) => f.chain === chain);
}

/**
 * Replace or add a feed entry in the registry.
 */
export function upsertFeed(registry: RegistryFile, feed: RegistryFeed): RegistryFile {
  const idx = registry.feeds.findIndex(
    (f) => f.slug === feed.slug && f.chain === feed.chain
  );
  if (idx >= 0) {
    registry.feeds[idx] = feed;
  } else {
    registry.feeds.push(feed);
  }
  return registry;
}
