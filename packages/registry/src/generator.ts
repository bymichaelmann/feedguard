import * as https from 'https';
import * as http from 'http';
import { URL } from 'url';
import { RegistryFeed, RegistryFile, createRegistry } from './registry';
import { networks, NetworkConfig, getNetworkByChainId } from './networks';

/**
 * Raw feed entry from Chainlink reference data directory.
 * Matches the JSON shape of the CL reference data API.
 */
interface ChainlinkReferenceFeed {
  name: string;
  pair?: string | string[];
  contractAddress: string;
  proxyAddress?: string;
  proxy?: string;
  decimals: number;
  assetName?: string;
  assetPlatform?: string;
  feedCategory?: string;
  feedType?: string;
  docs?: Record<string, string>;
  multiply?: string;
}

/**
 * Perform an HTTP GET request and return the parsed JSON body.
 */
function httpGet(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const mod = parsed.protocol === 'https:' ? https : http;

    mod
      .get(url, { timeout: 30000 }, (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode}: ${url}`));
          return;
        }
        let data = '';
        res.on('data', (chunk: string) => (data += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error(`Failed to parse JSON from ${url}: ${(e as Error).message}`));
          }
        });
      })
      .on('error', reject)
      .on('timeout', function (this: any) {
        this.destroy();
        reject(new Error(`Request timeout: ${url}`));
      });
  });
}

/**
 * Convert a Chainlink reference data feed into our RegistryFeed format.
 */
function convertReferenceFeed(
  raw: ChainlinkReferenceFeed,
  chain: string,
  network: NetworkConfig
): RegistryFeed {
  // Slug: handle both array and string pair formats
  let slug: string;
  if (Array.isArray(raw.pair)) {
    slug = raw.pair.filter(Boolean).join('-').toLowerCase();
    if (!slug) {
      // Fallback to name if pair array is empty
      slug = raw.name.toLowerCase().replace(/\s+/g, '-').replace(/\//g, '-');
    }
  } else if (typeof raw.pair === 'string') {
    slug = raw.pair
      .replace(/\s+/g, '-')
      .replace(/\//g, '-')
      .toLowerCase();
  } else {
    // No pair field — derive slug from name
    slug = raw.name.toLowerCase().replace(/\s+/g, '-').replace(/\//g, '-');
  }

  const name = raw.name;

  return {
    name,
    slug,
    pair: raw.name,
    proxyAddress: raw.proxyAddress || raw.proxy || raw.contractAddress,
    aggregatorAddress: raw.contractAddress,
    decimals: raw.decimals,
    description: name,
    chain,
    chainId: network.chainId,
    networkName: network.name,
  };
}

/**
 * Generate a registry by fetching Chainlink reference data for a network.
 * If no URL is provided, uses the network's configured reference URL.
 */
export async function generateForNetwork(
  network: NetworkConfig,
  chain: string,
  referenceUrl?: string
): Promise<RegistryFeed[]> {
  const url = referenceUrl || network.referenceUrl;
  if (!url) {
    throw new Error(`No reference URL configured for network ${network.name}`);
  }

  const raw = await httpGet(url);

  // The reference data directory has different shapes — handle both
  let entries: ChainlinkReferenceFeed[] = [];
  if (Array.isArray(raw)) {
    entries = raw;
  } else if (raw && Array.isArray(raw.feeds)) {
    entries = raw.feeds;
  } else if (raw && typeof raw === 'object') {
    // Might be keyed by contract address
    entries = Object.values(raw).filter(
      (v): v is ChainlinkReferenceFeed =>
        typeof v === 'object' && v !== null && ('name' in v || 'pair' in v)
    );
  }

  return entries.map((entry) => convertReferenceFeed(entry, chain, network));
}

/**
 * Generate a full registry file for a list of chain keys.
 * Saves the result to disk if outputPath is provided.
 */
export async function generateRegistry(
  chainKeys: string[],
  outputPath?: string
): Promise<RegistryFile> {
  const registry = createRegistry();

  for (const key of chainKeys) {
    const network = networks.find(
      (n) => n.key === key.toLowerCase()
    );
    if (!network) {
      console.warn(`Warning: No network config found for "${key}", skipping.`);
      continue;
    }

    try {
      const feeds = await generateForNetwork(network, key);
      registry.feeds.push(...feeds);
    } catch (err) {
      console.warn(
        `Warning: Failed to generate feeds for "${key}": ${(err as Error).message}`
      );
    }
  }

  registry.generatedAt = new Date().toISOString();

  if (outputPath) {
    const { saveRegistry } = require('./registry');
    saveRegistry(outputPath, registry);
  }

  return registry;
}
