'use client';

import { useState } from 'react';
import { useExchangeStore } from '@/store/useExchangeStore';

interface OpenOrder {
  id: string;
  pair: string;
  type: 'limit' | 'market';
  side: 'buy' | 'sell';
  price: number;
  amount: number;
  filled: number;
  total: number;
  status: 'open' | 'partial' | 'cancelled';
  createdAt: string;
}

export function OpenOrders() {
  const [selectedTab, setSelectedTab] = useState<'open' | 'history'>('open');
  const { orders } = useExchangeStore();

  // Mock data - TODO: Replace with real data
  const openOrders: OpenOrder[] = [
    { id: '1', pair: 'DLY/USDT', type: 'limit', side: 'buy', price: 0.8520, amount: 100, filled: 0, total: 85.20, status: 'open', createdAt: '12:30:15' },
    { id: '2', pair: 'DLY/USDT', type: 'limit', side: 'sell', price: 0.8560, amount: 50, filled: 0, total: 42.80, status: 'open', createdAt: '12:25:42' },
    { id: '3', pair: 'DLY/USDT', type: 'limit', side: 'buy', price: 0.8515, amount: 75, filled: 25, total: 63.86, status: 'partial', createdAt: '12:20:18' },
    { id: '4', pair: 'DLY/USDT', type: 'market', side: 'sell', price: 0.8542, amount: 30, filled: 30, total: 25.63, status: 'open', createdAt: '12:15:33' },
  ];

  const orderHistory: OpenOrder[] = [
    { id: '5', pair: 'DLY/USDT', type: 'limit', side: 'buy', price: 0.8530, amount: 60, filled: 60, total: 51.18, status: 'open', createdAt: '11:45:22' },
    { id: '6', pair: 'DLY/USDT', type: 'market', side: 'sell', price: 0.8545, amount: 40, filled: 40, total: 34.18, status: 'open', createdAt: '11:30:15' },
    { id: '7', pair: 'DLY/USDT', type: 'limit', side: 'buy', price: 0.8525, amount: 90, filled: 90, total: 76.73, status: 'open', createdAt: '11:15:42' },
    { id: '8', pair: 'DLY/USDT', type: 'limit', side: 'sell', price: 0.8555, amount: 25, filled: 25, total: 21.39, status: 'open', createdAt: '11:00:18' },
  ];

  const handleCancelOrder = (orderId: string) => {
    // TODO: Implement cancel order logic
    console.log('Cancel order:', orderId);
  };

  const displayOrders = selectedTab === 'open' ? openOrders : orderHistory;

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold">Orders</h3>
        <div className="flex space-x-2">
          <button
            className={`px-3 py-1 text-sm rounded ${selectedTab === 'open' ? 'bg-gold text-black' : 'bg-gray-800 text-gray-400'}`}
            onClick={() => setSelectedTab('open')}
          >
            Open Orders
          </button>
          <button
            className={`px-3 py-1 text-sm rounded ${selectedTab === 'history' ? 'bg-gold text-black' : 'bg-gray-800 text-gray-400'}`}
            onClick={() => setSelectedTab('history')}
          >
            Order History
          </button>
        </div>
      </div>

      {/* Table Header */}
      <div className="grid grid-cols-7 text-xs text-gray-500 pb-2 border-b border-gray-800">
        <div>Pair</div>
        <div>Type</div>
        <div>Side</div>
        <div className="text-right">Price</div>
        <div className="text-right">Amount</div>
        <div className="text-right">Filled</div>
        <div className="text-right">Action</div>
      </div>

      {/* Orders List */}
      <div className="space-y-1 max-h-80 overflow-y-auto">
        {displayOrders.map((order) => (
          <div
            key={order.id}
            className="grid grid-cols-7 text-sm py-2 hover:bg-gray-800/50"
          >
            <div className="font-medium">{order.pair}</div>
            <div className={`${order.type === 'limit' ? 'text-blue-400' : 'text-purple-400'}`}>
              {order.type}
            </div>
            <div className={order.side === 'buy' ? 'text-green-400' : 'text-red-400'}>
              {order.side}
            </div>
            <div className="text-right">
              {order.type === 'limit' ? order.price.toFixed(4) : 'Market'}
            </div>
            <div className="text-right">{order.amount.toFixed(2)}</div>
            <div className="text-right">
              <div>{order.filled.toFixed(2)}</div>
              <div className="text-xs text-gray-400">
                ({((order.filled / order.amount) * 100).toFixed(1)}%)
              </div>
            </div>
            <div className="text-right">
              {selectedTab === 'open' && order.status === 'open' && (
                <button
                  onClick={() => handleCancelOrder(order.id)}
                  className="px-2 py-1 text-xs bg-red-500/20 text-red-400 rounded hover:bg-red-500/30"
                >
                  Cancel
                </button>
              )}
              {order.status === 'partial' && (
                <span className="text-yellow-400 text-xs">Partial</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Summary */}
      <div className="mt-4 pt-4 border-t border-gray-800">
        <div className="grid grid-cols-3 gap-4">
          <div>
            <div className="text-xs text-gray-400">Total Open Orders</div>
            <div className="text-lg font-bold">{openOrders.length}</div>
          </div>
          <div>
            <div className="text-xs text-gray-400">Total Value</div>
            <div className="text-lg font-bold">
              ${openOrders.reduce((sum, order) => sum + order.total, 0).toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-xs text-gray-400">Avg Fill Rate</div>
            <div className="text-lg font-bold">
              {((openOrders.reduce((sum, order) => sum + (order.filled / order.amount), 0) / openOrders.length) * 100).toFixed(1)}%
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}