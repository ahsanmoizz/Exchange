'use client';

import { useState } from 'react';
import { useWeb3 } from '@/contexts/Web3Context';
import { shortenAddress } from '@/lib/utils';
import { toast } from 'react-hot-toast';

interface ConnectWalletProps {
  fullWidth?: boolean;
}

export function ConnectWallet({ fullWidth = false }: ConnectWalletProps) {
  const {
    isConnected,
    walletAddress,
    isConnecting,
    isAuthenticated,
    connectWallet,
    disconnectWallet,
    authenticateWallet,
  } = useWeb3();

  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const handleConnect = async () => {
    try {
      await connectWallet();
    } catch (error) {
      console.error('Failed to connect wallet:', error);
    }
  };

  const handleAuthenticate = async () => {
    if (!isConnected) {
      toast.error('Please connect your wallet first');
      return;
    }

    setIsAuthenticating(true);
    try {
      await authenticateWallet();
    } catch (error) {
      console.error('Authentication failed:', error);
    } finally {
      setIsAuthenticating(false);
    }
  };

  if (isConnected && walletAddress) {
    return (
      <div className={`flex items-center gap-2 ${fullWidth ? 'w-full' : ''}`}>
        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 bg-gray-800 rounded-lg text-sm">
            {shortenAddress(walletAddress)}
          </div>
          {!isAuthenticated ? (
            <button
              onClick={handleAuthenticate}
              disabled={isAuthenticating}
              className="px-3 py-1.5 bg-blue-500/20 text-blue-400 rounded-lg hover:bg-blue-500/30 transition-colors text-sm disabled:opacity-50"
            >
              {isAuthenticating ? 'Signing...' : 'Sign In'}
            </button>
          ) : (
            <div className="px-3 py-1.5 bg-green-500/20 text-green-400 rounded-lg text-sm">
              ✓ Signed
            </div>
          )}
        </div>
        <button
          onClick={disconnectWallet}
          className="px-3 py-1.5 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors text-sm"
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={handleConnect}
      disabled={isConnecting}
      className={`px-4 py-2 gradient-gold text-black font-semibold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50 ${fullWidth ? 'w-full' : ''}`}
    >
      {isConnecting ? 'Connecting...' : 'Connect Wallet'}
    </button>
  );
}