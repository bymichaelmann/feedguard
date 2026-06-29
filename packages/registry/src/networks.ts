/**
 * Network configuration used by the registry for generating
 * and verifying feed reference data across chains.
 */
export interface NetworkConfig {
  name: string;
  chainId: number;
  rpcUrls: string[];
  explorerUrl: string;
  /** Chainlink reference contract registry URL */
  referenceUrl?: string;
}

export const networks: NetworkConfig[] = [
  {
    name: 'Ethereum Mainnet',
    chainId: 1,
    rpcUrls: ['https://eth.llamarpc.com', 'https://rpc.ankr.com/eth'],
    explorerUrl: 'https://etherscan.io',
    referenceUrl: 'https://reference-data-directory.vercel.app/feeds-ethereum-mainnet-starknet.json',
  },
  {
    name: 'Polygon',
    chainId: 137,
    rpcUrls: ['https://polygon.llamarpc.com', 'https://rpc.ankr.com/polygon'],
    explorerUrl: 'https://polygonscan.com',
    referenceUrl: 'https://reference-data-directory.vercel.app/feeds-ethereum-mainnet-starknet.json',
  },
  {
    name: 'Arbitrum',
    chainId: 42161,
    rpcUrls: ['https://arbitrum.llamarpc.com', 'https://rpc.ankr.com/arbitrum'],
    explorerUrl: 'https://arbiscan.io',
    referenceUrl: 'https://reference-data-directory.vercel.app/feeds-ethereum-mainnet-starknet.json',
  },
  {
    name: 'Avalanche',
    chainId: 43114,
    rpcUrls: ['https://avalanche.llamarpc.com', 'https://rpc.ankr.com/avalanche'],
    explorerUrl: 'https://snowtrace.io',
    referenceUrl: 'https://reference-data-directory.vercel.app/feeds-ethereum-mainnet-starknet.json',
  },
  {
    name: 'BNB Chain',
    chainId: 56,
    rpcUrls: ['https://binance.llamarpc.com', 'https://rpc.ankr.com/bsc'],
    explorerUrl: 'https://bscscan.com',
  },
  {
    name: 'Optimism',
    chainId: 10,
    rpcUrls: ['https://optimism.llamarpc.com', 'https://rpc.ankr.com/optimism'],
    explorerUrl: 'https://optimistic.etherscan.io',
  },
  {
    name: 'Base',
    chainId: 8453,
    rpcUrls: ['https://base.llamarpc.com', 'https://rpc.ankr.com/base'],
    explorerUrl: 'https://basescan.org',
  },
  {
    name: 'Gnosis Chain',
    chainId: 100,
    rpcUrls: ['https://gnosis.llamarpc.com', 'https://rpc.ankr.com/gnosis'],
    explorerUrl: 'https://gnosisscan.io',
  },
  {
    name: 'Fantom',
    chainId: 250,
    rpcUrls: ['https://fantom.llamarpc.com', 'https://rpc.ankr.com/fantom'],
    explorerUrl: 'https://ftmscan.com',
  },
  {
    name: 'Scroll',
    chainId: 534352,
    rpcUrls: ['https://scroll.llamarpc.com', 'https://rpc.ankr.com/scroll'],
    explorerUrl: 'https://scrollscan.com',
  },
];

export function getNetworkByChainId(chainId: number): NetworkConfig | undefined {
  return networks.find((n) => n.chainId === chainId);
}

export function getNetworkByName(name: string): NetworkConfig | undefined {
  const lower = name.toLowerCase();
  return networks.find((n) => n.name.toLowerCase() === lower);
}
