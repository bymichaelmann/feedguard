import { chains, getRpcUrl, listChains } from '../chains';

describe('chains configuration', () => {
  it('has 20 supported chains', () => {
    const chainList = listChains();
    expect(Object.keys(chainList).length).toBe(20);
  });

  it('includes ethereum', () => {
    expect(chains['ethereum']).toBeDefined();
    expect(chains['ethereum'].name).toBe('Ethereum');
    expect(chains['ethereum'].currency).toBe('ETH');
  });

  it('includes polygon', () => {
    expect(chains['polygon']).toBeDefined();
    expect(chains['polygon'].name).toBe('Polygon');
    expect(chains['polygon'].currency).toBe('MATIC');
  });

  it('includes arbitrum', () => {
    expect(chains['arbitrum']).toBeDefined();
    expect(chains['arbitrum'].name).toBe('Arbitrum');
  });

  it('includes avalanche', () => {
    expect(chains['avalanche']).toBeDefined();
    expect(chains['avalanche'].name).toBe('Avalanche');
  });

  it('includes bsc', () => {
    expect(chains['bsc']).toBeDefined();
    expect(chains['bsc'].name).toBe('BNB Chain');
    expect(chains['bsc'].currency).toBe('BNB');
  });

  it('each chain has required fields', () => {
    for (const [key, config] of Object.entries(chains)) {
      expect(config.name).toBeDefined();
      expect(config.rpcUrl).toBeDefined();
      expect(config.rpcUrl).toMatch(/^https?:\/\//);
      expect(config.currency).toBeDefined();
      expect(config.blockExplorer).toBeDefined();
      expect(typeof config.chainId).toBe('number');
    }
  });
});

describe('getRpcUrl', () => {
  it('returns env RPC URL if provided', () => {
    const url = getRpcUrl('ethereum', 'https://custom-rpc.com');
    expect(url).toBe('https://custom-rpc.com');
  });

  it('returns chain RPC URL if no env URL', () => {
    const url = getRpcUrl('ethereum');
    expect(url).toBe(chains['ethereum'].rpcUrl);
  });

  it('throws for unknown chain', () => {
    expect(() => getRpcUrl('unknown')).toThrow('Unknown chain');
  });
});

describe('listChains', () => {
  it('returns all chain configs', () => {
    const result = listChains();
    expect(result['ethereum']).toBe(chains['ethereum']);
    expect(result['polygon']).toBe(chains['polygon']);
  });
});
