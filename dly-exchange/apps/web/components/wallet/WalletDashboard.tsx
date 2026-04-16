'use client';

import { useState, useEffect } from 'react';
import { useWeb3 } from '@/contexts/Web3Context';
import { toast } from 'react-hot-toast';

export function WalletDashboard() {
  const {
    isConnected,
    isAuthenticated,
    walletAddress,
    getTokenBalance,
    transferTokens,
    stakeTokens,
    unstakeTokens,
    claimRewards,
    createEscrow,
    releaseEscrow,
    cancelEscrow,
  } = useWeb3();

  const [balance, setBalance] = useState<string>('0');
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [transferAmount, setTransferAmount] = useState('');
  const [transferRecipient, setTransferRecipient] = useState('');
  const [isTransferring, setIsTransferring] = useState(false);
  const [stakeAmount, setStakeAmount] = useState('');
  const [isStaking, setIsStaking] = useState(false);
  const [unstakePositionId, setUnstakePositionId] = useState('');
  const [isUnstaking, setIsUnstaking] = useState(false);
  const [claimPositionId, setClaimPositionId] = useState('');
  const [isClaiming, setIsClaiming] = useState(false);
  const [escrowAmount, setEscrowAmount] = useState('');
  const [escrowRecipient, setEscrowRecipient] = useState('');
  const [escrowUnlockTime, setEscrowUnlockTime] = useState('');
  const [escrowDescription, setEscrowDescription] = useState('');
  const [isCreatingEscrow, setIsCreatingEscrow] = useState(false);

  const loadBalance = async () => {
    if (!isAuthenticated) return;

    setLoadingBalance(true);
    try {
      const balance = await getTokenBalance('DLY');
      setBalance(balance);
    } catch (error) {
      console.error('Failed to load balance:', error);
    } finally {
      setLoadingBalance(false);
    }
  };

  const handleTransfer = async () => {
    if (!transferAmount || !transferRecipient) {
      toast.error('Please enter amount and recipient address');
      return;
    }

    setIsTransferring(true);
    try {
      const txHash = await transferTokens(transferRecipient, transferAmount);
      toast.success(`Transfer submitted: ${txHash.slice(0, 10)}...`);
      setTransferAmount('');
      setTransferRecipient('');
      await loadBalance();
    } catch (error) {
      console.error('Transfer failed:', error);
    } finally {
      setIsTransferring(false);
    }
  };

  const handleStake = async () => {
    if (!stakeAmount) {
      toast.error('Please enter stake amount');
      return;
    }

    setIsStaking(true);
    try {
      const txHash = await stakeTokens('default-pool', stakeAmount);
      toast.success(`Staking submitted: ${txHash.slice(0, 10)}...`);
      setStakeAmount('');
      await loadBalance();
    } catch (error) {
      console.error('Staking failed:', error);
    } finally {
      setIsStaking(false);
    }
  };

  const handleUnstake = async () => {
    if (!unstakePositionId) {
      toast.error('Please enter position ID');
      return;
    }

    setIsUnstaking(true);
    try {
      const txHash = await unstakeTokens(unstakePositionId);
      toast.success(`Unstaking submitted: ${txHash.slice(0, 10)}...`);
      setUnstakePositionId('');
    } catch (error) {
      console.error('Unstaking failed:', error);
    } finally {
      setIsUnstaking(false);
    }
  };

  const handleClaimRewards = async () => {
    if (!claimPositionId) {
      toast.error('Please enter position ID');
      return;
    }

    setIsClaiming(true);
    try {
      const txHash = await claimRewards(claimPositionId);
      toast.success(`Rewards claim submitted: ${txHash.slice(0, 10)}...`);
      setClaimPositionId('');
    } catch (error) {
      console.error('Claim rewards failed:', error);
    } finally {
      setIsClaiming(false);
    }
  };

  const handleCreateEscrow = async () => {
    if (!escrowAmount || !escrowRecipient || !escrowUnlockTime) {
      toast.error('Please fill all required fields');
      return;
    }

    const unlockTime = Math.floor(new Date(escrowUnlockTime).getTime() / 1000);
    if (unlockTime <= Date.now() / 1000) {
      toast.error('Unlock time must be in the future');
      return;
    }

    setIsCreatingEscrow(true);
    try {
      const txHash = await createEscrow(
        escrowRecipient,
        escrowAmount,
        unlockTime,
        escrowDescription
      );
      toast.success(`Escrow created: ${txHash.slice(0, 10)}...`);
      setEscrowAmount('');
      setEscrowRecipient('');
      setEscrowUnlockTime('');
      setEscrowDescription('');
      await loadBalance();
    } catch (error) {
      console.error('Create escrow failed:', error);
    } finally {
      setIsCreatingEscrow(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      loadBalance();
    }
  }, [isAuthenticated]);

  if (!isConnected) {
    return (
      <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
        <h2 className="text-xl font-bold mb-4">Wallet Dashboard</h2>
        <p className="text-gray-400">Please connect your wallet to view your dashboard</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
      <h2 className="text-xl font-bold mb-6">Wallet Dashboard</h2>

      {/* Balance Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Token Balance</h3>
          <button
            onClick={loadBalance}
            disabled={loadingBalance}
            className="px-3 py-1 bg-gray-800 rounded text-sm hover:bg-gray-700 transition-colors disabled:opacity-50"
          >
            {loadingBalance ? 'Loading...' : 'Refresh'}
          </button>
        </div>
        <div className="bg-black rounded-lg p-4 border border-gold">
          <div className="text-3xl font-bold text-gold mb-2">
            {loadingBalance ? 'Loading...' : `${parseFloat(balance).toFixed(4)} DLY`}
          </div>
          <div className="text-sm text-gray-400">
            Wallet: {walletAddress && `${walletAddress.slice(0, 10)}...${walletAddress.slice(-8)}`}
          </div>
        </div>
      </div>

      {/* Transfer Section */}
      <div className="mb-8">
        <h3 className="text-lg font-semibold mb-4">Transfer Tokens</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Recipient Address
            </label>
            <input
              type="text"
              value={transferRecipient}
              onChange={(e) => setTransferRecipient(e.target.value)}
              placeholder="0x..."
              className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-gold"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Amount
            </label>
            <input
              type="number"
              value={transferAmount}
              onChange={(e) => setTransferAmount(e.target.value)}
              placeholder="0.0"
              step="0.0001"
              min="0"
              className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-gold"
            />
          </div>
          <button
            onClick={handleTransfer}
            disabled={isTransferring || !isAuthenticated}
            className="w-full px-4 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isTransferring ? 'Processing...' : 'Transfer Tokens'}
          </button>
        </div>
      </div>

      {/* Staking Section */}
      <div className="mb-8">
        <h3 className="text-lg font-semibold mb-4">Staking</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Stake Amount
            </label>
            <input
              type="number"
              value={stakeAmount}
              onChange={(e) => setStakeAmount(e.target.value)}
              placeholder="0.0"
              step="0.0001"
              min="0"
              className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-gold"
            />
          </div>
          <button
            onClick={handleStake}
            disabled={isStaking || !isAuthenticated}
            className="w-full px-4 py-3 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isStaking ? 'Processing...' : 'Stake Tokens'}
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Position ID to Unstake
            </label>
            <input
              type="text"
              value={unstakePositionId}
              onChange={(e) => setUnstakePositionId(e.target.value)}
              placeholder="Enter position ID"
              className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-gold"
            />
          </div>
          <button
            onClick={handleUnstake}
            disabled={isUnstaking || !isAuthenticated}
            className="w-full px-4 py-3 bg-yellow-600 text-white font-medium rounded-lg hover:bg-yellow-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isUnstaking ? 'Processing...' : 'Unstake Tokens'}
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Position ID to Claim Rewards
            </label>
            <input
              type="text"
              value={claimPositionId}
              onChange={(e) => setClaimPositionId(e.target.value)}
              placeholder="Enter position ID"
              className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-gold"
            />
          </div>
          <button
            onClick={handleClaimRewards}
            disabled={isClaiming || !isAuthenticated}
            className="w-full px-4 py-3 bg-purple-600 text-white font-medium rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isClaiming ? 'Processing...' : 'Claim Rewards'}
          </button>
        </div>
      </div>

      {/* Escrow Section */}
      <div>
        <h3 className="text-lg font-semibold mb-4">Create Escrow</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Recipient Address
            </label>
            <input
              type="text"
              value={escrowRecipient}
              onChange={(e) => setEscrowRecipient(e.target.value)}
              placeholder="0x..."
              className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-gold"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Amount
            </label>
            <input
              type="number"
              value={escrowAmount}
              onChange={(e) => setEscrowAmount(e.target.value)}
              placeholder="0.0"
              step="0.0001"
              min="0"
              className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-gold"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Unlock Date & Time
            </label>
            <input
              type="datetime-local"
              value={escrowUnlockTime}
              onChange={(e) => setEscrowUnlockTime(e.target.value)}
              className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-gold"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Description (Optional)
            </label>
            <textarea
              value={escrowDescription}
              onChange={(e) => setEscrowDescription(e.target.value)}
              placeholder="Describe the purpose of this escrow"
              rows={3}
              className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-gold resize-none"
            />
          </div>
          <button
            onClick={handleCreateEscrow}
            disabled={isCreatingEscrow || !isAuthenticated}
            className="w-full px-4 py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isCreatingEscrow ? 'Processing...' : 'Create Escrow'}
          </button>
        </div>
      </div>
    </div>
  );
}