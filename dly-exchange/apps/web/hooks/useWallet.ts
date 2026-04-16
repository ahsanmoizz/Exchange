'use client';

import { useAccount, useBalance, useChainId } from 'wagmi';
import { formatEther } from 'viem';

export function useWallet() {
  const { address, isConnected, connector } = useAccount();
  const chainId = useChainId();
  const { data: ethBalance, isLoading: isLoadingBalance } = useBalance({
    address,
  });

  return {
    address,
    isConnected,
    connector,
    chainId,
    ethBalance: ethBalance ? parseFloat(formatEther(ethBalance.value)) : 0,
    isLoadingBalance,
    isOnSupportedNetwork: [1, 11155111, 42161, 10].includes(chainId),
  };
}