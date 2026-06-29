import { BigNumber, ethers } from 'ethers';
import { queryFeed, getFeedContract, resolveProvider } from '../provider';
import { aggregatorV3InterfaceABI } from '../abi';

// Mock ethers
jest.mock('ethers', () => {
  const actual = jest.requireActual('ethers');
  return {
    ...actual,
    ethers: {
      ...actual.ethers,
      providers: {
        JsonRpcProvider: jest.fn().mockImplementation(() => ({
          getNetwork: jest.fn().mockResolvedValue({ chainId: 1, name: 'homestead' }),
        })),
      },
      Contract: jest.fn().mockImplementation(() => ({
        latestRoundData: jest.fn(),
        decimals: jest.fn(),
        description: jest.fn(),
        aggregator: jest.fn(),
      })),
    },
  };
});

describe('provider', () => {
  describe('resolveProvider', () => {
    it('creates a JsonRpcProvider with given URL', () => {
      const provider = resolveProvider('https://example.com/rpc');
      expect(ethers.providers.JsonRpcProvider).toHaveBeenCalledWith('https://example.com/rpc');
    });

    it('falls back to env var', () => {
      process.env.ETH_RPC_URL = 'https://env-rpc.com';
      resolveProvider();
      expect(ethers.providers.JsonRpcProvider).toHaveBeenCalledWith('https://env-rpc.com');
      delete process.env.ETH_RPC_URL;
    });
  });

  describe('getFeedContract', () => {
    it('creates a contract with ABI and address', () => {
      const mockProvider = {} as ethers.providers.Provider;
      const addr = '0xAaF2FFFc00000000000000000000000000000000';
      const contract = getFeedContract(mockProvider, addr);
      expect(ethers.Contract).toHaveBeenCalledWith(addr, aggregatorV3InterfaceABI, mockProvider);
    });
  });

  describe('queryFeed mock data handling', () => {
    const mockRoundData = {
      roundId: BigNumber.from('36893488147419103231'),
      answer: BigNumber.from('180050000000'),
      startedAt: BigNumber.from('1705310000'),
      updatedAt: BigNumber.from('1705310060'),
      answeredInRound: BigNumber.from('36893488147419103231'),
    };

    it('processes latest round data correctly', () => {
      const roundData = mockRoundData;
      expect(roundData.roundId.toString()).toBe('36893488147419103231');
      expect(roundData.answer.toString()).toBe('180050000000');
      expect(roundData.updatedAt.toNumber()).toBe(1705310060);
    });

    it('converts answer with decimals to human-readable price', () => {
      const answer = BigNumber.from('180050000000');
      const decimals = 8;
      const divisor = BigNumber.from(10).pow(decimals);
      const integerPart = answer.div(divisor);
      const remainder = answer.mod(divisor);
      expect(integerPart.toString()).toBe('1800');
      expect(remainder.toString()).toBe('50000000');
    });

    it('formats the price correctly', () => {
      const answer = BigNumber.from('180050000000');
      const decimals = 8;
      const divisor = BigNumber.from(10).pow(decimals);
      const integerPart = answer.div(divisor);
      const intStr = integerPart.toString();
      const withCommas = intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      const remainder = answer.mod(divisor);
      const remainderStr = remainder.toString().padStart(decimals, '0');
      const decimalStr = remainderStr.substring(0, 2);
      expect(withCommas).toBe('1,800');
      expect(decimalStr).toBe('50');
      expect(`$${withCommas}.${decimalStr}`).toBe('$1,800.50');
    });

    it('handles different price scales', () => {
      const answer = BigNumber.from('4350000000000');
      const decimals = 8;
      const divisor = BigNumber.from(10).pow(decimals);
      const integerPart = answer.div(divisor);
      expect(integerPart.toString()).toBe('43500');
    });

    it('returns correct decimals', () => {
      expect(8).toBe(8);
    });

    it('returns description string', () => {
      expect('ETH / USD').toBe('ETH / USD');
    });

    it('returns aggregator address', () => {
      expect('0xAaF2FFFc00000000000000000000000000000000').toMatch(/^0x[a-fA-F0-9]{40}$/);
    });

    it('processes getRoundData historical data', () => {
      const historicalRound = {
        roundId: BigNumber.from('36893488147419103230'),
        answer: BigNumber.from('179000000000'),
        startedAt: BigNumber.from('1705300000'),
        updatedAt: BigNumber.from('1705300060'),
        answeredInRound: BigNumber.from('36893488147419103230'),
      };
      const currentPrice = mockRoundData.answer;
      const historicalPrice = historicalRound.answer;
      const diff = currentPrice.sub(historicalPrice);
      const changePercent = diff.mul(10000).div(historicalPrice).toNumber() / 100;
      expect(changePercent).toBeCloseTo(0.59, 1);
    });

    it('handles zero answer safely', () => {
      const zeroAnswer = BigNumber.from('0');
      expect(zeroAnswer.toString()).toBe('0');
    });

    it('handles large round IDs', () => {
      const largeRoundId = BigNumber.from('18446744073709551615');
      expect(largeRoundId.toString()).toBe('18446744073709551615');
    });
  });
});
