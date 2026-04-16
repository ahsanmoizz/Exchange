'use client';

import { useState } from 'react';

interface OrderBookEntry {
  price: number;
  amount: number;
  total: number;
}

export function OrderBook() {
  const [selectedSide, setSelectedSide] = useState<'buy' | 'sell'>('buy');

  // Mock data - TODO: Replace with real data
  const buyOrders: OrderBookEntry[] = [
    { price: 0.8545, amount: 1250.42, total: 1068.24 },
    { price: 0.8540, amount: 892.15, total: 761.89 },
    { price: 0.8535, amount: 1567.89, total: 1337.89 },
    { price: 0.8530, amount: 743.21, total: 633.89 },
    { price: 0.8525, amount: 2345.67, total: 1998.76 },
  ];

  const sellOrders: OrderBookEntry[] = [
    { price: 0.8550, amount: 987.65, total: 844.89 },
    { price: 0.8555, amount: 1234.56, total: 1056.78 },
    { price: 0.8560, amount: 876.54, total: 750.89 },
    { price: 0.8565, amount: 654.32, total: 560.78 },
    { price: 0.8570, amount: 432.10, total: 370.45 },
  ];

  const spread = sellOrders[0]?.price - buyOrders[0]?.price || 0;

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold">Order Book</h3>
        <div className="flex space-x-2">
          <button
            className={`px-3 py-1 text-sm rounded ${selectedSide === 'buy' ? 'bg-green-500/20 text-green-400' : 'bg-gray-800 text-gray-400'}`}
            onClick={() => setSelectedSide('buy')}
          >
            Buy
          </button>
          <button
            className={`px-3 py-1 text-sm rounded ${selectedSide === 'sell' ? 'bg-red-500/20 text-red-400' : 'bg-gray-800 text-gray-400'}`}
            onClick={() => setSelectedSide('sell')}
          >
            Sell
          </button>
        </div>
      </div>

      {/* Spread */}
      <div className="text-center mb-4 p-2 bg-gray-800/50 rounded">
        <div className="text-sm text-gray-400">Spread</div>
        <div className="text-lg font-bold text-gold">{spread.toFixed(4)}</div>
      </div>

      {/* Order Book Table */}
      <div className="space-y-1">
        <div className="grid grid-cols-3 text-xs text-gray-500 pb-2 border-b border-gray-800">
          <div>Price (USDT)</div>
          <div className="text-right">Amount (DLY)</div>
          <div className="text-right">Total (USDT)</div>
        </div>

        {/* Sell Orders (Red) */}
        {selectedSide === 'sell' && sellOrders.map((order, index) => (
          <div
            key={index}
            className="grid grid-cols-3 text-sm py-1 hover:bg-red-500/10 cursor-pointer"
            style={{
              background: `linear-gradient(90deg, transparent ${100 - (index + 1) * 15}%, rgba(239, 68, 68, 0.1) ${100 - (index + 1) * 15}%)`
            }}
          >
            <div className="text-red-400">{order.price.toFixed(4)}</div>
            <div className="text-right">{order.amount.toFixed(2)}</div>
            <div className="text-right">{order.total.toFixed(2)}</div>
          </div>
        ))}

        {/* Buy Orders (Green) */}
        {selectedSide === 'buy' && buyOrders.map((order, index) => (
          <div
            key={index}
            className="grid grid-cols-3 text-sm py-1 hover:bg-green-500/10 cursor-pointer"
            style={{
              background: `linear-gradient(90deg, rgba(34, 197, 94, 0.1) ${(index + 1) * 15}%, transparent ${(index + 1) * 15}%)`
            }}
          >
            <div className="text-green-400">{order.price.toFixed(4)}</div>
            <div className="text-right">{order.amount.toFixed(2)}</div>
            <div className="text-right">{order.total.toFixed(2)}</div>
          </div>
        ))}
      </div>

      {/* Market Depth */}
      <div className="mt-4 pt-4 border-t border-gray-800">
        <div className="text-xs text-gray-400 mb-2">Market Depth</div>
        <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-green-500"
            style={{ width: '60%' }}
          />
          <div
            className="h-full bg-red-500 -mt-2"
            style={{ width: '40%', marginLeft: '60%' }}
          />
        </div>
        <div className="flex justify-between text-xs text-gray-400 mt-1">
          <span>Bids: 60%</span>
          <span>Asks: 40%</span>
        </div>
      </div>
    </div>
  );
}