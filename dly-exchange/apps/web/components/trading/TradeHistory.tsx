'use client';

interface Trade {
  id: string;
  time: string;
  price: number;
  amount: number;
  total: number;
  side: 'buy' | 'sell';
}

export function TradeHistory() {
  // Mock data - TODO: Replace with real data
  const trades: Trade[] = [
    { id: '1', time: '12:45:23', price: 0.8545, amount: 125.42, total: 107.24, side: 'buy' },
    { id: '2', time: '12:45:21', price: 0.8543, amount: 89.15, total: 76.19, side: 'sell' },
    { id: '3', time: '12:45:18', price: 0.8546, amount: 156.89, total: 134.12, side: 'buy' },
    { id: '4', time: '12:45:15', price: 0.8542, amount: 74.21, total: 63.42, side: 'sell' },
    { id: '5', time: '12:45:12', price: 0.8548, amount: 234.67, total: 200.56, side: 'buy' },
    { id: '6', time: '12:45:09', price: 0.8541, amount: 98.65, total: 84.29, side: 'sell' },
    { id: '7', time: '12:45:06', price: 0.8549, amount: 123.56, total: 105.67, side: 'buy' },
    { id: '8', time: '12:45:03', price: 0.8540, amount: 87.54, total: 74.78, side: 'sell' },
    { id: '9', time: '12:45:00', price: 0.8550, amount: 65.32, total: 55.85, side: 'buy' },
    { id: '10', time: '12:44:57', price: 0.8539, amount: 43.10, total: 36.82, side: 'sell' },
  ];

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold">Recent Trades</h3>
        <div className="flex space-x-2">
          <button className="px-3 py-1 text-sm bg-gray-800 rounded hover:bg-gray-700">
            DLY/USDT
          </button>
        </div>
      </div>

      {/* Table Header */}
      <div className="grid grid-cols-4 text-xs text-gray-500 pb-2 border-b border-gray-800">
        <div>Time</div>
        <div className="text-right">Price (USDT)</div>
        <div className="text-right">Amount (DLY)</div>
        <div className="text-right">Total (USDT)</div>
      </div>

      {/* Trades List */}
      <div className="space-y-1 max-h-80 overflow-y-auto">
        {trades.map((trade) => (
          <div
            key={trade.id}
            className="grid grid-cols-4 text-sm py-1 hover:bg-gray-800/50 cursor-pointer"
          >
            <div className="text-gray-400">{trade.time}</div>
            <div className={`text-right ${trade.side === 'buy' ? 'text-green-400' : 'text-red-400'}`}>
              {trade.price.toFixed(4)}
            </div>
            <div className="text-right">{trade.amount.toFixed(2)}</div>
            <div className="text-right">{trade.total.toFixed(2)}</div>
          </div>
        ))}
      </div>

      {/* Summary */}
      <div className="mt-4 pt-4 border-t border-gray-800">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-xs text-gray-400">24h Volume</div>
            <div className="text-lg font-bold">2.4M DLY</div>
          </div>
          <div>
            <div className="text-xs text-gray-400">24h High/Low</div>
            <div className="text-lg font-bold">$0.8567 / $0.8421</div>
          </div>
        </div>
      </div>
    </div>
  );
}