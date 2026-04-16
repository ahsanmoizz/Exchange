'use client';

import { useExchangeStore } from '@/store/useExchangeStore';

const tradingPairs = [
  { symbol: 'DLY/USDT', price: 0.8542, change: '+2.45%', volume: '2.4M' },
  { symbol: 'DLY/BTC', price: 0.000025, change: '+1.23%', volume: '1.2M' },
  { symbol: 'DLY/ETH', price: 0.00042, change: '-0.56%', volume: '890K' },
  { symbol: 'DLY/BNB', price: 0.0032, change: '+3.12%', volume: '540K' },
];

export function PairSelector() {
  const { selectedPair, setSelectedPair } = useExchangeStore();

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <h3 className="text-lg font-semibold mb-4">Markets</h3>

      <div className="space-y-2">
        {tradingPairs.map((pair) => (
          <div
            key={pair.symbol}
            className={`p-3 rounded-lg cursor-pointer transition-colors ${
              selectedPair === pair.symbol
                ? 'bg-gold/20 border border-gold'
                : 'bg-gray-800 hover:bg-gray-700'
            }`}
            onClick={() => setSelectedPair(pair.symbol)}
          >
            <div className="flex justify-between items-center">
              <div>
                <div className="font-medium">{pair.symbol}</div>
                <div className="text-sm text-gray-400">${pair.price.toLocaleString()}</div>
              </div>
              <div className="text-right">
                <div className={`text-sm ${pair.change.startsWith('+') ? 'text-green-400' : 'text-red-400'}`}>
                  {pair.change}
                </div>
                <div className="text-xs text-gray-400">Vol: {pair.volume}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Favorites */}
      <div className="mt-6">
        <h4 className="text-sm font-medium text-gray-400 mb-2">Favorites</h4>
        <div className="flex flex-wrap gap-2">
          {['DLY/USDT', 'DLY/BTC'].map((fav) => (
            <button
              key={fav}
              className="px-3 py-1 text-sm bg-gray-800 rounded-lg hover:bg-gray-700"
              onClick={() => setSelectedPair(fav)}
            >
              {fav}
            </button>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="mt-4">
        <input
          type="text"
          placeholder="Search markets..."
          className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2 px-3 text-white text-sm focus:outline-none focus:border-gold"
        />
      </div>
    </div>
  );
}