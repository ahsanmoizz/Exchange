'use client';

import { useChainId, useSwitchChain } from 'wagmi';

export function NetworkSwitcher() {
  const chainId = useChainId();
  const { chains, switchChain } = useSwitchChain();

  const supportedChains = chains.filter((chain) =>
    [1, 11155111, 42161, 10].includes(chain.id) // Mainnet, Sepolia, Arbitrum, Optimism
  );

  if (!chainId) {
    return null;
  }

  const currentChain = chains.find((chain) => chain.id === chainId);

  return (
    <div className="relative group">
      <button className="px-3 py-1.5 bg-gray-800 rounded-lg text-sm flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${currentChain ? 'bg-green-400' : 'bg-yellow-400'}`}></div>
        <span>{currentChain?.name || `Chain ${chainId}`}</span>
      </button>

      <div className="absolute right-0 mt-2 w-48 bg-gray-900 border border-gray-800 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
        <div className="p-2">
          <div className="px-3 py-2 text-xs text-gray-400 border-b border-gray-800 mb-2">
            Switch Network
          </div>
          {supportedChains.map((chain) => (
            <button
              key={chain.id}
              onClick={() => switchChain({ chainId: chain.id })}
              className={`w-full text-left px-3 py-2 rounded text-sm hover:bg-gray-800 transition-colors ${chain.id === chainId ? 'text-gold' : 'text-gray-300'}`}
            >
              {chain.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}