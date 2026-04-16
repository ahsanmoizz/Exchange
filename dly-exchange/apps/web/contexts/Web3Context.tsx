'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useAccount, useConnect, useDisconnect, useSignMessage } from 'wagmi';
import { toast } from 'react-hot-toast';
import { apiClient } from '@/lib/api-client';

interface Web3ContextType {
  isConnected: boolean;
  walletAddress: string | undefined;
  isConnecting: boolean;
  isAuthenticated: boolean;
  nonce: string | null;
  connectWallet: () => Promise<void>;
  disconnectWallet: () => void;
  signMessage: (message: string) => Promise<string | null>;
  authenticateWallet: () => Promise<boolean>;
  getTokenBalance: (currency: string) => Promise<string>;
  stakeTokens: (poolId: string, amount: string) => Promise<string>;
  unstakeTokens: (positionId: string) => Promise<string>;
  claimRewards: (positionId: string) => Promise<string>;
  transferTokens: (recipientAddress: string, amount: string) => Promise<string>;
  createEscrow: (recipientAddress: string, amount: string, unlockTime: number, description?: string) => Promise<string>;
  releaseEscrow: (escrowId: string) => Promise<string>;
  cancelEscrow: (escrowId: string) => Promise<string>;
}

const Web3Context = createContext<Web3ContextType | undefined>(undefined);

export function useWeb3() {
  const context = useContext(Web3Context);
  if (!context) {
    throw new Error('useWeb3 must be used within Web3Provider');
  }
  return context;
}

interface Web3ProviderProps {
  children: ReactNode;
}

export function Web3Provider({ children }: Web3ProviderProps) {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending: isConnecting } = useConnect();
  const { disconnect } = useDisconnect();
  const { signMessageAsync } = useSignMessage();

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [nonce, setNonce] = useState<string | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);

  // Generate nonce for wallet authentication
  const generateNonce = async (walletAddress: string): Promise<string> => {
    try {
      const response = await apiClient.post('/web3/nonce', { walletAddress });
      return response.data.nonce;
    } catch (error: any) {
      console.error('Failed to generate nonce:', error);
      toast.error(error.response?.data?.error || 'Failed to generate nonce');
      throw error;
    }
  };

  // Verify wallet signature
  const verifySignature = async (walletAddress: string, signature: string, nonce: string): Promise<boolean> => {
    try {
      const response = await apiClient.post('/web3/verify', {
        walletAddress,
        signature,
        nonce,
      });
      return response.data.valid;
    } catch (error: any) {
      console.error('Signature verification failed:', error);
      toast.error(error.response?.data?.error || 'Signature verification failed');
      return false;
    }
  };

  // Connect wallet
  const connectWallet = async () => {
    try {
      if (connectors[0]) {
        await connect({ connector: connectors[0] });
        toast.success('Wallet connected successfully');
      } else {
        toast.error('No wallet connector available');
      }
    } catch (error: any) {
      console.error('Failed to connect wallet:', error);
      toast.error(error.message || 'Failed to connect wallet');
    }
  };

  // Disconnect wallet
  const disconnectWallet = () => {
    disconnect();
    setIsAuthenticated(false);
    setNonce(null);
    setAuthToken(null);
    toast.success('Wallet disconnected');
  };

  // Sign message
  const signMessage = async (message: string): Promise<string | null> => {
    try {
      const signature = await signMessageAsync({ message });
      return signature;
    } catch (error: any) {
      console.error('Failed to sign message:', error);
      toast.error(error.message || 'Failed to sign message');
      return null;
    }
  };

  // Authenticate wallet with backend
  const authenticateWallet = async (): Promise<boolean> => {
    if (!address) {
      toast.error('No wallet address available');
      return false;
    }

    try {
      // Step 1: Get nonce from backend
      const nonce = await generateNonce(address);
      setNonce(nonce);

      // Step 2: Sign the nonce
      const signature = await signMessage(`Sign this message to authenticate with DLY Exchange. Nonce: ${nonce}`);
      if (!signature) {
        return false;
      }

      // Step 3: Verify signature with backend
      const isValid = await verifySignature(address, signature, nonce);
      if (isValid) {
        setIsAuthenticated(true);
        toast.success('Wallet authenticated successfully');
        return true;
      } else {
        toast.error('Wallet authentication failed');
        return false;
      }
    } catch (error: any) {
      console.error('Wallet authentication error:', error);
      toast.error(error.message || 'Wallet authentication failed');
      return false;
    }
  };

  // Get token balance
  const getTokenBalance = async (currency: string): Promise<string> => {
    try {
      const response = await apiClient.get('/web3/balance', {
        params: { currency },
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      return response.data.balance;
    } catch (error: any) {
      console.error('Failed to get token balance:', error);
      toast.error(error.response?.data?.error || 'Failed to get token balance');
      throw error;
    }
  };

  // Stake tokens
  const stakeTokens = async (poolId: string, amount: string): Promise<string> => {
    try {
      const response = await apiClient.post(
        '/web3/stake',
        { poolId, amount },
        { headers: authToken ? { Authorization: `Bearer ${authToken}` } : {} }
      );
      toast.success('Staking transaction submitted');
      return response.data.transactionHash;
    } catch (error: any) {
      console.error('Failed to stake tokens:', error);
      toast.error(error.response?.data?.error || 'Failed to stake tokens');
      throw error;
    }
  };

  // Unstake tokens
  const unstakeTokens = async (positionId: string): Promise<string> => {
    try {
      const response = await apiClient.post(
        '/web3/unstake',
        { positionId },
        { headers: authToken ? { Authorization: `Bearer ${authToken}` } : {} }
      );
      toast.success('Unstaking transaction submitted');
      return response.data.transactionHash;
    } catch (error: any) {
      console.error('Failed to unstake tokens:', error);
      toast.error(error.response?.data?.error || 'Failed to unstake tokens');
      throw error;
    }
  };

  // Claim rewards
  const claimRewards = async (positionId: string): Promise<string> => {
    try {
      const response = await apiClient.post(
        '/web3/rewards/claim',
        { positionId },
        { headers: authToken ? { Authorization: `Bearer ${authToken}` } : {} }
      );
      toast.success('Rewards claim transaction submitted');
      return response.data.transactionHash;
    } catch (error: any) {
      console.error('Failed to claim rewards:', error);
      toast.error(error.response?.data?.error || 'Failed to claim rewards');
      throw error;
    }
  };

  // Transfer tokens
  const transferTokens = async (recipientAddress: string, amount: string): Promise<string> => {
    try {
      const response = await apiClient.post(
        '/web3/transfer',
        { recipientAddress, amount },
        { headers: authToken ? { Authorization: `Bearer ${authToken}` } : {} }
      );
      toast.success('Token transfer submitted');
      return response.data.transactionHash;
    } catch (error: any) {
      console.error('Failed to transfer tokens:', error);
      toast.error(error.response?.data?.error || 'Failed to transfer tokens');
      throw error;
    }
  };

  // Create escrow
  const createEscrow = async (
    recipientAddress: string,
    amount: string,
    unlockTime: number,
    description?: string
  ): Promise<string> => {
    try {
      const response = await apiClient.post(
        '/web3/escrow/create',
        { recipientAddress, amount, unlockTime, description },
        { headers: authToken ? { Authorization: `Bearer ${authToken}` } : {} }
      );
      toast.success('Escrow transaction created');
      return response.data.transactionHash;
    } catch (error: any) {
      console.error('Failed to create escrow:', error);
      toast.error(error.response?.data?.error || 'Failed to create escrow');
      throw error;
    }
  };

  // Release escrow
  const releaseEscrow = async (escrowId: string): Promise<string> => {
    try {
      const response = await apiClient.post(
        '/web3/escrow/release',
        { escrowId },
        { headers: authToken ? { Authorization: `Bearer ${authToken}` } : {} }
      );
      toast.success('Escrow released successfully');
      return response.data.transactionHash;
    } catch (error: any) {
      console.error('Failed to release escrow:', error);
      toast.error(error.response?.data?.error || 'Failed to release escrow');
      throw error;
    }
  };

  // Cancel escrow
  const cancelEscrow = async (escrowId: string): Promise<string> => {
    try {
      const response = await apiClient.post(
        '/web3/escrow/cancel',
        { escrowId },
        { headers: authToken ? { Authorization: `Bearer ${authToken}` } : {} }
      );
      toast.success('Escrow cancelled successfully');
      return response.data.transactionHash;
    } catch (error: any) {
      console.error('Failed to cancel escrow:', error);
      toast.error(error.response?.data?.error || 'Failed to cancel escrow');
      throw error;
    }
  };

  // Auto-authenticate when wallet connects
  useEffect(() => {
    if (isConnected && address && !isAuthenticated) {
      authenticateWallet();
    }
  }, [isConnected, address]);

  const value: Web3ContextType = {
    isConnected,
    walletAddress: address,
    isConnecting,
    isAuthenticated,
    nonce,
    connectWallet,
    disconnectWallet,
    signMessage,
    authenticateWallet,
    getTokenBalance,
    stakeTokens,
    unstakeTokens,
    claimRewards,
    transferTokens,
    createEscrow,
    releaseEscrow,
    cancelEscrow,
  };

  return <Web3Context.Provider value={value}>{children}</Web3Context.Provider>;
}