'use client';

import { useState, useEffect } from 'react';
import { useWeb3 } from '@/contexts/Web3Context';
import { useWebSocket } from '@/components/websocket/WebSocketProvider';
import { WalletConnect } from '@/components/wallet/WalletConnect';

interface OrderBookEntry {
  price: number;
  amount: number;
  total: number;
}

interface Trade {
  id: string;
  price: number;
  amount: number;
  side: 'buy' | 'sell';
  timestamp: number;
}

interface Order {
  id: string;
  type: 'limit' | 'market';
  side: 'buy' | 'sell';
  price: number;
  amount: number;
  filled: number;
  status: 'open' | 'partial' | 'filled' | 'cancelled';
  createdAt: number;
}

export default function TradePage() {
  const { isAuthenticated, walletAddress, getTokenBalance } = useWeb3();
  const { on, off } = useWebSocket();

  const [balance, setBalance] = useState<string>('0');
  const [orderType, setOrderType] = useState<'limit' | 'market'>('limit');
  const [orderSide, setOrderSide] = useState<'buy' | 'sell'>('buy');
  const [price, setPrice] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [total, setTotal] = useState<string>('0');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [orderBook, setOrderBook] = useState<{
    bids: OrderBookEntry[];
    asks: OrderBookEntry[];
  }>({
    bids: [
      { price: 0.95, amount: 5000, total: 4750 },
      { price: 0.94, amount: 7500, total: 7050 },
      { price: 0.93, amount: 10000, total: 9300 },
      { price: 0.92, amount: 12000, total: 11040 },
      { price: 0.91, amount: 15000, total: 13650 },
    ],
    asks: [
      { price: 1.05, amount: 5000, total: 5250 },
      { price: 1.06, amount: 7500, total: 7950 },
      { price: 1.07, amount: 10000, total: 10700 },
      { price: 1.08, amount: 12000, total: 12960 },
      { price: 1.09, amount: 15000, total: 16350 },
    ],
  });

  const [recentTrades, setRecentTrades] = useState<Trade[]>([
    { id: '1', price: 1.02, amount: 2500, side: 'buy', timestamp: Date.now() - 5000 },
    { id: '2', price: 1.01, amount: 1800, side: 'sell', timestamp: Date.now() - 10000 },
    { id: '3', price: 1.03, amount: 3200, side: 'buy', timestamp: Date.now() - 15000 },
    { id: '4', price: 1.00, amount: 1500, side: 'sell', timestamp: Date.now() - 20000 },
    { id: '5', price: 1.04, amount: 4200, side: 'buy', timestamp: Date.now() - 25000 },
  ]);

  const [openOrders, setOpenOrders] = useState<Order[]>([
    { id: 'ord-001', type: 'limit', side: 'buy', price: 0.95, amount: 1000, filled: 0, status: 'open', createdAt: Date.now() - 3600000 },
    { id: 'ord-002', type: 'limit', side: 'sell', price: 1.05, amount: 500, filled: 250, status: 'partial', createdAt: Date.now() - 7200000 },
    { id: 'ord-003', type: 'market', side: 'buy', price: 1.02, amount: 2000, filled: 2000, status: 'filled', createdAt: Date.now() - 10800000 },
  ]);

  const [priceHistory, setPriceHistory] = useState<{ time: number; price: number }[]>([
    { time: Date.now() - 3600000, price: 0.98 },
    { time: Date.now() - 3000000, price: 0.99 },
    { time: Date.now() - 2400000, price: 1.01 },
    { time: Date.now() - 1800000, price: 1.00 },
    { time: Date.now() - 1200000, price: 1.02 },
    { time: Date.now() - 600000, price: 1.03 },
    { time: Date.now(), price: 1.02 },
  ]);

  // Calculate total when price or amount changes
  useEffect(() => {
    if (price && amount) {
      const priceNum = parseFloat(price);
      const amountNum = parseFloat(amount);
      if (!isNaN(priceNum) && !isNaN(amountNum)) {
        setTotal((priceNum * amountNum).toFixed(4));
      }
    } else {
      setTotal('0');
    }
  }, [price, amount]);

  // Load balance when authenticated
  useEffect(() => {
    const loadBalance = async () => {
      if (isAuthenticated) {
        try {
          const balance = await getTokenBalance('DLY');
          setBalance(balance);
        } catch (error) {
          console.error('Failed to load balance:', error);
        }
      }
    };

    loadBalance();
  }, [isAuthenticated]);

  // Handle WebSocket updates
  useEffect(() => {
    const handlePriceUpdate = (event: any) => {
      if (event.type === 'price_update') {
        const newPrice = event.data.price;
        setPriceHistory(prev => [
          ...prev.slice(-19),
          { time: Date.now(), price: newPrice },
        ]);
      }
    };

    const handleTradeUpdate = (event: any) => {
      if (event.type === 'trade_update') {
        const trade: Trade = {
          id: `trade-${Date.now()}`,
          price: event.data.price,
          amount: event.data.amount,
          side: event.data.side,
          timestamp: Date.now(),
        };
        setRecentTrades(prev => [trade, ...prev.slice(0, 9)]);
      }
    };

    const handleOrderBookUpdate = (event: any) => {
      if (event.type === 'orderbook_update') {
        setOrderBook(event.data);
      }
    };

    on('price_update', handlePriceUpdate);
    on('trade_update', handleTradeUpdate);
    on('orderbook_update', handleOrderBookUpdate);

    return () => {
      off('price_update', handlePriceUpdate);
      off('trade_update', handleTradeUpdate);
      off('orderbook_update', handleOrderBookUpdate);
    };
  }, [on, off]);

  const handleSubmitOrder = async () => {
    if (!isAuthenticated) {
      alert('Please authenticate your wallet first');
      return;
    }

    if (!amount || parseFloat(amount) <= 0) {
      alert('Please enter a valid amount');
      return;
    }

    if (orderType === 'limit' && (!price || parseFloat(price) <= 0)) {
      alert('Please enter a valid price for limit order');
      return;
    }

    setIsSubmitting(true);

    try {
      // In a real implementation, this would call the trading API
      const newOrder: Order = {
        id: `ord-${Date.now()}`,
        type: orderType,
        side: orderSide,
        price: orderType === 'market' ? parseFloat(priceHistory[priceHistory.length - 1].price.toFixed(4)) : parseFloat(price),
        amount: parseFloat(amount),
        filled: 0,
        status: 'open',
        createdAt: Date.now(),
      };

      setOpenOrders(prev => [newOrder, ...prev]);

      // Reset form
      setPrice('');
      setAmount('');
      setTotal('0');

      alert(`Order submitted successfully! Order ID: ${newOrder.id}`);
    } catch (error) {
      console.error('Failed to submit order:', error);
      alert('Failed to submit order. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelOrder = (orderId: string) => {
    setOpenOrders(prev =>
      prev.map(order =>
        order.id === orderId ? { ...order, status: 'cancelled' } : order
      )
    );
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const currentPrice = priceHistory[priceHistory.length - 1]?.price || 1.02;
  const priceChange = ((currentPrice - priceHistory[0]?.price) / priceHistory[0]?.price * 100) || 0;

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h1 className="text-3xl font-bold mb-2">DLY/USDT Trading</h1>
              <div className="flex items-center gap-4">
                <div className="text-2xl font-bold text-gold">
                  ${currentPrice.toFixed(4)}
                </div>
                <div className={`text-lg font-semibold ${priceChange >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {priceChange >= 0 ? '+' : ''}{priceChange.toFixed(2)}%
                </div>
                <div className="text-gray-400">
                  24h Volume: 2.5M DLY
                </div>
              </div>
            </div>
            <WalletConnect />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Order Book & Recent Trades */}
          <div className="space-y-8">
            {/* Order Book */}
            <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold mb-4">Order Book</h3>
              <div className="space-y-1">
                {/* Asks (Sell orders) */}
                <div className="text-right mb-2">
                  <div className="text-sm text-gray-400">Price (USDT) | Amount (DLY) | Total</div>
                </div>
                {orderBook.asks.slice(0, 5).map((ask, index) => (
                  <div
                    key={`ask-${index}`}
                    className="flex justify-between items-center p-2 hover:bg-gray-800/50 rounded"
                  >
                    <div className="text-red-400 font-medium">
                      ${ask.price.toFixed(4)}
                    </div>
                    <div className="text-gray-300">
                      {ask.amount.toLocaleString()}
                    </div>
                    <div className="text-gray-400">
                      ${ask.total.toLocaleString()}
                    </div>
                  </div>
                ))}

                {/* Spread */}
                <div className="my-4 text-center">
                  <div className="text-sm text-gray-400">
                    Spread: ${(orderBook.asks[0]?.price - orderBook.bids[0]?.price).toFixed(4)}
                  </div>
                </div>

                {/* Bids (Buy orders) */}
                {orderBook.bids.slice(0, 5).map((bid, index) => (
                  <div
                    key={`bid-${index}`}
                    className="flex justify-between items-center p-2 hover:bg-gray-800/50 rounded"
                  >
                    <div className="text-green-400 font-medium">
                      ${bid.price.toFixed(4)}
                    </div>
                    <div className="text-gray-300">
                      {bid.amount.toLocaleString()}
                    </div>
                    <div className="text-gray-400">
                      ${bid.total.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Trades */}
            <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold mb-4">Recent Trades</h3>
              <div className="space-y-1">
                {recentTrades.map((trade) => (
                  <div
                    key={trade.id}
                    className="flex justify-between items-center p-2 hover:bg-gray-800/50 rounded"
                  >
                    <div className={`font-medium ${trade.side === 'buy' ? 'text-green-400' : 'text-red-400'}`}>
                      ${trade.price.toFixed(4)}
                    </div>
                    <div className="text-gray-300">
                      {trade.amount.toLocaleString()} DLY
                    </div>
                    <div className="text-gray-400 text-sm">
                      {formatTime(trade.timestamp)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Middle Column: Trading Chart & Order Form */}
          <div className="space-y-8">
            {/* Trading Chart (Placeholder) */}
            <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold">Price Chart</h3>
                <div className="flex gap-2">
                  <button className="px-3 py-1 bg-gray-800 rounded text-sm">1H</button>
                  <button className="px-3 py-1 bg-gray-800 rounded text-sm">1D</button>
                  <button className="px-3 py-1 bg-gray-800 rounded text-sm">1W</button>
                  <button className="px-3 py-1 bg-gold text-black rounded text-sm font-medium">1M</button>
                </div>
              </div>
              <div className="h-64 flex items-center justify-center border border-gray-800 rounded">
                <div className="text-gray-500">Trading chart would appear here</div>
              </div>
            </div>

            {/* Order Form */}
            <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold mb-4">Place Order</h3>

              {/* Order Type Toggle */}
              <div className="flex mb-6">
                <button
                  onClick={() => setOrderType('limit')}
                  className={`flex-1 py-3 text-center font-medium ${orderType === 'limit' ? 'bg-gold text-black' : 'bg-gray-800'}`}
                >
                  Limit
                </button>
                <button
                  onClick={() => setOrderType('market')}
                  className={`flex-1 py-3 text-center font-medium ${orderType === 'market' ? 'bg-gold text-black' : 'bg-gray-800'}`}
                >
                  Market
                </button>
              </div>

              {/* Order Side Toggle */}
              <div className="flex mb-6">
                <button
                  onClick={() => setOrderSide('buy')}
                  className={`flex-1 py-3 text-center font-medium ${orderSide === 'buy' ? 'bg-green-600' : 'bg-gray-800'}`}
                >
                  Buy
                </button>
                <button
                  onClick={() => setOrderSide('sell')}
                  className={`flex-1 py-3 text-center font-medium ${orderSide === 'sell' ? 'bg-red-600' : 'bg-gray-800'}`}
                >
                  Sell
                </button>
              </div>

              {/* Form Inputs */}
              <div className="space-y-4">
                {orderType === 'limit' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-300 mb-2">
                      Price (USDT)
                    </label>
                    <input
                      type="number"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="0.00"
                      step="0.0001"
                      min="0"
                      className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-gold"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Amount (DLY)
                  </label>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    step="0.0001"
                    min="0"
                    className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-gold"
                  />
                  <div className="text-sm text-gray-400 mt-2">
                    Available: {parseFloat(balance).toFixed(4)} DLY
                  </div>
                </div>

                <div className="bg-gray-800 rounded-lg p-4">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-gray-400">Total</span>
                    <span className="font-medium">${total} USDT</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Fee</span>
                    <span className="text-gray-400">0.2%</span>
                  </div>
                </div>

                <button
                  onClick={handleSubmitOrder}
                  disabled={isSubmitting}
                  className={`w-full py-3 rounded-lg font-medium transition-colors ${
                    orderSide === 'buy'
                      ? 'bg-green-600 hover:bg-green-700 disabled:bg-green-600/50'
                      : 'bg-red-600 hover:bg-red-700 disabled:bg-red-600/50'
                  } ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {isSubmitting ? 'Submitting...' : `${orderSide === 'buy' ? 'Buy' : 'Sell'} DLY`}
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Open Orders & Price History */}
          <div className="space-y-8">
            {/* Open Orders */}
            <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold mb-4">Open Orders</h3>
              {openOrders.length === 0 ? (
                <p className="text-gray-400 text-center py-4">No open orders</p>
              ) : (
                <div className="space-y-2">
                  {openOrders.map((order) => (
                    <div
                      key={order.id}
                      className="flex justify-between items-center p-3 bg-gray-800/50 rounded-lg"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <div className={`font-medium ${order.side === 'buy' ? 'text-green-400' : 'text-red-400'}`}>
                            {order.side.toUpperCase()} {order.type.toUpperCase()}
                          </div>
                          <div className="text-sm text-gray-400">
                            {order.status}
                          </div>
                        </div>
                        <div className="text-sm text-gray-400">
                          {order.amount.toLocaleString()} DLY @ ${order.price.toFixed(4)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-right">
                          <div className="font-medium">
                            ${(order.price * order.amount).toLocaleString()}
                          </div>
                          <div className="text-sm text-gray-400">
                            Filled: {order.filled.toLocaleString()} DLY
                          </div>
                        </div>
                        {order.status === 'open' && (
                          <button
                            onClick={() => handleCancelOrder(order.id)}
                            className="px-3 py-1 text-sm bg-red-600 hover:bg-red-700 rounded transition-colors"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Price History */}
            <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold mb-4">Price History</h3>
              <div className="space-y-2">
                {priceHistory.slice(-10).reverse().map((entry, index) => (
                  <div
                    key={index}
                    className="flex justify-between items-center p-2 hover:bg-gray-800/50 rounded"
                  >
                    <div className="text-gray-300">
                      {new Date(entry.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                    <div className="font-medium">
                      ${entry.price.toFixed(4)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Trading Stats */}
            <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
              <h3 className="text-lg font-semibold mb-4">Trading Stats</h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-400">24h Volume</span>
                  <span className="font-medium">2.5M DLY</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">24h High</span>
                  <span className="text-green-400 font-medium">$1.08</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">24h Low</span>
                  <span className="text-red-400 font-medium">$0.95</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Market Cap</span>
                  <span className="font-medium">$25.4M</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Circulating Supply</span>
                  <span className="font-medium">24.8M DLY</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}