import { Pool } from 'pg';
import Redis from 'ioredis';
import { EventEmitter } from 'events';
import { config } from 'dotenv';
import axios, { AxiosError } from 'axios';
import { Logger } from '../utils/logger';

config();

export interface PriceData {
  pair: string;
  price: number;
  volume24h: number;
  change24h: number;
  high24h: number;
  low24h: number;
  timestamp: Date;
  source: 'mock' | 'dex' | 'live' | 'calculated' | 'database';
}

export interface MarketData {
  marketCap: number;
  totalVolume: number;
  circulatingSupply: number;
  maxSupply: number;
}

export interface PriceOracleConfig {
  mode: 'mock' | 'dex' | 'live';
  updateIntervalMs: number;
  cacheTTLSeconds: number;
  supportedPairs: string[];
  dlyBasePrice: number;
  dlyVolatility: number;
  mockPrice: number;
  dexSpreadPercent: number;
}

export class PriceOracleService extends EventEmitter {
  private dbPool: Pool;
  private redisClient: Redis;
  private updateInterval: NodeJS.Timeout | null = null;
  private isRunning = false;
  private logger: Logger;
  private config: PriceOracleConfig;

  constructor(dbPool: Pool, redisClient: Redis) {
    super();
    this.dbPool = dbPool;
    this.redisClient = redisClient;
    this.logger = new Logger('PriceOracleService');
    this.config = this.loadConfig();
  }

  private loadConfig(): PriceOracleConfig {
    const mode = (process.env.PRICE_MODE || 'mock') as 'mock' | 'dex' | 'live';

    return {
      mode,
      updateIntervalMs: parseInt(process.env.PRICE_UPDATE_INTERVAL_MS || '30000'),
      cacheTTLSeconds: parseInt(process.env.PRICE_CACHE_TTL_SECONDS || '60'),
      supportedPairs: (process.env.SUPPORTED_TRADING_PAIRS || 'DLY/USDT,DLY/BTC,DLY/ETH,DLY/BNB,DLY/USDC,DLY/PKR,DLY/AED,DLY/EUR').split(','),
      dlyBasePrice: parseFloat(process.env.DLY_BASE_PRICE || '0.85'),
      dlyVolatility: parseFloat(process.env.DLY_VOLATILITY || '0.02'),
      mockPrice: parseFloat(process.env.MOCK_PRICE || '0.85'),
      dexSpreadPercent: parseFloat(process.env.DEX_SPREAD_PERCENT || '0.5'),
    };
  }

  /**
   * Start the price oracle service
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      this.logger.warn('PriceOracleService is already running');
      return;
    }

    this.logger.info(`🚀 Starting PriceOracleService in ${this.config.mode} mode...`);
    this.isRunning = true;

    // Initial price fetch
    try {
      await this.fetchAllPrices();
    } catch (error) {
      this.logger.error('Initial price fetch failed:', error);
    }

    // Set up periodic updates
    this.updateInterval = setInterval(async () => {
      try {
        await this.fetchAllPrices();
      } catch (error) {
        this.logger.error('Error in periodic price update:', error);
      }
    }, this.config.updateIntervalMs);

    this.logger.info(`✅ PriceOracleService started in ${this.config.mode} mode`);
  }

  /**
   * Stop the price oracle service
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.logger.info('🛑 Stopping PriceOracleService...');
    this.isRunning = false;

    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }

    try {
      await this.redisClient.quit();
      this.logger.info('✅ PriceOracleService stopped');
    } catch (error) {
      this.logger.error('Error stopping Redis client:', error);
    }
  }

  /**
   * Fetch prices for all supported pairs based on current mode
   */
  private async fetchAllPrices(): Promise<void> {
    this.logger.info(`📈 Fetching prices in ${this.config.mode} mode...`);

    try {
      let allPrices: PriceData[] = [];

      switch (this.config.mode) {
        case 'mock':
          allPrices = this.generateMockPrices();
          break;
        case 'dex':
          allPrices = await this.generateDEXPrices();
          break;
        case 'live':
          allPrices = await this.generateLivePrices();
          break;
        default:
          this.logger.warn(`Unknown mode: ${this.config.mode}, falling back to mock`);
          allPrices = this.generateMockPrices();
      }

      // Store in Redis for fast access
      await this.storePricesInRedis(allPrices);

      // Store in database for historical tracking
      await this.storePricesInDatabase(allPrices);

      // Broadcast via WebSocket
      await this.broadcastPriceUpdates(allPrices);

      this.logger.info(`✅ Generated ${allPrices.length} price updates in ${this.config.mode} mode`);
    } catch (error) {
      this.logger.error('❌ Error fetching prices:', error);
      throw error;
    }
  }

  /**
   * Helper method to get DLY trading volume
   */
  private async getDLYVolume(): Promise<number> {
    try {
      // In a real system, this would query the trades table
      const result = await this.dbPool.query(
        `SELECT COALESCE(SUM(amount * price), 0) as volume
         FROM trades
         WHERE executed_at >= NOW() - INTERVAL '24 hours'`
      );
      return Number(result.rows[0]?.volume) || 2500000;
    } catch (error) {
      this.logger.warn('Error getting DLY volume:', error);
      return 2500000; // Default volume
    }
  }

  /**
   * Helper method to get DLY 24h price change
   */
  private async getDLY24hChange(): Promise<number> {
    try {
      const result = await this.dbPool.query(
        `SELECT
           (SELECT price FROM price_history
            WHERE pair = 'DLY/USDT'
            ORDER BY timestamp DESC LIMIT 1) as current_price,
           (SELECT price FROM price_history
            WHERE pair = 'DLY/USDT' AND timestamp >= NOW() - INTERVAL '24 hours'
            ORDER BY timestamp ASC LIMIT 1) as price_24h_ago`
      );

      const currentPrice = Number(result.rows[0]?.current_price) || this.config.dlyBasePrice;
      const price24hAgo = Number(result.rows[0]?.price_24h_ago) || this.config.dlyBasePrice;

      if (price24hAgo > 0) {
        return ((currentPrice - price24hAgo) / price24hAgo) * 100;
      }
      return 2.5; // Default change
    } catch (error) {
      this.logger.warn('Error getting DLY 24h change:', error);
      return 2.5;
    }
  }

  /**
   * Generate mock prices for testing
   */
  private generateMockPrices(): PriceData[] {
    const prices: PriceData[] = [];
    const basePrice = this.config.mockPrice;
    const timestamp = new Date();

    // Mock exchange rates for different quote currencies
    const exchangeRates: Record<string, number> = {
      'USDT': 1,
      'BTC': 0.0000154, // ~$65,000 per BTC
      'ETH': 0.0002857, // ~$3,500 per ETH
      'BNB': 0.001724, // ~$580 per BNB
      'USDC': 1,
      'PKR': 282, // Pakistani Rupee
      'AED': 3.67, // UAE Dirham
      'EUR': 0.92 // Euro
    };

    // Add some randomness to make it look realistic
    const randomFactor = 1 + (Math.random() * 0.04 - 0.02); // ±2%

    for (const pair of this.config.supportedPairs) {
      const quoteCurrency = pair.split('/')[1];
      const exchangeRate = exchangeRates[quoteCurrency] || 1;
      const price = basePrice * exchangeRate * randomFactor;

      // Add some variation between pairs
      const pairVariation = 1 + (Math.random() * 0.02 - 0.01); // ±1%

      const finalPrice = price * pairVariation;
      const volume = 1000000 + Math.random() * 2000000; // 1M-3M volume
      const change = (Math.random() * 4 - 2); // -2% to +2%

      prices.push({
        pair,
        price: finalPrice,
        volume24h: volume,
        change24h: change,
        high24h: finalPrice * (1 + Math.random() * 0.05), // 0-5% above price
        low24h: finalPrice * (1 - Math.random() * 0.05), // 0-5% below price
        timestamp,
        source: 'mock'
      });
    }

    return prices;
  }

  /**
   * Generate DEX-like prices with spread
   */
  private async generateDEXPrices(): Promise<PriceData[]> {
    const prices: PriceData[] = [];
    const timestamp = new Date();

    try {
      // Get current DLY price from database or use base price
      const dlyPriceResult = await this.dbPool.query(
        `SELECT price FROM price_history
         WHERE pair = 'DLY/USDT'
         ORDER BY timestamp DESC LIMIT 1`
      );

      let basePrice = this.config.dlyBasePrice;
      if (dlyPriceResult.rows.length > 0) {
        basePrice = Number(dlyPriceResult.rows[0].price);
      }

      // Apply DEX spread (bid-ask spread simulation)
      const spreadPercent = this.config.dexSpreadPercent / 100; // Convert to decimal

      // Get trading volume for realistic volume numbers
      const volume = await this.getDLYVolume();
      const change24h = await this.getDLY24hChange();

      // Exchange rates for different quote currencies
      const exchangeRates: Record<string, number> = {
        'USDT': 1,
        'BTC': 0.0000154,
        'ETH': 0.0002857,
        'BNB': 0.001724,
        'USDC': 1,
        'PKR': 282,
        'AED': 3.67,
        'EUR': 0.92
      };

      for (const pair of this.config.supportedPairs) {
        const quoteCurrency = pair.split('/')[1];
        const exchangeRate = exchangeRates[quoteCurrency] || 1;

        // Apply spread: mid price ± spread/2
        const midPrice = basePrice * exchangeRate;
        const spread = midPrice * spreadPercent;

        // For DEX mode, we simulate bid/ask spread
        const price = midPrice + (Math.random() * spread - spread/2);

        // Add some realistic noise
        const noise = 1 + (Math.random() * 0.01 - 0.005); // ±0.5%

        const finalPrice = price * noise;
        const pairVolume = volume * (0.5 + Math.random() * 1.0); // 50-150% of DLY volume
        const pairChange = change24h * (0.8 + Math.random() * 0.4); // 80-120% of DLY change

        prices.push({
          pair,
          price: finalPrice,
          volume24h: pairVolume,
          change24h: pairChange,
          high24h: finalPrice * (1 + Math.random() * 0.03 + Math.abs(pairChange)/100), // 0-3% + change
          low24h: finalPrice * (1 - Math.random() * 0.03 - Math.abs(pairChange)/100), // 0-3% - change
          timestamp,
          source: 'dex'
        });
      }
    } catch (error) {
      this.logger.error('Error generating DEX prices:', error);
      // Fall back to mock prices if DEX generation fails
      return this.generateMockPrices();
    }

    return prices;
  }

  /**
   * Generate live prices from external APIs
   */
  private async generateLivePrices(): Promise<PriceData[]> {
    const prices: PriceData[] = [];
    const timestamp = new Date();

    try {
      // Try to get DLY price from a live source (simulated for now)
      // In a real implementation, this would fetch from actual APIs

      // For now, we'll simulate live prices with more volatility
      const basePrice = this.config.dlyBasePrice;
      const volatility = this.config.dlyVolatility * 2; // Higher volatility for live mode

      // Get real trading data if available
      const volume = await this.getDLYVolume();
      const change24h = await this.getDLY24hChange();

      // Exchange rates (would come from live forex APIs in production)
      const exchangeRates: Record<string, number> = {
        'USDT': 1,
        'BTC': 0.0000154,
        'ETH': 0.0002857,
        'BNB': 0.001724,
        'USDC': 1,
        'PKR': 282,
        'AED': 3.67,
        'EUR': 0.92
      };

      // Simulate market movement
      const marketTrend = Math.sin(Date.now() / 1000000) * 0.02; // Slow oscillation
      const randomShock = (Math.random() * 2 - 1) * volatility; // Random shock

      for (const pair of this.config.supportedPairs) {
        const quoteCurrency = pair.split('/')[1];
        const exchangeRate = exchangeRates[quoteCurrency] || 1;

        // Apply market trend and random shock
        const price = basePrice * exchangeRate * (1 + marketTrend + randomShock);

        // Add pair-specific noise
        const pairNoise = 1 + (Math.random() * 0.02 - 0.01); // ±1%

        const finalPrice = price * pairNoise;
        const pairVolume = volume * (0.3 + Math.random() * 1.4); // 30-170% of DLY volume
        const pairChange = change24h * (0.6 + Math.random() * 0.8); // 60-140% of DLY change

        prices.push({
          pair,
          price: finalPrice,
          volume24h: pairVolume,
          change24h: pairChange,
          high24h: finalPrice * (1 + Math.random() * 0.05 + Math.abs(pairChange)/100), // 0-5% + change
          low24h: finalPrice * (1 - Math.random() * 0.05 - Math.abs(pairChange)/100), // 0-5% - change
          timestamp,
          source: 'live'
        });
      }
    } catch (error) {
      this.logger.error('Error generating live prices:', error);
      // Fall back to DEX prices if live generation fails
      return this.generateDEXPrices();
    }

    return prices;
  }

  /**
   * Calculate median of an array (helper method)
   */
  private calculateMedian(arr: number[]): number {
    if (arr.length === 0) return 0;

    const sorted = [...arr].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);

    if (sorted.length % 2 === 0) {
      return (sorted[middle - 1] + sorted[middle]) / 2;
    }
    return sorted[middle];
  }

  /**
   * Calculate DLY price based on market factors
   */
  private async calculateDLYPrice(): Promise<number> {
    try {
      // Get order book depth
      const orderBookDepth = await this.getOrderBookDepth();

      // Get recent trading activity
      const tradingActivity = await this.getTradingActivity();

      // Get market sentiment from external sources
      const marketSentiment = await this.getMarketSentiment();

      // Base calculation with multiple factors
      let calculatedPrice = this.config.dlyBasePrice;

      // Adjust based on order book depth (bid/ask ratio)
      if (orderBookDepth.bidAskRatio > 1.2) {
        calculatedPrice *= 1.02; // More bids than asks
      } else if (orderBookDepth.bidAskRatio < 0.8) {
        calculatedPrice *= 0.98; // More asks than bids
      }

      // Adjust based on trading volume
      if (tradingActivity.volume24h > 5000000) {
        calculatedPrice *= 1.01; // High volume
      } else if (tradingActivity.volume24h < 1000000) {
        calculatedPrice *= 0.99; // Low volume
      }

      // Adjust based on market sentiment
      if (marketSentiment > 0.6) {
        calculatedPrice *= 1.015; // Bullish sentiment
      } else if (marketSentiment < 0.4) {
        calculatedPrice *= 0.985; // Bearish sentiment
      }

      // Add some controlled randomness (volatility)
      const randomFactor = 1 + (Math.random() * 2 - 1) * this.config.dlyVolatility;
      calculatedPrice *= randomFactor;

      // Ensure price stays within reasonable bounds
      calculatedPrice = Math.max(0.01, Math.min(100, calculatedPrice));

      return Number(calculatedPrice.toFixed(8));
    } catch (error) {
      this.logger.error('Error calculating DLY price:', error);
      // Fallback with some randomness
      const randomFactor = 1 + (Math.random() * 2 - 1) * this.config.dlyVolatility;
      return Number((this.config.dlyBasePrice * randomFactor).toFixed(8));
    }
  }

  /**
   * Get order book depth for DLY/USDT
   */
  private async getOrderBookDepth(): Promise<{ bidAskRatio: number; totalBids: number; totalAsks: number }> {
    try {
      const result = await this.dbPool.query(
        `SELECT
           SUM(CASE WHEN side = 'buy' THEN amount * price ELSE 0 END) as total_bids,
           SUM(CASE WHEN side = 'sell' THEN amount * price ELSE 0 END) as total_asks
         FROM orders
         WHERE pair = 'DLY/USDT' AND status = 'open'`
      );

      const totalBids = Number(result.rows[0]?.total_bids) || 100000;
      const totalAsks = Number(result.rows[0]?.total_asks) || 100000;
      const bidAskRatio = totalAsks > 0 ? totalBids / totalAsks : 1;

      return { bidAskRatio, totalBids, totalAsks };
    } catch (error) {
      this.logger.warn('Error getting order book depth:', error);
      return { bidAskRatio: 1, totalBids: 100000, totalAsks: 100000 };
    }
  }

  /**
   * Get recent trading activity for DLY
   */
  private async getTradingActivity(): Promise<{ volume24h: number; tradeCount24h: number; avgTradeSize: number }> {
    try {
      const result = await this.dbPool.query(
        `SELECT
           COUNT(*) as trade_count,
           COALESCE(SUM(amount * price), 0) as volume,
           COALESCE(AVG(amount), 0) as avg_trade_size
         FROM trades
         WHERE executed_at >= NOW() - INTERVAL '24 hours'`
      );

      return {
        volume24h: Number(result.rows[0]?.volume) || 2500000,
        tradeCount24h: Number(result.rows[0]?.trade_count) || 100,
        avgTradeSize: Number(result.rows[0]?.avg_trade_size) || 25000
      };
    } catch (error) {
      this.logger.warn('Error getting trading activity:', error);
      return { volume24h: 2500000, tradeCount24h: 100, avgTradeSize: 25000 };
    }
  }

  /**
   * Get market sentiment (simulated for now)
   */
  private async getMarketSentiment(): Promise<number> {
    // In a real system, this would analyze:
    // 1. Social media sentiment
    // 2. News sentiment
    // 3. Market indicators
    // For now, return a random value between 0.3 and 0.7
    return 0.3 + Math.random() * 0.4;
  }

  /**
   * Get fallback prices when external APIs fail
   */
  private getFallbackPrices(): PriceData[] {
    const fallbackPrices: Record<string, number> = {
      'DLY/USDT': 0.85,
      'DLY/BTC': 0.000013,
      'DLY/ETH': 0.00024,
      'DLY/BNB': 0.0015,
      'DLY/USDC': 0.85,
      'DLY/PKR': 240,
      'DLY/AED': 3.12,
      'DLY/EUR': 0.78
    };

    return Object.entries(fallbackPrices).map(([pair, price]) => ({
      pair,
      price,
      volume24h: 1000000,
      change24h: 0.5,
      high24h: price * 1.02,
      low24h: price * 0.98,
      timestamp: new Date(),
      source: 'calculated'
    }));
  }

  /**
   * Store prices in Redis for fast access
   */
  private async storePricesInRedis(prices: PriceData[]): Promise<void> {
    try {
      const pipeline = this.redisClient.pipeline();

      for (const price of prices) {
        const key = `price:${price.pair}`;
        pipeline.set(key, JSON.stringify(price));
        pipeline.expire(key, this.config.cacheTTLSeconds);
      }

      // Also store a summary of all prices
      const summary = prices.reduce((acc, price) => {
        acc[price.pair] = {
          price: price.price,
          change24h: price.change24h,
          volume24h: price.volume24h,
          timestamp: price.timestamp.toISOString()
        };
        return acc;
      }, {} as Record<string, any>);

      pipeline.set('price:summary', JSON.stringify(summary));
      pipeline.expire('price:summary', this.config.cacheTTLSeconds);

      // Store individual pair summaries for quick access
      for (const price of prices) {
        const summaryKey = `price:${price.pair}:summary`;
        const pairSummary = {
          price: price.price,
          change24h: price.change24h,
          volume24h: price.volume24h,
          high24h: price.high24h,
          low24h: price.low24h,
          timestamp: price.timestamp.toISOString()
        };
        pipeline.set(summaryKey, JSON.stringify(pairSummary));
        pipeline.expire(summaryKey, this.config.cacheTTLSeconds);
      }

      await pipeline.exec();
      this.logger.debug(`Stored ${prices.length} prices in Redis`);
    } catch (error) {
      this.logger.error('Error storing prices in Redis:', error);
      throw error;
    }
  }

  /**
   * Store prices in database for historical tracking
   */
  private async storePricesInDatabase(prices: PriceData[]): Promise<void> {
    const client = await this.dbPool.connect();

    try {
      await client.query('BEGIN');

      // Use batch insert for better performance
      const values = prices.map((price, index) => {
        const offset = index * 7;
        return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7})`;
      }).join(', ');

      const params = prices.flatMap(price => [
        price.pair,
        price.price,
        price.volume24h,
        price.change24h,
        price.high24h,
        price.low24h,
        price.timestamp
      ]);

      await client.query(
        `INSERT INTO price_history (pair, price, volume, change_24h, high_24h, low_24h, timestamp)
         VALUES ${values}
         ON CONFLICT DO NOTHING`,
        params
      );

      // Clean up old records (keep 90 days of history)
      await client.query(
        `DELETE FROM price_history WHERE timestamp < NOW() - INTERVAL '90 days'`
      );

      await client.query('COMMIT');
      this.logger.debug(`Stored ${prices.length} prices in database`);
    } catch (error) {
      await client.query('ROLLBACK');
      this.logger.error('Error storing prices in database:', error);

      // Fallback to individual inserts if batch fails
      await this.storePricesIndividually(prices, client);
    } finally {
      client.release();
    }
  }

  /**
   * Fallback method for storing prices individually
   */
  private async storePricesIndividually(prices: PriceData[], client: any): Promise<void> {
    try {
      for (const price of prices) {
        await client.query(
          `INSERT INTO price_history (pair, price, volume, change_24h, high_24h, low_24h, timestamp)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT DO NOTHING`,
          [
            price.pair,
            price.price,
            price.volume24h,
            price.change24h,
            price.high24h,
            price.low24h,
            price.timestamp
          ]
        );
      }
      this.logger.info('Fallback: Stored prices individually');
    } catch (error) {
      this.logger.error('Error in fallback price storage:', error);
    }
  }

  /**
   * Broadcast price updates via WebSocket
   */
  private async broadcastPriceUpdates(prices: PriceData[]): Promise<void> {
    try {
      // Emit price update event for WebSocket connections
      this.emit('priceUpdate', {
        prices,
        timestamp: new Date(),
        source: 'price-oracle'
      });

      // Also emit individual pair updates for specific subscriptions
      for (const price of prices) {
        this.emit(`priceUpdate:${price.pair}`, {
          pair: price.pair,
          price: price.price,
          change24h: price.change24h,
          volume24h: price.volume24h,
          timestamp: price.timestamp
        });
      }

      this.logger.debug(`📡 Broadcasting ${prices.length} price updates`);
    } catch (error) {
      this.logger.error('Error broadcasting price updates:', error);
    }
  }

  /**
   * Get current price for a specific pair
   */
  async getPrice(pair: string): Promise<PriceData | null> {
    // Validate input
    if (!pair || typeof pair !== 'string') {
      this.logger.warn('Invalid pair parameter:', pair);
      return null;
    }

    // Normalize pair format (uppercase, replace dash with slash if needed)
    const normalizedPair = pair.toUpperCase().replace('-', '/');

    // Validate pair format
    const validPairs = ['DLY/USDT', 'DLY/BTC', 'DLY/ETH', 'DLY/BNB', 'DLY/USDC', 'DLY/PKR', 'DLY/AED', 'DLY/EUR'];
    if (!validPairs.includes(normalizedPair)) {
      this.logger.warn(`Unsupported pair: ${normalizedPair}. Valid pairs: ${validPairs.join(', ')}`);
      return null;
    }

    try {

      // Try Redis first (fastest)
      const cached = await this.redisClient.get(`price:${normalizedPair}`);
      if (cached) {
        try {
          const priceData = JSON.parse(cached);
          // Validate cached data structure
          if (this.validatePriceData(priceData)) {
            this.logger.debug(`Cache hit for ${normalizedPair}: $${priceData.price}`);
            return priceData;
          } else {
            this.logger.warn(`Invalid cached data structure for ${normalizedPair}`);
          }
        } catch (parseError) {
          this.logger.error(`Error parsing cached price for ${normalizedPair}:`, parseError);
        }
      }

      // Fallback to database
      this.logger.debug(`Cache miss for ${normalizedPair}, querying database...`);
      const result = await this.dbPool.query(
        `SELECT * FROM price_history
         WHERE pair = $1
         ORDER BY timestamp DESC
         LIMIT 1`,
        [normalizedPair]
      );

      if (result.rows.length > 0) {
        const row = result.rows[0];
        const priceData = {
          pair: row.pair,
          price: Number(row.price),
          volume24h: Number(row.volume),
          change24h: Number(row.change_24h),
          high24h: Number(row.high_24h),
          low24h: Number(row.low_24h),
          timestamp: row.timestamp,
          source: 'database'
        };

        // Cache the database result in Redis for future requests
        try {
          await this.redisClient.setex(
            `price:${normalizedPair}`,
            this.config.cacheTTLSeconds,
            JSON.stringify(priceData)
          );
          this.logger.debug(`Cached database result for ${normalizedPair} in Redis`);
        } catch (cacheError) {
          this.logger.warn(`Failed to cache price for ${normalizedPair}:`, cacheError);
        }

        return priceData;
      }

      // If no data found, check if we should trigger a price fetch
      this.logger.warn(`No price data found for ${normalizedPair}`);

      // For DLY pairs, try to calculate price
      if (normalizedPair.startsWith('DLY/')) {
        try {
          const calculatedPrice = await this.calculateDLYPrice();
          const fallbackData: PriceData = {
            pair: normalizedPair,
            price: calculatedPrice,
            volume24h: await this.getDLYVolume(),
            change24h: await this.getDLY24hChange(),
            high24h: calculatedPrice * 1.05,
            low24h: calculatedPrice * 0.95,
            timestamp: new Date(),
            source: 'calculated'
          };

          // Cache the calculated price
          await this.redisClient.setex(
            `price:${normalizedPair}`,
            Math.min(300, this.config.cacheTTLSeconds), // Shorter TTL for calculated prices
            JSON.stringify(fallbackData)
          );

          return fallbackData;
        } catch (calcError) {
          this.logger.error(`Failed to calculate fallback price for ${normalizedPair}:`, calcError);
        }
      }

      return null;
    } catch (error) {
      this.logger.error(`Error getting price for ${normalizedPair}:`, error);

      // Return fallback price for critical pairs
      const fallbackPrices: Record<string, number> = {
        'DLY/USDT': this.config.dlyBasePrice,
        'DLY/BTC': this.config.dlyBasePrice / 65000,
        'DLY/ETH': this.config.dlyBasePrice / 3500,
        'DLY/BNB': this.config.dlyBasePrice / 580,
        'DLY/USDC': this.config.dlyBasePrice,
        'DLY/PKR': this.config.dlyBasePrice * 282,
        'DLY/AED': this.config.dlyBasePrice * 3.67,
        'DLY/EUR': this.config.dlyBasePrice * 0.92
      };

      if (fallbackPrices[normalizedPair]) {
        const price = fallbackPrices[normalizedPair];
        return {
          pair: normalizedPair,
          price: price,
          volume24h: 1000000,
          change24h: 0,
          high24h: price * 1.05,
          low24h: price * 0.95,
          timestamp: new Date(),
          source: 'emergency_fallback'
        };
      }

      return null;
    }
  }

  /**
   * Validate price data structure
   */
  private validatePriceData(data: any): boolean {
    if (!data || typeof data !== 'object') {
      return false;
    }

    const requiredFields = ['pair', 'price', 'volume24h', 'change24h', 'high24h', 'low24h', 'timestamp', 'source'];

    // Check all required fields exist
    for (const field of requiredFields) {
      if (!(field in data)) {
        return false;
      }
    }

    // Validate field types and values
    if (typeof data.pair !== 'string' || data.pair.length === 0) {
      return false;
    }

    if (typeof data.price !== 'number' || !isFinite(data.price) || data.price <= 0) {
      return false;
    }

    if (typeof data.volume24h !== 'number' || !isFinite(data.volume24h) || data.volume24h < 0) {
      return false;
    }

    if (typeof data.change24h !== 'number' || !isFinite(data.change24h)) {
      return false;
    }

    if (typeof data.high24h !== 'number' || !isFinite(data.high24h) || data.high24h <= 0) {
      return false;
    }

    if (typeof data.low24h !== 'number' || !isFinite(data.low24h) || data.low24h <= 0) {
      return false;
    }

    if (!(data.timestamp instanceof Date) && (typeof data.timestamp !== 'string' || isNaN(Date.parse(data.timestamp)))) {
      return false;
    }

    if (typeof data.source !== 'string' || data.source.length === 0) {
      return false;
    }

    // Additional business logic validation
    if (data.high24h < data.low24h) {
      return false;
    }

    if (data.price < data.low24h || data.price > data.high24h) {
      // Price can be outside 24h range in volatile markets, but log it
      this.logger.debug(`Price ${data.price} outside 24h range [${data.low24h}, ${data.high24h}] for ${data.pair}`);
    }

    return true;
  }

  /**
   * Get price history for a pair
   */
  async getPriceHistory(pair: string, timeframe: '1h' | '24h' | '7d' | '30d'): Promise<PriceData[]> {
    // Validate input
    if (!pair || typeof pair !== 'string') {
      this.logger.warn('Invalid pair parameter for price history:', pair);
      return [];
    }

    const normalizedPair = pair.toUpperCase().replace('-', '/');

    // Validate timeframe
    const validTimeframes = ['1h', '24h', '7d', '30d'];
    if (!validTimeframes.includes(timeframe)) {
      this.logger.warn(`Invalid timeframe: ${timeframe}. Valid timeframes: ${validTimeframes.join(', ')}`);
      return [];
    }

    const intervals: Record<string, string> = {
      '1h': '1 hour',
      '24h': '24 hours',
      '7d': '7 days',
      '30d': '30 days'
    };

    const interval = intervals[timeframe];

    try {
      // Check Redis cache for recent history
      const cacheKey = `price:history:${normalizedPair}:${timeframe}`;
      const cached = await this.redisClient.get(cacheKey);

      if (cached) {
        try {
          const cachedData = JSON.parse(cached);
          if (Array.isArray(cachedData) && cachedData.length > 0) {
            this.logger.debug(`Cache hit for ${normalizedPair} ${timeframe} history (${cachedData.length} records)`);
            return cachedData;
          }
        } catch (parseError) {
          this.logger.warn(`Error parsing cached history for ${normalizedPair}:`, parseError);
        }
      }

      // Query database
      this.logger.debug(`Fetching ${timeframe} price history for ${normalizedPair} from database...`);
      const result = await this.dbPool.query(
        `SELECT * FROM price_history
         WHERE pair = $1 AND timestamp >= NOW() - $2::interval
         ORDER BY timestamp ASC`,
        [normalizedPair, interval]
      );

      const priceHistory = result.rows.map(row => ({
        pair: row.pair,
        price: Number(row.price),
        volume24h: Number(row.volume),
        change24h: Number(row.change_24h),
        high24h: Number(row.high_24h),
        low24h: Number(row.low_24h),
        timestamp: row.timestamp,
        source: 'database'
      }));

      // Cache the result (shorter TTL for history data)
      if (priceHistory.length > 0) {
        try {
          await this.redisClient.setex(
            cacheKey,
            Math.min(60, this.config.cacheTTLSeconds), // 60 seconds for history data
            JSON.stringify(priceHistory)
          );
        } catch (cacheError) {
          this.logger.warn(`Failed to cache price history for ${normalizedPair}:`, cacheError);
        }
      }

      this.logger.info(`Retrieved ${priceHistory.length} price history records for ${normalizedPair} (${timeframe})`);
      return priceHistory;
    } catch (error) {
      this.logger.error(`Error getting price history for ${normalizedPair}:`, error);

      // Return empty array for non-critical errors
      if (error.message?.includes('relation "price_history" does not exist')) {
        this.logger.error('Price history table does not exist. Run database migrations.');
      }

      return [];
    }
  }

  /**
   * Get market data for DLY token
   */
  async getDLYMarketData(): Promise<MarketData> {
    try {
      // Calculate market cap based on circulating supply and price
      const dlyPrice = await this.getPrice('DLY/USDT');
      const price = dlyPrice ? dlyPrice.price : 0.85;

      // Mock data for demo
      return {
        marketCap: price * 100000000, // 100M circulating supply
        totalVolume: 2500000,
        circulatingSupply: 100000000,
        maxSupply: 1000000000
      };
    } catch (error) {
      this.logger.error('Error getting DLY market data:', error);
      return {
        marketCap: 85000000,
        totalVolume: 2500000,
        circulatingSupply: 100000000,
        maxSupply: 1000000000
      };
    }
  }

  /**
   * Get current price configuration for admin panel
   */
  async getConfig(): Promise<PriceOracleConfig> {
    try {
      // Return a copy of the current configuration
      return {
        ...this.config,
        // Don't expose sensitive data like API keys if they exist
        apiKeys: undefined
      };
    } catch (error) {
      this.logger.error('Error getting price configuration:', error);
      throw error;
    }
  }

  /**
   * Update price configuration from admin panel
   */
  async updateConfig(updates: Partial<PriceOracleConfig>): Promise<PriceOracleConfig> {
    try {
      // Validate updates
      if (updates.mode && !['mock', 'dex', 'live'].includes(updates.mode)) {
        throw new Error('Invalid price mode. Must be one of: mock, dex, live');
      }

      if (updates.mockPrice !== undefined && (updates.mockPrice <= 0 || updates.mockPrice > 1000)) {
        throw new Error('Mock price must be between 0 and 1000');
      }

      if (updates.dlyBasePrice !== undefined && (updates.dlyBasePrice <= 0 || updates.dlyBasePrice > 1000)) {
        throw new Error('DLY base price must be between 0 and 1000');
      }

      if (updates.dexSpreadPercent !== undefined && (updates.dexSpreadPercent < 0 || updates.dexSpreadPercent > 100)) {
        throw new Error('DEX spread percent must be between 0 and 100');
      }

      if (updates.dlyVolatility !== undefined && (updates.dlyVolatility < 0 || updates.dlyVolatility > 1)) {
        throw new Error('DLY volatility must be between 0 and 1');
      }

      if (updates.updateIntervalMs !== undefined && updates.updateIntervalMs < 1000) {
        throw new Error('Update interval must be at least 1000ms (1 second)');
      }

      if (updates.cacheTTLSeconds !== undefined && updates.cacheTTLSeconds < 1) {
        throw new Error('Cache TTL must be at least 1 second');
      }

      // Update configuration
      const newConfig = {
        ...this.config,
        ...updates
      };

      // Update environment variables (in-memory only for this session)
      // In production, you might want to persist to a config file or database
      process.env.PRICE_MODE = newConfig.mode;
      process.env.MOCK_PRICE = newConfig.mockPrice.toString();
      process.env.DLY_BASE_PRICE = newConfig.dlyBasePrice.toString();
      process.env.DEX_SPREAD_PERCENT = newConfig.dexSpreadPercent.toString();
      process.env.DLY_VOLATILITY = newConfig.dlyVolatility.toString();
      process.env.PRICE_UPDATE_INTERVAL_MS = newConfig.updateIntervalMs.toString();
      process.env.PRICE_CACHE_TTL_SECONDS = newConfig.cacheTTLSeconds.toString();

      // Update the service configuration
      this.config = newConfig;

      this.logger.info('Price configuration updated:', {
        mode: newConfig.mode,
        mockPrice: newConfig.mockPrice,
        dlyBasePrice: newConfig.dlyBasePrice,
        dexSpreadPercent: newConfig.dexSpreadPercent
      });

      // Force a price refresh to apply new configuration
      this.fetchAllPrices().catch(error => {
        this.logger.error('Error refreshing prices after config update:', error);
      });

      return newConfig;
    } catch (error) {
      this.logger.error('Error updating price configuration:', error);
      throw error;
    }
  }

  /**
   * Get price mode information for admin panel
   */
  async getModeInfo(): Promise<{
    currentMode: string;
    availableModes: Array<{ value: string; label: string; description: string }>;
    modeDetails: Record<string, { description: string; useCase: string; requirements: string[] }>;
  }> {
    return {
      currentMode: this.config.mode,
      availableModes: [
        {
          value: 'mock',
          label: 'Mock Mode',
          description: 'Generates simulated prices for testing and development'
        },
        {
          value: 'dex',
          label: 'DEX Mode',
          description: 'Simulates decentralized exchange prices with configurable spread'
        },
        {
          value: 'live',
          label: 'Live Mode',
          description: 'Generates realistic prices with market volatility (simulated)'
        }
      ],
      modeDetails: {
        mock: {
          description: 'Generates deterministic prices based on mock exchange rates',
          useCase: 'Development, testing, demo environments',
          requirements: ['No external API keys needed', 'Stable price generation']
        },
        dex: {
          description: 'Simulates DEX trading with bid-ask spreads and market depth',
          useCase: 'Staging environments, DEX-like simulations',
          requirements: ['Database connection for historical data', 'Redis for caching']
        },
        live: {
          description: 'Generates realistic market prices with volatility and trends',
          useCase: 'Production-like environments, realistic simulations',
          requirements: ['Database for trading data', 'Redis for performance', 'Market data sources']
        }
      }
    };
  }

  /**
   * Get price statistics for admin panel
   */
  async getPriceStats(): Promise<{
    totalPairs: number;
    lastUpdate: Date | null;
    cacheHitRate: number;
    averagePrice: number;
    priceRange: { min: number; max: number };
    modeStats: Record<string, { count: number; percentage: number }>;
  }> {
    try {
      // Get all current prices
      const allPrices = await Promise.all(
        this.config.supportedPairs.map(pair => this.getPrice(pair))
      );

      const validPrices = allPrices.filter(p => p !== null) as PriceData[];

      // Calculate statistics
      const prices = validPrices.map(p => p.price);
      const sources = validPrices.map(p => p.source);

      // Count sources
      const sourceCounts: Record<string, number> = {};
      sources.forEach(source => {
        sourceCounts[source] = (sourceCounts[source] || 0) + 1;
      });

      // Calculate mode stats
      const modeStats: Record<string, { count: number; percentage: number }> = {};
      Object.entries(sourceCounts).forEach(([source, count]) => {
        modeStats[source] = {
          count,
          percentage: (count / validPrices.length) * 100
        };
      });

      return {
        totalPairs: this.config.supportedPairs.length,
        lastUpdate: validPrices.length > 0 ? validPrices[0].timestamp : null,
        cacheHitRate: 0.85, // This would come from Redis/monitoring in production
        averagePrice: prices.length > 0 ? prices.reduce((a, b) => a + b, 0) / prices.length : 0,
        priceRange: {
          min: prices.length > 0 ? Math.min(...prices) : 0,
          max: prices.length > 0 ? Math.max(...prices) : 0
        },
        modeStats
      };
    } catch (error) {
      this.logger.error('Error getting price statistics:', error);
      throw error;
    }
  }
}