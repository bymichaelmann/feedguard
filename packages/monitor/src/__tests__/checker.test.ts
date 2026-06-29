import { checkFeedLiveness, batchLivenessCheck, summarizeResults, MonitorTarget, LivenessCheckResult } from '../checker';
import { FeedStalenessEvaluator } from '@feedguard/core';
import { ethers } from 'ethers';

// Mock ethers Contract
jest.mock('ethers', () => {
  const actual = jest.requireActual('ethers');
  return {
    ...actual,
    ethers: {
      ...actual.ethers,
      Contract: jest.fn().mockImplementation(() => ({
        latestRoundData: jest.fn().mockResolvedValue({
          roundId: actual.ethers.BigNumber.from(100),
          answer: actual.ethers.BigNumber.from('180050000000'),
          startedAt: actual.ethers.BigNumber.from(1705310000),
          updatedAt: actual.ethers.BigNumber.from(Math.floor(Date.now() / 1000) - 120),
          answeredInRound: actual.ethers.BigNumber.from(100),
        }),
        decimals: jest.fn().mockResolvedValue(8),
        description: jest.fn().mockResolvedValue('ETH / USD'),
        aggregator: jest.fn().mockResolvedValue('0x37bC7498f4FF12C19678ee8fE19d713b87F6a9e6'),
      })),
      providers: {
        JsonRpcProvider: jest.fn().mockImplementation(() => ({
          getNetwork: jest.fn().mockResolvedValue({ chainId: 1, name: 'homestead' }),
        })),
      },
    },
  };
});

describe('checkFeedLiveness', () => {
  const target: MonitorTarget = {
    name: 'ETH/USD',
    proxyAddress: '0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419',
    chain: 'ethereum',
  };

  it('returns a liveness result with healthy status for recent update', async () => {
    const mockProvider = {} as ethers.providers.Provider;
    const evaluator = new FeedStalenessEvaluator();
    const result = await checkFeedLiveness(mockProvider, target, evaluator);

    expect(result.target).toBe(target);
    expect(result.description).toBe('ETH / USD');
    expect(result.decimals).toBe(8);
    expect(result.staleness).toBeDefined();
    expect(result.staleness.status).toBe('healthy');
    expect(result.error).toBeUndefined();
  });

  it('handles contract errors gracefully', async () => {
    // Override mock to throw
    const failingContract = {
      latestRoundData: jest.fn().mockRejectedValue(new Error('RPC timeout')),
      decimals: jest.fn(),
      description: jest.fn(),
      aggregator: jest.fn(),
    };
    (ethers.Contract as unknown as jest.Mock).mockImplementationOnce(() => failingContract);

    const mockProvider = {} as ethers.providers.Provider;
    const result = await checkFeedLiveness(mockProvider, target);

    expect(result.error).toBeDefined();
    expect(result.error).toContain('RPC timeout');
    expect(result.staleness.status).toBe('dead');
  });
});

describe('summarizeResults', () => {
  it('counts statuses correctly', () => {
    const results: LivenessCheckResult[] = [
      {
        target: { name: 'A', proxyAddress: '0x1', chain: 'eth' },
        description: 'A',
        decimals: 8,
        aggregator: '0x2',
        roundId: '1',
        updatedAt: Math.floor(Date.now() / 1000) - 60,
        answer: '100',
        staleness: { description: 'A', heartbeat: 3600, age: 60, status: 'healthy', updatedAt: 1 },
        timestamp: Date.now(),
      },
      {
        target: { name: 'B', proxyAddress: '0x3', chain: 'eth' },
        description: 'B',
        decimals: 8,
        aggregator: '0x4',
        roundId: '2',
        updatedAt: Math.floor(Date.now() / 1000) - 4000,
        answer: '200',
        staleness: { description: 'B', heartbeat: 3600, age: 4000, status: 'stale', updatedAt: 1 },
        timestamp: Date.now(),
      },
      {
        target: { name: 'C', proxyAddress: '0x5', chain: 'eth' },
        description: 'C',
        decimals: 8,
        aggregator: '0x6',
        roundId: '',
        updatedAt: 0,
        answer: '',
        staleness: { description: 'C', heartbeat: 86400, age: 0, status: 'dead', updatedAt: 0 },
        timestamp: Date.now(),
        error: 'RPC down',
      },
    ];

    const summary = summarizeResults(results);
    expect(summary.total).toBe(3);
    expect(summary.healthy).toBe(1);
    expect(summary.stale).toBe(1);
    expect(summary.dead).toBe(1);
    expect(summary.errors).toBe(1);
  });
});
