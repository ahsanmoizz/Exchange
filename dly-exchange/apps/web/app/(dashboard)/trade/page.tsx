'use client';

import { useState } from 'react';
import { OrderBook } from '@/components/trading/OrderBook';
import { PriceChart } from '@/components/trading/PriceChart';
import { TradeForm } from '@/components/trading/TradeForm';
import { PairSelector } from '@/components/trading/PairSelector';
import { TradeHistory } from '@/components/trading/TradeHistory';
import { OpenOrders } from '@/components/trading/OpenOrders';

export default function TradePage() {
  const [activeTab, setActiveTab] = useState<'orders' | 'history'>('orders');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Trade DLY</h1>
          <p className="text-gray-400">Real-time trading with instant execution</p>
        </div>
        <PairSelector />
      </div>

      {/* Main Trading Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Order Book */}
        <div className="lg:col-span-1">
          <OrderBook />
        </div>

        {/* Center Column: Chart and Trade Form */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <PriceChart />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-4 text-green-400">Buy DLY</h3>
              <TradeForm side="buy" />
            </div>
            <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
              <h3 className="text-lg font-semibold mb-4 text-red-400">Sell DLY</h3>
              <TradeForm side="sell" />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Section: Orders & History */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl">
        <div className="border-b border-gray-800">
          <div className="flex">
            <button
              className={`px-6 py-3 font-medium ${activeTab === 'orders' ? 'text-gold border-b-2 border-gold' : 'text-gray-400'}`}
              onClick={() => setActiveTab('orders')}
            >
              Open Orders
            </button>
            <button
              className={`px-6 py-3 font-medium ${activeTab === 'history' ? 'text-gold border-b-2 border-gold' : 'text-gray-400'}`}
              onClick={() => setActiveTab('history')}
            >
              Trade History
            </button>
          </div>
        </div>
        <div className="p-4">
          {activeTab === 'orders' ? <OpenOrders /> : <TradeHistory />}
        </div>
      </div>
    </div>
  );
}