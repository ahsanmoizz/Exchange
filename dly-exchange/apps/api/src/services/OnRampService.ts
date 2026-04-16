import { Pool } from 'pg';
import Redis from 'ioredis';
import axios, { AxiosError } from 'axios';
import { EventEmitter } from 'events';
import { config } from 'dotenv';
import { Logger } from '../utils/logger';
import crypto from 'crypto';

config();

export interface OnRampTransaction {
  id: string;
  userId: string;
  externalId?: string;
  provider: 'transak' | 'moonpay' | 'ramp';
  fiatAmount: number;
  fiatCurrency: string;
  cryptoAmount: number;
  cryptoCurrency: string;
  exchangeRate: number;
  paymentMethod?: 'credit_card' | 'debit_card' | 'bank_transfer' | 'apple_pay' | 'google_pay';
  paymentProvider?: string;
  userEmail?: string;
  userCountry?: string;
  userKycTier: number;
  status: 'created' | 'pending' | 'processing' | 'awaiting_payment' | 'payment_received' | 'crypto_sent' | 'completed' | 'failed' | 'cancelled' | 'refunded' | 'expired';
  providerStatus?: string;
  providerMessage?: string;
  createdAt: Date;
  updatedAt: Date;
  expiresAt?: Date;
  completedAt?: Date;
  metadata: Record<string, any>;
}

export interface OffRampTransaction {
  id: string;
  userId: string;
  externalId?: string;
  provider: 'transak' | 'moonpay' | 'ramp';
  cryptoAmount: number;
  cryptoCurrency: string;
  fiatAmount: number;
  fiatCurrency: string;
  exchangeRate: number;
  payoutMethod?: 'bank_transfer' | 'credit_card' | 'debit_card' | 'paypal';
  payoutAccountDetails?: Record<string, any>;
  userEmail?: string;
  userCountry?: string;
  userKycTier: number;
  status: 'created' | 'pending' | 'processing' | 'awaiting_crypto' | 'crypto_received' | 'fiat_sent' | 'completed' | 'failed' | 'cancelled' | 'refunded' | 'expired';
  providerStatus?: string;
  providerMessage?: string;
  cryptoTxHash?: string;
  cryptoFromAddress?: string;
  cryptoToAddress?: string;
  createdAt: Date;
  updatedAt: Date;
  expiresAt?: Date;
  completedAt?: Date;
  metadata: Record<string, any>;
}

export interface FiatCurrency {
  code: string;
  name: string;
  symbol: string;
  country: string;
  minAmount: number;
  maxAmount: number;
  isActive: boolean;
}

export interface CryptoCurrency {
  code: string;
  name: string;
  symbol: string;
  network: string;
  contractAddress?: string;
  decimals: number;
  minAmount: number;
  maxAmount: number;
  isActive: boolean;
}

export interface RampProvider {
  id: string;
  name: string;
  type: 'onramp' | 'offramp' | 'both';
  apiKey?: string;
  apiSecret?: string;
  webhookSecret?: string;
  baseUrl: string;
  isActive: boolean;
  config: Record<string, any>;
}

export interface CreateOnRampRequest {
  userId: string;
  fiatAmount: number;
  fiatCurrency: string;
  cryptoCurrency: string;
  paymentMethod?: 'credit_card' | 'debit_card' | 'bank_transfer' | 'apple_pay' | 'google_pay';
  userEmail?: string;
  userCountry?: string;
}

export interface CreateOffRampRequest {
  userId: string;
  cryptoAmount: number;
  cryptoCurrency: string;
  fiatCurrency: string;
  payoutMethod?: 'bank_transfer' | 'credit_card' | 'debit_card' | 'paypal';
  payoutAccountDetails?: Record<string, any>;
  userEmail?: string;
  userCountry?: string;
}

export interface TransakCreateOrderResponse {
  data: {
    id: string;
    status: string;
    fiatAmount: number;
    fiatCurrency: string;
    cryptoAmount: number;
    cryptoCurrency: string;
    walletAddress: string;
    redirectURL: string;
    paymentOptions: Array<{
      paymentMethod: string;
      paymentProvider: string;
    }>;
  };
}

export class OnRampService extends EventEmitter {
  private dbPool: Pool;
  private redisClient: Redis;
  private isRunning = false;
  private logger: Logger;
  private transakApiKey: string;
  private transakApiSecret: string;
  private transakWebhookSecret: string;

  constructor(dbPool: Pool, redisClient: Redis) {
    super();
    this.dbPool = dbPool;
    this.redisClient = redisClient;
    this.logger = new Logger('OnRampService');

    this.transakApiKey = process.env.TRANSAK_API_KEY || '';
    this.transakApiSecret = process.env.TRANSAK_API_SECRET || '';
    this.transakWebhookSecret = process.env.TRANSAK_WEBHOOK_SECRET || '';
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      this.logger.warn('Service already running');
      return;
    }

    this.logger.info('Starting OnRampService...');
    this.isRunning = true;

    // Initialize provider configurations
    await this.initializeProviders();

    this.logger.info('OnRampService started successfully');
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      this.logger.warn('Service not running');
      return;
    }

    this.logger.info('Stopping OnRampService...');
    this.isRunning = false;
    this.logger.info('OnRampService stopped');
  }

  private async initializeProviders(): Promise<void> {
    try {
      // Check if providers exist, create default if not
      const result = await this.dbPool.query('SELECT COUNT(*) FROM ramp_providers');
      if (parseInt(result.rows[0].count) === 0) {
        this.logger.info('Creating default provider configuration');
        await this.dbPool.query(`
          INSERT INTO ramp_providers (name, type, base_url, config)
          VALUES ('Transak', 'both', 'https://api.transak.com', '{"supported_countries": ["US", "GB", "EU"], "min_amount": 10, "max_amount": 10000}')
        `);
      }
    } catch (error) {
      this.logger.error('Error initializing providers:', error);
    }
  }

  async createOnRampTransaction(request: CreateOnRampRequest): Promise<OnRampTransaction> {
    try {
      // Validate user KYC level
      const userResult = await this.dbPool.query(
        'SELECT kyc_tier, email, country FROM users WHERE id = $1',
        [request.userId]
      );

      if (userResult.rows.length === 0) {
        throw new Error('User not found');
      }

      const user = userResult.rows[0];
      const kycTier = user.kyc_tier;

      // Check if user has sufficient KYC level for the amount
      const maxAmount = this.getMaxAmountForKycTier(kycTier);
      if (request.fiatAmount > maxAmount) {
        throw new Error(`Amount exceeds limit for KYC tier ${kycTier}. Maximum: ${maxAmount}`);
      }

      // Get exchange rate
      const exchangeRate = await this.getExchangeRate(
        request.fiatCurrency,
        request.cryptoCurrency
      );

      // Calculate crypto amount
      const cryptoAmount = request.fiatAmount / exchangeRate;

      // Validate amounts against supported currencies
      await this.validateAmounts(
        request.fiatCurrency,
        request.fiatAmount,
        request.cryptoCurrency,
        cryptoAmount
      );

      // Create transaction record
      const transactionResult = await this.dbPool.query(
        `INSERT INTO onramp_transactions (
          user_id, fiat_amount, fiat_currency, crypto_amount, crypto_currency,
          exchange_rate, payment_method, user_email, user_country, user_kyc_tier,
          status, expires_at, metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        RETURNING *`,
        [
          request.userId,
          request.fiatAmount,
          request.fiatCurrency,
          cryptoAmount,
          request.cryptoCurrency,
          exchangeRate,
          request.paymentMethod,
          request.userEmail || user.email,
          request.userCountry || user.country,
          kycTier,
          'created',
          new Date(Date.now() + 30 * 60 * 1000), // 30 minutes expiry
          JSON.stringify({ source: 'internal' })
        ]
      );

      const transaction = this.mapOnRampTransactionRow(transactionResult.rows[0]);

      // Create order with Transak if configured
      if (this.transakApiKey && this.transakApiSecret) {
        await this.createTransakOrder(transaction);
      }

      this.emit('transaction_created', transaction);
      return transaction;
    } catch (error) {
      this.logger.error('Error creating on-ramp transaction:', error);
      throw error;
    }
  }

  async createOffRampTransaction(request: CreateOffRampRequest): Promise<OffRampTransaction> {
    try {
      // Validate user KYC level
      const userResult = await this.dbPool.query(
        'SELECT kyc_tier, email, country FROM users WHERE id = $1',
        [request.userId]
      );

      if (userResult.rows.length === 0) {
        throw new Error('User not found');
      }

      const user = userResult.rows[0];
      const kycTier = user.kyc_tier;

      // Check if user has sufficient KYC level for the amount
      const maxAmount = this.getMaxAmountForKycTier(kycTier);
      if (request.cryptoAmount > maxAmount) {
        throw new Error(`Amount exceeds limit for KYC tier ${kycTier}. Maximum: ${maxAmount}`);
      }

      // Get exchange rate
      const exchangeRate = await this.getExchangeRate(
        request.cryptoCurrency,
        request.fiatCurrency
      );

      // Calculate fiat amount
      const fiatAmount = request.cryptoAmount * exchangeRate;

      // Validate amounts against supported currencies
      await this.validateAmounts(
        request.fiatCurrency,
        fiatAmount,
        request.cryptoCurrency,
        request.cryptoAmount
      );

      // Create transaction record
      const transactionResult = await this.dbPool.query(
        `INSERT INTO offramp_transactions (
          user_id, crypto_amount, crypto_currency, fiat_amount, fiat_currency,
          exchange_rate, payout_method, payout_account_details, user_email, user_country,
          user_kyc_tier, status, expires_at, metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        RETURNING *`,
        [
          request.userId,
          request.cryptoAmount,
          request.cryptoCurrency,
          fiatAmount,
          request.fiatCurrency,
          exchangeRate,
          request.payoutMethod,
          request.payoutAccountDetails ? JSON.stringify(request.payoutAccountDetails) : null,
          request.userEmail || user.email,
          request.userCountry || user.country,
          kycTier,
          'created',
          new Date(Date.now() + 30 * 60 * 1000), // 30 minutes expiry
          JSON.stringify({ source: 'internal' })
        ]
      );

      const transaction = this.mapOffRampTransactionRow(transactionResult.rows[0]);

      // Create order with Transak if configured
      if (this.transakApiKey && this.transakApiSecret) {
        await this.createTransakOffRampOrder(transaction);
      }

      this.emit('offramp_transaction_created', transaction);
      return transaction;
    } catch (error) {
      this.logger.error('Error creating off-ramp transaction:', error);
      throw error;
    }
  }

  private async createTransakOrder(transaction: OnRampTransaction): Promise<void> {
    try {
      // Get user wallet address
      const userResult = await this.dbPool.query(
        'SELECT wallet_address FROM users WHERE id = $1',
        [transaction.userId]
      );

      if (userResult.rows.length === 0) {
        throw new Error('User wallet address not found');
      }

      const walletAddress = userResult.rows[0].wallet_address;

      // Create Transak order
      const response = await axios.post<TransakCreateOrderResponse>(
        'https://api.transak.com/api/v2/orders',
        {
          walletAddress,
          fiatAmount: transaction.fiatAmount,
          fiatCurrency: transaction.fiatCurrency,
          cryptoCurrency: transaction.cryptoCurrency,
          network: 'ethereum',
          paymentMethod: transaction.paymentMethod || 'credit_card',
          redirectURL: `${process.env.FRONTEND_URL}/onramp/callback`,
          partnerOrderId: transaction.id
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'api-key': this.transakApiKey
          }
        }
      );

      // Update transaction with Transak data
      await this.dbPool.query(
        'UPDATE onramp_transactions SET external_id = $1, status = $2, provider_status = $3 WHERE id = $4',
        [
          response.data.data.id,
          'pending',
          response.data.data.status,
          transaction.id
        ]
      );

      this.logger.info(`Created Transak order: ${response.data.data.id}`);
    } catch (error) {
      this.logger.error('Error creating Transak order:', error);
      // Don't throw - transaction is still created internally
    }
  }

  private async createTransakOffRampOrder(transaction: OffRampTransaction): Promise<void> {
    try {
      // Get user wallet address
      const userResult = await this.dbPool.query(
        'SELECT wallet_address FROM users WHERE id = $1',
        [transaction.userId]
      );

      if (userResult.rows.length === 0) {
        throw new Error('User wallet address not found');
      }

      const walletAddress = userResult.rows[0].wallet_address;

      // Create Transak off-ramp order
      const response = await axios.post(
        'https://api.transak.com/api/v2/offramp/orders',
        {
          walletAddress,
          cryptoAmount: transaction.cryptoAmount,
          cryptoCurrency: transaction.cryptoCurrency,
          fiatCurrency: transaction.fiatCurrency,
          network: 'ethereum',
          payoutMethod: transaction.payoutMethod || 'bank_transfer',
          partnerOrderId: transaction.id
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'api-key': this.transakApiKey
          }
        }
      );

      // Update transaction with Transak data
      await this.dbPool.query(
        'UPDATE offramp_transactions SET external_id = $1, status = $2, provider_status = $3 WHERE id = $4',
        [
          response.data.data.id,
          'pending',
          response.data.data.status,
          transaction.id
        ]
      );

      this.logger.info(`Created Transak off-ramp order: ${response.data.data.id}`);
    } catch (error) {
      this.logger.error('Error creating Transak off-ramp order:', error);
    }
  }

  async getOnRampTransaction(id: string): Promise<OnRampTransaction | null> {
    try {
      const result = await this.dbPool.query(
        'SELECT * FROM onramp_transactions WHERE id = $1',
        [id]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapOnRampTransactionRow(result.rows[0]);
    } catch (error) {
      this.logger.error('Error getting on-ramp transaction:', error);
      throw error;
    }
  }

  async getOffRampTransaction(id: string): Promise<OffRampTransaction | null> {
    try {
      const result = await this.dbPool.query(
        'SELECT * FROM offramp_transactions WHERE id = $1',
        [id]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapOffRampTransactionRow(result.rows[0]);
    } catch (error) {
      this.logger.error('Error getting off-ramp transaction:', error);
      throw error;
    }
  }

  async getUserOnRampTransactions(userId: string, limit = 50, offset = 0): Promise<OnRampTransaction[]> {
    try {
      const result = await this.dbPool.query(
        'SELECT * FROM onramp_transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
        [userId, limit, offset]
      );

      return result.rows.map(row => this.mapOnRampTransactionRow(row));
    } catch (error) {
      this.logger.error('Error getting user on-ramp transactions:', error);
      throw error;
    }
  }

  async getUserOffRampTransactions(userId: string, limit = 50, offset = 0): Promise<OffRampTransaction[]> {
    try {
      const result = await this.dbPool.query(
        'SELECT * FROM offramp_transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
        [userId, limit, offset]
      );

      return result.rows.map(row => this.mapOffRampTransactionRow(row));
    } catch (error) {
      this.logger.error('Error getting user off-ramp transactions:', error);
      throw error;
    }
  }

  async updateOnRampTransactionStatus(id: string, status: OnRampTransaction['status'], providerStatus?: string): Promise<void> {
    try {
      const updateData: any[] = [status, id];
      let query = 'UPDATE onramp_transactions SET status = $1, updated_at = CURRENT_TIMESTAMP';

      if (providerStatus) {
        query += ', provider_status = $3';
        updateData.push(providerStatus);
      }

      if (status === 'completed') {
        query += ', completed_at = CURRENT_TIMESTAMP';
      }

      query += ' WHERE id = $2';

      await this.dbPool.query(query, updateData);

      this.emit('transaction_status_updated', { id, status, providerStatus });
    } catch (error) {
      this.logger.error('Error updating on-ramp transaction status:', error);
      throw error;
    }
  }

  async updateOffRampTransactionStatus(id: string, status: OffRampTransaction['status'], providerStatus?: string): Promise<void> {
    try {
      const updateData: any[] = [status, id];
      let query = 'UPDATE offramp_transactions SET status = $1, updated_at = CURRENT_TIMESTAMP';

      if (providerStatus) {
        query += ', provider_status = $3';
        updateData.push(providerStatus);
      }

      if (status === 'completed') {
        query += ', completed_at = CURRENT_TIMESTAMP';
      }

      query += ' WHERE id = $2';

      await this.dbPool.query(query, updateData);

      this.emit('offramp_transaction_status_updated', { id, status, providerStatus });
    } catch (error) {
      this.logger.error('Error updating off-ramp transaction status:', error);
      throw error;
    }
  }

  async getSupportedFiatCurrencies(): Promise<FiatCurrency[]> {
    try {
      const result = await this.dbPool.query(
        'SELECT * FROM supported_fiat_currencies WHERE is_active = true ORDER BY code'
      );

      return result.rows.map(row => ({
        code: row.code,
        name: row.name,
        symbol: row.symbol,
        country: row.country,
        minAmount: parseFloat(row.min_amount),
        maxAmount: parseFloat(row.max_amount),
        isActive: row.is_active
      }));
    } catch (error) {
      this.logger.error('Error getting supported fiat currencies:', error);
      throw error;
    }
  }

  async getSupportedCryptoCurrencies(): Promise<CryptoCurrency[]> {
    try {
      const result = await this.dbPool.query(
        'SELECT * FROM supported_crypto_currencies WHERE is_active = true ORDER BY code'
      );

      return result.rows.map(row => ({
        code: row.code,
        name: row.name,
        symbol: row.symbol,
        network: row.network,
        contractAddress: row.contract_address,
        decimals: parseInt(row.decimals),
        minAmount: parseFloat(row.min_amount),
        maxAmount: parseFloat(row.max_amount),
        isActive: row.is_active
      }));
    } catch (error) {
      this.logger.error('Error getting supported crypto currencies:', error);
      throw error;
    }
  }

  async getExchangeRate(fromCurrency: string, toCurrency: string): Promise<number> {
    try {
      // Try to get from cache first
      const cacheKey = `exchange_rate:${fromCurrency}:${toCurrency}`;
      const cachedRate = await this.redisClient.get(cacheKey);

      if (cachedRate) {
        return parseFloat(cachedRate);
      }

      // For demo purposes, use fixed rates
      // In production, integrate with real exchange rate API
      const rates: Record<string, Record<string, number>> = {
        'USD': { 'DLY': 0.1, 'ETH': 0.0005, 'USDC': 1, 'USDT': 1 },
        'EUR': { 'DLY': 0.11, 'ETH': 0.00055, 'USDC': 1.1, 'USDT': 1.1 },
        'GBP': { 'DLY': 0.13, 'ETH': 0.00065, 'USDC': 1.3, 'USDT': 1.3 },
        'DLY': { 'USD': 10, 'EUR': 9.09, 'GBP': 7.69 },
        'ETH': { 'USD': 2000, 'EUR': 1818, 'GBP': 1538 },
        'USDC': { 'USD': 1, 'EUR': 0.91, 'GBP': 0.77 },
        'USDT': { 'USD': 1, 'EUR': 0.91, 'GBP': 0.77 }
      };

      let rate: number;

      if (rates[fromCurrency] && rates[fromCurrency][toCurrency]) {
        rate = rates[fromCurrency][toCurrency];
      } else if (rates[toCurrency] && rates[toCurrency][fromCurrency]) {
        rate = 1 / rates[toCurrency][fromCurrency];
      } else {
        // Fallback rate
        rate = fromCurrency === 'USD' && toCurrency === 'DLY' ? 0.1 : 1;
      }

      // Cache for 5 minutes
      await this.redisClient.setex(cacheKey, 300, rate.toString());

      return rate;
    } catch (error) {
      this.logger.error('Error getting exchange rate:', error);
      // Return fallback rate
      return 0.1; // 1 USD = 10 DLY
    }
  }

  async validateAmounts(
    fiatCurrency: string,
    fiatAmount: number,
    cryptoCurrency: string,
    cryptoAmount: number
  ): Promise<void> {
    // Validate fiat currency
    const fiatCurrencies = await this.getSupportedFiatCurrencies();
    const fiatCurrencyInfo = fiatCurrencies.find(c => c.code === fiatCurrency);

    if (!fiatCurrencyInfo) {
      throw new Error(`Unsupported fiat currency: ${fiatCurrency}`);
    }

    if (fiatAmount < fiatCurrencyInfo.minAmount) {
      throw new Error(`Minimum fiat amount is ${fiatCurrencyInfo.minAmount} ${fiatCurrency}`);
    }

    if (fiatAmount > fiatCurrencyInfo.maxAmount) {
      throw new Error(`Maximum fiat amount is ${fiatCurrencyInfo.maxAmount} ${fiatCurrency}`);
    }

    // Validate crypto currency
    const cryptoCurrencies = await this.getSupportedCryptoCurrencies();
    const cryptoCurrencyInfo = cryptoCurrencies.find(c => c.code === cryptoCurrency);

    if (!cryptoCurrencyInfo) {
      throw new Error(`Unsupported crypto currency: ${cryptoCurrency}`);
    }

    if (cryptoAmount < cryptoCurrencyInfo.minAmount) {
      throw new Error(`Minimum crypto amount is ${cryptoCurrencyInfo.minAmount} ${cryptoCurrency}`);
    }

    if (cryptoAmount > cryptoCurrencyInfo.maxAmount) {
      throw new Error(`Maximum crypto amount is ${cryptoCurrencyInfo.maxAmount} ${cryptoCurrency}`);
    }
  }

  private getMaxAmountForKycTier(kycTier: number): number {
    switch (kycTier) {
      case 0: // tier1
        return 1000;
      case 1: // tier2
        return 10000;
      case 2: // tier3
        return 100000;
      default:
        return 1000;
    }
  }

  async handleTransakWebhook(payload: any, signature: string): Promise<boolean> {
    try {
      // Verify webhook signature
      const expectedSignature = crypto
        .createHmac('sha256', this.transakWebhookSecret)
        .update(JSON.stringify(payload))
        .digest('hex');

      if (signature !== expectedSignature) {
        this.logger.error('Invalid webhook signature');
        return false;
      }

      const eventType = payload.event;
      const orderId = payload.data.orderId;
      const status = payload.data.status;

      this.logger.info(`Processing Transak webhook: ${eventType} for order ${orderId}`);

      // Find transaction by external ID
      const transactionResult = await this.dbPool.query(
        'SELECT * FROM onramp_transactions WHERE external_id = $1',
        [orderId]
      );

      if (transactionResult.rows.length === 0) {
        this.logger.error(`Transaction not found for external ID: ${orderId}`);
        return false;
      }

      const transaction = this.mapOnRampTransactionRow(transactionResult.rows[0]);

      // Map Transak status to internal status
      let internalStatus: OnRampTransaction['status'] = 'pending';

      switch (status) {
        case 'AWAITING_PAYMENT_FROM_USER':
          internalStatus = 'awaiting_payment';
          break;
        case 'PAYMENT_DONE':
          internalStatus = 'payment_received';
          break;
        case 'PROCESSING':
          internalStatus = 'processing';
          break;
        case 'COMPLETED':
          internalStatus = 'completed';
          break;
        case 'FAILED':
          internalStatus = 'failed';
          break;
        case 'CANCELLED':
          internalStatus = 'cancelled';
          break;
        case 'EXPIRED':
          internalStatus = 'expired';
          break;
        case 'REFUNDED':
          internalStatus = 'refunded';
          break;
      }

      // Update transaction status
      await this.updateOnRampTransactionStatus(transaction.id, internalStatus, status);

      // If completed, credit user's balance
      if (internalStatus === 'completed') {
        await this.creditUserBalance(transaction.userId, transaction.cryptoAmount, transaction.cryptoCurrency);
      }

      return true;
    } catch (error) {
      this.logger.error('Error handling Transak webhook:', error);
      return false;
    }
  }

  private async creditUserBalance(userId: string, amount: number, currency: string): Promise<void> {
    try {
      // In a real implementation, this would credit the user's wallet balance
      // For now, just log the action
      this.logger.info(`Crediting ${amount} ${currency} to user ${userId}`);

      // Emit event for other services to handle
      this.emit('balance_credited', { userId, amount, currency });
    } catch (error) {
      this.logger.error('Error crediting user balance:', error);
      throw error;
    }
  }

  async getOnRampStats(): Promise<{
    totalTransactions: number;
    totalVolume: number;
    pending: number;
    completed: number;
    failed: number;
    byCurrency: Record<string, number>;
  }> {
    try {
      const statsResult = await this.dbPool.query(`
        SELECT
          COUNT(*) as total,
          SUM(fiat_amount) as volume,
          COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
          COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed,
          COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed
        FROM onramp_transactions
      `);

      const currencyResult = await this.dbPool.query(`
        SELECT fiat_currency, COUNT(*) as count
        FROM onramp_transactions
        GROUP BY fiat_currency
      `);

      const byCurrency: Record<string, number> = {};
      currencyResult.rows.forEach(row => {
        byCurrency[row.fiat_currency] = parseInt(row.count);
      });

      const stats = statsResult.rows[0];
      return {
        totalTransactions: parseInt(stats.total) || 0,
        totalVolume: parseFloat(stats.volume) || 0,
        pending: parseInt(stats.pending) || 0,
        completed: parseInt(stats.completed) || 0,
        failed: parseInt(stats.failed) || 0,
        byCurrency
      };
    } catch (error) {
      this.logger.error('Error getting on-ramp stats:', error);
      return {
        totalTransactions: 0,
        totalVolume: 0,
        pending: 0,
        completed: 0,
        failed: 0,
        byCurrency: {}
      };
    }
  }

  async getOffRampStats(): Promise<{
    totalTransactions: number;
    totalVolume: number;
    pending: number;
    completed: number;
    failed: number;
    byCurrency: Record<string, number>;
  }> {
    try {
      const statsResult = await this.dbPool.query(`
        SELECT
          COUNT(*) as total,
          SUM(crypto_amount) as volume,
          COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
          COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed,
          COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed
        FROM offramp_transactions
      `);

      const currencyResult = await this.dbPool.query(`
        SELECT crypto_currency, COUNT(*) as count
        FROM offramp_transactions
        GROUP BY crypto_currency
      `);

      const byCurrency: Record<string, number> = {};
      currencyResult.rows.forEach(row => {
        byCurrency[row.crypto_currency] = parseInt(row.count);
      });

      const stats = statsResult.rows[0];
      return {
        totalTransactions: parseInt(stats.total) || 0,
        totalVolume: parseFloat(stats.volume) || 0,
        pending: parseInt(stats.pending) || 0,
        completed: parseInt(stats.completed) || 0,
        failed: parseInt(stats.failed) || 0,
        byCurrency
      };
    } catch (error) {
      this.logger.error('Error getting off-ramp stats:', error);
      return {
        totalTransactions: 0,
        totalVolume: 0,
        pending: 0,
        completed: 0,
        failed: 0,
        byCurrency: {}
      };
    }
  }

  private mapOnRampTransactionRow(row: any): OnRampTransaction {
    return {
      id: row.id,
      userId: row.user_id,
      externalId: row.external_id,
      provider: row.provider as any,
      fiatAmount: parseFloat(row.fiat_amount),
      fiatCurrency: row.fiat_currency,
      cryptoAmount: parseFloat(row.crypto_amount),
      cryptoCurrency: row.crypto_currency,
      exchangeRate: parseFloat(row.exchange_rate),
      paymentMethod: row.payment_method as any,
      paymentProvider: row.payment_provider,
      userEmail: row.user_email,
      userCountry: row.user_country,
      userKycTier: parseInt(row.user_kyc_tier),
      status: row.status as any,
      providerStatus: row.provider_status,
      providerMessage: row.provider_message,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
      expiresAt: row.expires_at ? new Date(row.expires_at) : undefined,
      completedAt: row.completed_at ? new Date(row.completed_at) : undefined,
      metadata: row.metadata || {}
    };
  }

  private mapOffRampTransactionRow(row: any): OffRampTransaction {
    return {
      id: row.id,
      userId: row.user_id,
      externalId: row.external_id,
      provider: row.provider as any,
      cryptoAmount: parseFloat(row.crypto_amount),
      cryptoCurrency: row.crypto_currency,
      fiatAmount: parseFloat(row.fiat_amount),
      fiatCurrency: row.fiat_currency,
      exchangeRate: parseFloat(row.exchange_rate),
      payoutMethod: row.payout_method as any,
      payoutAccountDetails: row.payout_account_details,
      userEmail: row.user_email,
      userCountry: row.user_country,
      userKycTier: parseInt(row.user_kyc_tier),
      status: row.status as any,
      providerStatus: row.provider_status,
      providerMessage: row.provider_message,
      cryptoTxHash: row.crypto_tx_hash,
      cryptoFromAddress: row.crypto_from_address,
      cryptoToAddress: row.crypto_to_address,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
      expiresAt: row.expires_at ? new Date(row.expires_at) : undefined,
      completedAt: row.completed_at ? new Date(row.completed_at) : undefined,
      metadata: row.metadata || {}
    };
  }
}