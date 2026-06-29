import { ethers } from 'ethers';
import {
  aggregatorV3InterfaceABI,
  FeedStalenessEvaluator,
  StalenessResult,
  resolveProvider,
} from '@feedguard/core';

/**
 * A feed to check for liveness.
 */
export interface MonitorTarget {
  /** Human-readable name */
  name: string;
  /** Feed proxy address */
  proxyAddress: string;
  /** Chain identifier */
  chain: string;
  /** Custom heartbeat override in seconds (optional) */
  heartbeat?: number;
}

/**
 * The result of a single liveness check.
 */
export interface LivenessCheckResult {
  target: MonitorTarget;
  /** Contract description from on-chain */
  description: string;
  decimals: number;
  aggregator: string;
  roundId: string;
  updatedAt: number;
  answer: string;
  staleness: StalenessResult;
  timestamp: number;
  error?: string;
}

/**
 * Perform a liveness check on a single feed.
 */
export async function checkFeedLiveness(
  provider: ethers.providers.Provider,
  target: MonitorTarget,
  evaluator?: FeedStalenessEvaluator
): Promise<LivenessCheckResult> {
  const ev = evaluator || new FeedStalenessEvaluator();

  try {
    const contract = new ethers.Contract(
      target.proxyAddress,
      aggregatorV3InterfaceABI,
      provider
    );

    const [roundData, decimals, description, aggregator] = await Promise.all([
      contract.latestRoundData(),
      contract.decimals(),
      contract.description(),
      contract.aggregator(),
    ]);

    const updatedAt = roundData.updatedAt.toNumber();
    const staleness = ev.evaluate(description, updatedAt, target.heartbeat);

    return {
      target,
      description,
      decimals,
      aggregator,
      roundId: roundData.roundId.toString(),
      updatedAt,
      answer: roundData.answer.toString(),
      staleness,
      timestamp: Math.floor(Date.now() / 1000),
    };
  } catch (err) {
    const now = Math.floor(Date.now() / 1000);
    return {
      target,
      description: target.name,
      decimals: 0,
      aggregator: '',
      roundId: '',
      updatedAt: 0,
      answer: '',
      staleness: {
        description: target.name,
        heartbeat: target.heartbeat || 86400,
        age: 0,
        status: 'dead',
        updatedAt: 0,
      },
      timestamp: now,
      error: (err as Error).message,
    };
  }
}

/**
 * Run liveness checks against a batch of targets.
 */
export async function batchLivenessCheck(
  rpcUrl: string,
  targets: MonitorTarget[],
  evaluator?: FeedStalenessEvaluator
): Promise<LivenessCheckResult[]> {
  const provider = resolveProvider(rpcUrl);
  const results: LivenessCheckResult[] = [];

  for (const target of targets) {
    const result = await checkFeedLiveness(provider, target, evaluator);
    results.push(result);
  }

  return results;
}

/**
 * Summarize batch liveness results into a concise report.
 */
export function summarizeResults(results: LivenessCheckResult[]): {
  total: number;
  healthy: number;
  warning: number;
  stale: number;
  dead: number;
  errors: number;
} {
  const summary = { total: results.length, healthy: 0, warning: 0, stale: 0, dead: 0, errors: 0 };

  for (const r of results) {
    if (r.error) {
      summary.errors++;
      summary.dead++;
    } else {
      const s = r.staleness.status;
      if (s === 'healthy') summary.healthy++;
      else if (s === 'warning') summary.warning++;
      else if (s === 'stale') summary.stale++;
      else if (s === 'dead') summary.dead++;
    }
  }

  return summary;
}
