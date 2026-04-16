'use client';

import { WalletDashboard } from '@/components/wallet/WalletDashboard';
import { useWebSocket } from '@/components/websocket/WebSocketProvider';
import { useEffect, useState } from 'react';

interface StakingPool {
  id: string;
  name: string;
  apy: number;
  totalStaked: string;
  lockPeriod: number;
  minStake: string;
  maxStake: string;
}

interface StakingPosition {
  id: string;
  poolId: string;
  amount: string;
  stakedAt: number;
  unlockAt: number;
  rewards: string;
  status: 'active' | 'unlocking' | 'withdrawn';
}

export default function StakingPage() {
  const { on, off } = useWebSocket();
  const [pools, setPools] = useState<StakingPool[]>([
    {
      id: 'default-pool',
      name: 'Standard Pool',
      apy: 12.5,
      totalStaked: '1,250,000',
      lockPeriod: 30,
      minStake: '100',
      maxStake: '1000000',
    },
    {
      id: 'premium-pool',
      name: 'Premium Pool',
      apy: 18.2,
      totalStaked: '850,000',
      lockPeriod: 90,
      minStake: '1000',
      maxStake: '500000',
    },
    {
      id: 'vip-pool',
      name: 'VIP Pool',
      apy: 24.8,
      totalStaked: '420,000',
      lockPeriod: 180,
      minStake: '5000',
      maxStake: '250000',
    },
  ]);

  const [positions, setPositions] = useState<StakingPosition[]>([
    {
      id: 'pos-001',
      poolId: 'default-pool',
      amount: '5000',
      stakedAt: Date.now() - 15 * 24 * 60 * 60 * 1000,
      unlockAt: Date.now() + 15 * 24 * 60 * 60 * 1000,
      rewards: '25.8',
      status: 'active',
    },
    {
      id: 'pos-002',
      poolId: 'premium-pool',
      amount: '15000',
      stakedAt: Date.now() - 60 * 24 * 60 * 60 * 1000,
      unlockAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
      rewards: '450.2',
      status: 'active',
    },
  ]);

  useEffect(() => {
    const handleBlockchainEvent = (event: any) => {
      if (event.type === 'blockchain_event') {
        const blockchainEvent = event.data;

        // Update positions based on blockchain events
        if (blockchainEvent.type === 'staked') {
          // Add new position
          const newPosition: StakingPosition = {
            id: blockchainEvent.data.positionId || `pos-${Date.now()}`,
            poolId: blockchainEvent.data.poolId || 'default-pool',
            amount: blockchainEvent.data.value,
            stakedAt: blockchainEvent.data.timestamp,
            unlockAt: blockchainEvent.data.timestamp + 30 * 24 * 60 * 60 * 1000, // 30 days
            rewards: '0',
            status: 'active',
          };
          setPositions(prev => [...prev, newPosition]);
        } else if (blockchainEvent.type === 'unstaked') {
          // Update position status
          setPositions(prev =>
            prev.map(pos =>
              pos.id === blockchainEvent.data.positionId
                ? { ...pos, status: 'withdrawn' }
                : pos
            )
          );
        } else if (blockchainEvent.type === 'rewards_claimed') {
          // Update rewards
          setPositions(prev =>
            prev.map(pos =>
              pos.id === blockchainEvent.data.positionId
                ? { ...pos, rewards: '0' }
                : pos
            )
          );
        }
      }
    };

    on('blockchain_event', handleBlockchainEvent);

    return () => {
      off('blockchain_event', handleBlockchainEvent);
    };
  }, [on, off]);

  const totalStaked = positions
    .filter(pos => pos.status === 'active')
    .reduce((sum, pos) => sum + parseFloat(pos.amount), 0);

  const totalRewards = positions.reduce((sum, pos) => sum + parseFloat(pos.rewards), 0);

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Staking Dashboard</h1>
          <p className="text-gray-400">
            Stake your DLY tokens to earn rewards and support the network
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Wallet Dashboard */}
          <div className="lg:col-span-2">
            <WalletDashboard />
          </div>

          {/* Right Column: Stats */}
          <div className="space-y-6">
            <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold mb-4">Staking Overview</h3>
              <div className="space-y-4">
                <div>
                  <div className="text-sm text-gray-400">Total Staked</div>
                  <div className="text-2xl font-bold text-gold">
                    {totalStaked.toLocaleString()} DLY
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-400">Total Rewards</div>
                  <div className="text-2xl font-bold text-green-400">
                    {totalRewards.toFixed(2)} DLY
                  </div>
                </div>
                <div>
                  <div className="text-sm text-gray-400">Active Positions</div>
                  <div className="text-2xl font-bold">
                    {positions.filter(p => p.status === 'active').length}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold mb-4">Available Pools</h3>
              <div className="space-y-4">
                {pools.map(pool => (
                  <div
                    key={pool.id}
                    className="p-4 bg-gray-800 rounded-lg border border-gray-700 hover:border-gold transition-colors"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <div className="font-semibold">{pool.name}</div>
                        <div className="text-sm text-gray-400">
                          Lock: {pool.lockPeriod} days
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-bold text-green-400">
                          {pool.apy}% APY
                        </div>
                        <div className="text-sm text-gray-400">
                          {pool.totalStaked} DLY staked
                        </div>
                      </div>
                    </div>
                    <div className="text-sm text-gray-400 mt-2">
                      Min: {pool.minStake} DLY • Max: {pool.maxStake} DLY
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Active Positions */}
        <div className="mt-8">
          <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
            <h3 className="text-lg font-semibold mb-4">Your Staking Positions</h3>
            {positions.length === 0 ? (
              <p className="text-gray-400 text-center py-8">
                No active staking positions. Start staking to earn rewards!
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-gray-400 border-b border-gray-800">
                      <th className="pb-3">Position ID</th>
                      <th className="pb-3">Pool</th>
                      <th className="pb-3">Amount</th>
                      <th className="pb-3">Staked Date</th>
                      <th className="pb-3">Unlock Date</th>
                      <th className="pb-3">Rewards</th>
                      <th className="pb-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {positions.map(position => (
                      <tr key={position.id} className="border-b border-gray-800/50">
                        <td className="py-4">
                          <div className="font-mono text-sm">{position.id}</div>
                        </td>
                        <td className="py-4">
                          {pools.find(p => p.id === position.poolId)?.name || position.poolId}
                        </td>
                        <td className="py-4">
                          <div className="font-semibold">{position.amount} DLY</div>
                        </td>
                        <td className="py-4">
                          <div className="text-sm">
                            {new Date(position.stakedAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="py-4">
                          <div className="text-sm">
                            {new Date(position.unlockAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="py-4">
                          <div className="font-semibold text-green-400">
                            {position.rewards} DLY
                          </div>
                        </td>
                        <td className="py-4">
                          <div
                            className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                              position.status === 'active'
                                ? 'bg-green-500/20 text-green-400'
                                : position.status === 'unlocking'
                                ? 'bg-yellow-500/20 text-yellow-400'
                                : 'bg-gray-500/20 text-gray-400'
                            }`}
                          >
                            {position.status.charAt(0).toUpperCase() + position.status.slice(1)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Info Section */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
            <h4 className="font-semibold mb-3">How Staking Works</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>• Stake DLY tokens to earn rewards</li>
              <li>• Choose from different pools with varying APY</li>
              <li>• Rewards are calculated and distributed daily</li>
              <li>• Unstaking requires the lock period to complete</li>
            </ul>
          </div>
          <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
            <h4 className="font-semibold mb-3">Rewards Calculation</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>• APY is Annual Percentage Yield</li>
              <li>• Rewards compound automatically</li>
              <li>• No minimum staking duration</li>
              <li>• Early unstaking may incur penalties</li>
            </ul>
          </div>
          <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
            <h4 className="font-semibold mb-3">Security & Safety</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>• Smart contracts are audited</li>
              <li>• Funds are never locked permanently</li>
              <li>• Real-time blockchain monitoring</li>
              <li>• Multi-signature security measures</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}