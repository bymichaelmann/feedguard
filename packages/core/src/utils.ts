import { BigNumber } from 'ethers';

/**
 * Format a price value with $ sign, commas, and proper decimal places.
 */
export function formatPrice(answer: BigNumber, decimals: number): string {
  const divisor = BigNumber.from(10).pow(decimals);
  const integerPart = answer.div(divisor);
  const remainder = answer.mod(divisor);

  const intStr = integerPart.toString();
  const withCommas = intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  // Show up to 2 decimal places for display
  const remainderStr = remainder.toString().padStart(decimals, '0');
  const decimalStr = remainderStr.substring(0, 2);

  return `$${withCommas}.${decimalStr}`;
}

/**
 * Format a timestamp into a human-readable "how long ago" string.
 */
export function formatAge(updatedAt: BigNumber): string {
  const now = Math.floor(Date.now() / 1000);
  const updated = updatedAt.toNumber();
  const diff = now - updated;

  if (diff < 0) return 'just now';
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ${diff % 60}s ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ${Math.floor((diff % 3600) / 60)}m ago`;
  return `${Math.floor(diff / 86400)}d ${Math.floor((diff % 86400) / 3600)}h ago`;
}

/**
 * Format a timestamp to a readable date string.
 */
export function formatTimestamp(unixTimestamp: number): string {
  const date = new Date(unixTimestamp * 1000);
  return date.toISOString().replace('T', ' ').substring(0, 19);
}

/**
 * Calculate percentage change between two BigNumber values.
 */
export function calculateChange(
  current: BigNumber,
  previous: BigNumber,
  decimals: number
): number {
  if (previous.isZero()) return 0;
  const divisor = BigNumber.from(10).pow(decimals);
  const currentFloat = current.div(divisor).toNumber() + (current.mod(divisor).toNumber() / Number(divisor));
  const previousFloat = previous.div(divisor).toNumber() + (previous.mod(divisor).toNumber() / Number(divisor));
  return ((currentFloat - previousFloat) / previousFloat) * 100;
}

/**
 * Determine if a string is a valid 0x-prefixed Ethereum address.
 */
export function isAddress(value: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(value);
}

/**
 * Heartbeat thresholds (seconds) for different feed types.
 * Exceeding these means the feed is considered stale.
 */
export const FEED_HEARTBEATS: Record<string, number> = {
  // Major crypto pairs — 1 hour
  'ETH / USD': 3600,
  'BTC / USD': 3600,
  'LINK / USD': 3600,
  'MATIC / USD': 3600,
  'SOL / USD': 3600,
  'AVAX / USD': 3600,
  'AAVE / USD': 3600,
  'UNI / USD': 3600,
  // Default fallback — 24 hours
  default: 86400,
};

/**
 * FeedStalenessEvaluator — evaluates whether a feed update is stale
 * based on its heartbeat threshold and the time since the last update.
 */
export class FeedStalenessEvaluator {
  private heartbeats: Record<string, number>;

  constructor(customHeartbeats?: Record<string, number>) {
    this.heartbeats = { ...FEED_HEARTBEATS, ...customHeartbeats };
  }

  /**
   * Get the heartbeat threshold for a given feed description.
   * Falls back to the default if not found.
   */
  getHeartbeat(description: string, customThreshold?: number): number {
    if (customThreshold !== undefined) return customThreshold;
    return this.heartbeats[description] ?? this.heartbeats['default'];
  }

  /**
   * Evaluate staleness of a feed given its updatedAt timestamp.
   * Returns a StalenessResult with the evaluation.
   */
  evaluate(
    description: string,
    updatedAtSeconds: number,
    customThreshold?: number
  ): StalenessResult {
    const now = Math.floor(Date.now() / 1000);
    const age = now - updatedAtSeconds;
    const heartbeat = this.getHeartbeat(description, customThreshold);

    let status: 'healthy' | 'warning' | 'stale' | 'dead';
    if (age < heartbeat * 0.5) {
      status = 'healthy';
    } else if (age < heartbeat) {
      status = 'warning';
    } else if (age < heartbeat * 3) {
      status = 'stale';
    } else {
      status = 'dead';
    }

    return {
      description,
      heartbeat,
      age,
      status,
      updatedAt: updatedAtSeconds,
    };
  }

  /**
   * Get a human-readable summary string.
   */
  summarize(result: StalenessResult): string {
    const ageStr = formatAgeSeconds(result.age);
    const healStr = formatAgeSeconds(result.heartbeat);
    return `${result.description}: ${result.status.toUpperCase()} — age ${ageStr} vs heartbeat ${healStr}`;
  }
}

export interface StalenessResult {
  description: string;
  heartbeat: number;
  age: number;
  status: 'healthy' | 'warning' | 'stale' | 'dead';
  updatedAt: number;
}

function formatAgeSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}
