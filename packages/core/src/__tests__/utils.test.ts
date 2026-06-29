import { BigNumber } from 'ethers';
import { formatPrice, formatAge, calculateChange, isAddress, FeedStalenessEvaluator } from '../utils';

describe('formatPrice', () => {
  it('formats a simple dollar price with commas', () => {
    const answer = BigNumber.from('180050000000');
    const result = formatPrice(answer, 8);
    expect(result).toBe('$1,800.50');
  });

  it('formats a large price with commas', () => {
    const answer = BigNumber.from('2900000000000000');
    const result = formatPrice(answer, 8);
    expect(result).toBe('$29,000,000.00');
  });

  it('formats a small price', () => {
    // 0.99 with 8 decimals
    const answer = BigNumber.from('99000000');
    const result = formatPrice(answer, 8);
    expect(result).toBe('$0.99');
  });

  it('handles zero', () => {
    const answer = BigNumber.from('0');
    const result = formatPrice(answer, 8);
    expect(result).toBe('$0.00');
  });

  it('handles 18 decimal tokens', () => {
    const answer = BigNumber.from('1500000000000000000');
    const result = formatPrice(answer, 18);
    expect(result).toBe('$1.50');
  });
});

describe('formatAge', () => {
  beforeAll(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2024-01-15T12:00:00Z'));
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  it('shows just now for future timestamps', () => {
    const now = Math.floor(Date.now() / 1000) + 10;
    expect(formatAge(BigNumber.from(now))).toBe('just now');
  });

  it('shows seconds ago', () => {
    const now = Math.floor(Date.now() / 1000) - 30;
    expect(formatAge(BigNumber.from(now))).toBe('30s ago');
  });

  it('shows minutes and seconds ago', () => {
    const now = Math.floor(Date.now() / 1000) - 185;
    expect(formatAge(BigNumber.from(now))).toBe('3m 5s ago');
  });

  it('shows hours and minutes ago', () => {
    const now = Math.floor(Date.now() / 1000) - 7250;
    expect(formatAge(BigNumber.from(now))).toBe('2h 0m ago');
  });

  it('shows days and hours ago', () => {
    const now = Math.floor(Date.now() / 1000) - 90000;
    expect(formatAge(BigNumber.from(now))).toBe('1d 1h ago');
  });
});

describe('calculateChange', () => {
  it('calculates positive percentage change', () => {
    const current = BigNumber.from('200000000');
    const previous = BigNumber.from('100000000');
    const result = calculateChange(current, previous, 8);
    expect(result).toBeCloseTo(100, 1);
  });

  it('calculates negative percentage change', () => {
    const current = BigNumber.from('50000000');
    const previous = BigNumber.from('100000000');
    const result = calculateChange(current, previous, 8);
    expect(result).toBeCloseTo(-50, 1);
  });

  it('returns 0 when previous is zero', () => {
    const current = BigNumber.from('100000000');
    const previous = BigNumber.from('0');
    const result = calculateChange(current, previous, 8);
    expect(result).toBe(0);
  });

  it('returns 0 when values are equal', () => {
    const current = BigNumber.from('100000000');
    const previous = BigNumber.from('100000000');
    const result = calculateChange(current, previous, 8);
    expect(result).toBeCloseTo(0, 1);
  });
});

describe('isAddress', () => {
  it('returns true for a valid Ethereum address', () => {
    expect(isAddress('0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419')).toBe(true);
  });

  it('returns true for a valid address with mixed case', () => {
    expect(isAddress('0xF4030086522a5bEEa4988F8cA5B36dbC97beE88c')).toBe(true);
  });

  it('returns false for an invalid address (too short)', () => {
    expect(isAddress('0x1234')).toBe(false);
  });

  it('returns false for an address without 0x prefix', () => {
    expect(isAddress('5f4eC3Df9cbd43714FE2740f5E3616155c5b8419')).toBe(false);
  });

  it('returns false for a feed name like eth-usd', () => {
    expect(isAddress('eth-usd')).toBe(false);
  });

  it('returns false for empty string', () => {
    expect(isAddress('')).toBe(false);
  });
});

describe('FeedStalenessEvaluator', () => {
  let evaluator: FeedStalenessEvaluator;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2024-01-15T12:00:00Z'));
    evaluator = new FeedStalenessEvaluator();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns healthy for a recently updated feed', () => {
    const now = Math.floor(Date.now() / 1000);
    const result = evaluator.evaluate('ETH / USD', now - 60);
    expect(result.status).toBe('healthy');
  });

  it('returns warning when age exceeds half heartbeat', () => {
    const now = Math.floor(Date.now() / 1000);
    const result = evaluator.evaluate('ETH / USD', now - 2000);
    expect(result.status).toBe('warning');
  });

  it('returns stale when age exceeds heartbeat', () => {
    const now = Math.floor(Date.now() / 1000);
    const result = evaluator.evaluate('ETH / USD', now - 4000);
    expect(result.status).toBe('stale');
  });

  it('returns dead when age exceeds 3x heartbeat', () => {
    const now = Math.floor(Date.now() / 1000);
    const result = evaluator.evaluate('ETH / USD', now - 12000);
    expect(result.status).toBe('dead');
  });

  it('uses default heartbeat for unknown feeds', () => {
    const now = Math.floor(Date.now() / 1000);
    // age 50000 > 43200 (half of 86400) → warning
    const result = evaluator.evaluate('SOME / UNKNOWN', now - 50000);
    expect(result.status).toBe('warning');
    expect(result.heartbeat).toBe(86400);
  });

  it('accepts custom heartbeat threshold', () => {
    const now = Math.floor(Date.now() / 1000);
    const result = evaluator.evaluate('CUSTOM / USD', now - 300, 600);
    expect(result.status).toBe('warning');
    expect(result.heartbeat).toBe(600);
  });

  it('getHeartbeat returns heartbeat for known feed', () => {
    expect(evaluator.getHeartbeat('ETH / USD')).toBe(3600);
  });

  it('getHeartbeat returns custom threshold when provided', () => {
    expect(evaluator.getHeartbeat('ETH / USD', 7200)).toBe(7200);
  });

  it('getHeartbeat returns default for unknown feed', () => {
    expect(evaluator.getHeartbeat('UNKNOWN')).toBe(86400);
  });

  it('summarize produces a readable string', () => {
    const now = Math.floor(Date.now() / 1000);
    const result = evaluator.evaluate('ETH / USD', now - 4000);
    const summary = evaluator.summarize(result);
    expect(summary).toContain('STALE');
    expect(summary).toContain('ETH / USD');
  });

  it('accepts custom heartbeats in constructor', () => {
    const custom = new FeedStalenessEvaluator({ 'CUSTOM / USD': 600 });
    const now = Math.floor(Date.now() / 1000);
    // age 500 > 300 (half of 600) but < 600 → warning
    const result = custom.evaluate('CUSTOM / USD', now - 400);
    expect(result.status).toBe('warning');
    expect(result.heartbeat).toBe(600);
  });
});
