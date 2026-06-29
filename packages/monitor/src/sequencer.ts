import { ethers } from 'ethers';

/**
 * L2 Sequencer Uptime Feed ABI (minimal — uptime status).
 * Used by Arbitrum, Optimism, Base, etc.
 */
export const sequencerUptimeABI = [
  {
    inputs: [],
    name: 'latestRoundData',
    outputs: [
      { internalType: 'uint80', name: 'roundId', type: 'uint80' },
      { internalType: 'int256', name: 'answer', type: 'int256' },
      { internalType: 'uint256', name: 'startedAt', type: 'uint256' },
      { internalType: 'uint256', name: 'updatedAt', type: 'uint256' },
      { internalType: 'uint80', name: 'answeredInRound', type: 'uint80' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
];

/**
 * Known L2 Sequencer Uptime Feed addresses.
 * 0 = sequencer is down, 1 = sequencer is up.
 */
export const SEQUENCER_FEEDS: Record<string, string> = {
  arbitrum: '0xFdB631F5EE196F0ed6FAa767959853A9F217697D',
  optimism: '0x371EADb81CCfF394A160E9f4aCE1F424cC5DceD4',
  base: '0xBCF85224fc0756B9Fa45aA7892530B47e10b6433',
};

export interface SequencerStatus {
  chain: string;
  /** Whether the sequencer is up */
  isUp: boolean;
  /** Raw answer from the feed (0 or 1) */
  rawAnswer: number;
  /** Timestamp of last update */
  updatedAt: number;
  /** Seconds since last update */
  age: number;
  error?: string;
}

/**
 * Check the L2 sequencer uptime feed for a given chain.
 */
export async function checkSequencerUptime(
  provider: ethers.providers.Provider,
  chain: string
): Promise<SequencerStatus> {
  const feedAddress = SEQUENCER_FEEDS[chain.toLowerCase()];
  if (!feedAddress) {
    return {
      chain,
      isUp: false,
      rawAnswer: -1,
      updatedAt: 0,
      age: 0,
      error: `No sequencer feed configured for chain "${chain}". Known: ${Object.keys(SEQUENCER_FEEDS).join(', ')}`,
    };
  }

  try {
    const contract = new ethers.Contract(feedAddress, sequencerUptimeABI, provider);
    const roundData = await contract.latestRoundData();

    const answer = roundData.answer.toNumber();
    const updatedAt = roundData.updatedAt.toNumber();
    const now = Math.floor(Date.now() / 1000);

    return {
      chain,
      isUp: answer === 1,
      rawAnswer: answer,
      updatedAt,
      age: now - updatedAt,
    };
  } catch (err) {
    return {
      chain,
      isUp: false,
      rawAnswer: -1,
      updatedAt: 0,
      age: 0,
      error: (err as Error).message,
    };
  }
}

/**
 * Batch-check sequencer uptime for multiple L2 chains.
 */
export async function batchSequencerCheck(
  rpcUrl: string,
  chains: string[]
): Promise<SequencerStatus[]> {
  const provider = new ethers.providers.JsonRpcProvider(rpcUrl);
  const results: SequencerStatus[] = [];

  for (const chain of chains) {
    const result = await checkSequencerUptime(provider, chain);
    results.push(result);
  }

  return results;
}
