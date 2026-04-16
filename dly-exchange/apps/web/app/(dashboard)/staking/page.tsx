'use client';

import { useState } from 'react';

interface StakingPool {
  id: string;
  name: string;
  apy: number;
  tvl: number;
  lockPeriod: number;
  minStake: number;
  maxStake: number;
  yourStake: number;
  rewards: number;
}

interface StakingHistory {
  id: string;
  type: 'stake' | 'unstake' | 'claim';
  amount: number;
  timestamp: string;
  txHash: string;
}

export default function StakingPage() {
  const [activeTab, setActiveTab] = useState<'stake' | 'unstake'>('stake');
  const [stakeAmount, setStakeAmount] = useState('');
  const [selectedPool, setSelectedPool] = useState<string>('1');

  // Mock staking pools
  const stakingPools: StakingPool[] = [
    { id: '1', name: 'Flexible Pool', apy: 12.5, tvl: 1250000, lockPeriod: 0, minStake: 100, maxStake: 1000000, yourStake: 1250.42, rewards: 156.30 },
    { id: '2', name: '30-Day Lock', apy: 18.2, tvl: 850000, lockPeriod: 30, minStake: 500, maxStake: 500000, yourStake: 0, rewards: 0 },
    { id: '3', name: '90-Day Lock', apy: 24.8, tvl: 620000, lockPeriod: 90, minStake: 1000, maxStake: 250000, yourStake: 0, rewards: 0 },
    { id: '4', name: '180-Day Lock', apy: 32.5, tvl: 450000, lockPeriod: 180, minStake: 2000, maxStake: 100000, yourStake: 0, rewards: 0 },
  ];

  // Mock staking history
  const stakingHistory: StakingHistory[] = [
    { id: '1', type: 'stake', amount: 1000, timestamp: '2024-02-20 12:30:15', txHash: '0x1234...5678' },
    { id: '2', type: 'claim', amount: 12.5, timestamp: '2024-02-19 11:25:42', txHash: '0x2345...6789' },
    { id: '3', type: 'stake', amount: 250.42, timestamp: '2024-02-18 14:20:18', txHash: '0x3456...7890' },
    { id: '4', type: 'claim', amount: 8.75, timestamp: '2024-02-17 09:15:33', txHash: '0x4567...8901' },
    { id: '5', type: 'unstake', amount: 500, timestamp: '2024-02-16 16:45:22', txHash: '0x5678...9012' },
  ];

  const selectedPoolData = stakingPools.find(pool => pool.id === selectedPool);
  const totalStaked = stakingPools.reduce((sum, pool) => sum + pool.yourStake, 0);
  const totalRewards = stakingPools.reduce((sum, pool) => sum + pool.rewards, 0);

  const handleStake = () => {
    // TODO: Implement stake logic
    console.log('Stake', stakeAmount, 'in pool', selectedPool);
    setStakeAmount('');
  };

  const handleUnstake = () => {
    // TODO: Implement unstake logic
    console.log('Unstake', stakeAmount, 'from pool', selectedPool);
    setStakeAmount('');
  };

  const handleClaimAll = () => {
    // TODO: Implement claim all logic
    console.log('Claim all rewards');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Staking</h1>
        <p className="text-gray-400">Earn rewards by staking your DLY tokens</p>
      </div>

      {/* Staking Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="text-gray-400 text-sm">Total Staked</div>
          <div className="text-3xl font-bold mt-2">{totalStaked.toLocaleString()} DLY</div>
          <div className="text-gold mt-1">≈ ${(totalStaked * 0.8542).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="text-gray-400 text-sm">Total Rewards</div>
          <div className="text-3xl font-bold mt-2">{totalRewards.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} DLY</div>
          <div className="text-green-400 mt-1">+12.5% APY average</div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="text-gray-400 text-sm">Available to Stake</div>
          <div className="text-3xl font-bold mt-2">1,250.42 DLY</div>
          <div className="text-gray-400 mt-1">Wallet balance</div>
        </div>
      </div>

      {/* Staking Pools */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <h2 className="text-xl font-semibold mb-6">Staking Pools</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {stakingPools.map((pool) => (
            <div
              key={pool.id}
              className={`p-4 rounded-lg border cursor-pointer transition-colors ${
                selectedPool === pool.id
                  ? 'bg-gold/20 border-gold'
                  : 'bg-gray-800 border-gray-700 hover:bg-gray-700'
              }`}
              onClick={() => setSelectedPool(pool.id)}
            >
              <div className="flex justify-between items-start mb-3">
                <div>
                  <div className="font-semibold">{pool.name}</div>
                  <div className="text-sm text-gray-400">
                    {pool.lockPeriod === 0 ? 'Flexible' : `${pool.lockPeriod}-day lock`}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-gold">{pool.apy}%</div>
                  <div className="text-sm text-gray-400">APY</div>
                </div>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">TVL:</span>
                  <span>${pool.tvl.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Your Stake:</span>
                  <span>{pool.yourStake.toLocaleString()} DLY</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Rewards:</span>
                  <span className="text-green-400">{pool.rewards.toFixed(2)} DLY</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Stake/Unstake Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Stake/Unstake Card */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="flex space-x-2 mb-6">
            <button
              className={`flex-1 py-2 text-sm rounded ${activeTab === 'stake' ? 'bg-gold text-black' : 'bg-gray-800 text-gray-400'}`}
              onClick={() => setActiveTab('stake')}
            >
              Stake
            </button>
            <button
              className={`flex-1 py-2 text-sm rounded ${activeTab === 'unstake' ? 'bg-gold text-black' : 'bg-gray-800 text-gray-400'}`}
              onClick={() => setActiveTab('unstake')}
            >
              Unstake
            </button>
          </div>

          {selectedPoolData && (
            <>
              <div className="mb-6 p-4 bg-gray-800/50 rounded-lg">
                <div className="flex justify-between items-center mb-2">
                  <div className="font-medium">{selectedPoolData.name}</div>
                  <div className="text-gold font-bold">{selectedPoolData.apy}% APY</div>
                </div>
                <div className="text-sm text-gray-400">
                  {selectedPoolData.lockPeriod === 0 ? 'Flexible staking' : `${selectedPoolData.lockPeriod}-day lock period`}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-2">
                    Amount (DLY)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step="0.0001"
                      min="0"
                      max={activeTab === 'stake' ? 1250.42 : selectedPoolData.yourStake}
                      value={stakeAmount}
                      onChange={(e) => setStakeAmount(e.target.value)}
                      className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-gold"
                      placeholder="0.00"
                    />
                    <div className="absolute right-2 top-2 text-gray-400">DLY</div>
                  </div>
                  <div className="flex justify-between text-xs text-gray-400 mt-2">
                    <span>Available: {activeTab === 'stake' ? '1,250.42' : selectedPoolData.yourStake.toLocaleString()} DLY</span>
                    <button
                      className="text-gold hover:text-gold/80"
                      onClick={() => setStakeAmount(activeTab === 'stake' ? '1250.42' : selectedPoolData.yourStake.toString())}
                    >
                      Max
                    </button>
                  </div>
                </div>

                <div className="text-sm text-gray-400">
                  <div className="flex justify-between mb-1">
                    <span>Estimated {activeTab === 'stake' ? 'Annual' : 'Immediate'} Rewards</span>
                    <span className="text-green-400">
                      {activeTab === 'stake'
                        ? `${(parseFloat(stakeAmount || '0') * (selectedPoolData.apy / 100)).toFixed(2)} DLY`
                        : `${selectedPoolData.rewards.toFixed(2)} DLY`}
                    </span>
                  </div>
                  {activeTab === 'stake' && selectedPoolData.lockPeriod > 0 && (
                    <div className="flex justify-between">
                      <span>Lock Period</span>
                      <span>{selectedPoolData.lockPeriod} days</span>
                    </div>
                  )}
                </div>

                <button
                  onClick={activeTab === 'stake' ? handleStake : handleUnstake}
                  className={`w-full py-3 rounded-lg font-semibold ${
                    activeTab === 'stake' ? 'bg-gold hover:bg-gold/90 text-black' : 'bg-red-500 hover:bg-red-600 text-white'
                  } transition-colors`}
                >
                  {activeTab === 'stake' ? 'Stake DLY' : 'Unstake DLY'}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Rewards & History */}
        <div className="space-y-6">
          {/* Claim Rewards */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-4">Claim Rewards</h3>
            <div className="space-y-4">
              <div className="p-4 bg-gray-800/50 rounded-lg">
                <div className="text-2xl font-bold text-gold mb-1">{totalRewards.toFixed(2)} DLY</div>
                <div className="text-sm text-gray-400">Total claimable rewards</div>
              </div>
              <button
                onClick={handleClaimAll}
                className="w-full py-3 bg-green-500 hover:bg-green-600 rounded-lg font-semibold transition-colors"
                disabled={totalRewards === 0}
              >
                Claim All Rewards
              </button>
            </div>
          </div>

          {/* Staking History */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
            <h3 className="text-lg font-semibold mb-4">Staking History</h3>
            <div className="space-y-3 max-h-64 overflow-y-auto">
              {stakingHistory.map((item) => (
                <div key={item.id} className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                  <div>
                    <div className={`font-medium ${
                      item.type === 'stake' ? 'text-green-400' :
                      item.type === 'unstake' ? 'text-red-400' :
                      'text-yellow-400'
                    }`}>
                      {item.type.charAt(0).toUpperCase() + item.type.slice(1)}
                    </div>
                    <div className="text-sm text-gray-400">{item.timestamp}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-medium">{item.amount.toLocaleString()} DLY</div>
                    <div className="text-xs text-gray-400 truncate max-w-[120px]">{item.txHash}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}