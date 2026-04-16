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

export interface StakingPool {
  id: string;
  name: string;
  durationDays: number;
  apy: number;
  totalStaked: number;
  isActive: boolean;
}

export interface PriceHistory {
  id: string;
  pair: string;
  price: number;
  volume: number;
  timestamp: Date;
}

export interface Notification {
  id: string;
  userId: string;
  type: 'trade' | 'staking' | 'system' | 'security';
  message: string;
  read: boolean;
  createdAt: Date;
}

export interface KYCSubmission {
  id: string;
  userId: string;
  tier: 0 | 1 | 2;
  status: 'pending' | 'approved' | 'rejected';
  documentUrl?: string;
  submittedAt: Date;
}

export interface AdminLog {
  id: string;
  adminId: string;
  action: string;
  target: string;
  details: Record<string, any>;
  createdAt: Date;
}

export interface FeeConfig {
  id: string;
  makerFee: number;
  takerFee: number;
  stakingFee: number;
  updatedAt: Date;
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PriceData {
  DLY_USDT: number;
  DLY_BTC: number;
  DLY_ETH: number;
  DLY_BNB: number;
  timestamp: number;
}

// WebSocket Event Types
export interface WebSocketEvent {
  type: 'price_update' | 'trade' | 'order_update' | 'system';
  data: any;
  timestamp: number;
}