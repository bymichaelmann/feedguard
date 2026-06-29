import { ethers, BigNumber } from 'ethers';
import { aggregatorV3InterfaceABI } from './abi';

/**
 * Resolve an ethers provider from an RPC URL.
 * Falls back to ETH_RPC_URL env var or default LlamaRPC endpoint.
 */
export function resolveProvider(rpcUrl?: string): ethers.providers.JsonRpcProvider {
  const url = rpcUrl || process.env.ETH_RPC_URL || 'https://eth.llamarpc.com';
  return new ethers.providers.JsonRpcProvider(url);
}

/**
 * Get an ethers Contract instance for a Chainlink AggregatorV3 proxy.
 */
export function getFeedContract(
  provider: ethers.providers.Provider,
  address: string
): ethers.Contract {
  return new ethers.Contract(address, aggregatorV3InterfaceABI, provider);
}

/**
 * Parameters returned by a single feed query.
 */
export interface FeedQueryResult {
  roundId: BigNumber;
  answer: BigNumber;
  startedAt: BigNumber;
  updatedAt: BigNumber;
  answeredInRound: BigNumber;
  decimals: number;
  description: string;
  aggregator: string;
}

/**
 * Query a Chainlink AggregatorV3 proxy for latest round data, decimals,
 * description, and aggregator address.
 */
export async function queryFeed(
  provider: ethers.providers.Provider,
  address: string
): Promise<FeedQueryResult> {
  const contract = getFeedContract(provider, address);

  const [roundData, decimals, description, aggregatorAddr] = await Promise.all([
    contract.latestRoundData(),
    contract.decimals(),
    contract.description(),
    contract.aggregator(),
  ]);

  return {
    roundId: roundData.roundId,
    answer: roundData.answer,
    startedAt: roundData.startedAt,
    updatedAt: roundData.updatedAt,
    answeredInRound: roundData.answeredInRound,
    decimals,
    description,
    aggregator: aggregatorAddr,
  };
}
