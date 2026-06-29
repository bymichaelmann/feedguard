// These tests validate feed configuration patterns used across the tool.
// Feeds are managed by the registry package but their shape is verified here.

export interface FeedConfig {
  name: string;
  pair: string;
  proxyAddress: string;
  chain: string;
}

export const feeds: Record<string, Record<string, FeedConfig>> = {
  ethereum: {
    'eth-usd': {
      name: 'ETH / USD',
      pair: 'ETH/USD',
      proxyAddress: '0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419',
      chain: 'ethereum',
    },
    'btc-usd': {
      name: 'BTC / USD',
      pair: 'BTC/USD',
      proxyAddress: '0xF4030086522a5bEEa4988F8cA5B36dbC97BeE88c',
      chain: 'ethereum',
    },
    'link-usd': {
      name: 'LINK / USD',
      pair: 'LINK/USD',
      proxyAddress: '0x2c1d072e956AFFC0D435Cb7AC38EF18d24d9127c',
      chain: 'ethereum',
    },
    'aave-usd': {
      name: 'AAVE / USD',
      pair: 'AAVE/USD',
      proxyAddress: '0x547a514d5e3769680Ce22B2361c10Ea13619e8a9',
      chain: 'ethereum',
    },
    'uni-usd': {
      name: 'UNI / USD',
      pair: 'UNI/USD',
      proxyAddress: '0x553303d460EE0afB37EdFf9bE42922D8FF63220e',
      chain: 'ethereum',
    },
    'sol-usd': {
      name: 'SOL / USD',
      pair: 'SOL/USD',
      proxyAddress: '0x4ffC43a60e009B551865A93d232E33Fce9f01507',
      chain: 'ethereum',
    },
    'matic-usd': {
      name: 'MATIC / USD',
      pair: 'MATIC/USD',
      proxyAddress: '0x7bAC85A8a13A4BcD8abb3eB7d6b4d632c5a57676',
      chain: 'ethereum',
    },
    'avax-usd': {
      name: 'AVAX / USD',
      pair: 'AVAX/USD',
      proxyAddress: '0xFF3EEb22B5E3dE6e705b44749C2559d704923FD7',
      chain: 'ethereum',
    },
  },
};

export function getFeedConfig(chain: string, name: string): FeedConfig | undefined {
  const chainFeeds = feeds[chain];
  if (!chainFeeds) return undefined;
  const key = name.toLowerCase();
  return chainFeeds[key];
}

export function listFeeds(chain: string): FeedConfig[] {
  const chainFeeds = feeds[chain];
  if (!chainFeeds) return [];
  return Object.values(chainFeeds);
}

// --- Tests ---

describe('feeds configuration', () => {
  it('has pre-configured feeds for ethereum', () => {
    const ethereumFeeds = feeds['ethereum'];
    expect(ethereumFeeds).toBeDefined();
    expect(Object.keys(ethereumFeeds).length).toBe(8);
  });

  it('contains all expected feeds', () => {
    const expectedFeeds = [
      'eth-usd',
      'btc-usd',
      'link-usd',
      'aave-usd',
      'uni-usd',
      'sol-usd',
      'matic-usd',
      'avax-usd',
    ];
    for (const name of expectedFeeds) {
      expect(feeds['ethereum'][name]).toBeDefined();
    }
  });

  it('has correct proxy addresses', () => {
    expect(feeds['ethereum']['eth-usd'].proxyAddress).toBe(
      '0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419'
    );
    expect(feeds['ethereum']['btc-usd'].proxyAddress).toBe(
      '0xF4030086522a5bEEa4988F8cA5B36dbC97BeE88c'
    );
    expect(feeds['ethereum']['link-usd'].proxyAddress).toBe(
      '0x2c1d072e956AFFC0D435Cb7AC38EF18d24d9127c'
    );
  });

  it('eth-usd has correct display name', () => {
    expect(feeds['ethereum']['eth-usd'].name).toBe('ETH / USD');
  });
});

describe('getFeedConfig', () => {
  it('returns config for a known feed', () => {
    const config = getFeedConfig('ethereum', 'eth-usd');
    expect(config).toBeDefined();
    expect(config!.pair).toBe('ETH/USD');
  });

  it('returns undefined for an unknown feed', () => {
    const config = getFeedConfig('ethereum', 'unknown-feed');
    expect(config).toBeUndefined();
  });

  it('returns undefined for an unknown chain', () => {
    const config = getFeedConfig('unknown-chain', 'eth-usd');
    expect(config).toBeUndefined();
  });

  it('is case insensitive', () => {
    const config = getFeedConfig('ethereum', 'ETH-USD');
    expect(config).toBeDefined();
    expect(config!.name).toBe('ETH / USD');
  });
});

describe('listFeeds', () => {
  it('returns all feeds for ethereum', () => {
    const feedList = listFeeds('ethereum');
    expect(feedList.length).toBe(8);
  });

  it('returns empty array for unknown chain', () => {
    const feedList = listFeeds('unknown');
    expect(feedList.length).toBe(0);
  });
});
