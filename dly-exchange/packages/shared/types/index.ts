// Shared types between frontend and backend

export interface User {
  id: string;
  walletAddress: string;
  username?: string;
  email?: string;
  kycTier: 0 | 1 | 2;
  createdAt: Date;
}

export interface Order {
  id: string;
  userId: string;
  pair: string;
  type: 'limit' | 'market';
  side: 'buy' | 'sell';
  amount: number;
  price: number;
  status: 'open' | 'filled' | 'cancelled' | 'partial';
  filledAmount: number;
  createdAt: Date;
}

export interface Trade {
  id: string;
  buyOrderId: string;
  sellOrderId: string;
  amount: number;
  price: number;
  fee: number;
  executedAt: Date;
}

export interface StakingPosition {
  id: string;
  userId: string;
  poolType: 'flexible' | '30d' | '90d' | '180d';
  amount: number;
  startDate: Date;
  unlockDate: Date;
  rewardsClaimed: number;
}

export interface PriceData {
  DLY_USDT: number;
  DLY_BTC: number;
  DLY_ETH: number;
  DLY_BNB: number;
  timestamp: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Request/Response types for API endpoints
export interface CreateOrderRequest {
  pair: string;
  type: 'limit' | 'market';
  side: 'buy' | 'sell';
  amount: number;
  price?: number; // Required for limit orders
}

export interface StakeRequest {
  poolType: 'flexible' | '30d' | '90d' | '180d';
  amount: number;
}

export interface UnstakeRequest {
  positionId: string;
}

// WebSocket events
export interface WebSocketEvent {
  type: 'price_update' | 'trade' | 'order_update' | 'system';
  data: any;
  timestamp: number;
}