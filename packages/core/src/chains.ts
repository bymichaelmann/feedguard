export interface ChainConfig {
  name: string;
  rpcUrl: string;
  currency: string;
  blockExplorer: string;
  chainId: number;
}

export const chains: Record<string, ChainConfig> = {
  ethereum: {
    name: 'Ethereum',
    rpcUrl: 'https://eth.llamarpc.com',
    currency: 'ETH',
    blockExplorer: 'https://etherscan.io',
    chainId: 1,
  },
  polygon: {
    name: 'Polygon',
    rpcUrl: 'https://polygon.llamarpc.com',
    currency: 'MATIC',
    blockExplorer: 'https://polygonscan.com',
    chainId: 137,
  },
  arbitrum: {
    name: 'Arbitrum',
    rpcUrl: 'https://arbitrum.llamarpc.com',
    currency: 'ETH',
    blockExplorer: 'https://arbiscan.io',
    chainId: 42161,
  },
  avalanche: {
    name: 'Avalanche',
    rpcUrl: 'https://avalanche.llamarpc.com',
    currency: 'AVAX',
    blockExplorer: 'https://snowtrace.io',
    chainId: 43114,
  },
  bsc: {
    name: 'BNB Chain',
    rpcUrl: 'https://binance.llamarpc.com',
    currency: 'BNB',
    blockExplorer: 'https://bscscan.com',
    chainId: 56,
  },
  optimism: {
    name: 'Optimism',
    rpcUrl: 'https://optimism.llamarpc.com',
    currency: 'ETH',
    blockExplorer: 'https://optimistic.etherscan.io',
    chainId: 10,
  },
  base: {
    name: 'Base',
    rpcUrl: 'https://base.llamarpc.com',
    currency: 'ETH',
    blockExplorer: 'https://basescan.org',
    chainId: 8453,
  },
  gnosis: {
    name: 'Gnosis Chain',
    rpcUrl: 'https://gnosis.llamarpc.com',
    currency: 'xDAI',
    blockExplorer: 'https://gnosisscan.io',
    chainId: 100,
  },
  fantom: {
    name: 'Fantom',
    rpcUrl: 'https://fantom.llamarpc.com',
    currency: 'FTM',
    blockExplorer: 'https://ftmscan.com',
    chainId: 250,
  },
  moonbeam: {
    name: 'Moonbeam',
    rpcUrl: 'https://moonbeam.llamarpc.com',
    currency: 'GLMR',
    blockExplorer: 'https://moonscan.io',
    chainId: 1284,
  },
  celo: {
    name: 'Celo',
    rpcUrl: 'https://celo.llamarpc.com',
    currency: 'CELO',
    blockExplorer: 'https://celoscan.io',
    chainId: 42220,
  },
  zksync: {
    name: 'zkSync Era',
    rpcUrl: 'https://zksync.llamarpc.com',
    currency: 'ETH',
    blockExplorer: 'https://explorer.zksync.io',
    chainId: 324,
  },
  linea: {
    name: 'Linea',
    rpcUrl: 'https://linea.llamarpc.com',
    currency: 'ETH',
    blockExplorer: 'https://lineascan.build',
    chainId: 59144,
  },
  scroll: {
    name: 'Scroll',
    rpcUrl: 'https://scroll.llamarpc.com',
    currency: 'ETH',
    blockExplorer: 'https://scrollscan.com',
    chainId: 534352,
  },
  mantle: {
    name: 'Mantle',
    rpcUrl: 'https://mantle.llamarpc.com',
    currency: 'MNT',
    blockExplorer: 'https://mantlescan.info',
    chainId: 5000,
  },
  metis: {
    name: 'Metis',
    rpcUrl: 'https://metis.llamarpc.com',
    currency: 'METIS',
    blockExplorer: 'https://andromeda-explorer.metis.io',
    chainId: 1088,
  },
  aurora: {
    name: 'Aurora',
    rpcUrl: 'https://aurora.llamarpc.com',
    currency: 'ETH',
    blockExplorer: 'https://aurorascan.dev',
    chainId: 1313161554,
  },
  harmony: {
    name: 'Harmony',
    rpcUrl: 'https://harmony.llamarpc.com',
    currency: 'ONE',
    blockExplorer: 'https://explorer.harmony.one',
    chainId: 1666600000,
  },
  kava: {
    name: 'Kava',
    rpcUrl: 'https://kava.llamarpc.com',
    currency: 'KAVA',
    blockExplorer: 'https://kavascan.com',
    chainId: 2222,
  },
  cronos: {
    name: 'Cronos',
    rpcUrl: 'https://cronos.llamarpc.com',
    currency: 'CRO',
    blockExplorer: 'https://cronoscan.com',
    chainId: 25,
  },
};

export function getRpcUrl(chainId: string, envRpcUrl?: string): string {
  if (envRpcUrl) return envRpcUrl;
  const chain = chains[chainId];
  if (!chain) {
    throw new Error(`Unknown chain: ${chainId}. Supported: ${Object.keys(chains).join(', ')}`);
  }
  return chain.rpcUrl;
}

export function listChains(): Record<string, ChainConfig> {
  return chains;
}
