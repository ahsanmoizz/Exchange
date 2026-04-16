'use client';

import { usePriceOracle } from '@/hooks/usePriceOracle';

export function PriceTicker() {
  const { prices, isLoading } = usePriceOracle();

  const pairs = [
    { pair: 'DLY/USDT', price: prices?.DLY_USDT || 0 },
    { pair: 'DLY/BTC', price: prices?.DLY_BTC || 0 },
    { pair: 'DLY/ETH', price: prices?.DLY_ETH || 0 },
    { pair: 'DLY/BNB', price: prices?.DLY_BNB || 0 },
  ];

  if (isLoading) {
    return (
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
        <div className="animate-pulse flex space-x-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex-1 space-y-2">
              <div className="h-4 bg-gray-800 rounded"></div>
              <div className="h-6 bg-gray-800 rounded"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {pairs.map(({ pair, price }) => (
          <div key={pair} className="text-center">
            <div className="text-gray-400 text-sm mb-1">{pair}</div>
            <div className="text-2xl font-bold text-gold">
              ${price.toFixed(4)}
            </div>
            <div className="text-xs text-green-400 mt-1">
              +{(Math.random() * 2).toFixed(2)}%
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}