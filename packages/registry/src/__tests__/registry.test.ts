import {
  loadRegistry,
  saveRegistry,
  createRegistry,
  findFeed,
  getFeedsByChain,
  upsertFeed,
  RegistryFile,
  RegistryFeed,
} from '../registry';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const sampleFeed: RegistryFeed = {
  name: 'ETH / USD',
  slug: 'eth-usd',
  pair: 'ETH/USD',
  proxyAddress: '0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419',
  aggregatorAddress: '0x37bC7498f4FF12C19678ee8fE19d713b87F6a9e6',
  decimals: 8,
  description: 'ETH / USD',
  chain: 'ethereum',
  chainId: 1,
  networkName: 'Ethereum Mainnet',
};

describe('createRegistry', () => {
  it('creates an empty registry with defaults', () => {
    const reg = createRegistry();
    expect(reg.version).toBe('1.0.0');
    expect(reg.feeds).toEqual([]);
    expect(reg.generatedAt).toBeDefined();
  });

  it('accepts custom version', () => {
    const reg = createRegistry('2.0.0');
    expect(reg.version).toBe('2.0.0');
  });
});

describe('upsertFeed', () => {
  it('adds a new feed', () => {
    const reg = createRegistry();
    upsertFeed(reg, sampleFeed);
    expect(reg.feeds.length).toBe(1);
    expect(reg.feeds[0].slug).toBe('eth-usd');
  });

  it('updates an existing feed with same slug and chain', () => {
    const reg = createRegistry();
    upsertFeed(reg, sampleFeed);
    const updated = { ...sampleFeed, decimals: 18 };
    upsertFeed(reg, updated);
    expect(reg.feeds.length).toBe(1);
    expect(reg.feeds[0].decimals).toBe(18);
  });

  it('keeps feeds with different chains as separate entries', () => {
    const reg = createRegistry();
    upsertFeed(reg, sampleFeed);
    const ethOnPolygon = { ...sampleFeed, chain: 'polygon', chainId: 137 };
    upsertFeed(reg, ethOnPolygon);
    expect(reg.feeds.length).toBe(2);
  });
});

describe('findFeed', () => {
  let reg: RegistryFile;

  beforeEach(() => {
    reg = createRegistry();
    upsertFeed(reg, sampleFeed);
  });

  it('finds a feed by slug', () => {
    const found = findFeed(reg, 'eth-usd');
    expect(found).toBeDefined();
    expect(found!.proxyAddress).toBe(sampleFeed.proxyAddress);
  });

  it('finds a feed by slug and chain', () => {
    const found = findFeed(reg, 'eth-usd', 'ethereum');
    expect(found).toBeDefined();
  });

  it('returns undefined for wrong chain', () => {
    const found = findFeed(reg, 'eth-usd', 'polygon');
    expect(found).toBeUndefined();
  });

  it('returns undefined for unknown slug', () => {
    const found = findFeed(reg, 'nonexistent');
    expect(found).toBeUndefined();
  });
});

describe('getFeedsByChain', () => {
  it('returns feeds for a chain', () => {
    const reg = createRegistry();
    upsertFeed(reg, sampleFeed);
    const ethFeed2 = { ...sampleFeed, slug: 'btc-usd', pair: 'BTC/USD', name: 'BTC / USD' };
    upsertFeed(reg, ethFeed2);

    const ethFeeds = getFeedsByChain(reg, 'ethereum');
    expect(ethFeeds.length).toBe(2);
  });

  it('returns empty array for unknown chain', () => {
    const reg = createRegistry();
    expect(getFeedsByChain(reg, 'unknown')).toEqual([]);
  });
});

describe('loadRegistry / saveRegistry', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'feedguard-test-'));
  });

  afterEach(() => {
    if (fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true });
    }
  });

  it('saves and loads a registry', () => {
    const filePath = path.join(tmpDir, 'registry.json');
    const reg = createRegistry();
    upsertFeed(reg, sampleFeed);

    saveRegistry(filePath, reg);
    expect(fs.existsSync(filePath)).toBe(true);

    const loaded = loadRegistry(filePath);
    expect(loaded.version).toBe('1.0.0');
    expect(loaded.feeds.length).toBe(1);
    expect(loaded.feeds[0].slug).toBe('eth-usd');
  });

  it('throws on non-existent file', () => {
    expect(() => loadRegistry('/tmp/nonexistent-feedguard-registry.json')).toThrow();
  });
});
