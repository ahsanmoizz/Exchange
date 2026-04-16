'use client';

import { useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

interface PortfolioAsset {
  symbol: string;
  name: string;
  amount: number;
  value: number;
  change: number;
  allocation: number;
}

interface Transaction {
  id: string;
  type: 'buy' | 'sell' | 'deposit' | 'withdraw';
  asset: string;
  amount: number;
  price: number;
  total: number;
  timestamp: string;
  status: 'completed' | 'pending' | 'failed';
}

export default function PortfolioPage() {
  const [timeRange, setTimeRange] = useState<'1D' | '1W' | '1M' | '3M' | '1Y'>('1M');

  // Mock portfolio data
  const portfolioAssets: PortfolioAsset[] = [
    { symbol: 'DLY', name: 'Daily Token', amount: 1250.42, value: 1068.24, change: 2.45, allocation: 42.5 },
    { symbol: 'USDT', name: 'Tether', amount: 1250.42, value: 1250.42, change: 0, allocation: 50.0 },
    { symbol: 'BTC', name: 'Bitcoin', amount: 0.025, value: 1250.00, change: 1.23, allocation: 5.0 },
    { symbol: 'ETH', name: 'Ethereum', amount: 0.42, value: 1250.00, change: -0.56, allocation: 2.5 },
  ];

  const portfolioValue = portfolioAssets.reduce((sum, asset) => sum + asset.value, 0);
  const totalChange = portfolioAssets.reduce((sum, asset) => sum + (asset.value * asset.change / 100), 0);
  const totalChangePercent = (totalChange / portfolioValue) * 100;

  // Mock performance data
  const performanceData = [
    { date: 'Jan 1', value: 10000 },
    { date: 'Jan 8', value: 10500 },
    { date: 'Jan 15', value: 10200 },
    { date: 'Jan 22', value: 11000 },
    { date: 'Jan 29', value: 11500 },
    { date: 'Feb 5', value: 11200 },
    { date: 'Feb 12', value: 11800 },
    { date: 'Feb 19', value: 12500 },
  ];

  // Mock transactions
  const transactions: Transaction[] = [
    { id: '1', type: 'buy', asset: 'DLY', amount: 100, price: 0.8542, total: 85.42, timestamp: '2024-02-20 12:30:15', status: 'completed' },
    { id: '2', type: 'sell', asset: 'DLY', amount: 50, price: 0.8560, total: 42.80, timestamp: '2024-02-20 11:25:42', status: 'completed' },
    { id: '3', type: 'deposit', asset: 'USDT', amount: 1000, price: 1.00, total: 1000.00, timestamp: '2024-02-19 14:20:18', status: 'completed' },
    { id: '4', type: 'withdraw', asset: 'USDT', amount: 500, price: 1.00, total: 500.00, timestamp: '2024-02-18 09:15:33', status: 'pending' },
    { id: '5', type: 'buy', asset: 'BTC', amount: 0.01, price: 50000, total: 500.00, timestamp: '2024-02-17 16:45:22', status: 'completed' },
  ];

  const COLORS = ['#D4AF37', '#10B981', '#3B82F6', '#8B5CF6'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Portfolio</h1>
        <p className="text-gray-400">Track your investments and performance</p>
      </div>

      {/* Portfolio Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="text-gray-400 text-sm">Total Portfolio Value</div>
          <div className="text-3xl font-bold mt-2">${portfolioValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          <div className={`mt-1 ${totalChangePercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
            {totalChangePercent >= 0 ? '+' : ''}{totalChangePercent.toFixed(2)}% (${totalChange.toFixed(2)})
          </div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="text-gray-400 text-sm">24h Volume</div>
          <div className="text-3xl font-bold mt-2">$2,450.85</div>
          <div className="text-green-400 mt-1">+12.5% from yesterday</div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <div className="text-gray-400 text-sm">Active Orders</div>
          <div className="text-3xl font-bold mt-2">4</div>
          <div className="text-gray-400 mt-1">Total value: $210.45</div>
        </div>
      </div>

      {/* Performance Chart */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-semibold">Performance</h2>
          <div className="flex space-x-2">
            {['1D', '1W', '1M', '3M', '1Y'].map((range) => (
              <button
                key={range}
                className={`px-3 py-1 text-sm rounded ${timeRange === range ? 'bg-gold text-black' : 'bg-gray-800 text-gray-400'}`}
                onClick={() => setTimeRange(range as any)}
              >
                {range}
              </button>
            ))}
          </div>
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={performanceData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="date" stroke="#9CA3AF" />
              <YAxis stroke="#9CA3AF" />
              <Tooltip
                contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: '#FFFFFF' }}
                formatter={(value) => [`$${value}`, 'Portfolio Value']}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#D4AF37"
                strokeWidth={2}
                dot={{ stroke: '#D4AF37', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Asset Allocation & Holdings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Asset Allocation */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <h2 className="text-xl font-semibold mb-6">Asset Allocation</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={portfolioAssets}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, allocation }) => `${name}: ${allocation}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="allocation"
                >
                  {portfolioAssets.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: '#FFFFFF' }}
                  formatter={(value, name, props) => [`${value}%`, props.payload.name]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Holdings Table */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
          <h2 className="text-xl font-semibold mb-6">Holdings</h2>
          <div className="space-y-4">
            {portfolioAssets.map((asset) => (
              <div key={asset.symbol} className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-full bg-gold/20 flex items-center justify-center">
                    <span className="font-bold">{asset.symbol.charAt(0)}</span>
                  </div>
                  <div>
                    <div className="font-medium">{asset.symbol}</div>
                    <div className="text-sm text-gray-400">{asset.name}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-medium">${asset.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                  <div className={`text-sm ${asset.change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                    {asset.change >= 0 ? '+' : ''}{asset.change}%
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <h2 className="text-xl font-semibold mb-6">Recent Transactions</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-sm text-gray-500 border-b border-gray-800">
                <th className="pb-3">Type</th>
                <th className="pb-3">Asset</th>
                <th className="pb-3 text-right">Amount</th>
                <th className="pb-3 text-right">Price</th>
                <th className="pb-3 text-right">Total</th>
                <th className="pb-3">Timestamp</th>
                <th className="pb-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((tx) => (
                <tr key={tx.id} className="border-b border-gray-800/50 last:border-0">
                  <td className="py-3">
                    <span className={`px-2 py-1 text-xs rounded ${
                      tx.type === 'buy' ? 'bg-green-500/20 text-green-400' :
                      tx.type === 'sell' ? 'bg-red-500/20 text-red-400' :
                      tx.type === 'deposit' ? 'bg-blue-500/20 text-blue-400' :
                      'bg-yellow-500/20 text-yellow-400'
                    }`}>
                      {tx.type.charAt(0).toUpperCase() + tx.type.slice(1)}
                    </span>
                  </td>
                  <td className="py-3 font-medium">{tx.asset}</td>
                  <td className="py-3 text-right">{tx.amount.toLocaleString()}</td>
                  <td className="py-3 text-right">${tx.price.toLocaleString()}</td>
                  <td className="py-3 text-right">${tx.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="py-3 text-gray-400">{tx.timestamp}</td>
                  <td className="py-3">
                    <span className={`px-2 py-1 text-xs rounded ${
                      tx.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                      tx.status === 'pending' ? 'bg-yellow-500/20 text-yellow-400' :
                      'bg-red-500/20 text-red-400'
                    }`}>
                      {tx.status.charAt(0).toUpperCase() + tx.status.slice(1)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}