'use client';

import { create } from 'zustand';

interface Order {
  id: string;
  pair: string;
  type: 'limit' | 'market';
  side: 'buy' | 'sell';
  amount: number;
  price: number;
  filledAmount: number;
  status: 'open' | 'filled' | 'cancelled' | 'partial';
  createdAt: Date;
}

interface Trade {
  id: string;
  pair: string;
  side: 'buy' | 'sell';
  amount: number;
  price: number;
  fee: number;
  executedAt: Date;
}

interface ExchangeState {
  // Orders
  orders: Order[];
  openOrders: Order[];
  addOrder: (order: Omit<Order, 'id' | 'createdAt' | 'filledAmount' | 'status'>) => void;
  cancelOrder: (orderId: string) => void;

  // Trades
  trades: Trade[];
  addTrade: (trade: Omit<Trade, 'id' | 'executedAt'>) => void;

  // Selected pair
  selectedPair: string;
  setSelectedPair: (pair: string) => void;

  // UI State
  isOrderFormOpen: boolean;
  setIsOrderFormOpen: (open: boolean) => void;
}

export const useExchangeStore = create<ExchangeState>((set) => ({
  // Initial state
  orders: [],
  openOrders: [],
  trades: [],
  selectedPair: 'DLY/USDT',
  isOrderFormOpen: false,

  // Actions
  addOrder: (orderData) => {
    const newOrder: Order = {
      id: `order_${Date.now()}`,
      ...orderData,
      filledAmount: 0,
      status: 'open',
      createdAt: new Date(),
    };

    set((state) => ({
      orders: [...state.orders, newOrder],
      openOrders: [...state.openOrders, newOrder],
    }));
  },

  cancelOrder: (orderId) => {
    set((state) => ({
      orders: state.orders.map((order) =>
        order.id === orderId ? { ...order, status: 'cancelled' } : order
      ),
      openOrders: state.openOrders.filter((order) => order.id !== orderId),
    }));
  },

  addTrade: (tradeData) => {
    const newTrade: Trade = {
      id: `trade_${Date.now()}`,
      ...tradeData,
      executedAt: new Date(),
    };

    set((state) => ({
      trades: [newTrade, ...state.trades.slice(0, 49)], // Keep last 50 trades
    }));
  },

  setSelectedPair: (pair) => {
    set({ selectedPair: pair });
  },

  setIsOrderFormOpen: (open) => {
    set({ isOrderFormOpen: open });
  },
}));