'use client';

import { useState } from 'react';
import { useWeb3 } from '@/contexts/Web3Context';
import { toast } from 'react-hot-toast';

export function WalletConnect() {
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

  const handleDisconnect = () => {
    disconnectWallet();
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

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <div className="flex items-center gap-4">
      {!isConnected ? (
        <button
          onClick={handleConnect}
          disabled={isConnecting}
          className="px-6 py-2 bg-gold text-black font-semibold rounded-lg hover:bg-yellow-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isConnecting ? 'Connecting...' : 'Connect Wallet'}
        </button>
      ) : (
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
            <span className="text-sm font-medium">
              {walletAddress && formatAddress(walletAddress)}
            </span>
          </div>

          {!isAuthenticated ? (
            <button
              onClick={handleAuthenticate}
              disabled={isAuthenticating}
              className="px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAuthenticating ? 'Authenticating...' : 'Sign In'}
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-500"></div>
              <span className="text-sm font-medium text-green-400">Authenticated</span>
            </div>
          )}

          <button
            onClick={handleDisconnect}
            className="px-4 py-2 bg-gray-800 text-white font-medium rounded-lg hover:bg-gray-700 transition-colors"
          >
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}