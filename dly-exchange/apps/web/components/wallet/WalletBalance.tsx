'use client';

import { useAccount, useBalance } from 'wagmi';
import { formatEther } from 'viem';

export function WalletBalance() {
  const { address } = useAccount();
  const { data: balance, isLoading } = useBalance({
    address,
  });

  if (!address) {
    return null;
  }

  if (isLoading) {
    return (
      <div className="px-3 py-1.5 bg-gray-800 rounded-lg animate-pulse">
        <div className="h-4 w-16 bg-gray-700 rounded"></div>
      </div>
    );
  }

  return (
    <div className="px-3 py-1.5 bg-gray-800 rounded-lg">
      <div className="text-sm font-medium">
        {parseFloat(formatEther(balance?.value || 0n)).toFixed(4)} ETH
      </div>
    </div>
  );
}