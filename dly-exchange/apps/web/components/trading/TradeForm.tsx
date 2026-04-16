'use client';

import { useState } from 'react';
import { useExchangeStore } from '@/store/useExchangeStore';
import toast from 'react-hot-toast';

interface TradeFormProps {
  side: 'buy' | 'sell';
}

export function TradeForm({ side }: TradeFormProps) {
  const [orderType, setOrderType] = useState<'limit' | 'market'>('limit');
  const [amount, setAmount] = useState('');
  const [price, setPrice] = useState('');
  const [total, setTotal] = useState('');
  const { addOrder, selectedPair } = useExchangeStore();

  const isBuy = side === 'buy';
  const colorClass = isBuy ? 'text-green-400' : 'text-red-400';
  const bgColorClass = isBuy ? 'bg-green-500/20' : 'bg-red-500/20';

  const handleAmountChange = (value: string) => {
    setAmount(value);
    if (orderType === 'limit' && price) {
      const calculatedTotal = parseFloat(value) * parseFloat(price);
      setTotal(isNaN(calculatedTotal) ? '' : calculatedTotal.toFixed(2));
    }
  };

  const handlePriceChange = (value: string) => {
    setPrice(value);
    if (amount) {
      const calculatedTotal = parseFloat(amount) * parseFloat(value);
      setTotal(isNaN(calculatedTotal) ? '' : calculatedTotal.toFixed(2));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!amount || (orderType === 'limit' && !price)) {
      toast.error(`Please enter ${orderType === 'limit' ? 'amount and price' : 'amount'}`);
      return;
    }

    const orderData = {
      pair: selectedPair,
      type: orderType,
      side,
      amount: parseFloat(amount),
      price: orderType === 'limit' ? parseFloat(price) : undefined,
    };

    addOrder(orderData as any);
    toast.success(`${isBuy ? 'Buy' : 'Sell'} order placed successfully!`);

    // Reset form
    setAmount('');
    setPrice('');
    setTotal('');
  };

  const percentageButtons = [25, 50, 75, 100];

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Order Type */}
      <div className="flex space-x-2 mb-4">
        <button
          type="button"
          className={`flex-1 py-2 text-sm rounded ${orderType === 'limit' ? 'bg-gold text-black' : 'bg-gray-800'}`}
          onClick={() => setOrderType('limit')}
        >
          Limit
        </button>
        <button
          type="button"
          className={`flex-1 py-2 text-sm rounded ${orderType === 'market' ? 'bg-gold text-black' : 'bg-gray-800'}`}
          onClick={() => setOrderType('market')}
        >
          Market
        </button>
      </div>

      {/* Amount */}
      <div>
        <label className="block text-sm text-gray-400 mb-2">
          Amount (DLY)
        </label>
        <div className="relative">
          <input
            type="number"
            step="0.0001"
            min="0"
            value={amount}
            onChange={(e) => handleAmountChange(e.target.value)}
            className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-gold"
            placeholder="0.00"
          />
          <div className="absolute right-2 top-2 text-gray-400">DLY</div>
        </div>

        {/* Percentage Buttons */}
        <div className="flex space-x-2 mt-2">
          {percentageButtons.map((percent) => (
            <button
              key={percent}
              type="button"
              className="flex-1 py-1 text-xs bg-gray-800 rounded hover:bg-gray-700"
              onClick={() => handleAmountChange((1000 * (percent / 100)).toString())}
            >
              {percent}%
            </button>
          ))}
        </div>
      </div>

      {/* Price (for limit orders) */}
      {orderType === 'limit' && (
        <div>
          <label className="block text-sm text-gray-400 mb-2">
            Price (USDT)
          </label>
          <div className="relative">
            <input
              type="number"
              step="0.0001"
              min="0"
              value={price}
              onChange={(e) => handlePriceChange(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-gold"
              placeholder="0.00"
            />
            <div className="absolute right-2 top-2 text-gray-400">USDT</div>
          </div>
        </div>
      )}

      {/* Total */}
      <div>
        <label className="block text-sm text-gray-400 mb-2">
          Total (USDT)
        </label>
        <div className="relative">
          <input
            type="text"
            value={total || '0.00'}
            readOnly
            className="w-full bg-gray-800 border border-gray-700 rounded-lg py-2 px-3 text-white"
          />
          <div className="absolute right-2 top-2 text-gray-400">USDT</div>
        </div>
      </div>

      {/* Fee Info */}
      <div className="text-xs text-gray-400">
        <div className="flex justify-between">
          <span>Fee</span>
          <span>{isBuy ? '0.20%' : '0.20%'}</span>
        </div>
        <div className="flex justify-between">
          <span>Estimated Cost</span>
          <span>${(parseFloat(total || '0') * 1.002).toFixed(2)}</span>
        </div>
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        className={`w-full py-3 rounded-lg font-semibold ${isBuy ? 'bg-green-500 hover:bg-green-600' : 'bg-red-500 hover:bg-red-600'} transition-colors`}
      >
        {isBuy ? 'Buy DLY' : 'Sell DLY'}
      </button>

      {/* Balance Info */}
      <div className="text-xs text-gray-400 text-center">
        <div>Available: 1,250.42 USDT</div>
        <div>≈ $1,250.42</div>
      </div>
    </form>
  );
}