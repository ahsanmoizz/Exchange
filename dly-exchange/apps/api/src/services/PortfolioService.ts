import { Pool, PoolClient } from 'pg';
import Redis from 'ioredis';
import { PriceOracleService } from './PriceOracleService';

export interface PortfolioOverview {
  totalValue: number;
  totalValueChange24h: number;
  totalValueChangePercent24h: number;
  availableBalance: number;
  lockedBalance: number;
  stakedBalance: number;
  pnlTotal: number;
  pnl24h: number;
  pnlPercent24h: number;
  holdings: Holding[];
  allocation: Allocation[];
  performance: PerformanceMetrics;
}

export interface Holding {
  currency: string;
  amount: number;
  available: number;
  locked: number;
  staked: number;
  currentPrice: number;
  value: number;
  valueChange24h: number;
  valueChangePercent24h: number;
  avgBuyPrice: number;
  pnl: number;
  pnlPercent: number;
}

export interface Allocation {
  currency: string;
  amount: number;
  value: number;
  percentage: number;
}

export interface PerformanceMetrics {
  totalReturn: number;
  totalReturnPercent: number;
  dailyReturn: number;
  weeklyReturn: number;
  monthlyReturn: number;
  yearlyReturn: number;
  sharpeRatio: number;
  volatility: number;
  maxDrawdown: number;
  winRate: number;
}

export interface TransactionHistory {
  id: string;
  type: string;
  currency: string;
  amount: number;
  fee: number;
  status: string;
  referenceId?: string;
  metadata?: any;
  createdAt: Date;
}

export interface PortfolioStats {
  totalDeposits: number;
  totalWithdrawals: number;
  totalTrades: number;
  totalFeesPaid: number;
  totalRewardsEarned: number;
  averageTradeSize: number;
  mostTradedPair: string;
  tradingVolume: number;
}

export class PortfolioService {
  private dbPool: Pool;
  private redisClient: Redis;
  private priceOracleService: PriceOracleService;

  constructor(dbPool: Pool, redisClient: Redis, priceOracleService: PriceOracleService) {
    this.dbPool = dbPool;
    this.redisClient = redisClient;
    this.priceOracleService = priceOracleService;
  }

  async start(): Promise<void> {
    console.log('PortfolioService started');
  }

  async stop(): Promise<void> {
    console.log('PortfolioService stopped');
  }

  async getPortfolioOverview(userId: string): Promise<PortfolioOverview> {
    const cacheKey = `portfolio:overview:${userId}`;
    const cached = await this.redisClient.get(cacheKey);

    if (cached) {
      return JSON.parse(cached);
    }

    const [holdings, transactions, stakingPositions] = await Promise.all([
      this.getUserHoldings(userId),
      this.getTransactionHistory(userId, 0, 100),
      this.getUserStakingPositions(userId)
    ]);

    // Calculate total values
    let totalValue = 0;
    let totalValue24hAgo = 0;
    const holdingsWithValues: Holding[] = [];

    for (const holding of holdings) {
      const currentPrice = await this.getCurrentPrice(holding.currency);
      const price24hAgo = await this.get24hPrice(holding.currency);

      const value = holding.amount * currentPrice;
      const value24hAgo = holding.amount * price24hAgo;

      totalValue += value;
      totalValue24hAgo += value24hAgo;

      holdingsWithValues.push({
        ...holding,
        currentPrice,
        value,
        valueChange24h: value - value24hAgo,
        valueChangePercent24h: price24hAgo > 0 ? ((currentPrice - price24hAgo) / price24hAgo) * 100 : 0,
        avgBuyPrice: await this.getAverageBuyPrice(userId, holding.currency),
        pnl: await this.calculatePNL(userId, holding.currency),
        pnlPercent: await this.calculatePNLPercent(userId, holding.currency)
      });
    }

    // Calculate allocation
    const allocation: Allocation[] = holdingsWithValues
      .filter(h => h.value > 0)
      .map(h => ({
        currency: h.currency,
        amount: h.amount,
        value: h.value,
        percentage: (h.value / totalValue) * 100
      }))
      .sort((a, b) => b.value - a.value);

    // Calculate performance metrics
    const performance = await this.calculatePerformanceMetrics(userId, totalValue);

    const portfolioOverview: PortfolioOverview = {
      totalValue,
      totalValueChange24h: totalValue - totalValue24hAgo,
      totalValueChangePercent24h: totalValue24hAgo > 0 ? ((totalValue - totalValue24hAgo) / totalValue24hAgo) * 100 : 0,
      availableBalance: holdingsWithValues.reduce((sum, h) => sum + h.available * h.currentPrice, 0),
      lockedBalance: holdingsWithValues.reduce((sum, h) => sum + h.locked * h.currentPrice, 0),
      stakedBalance: await this.getStakedBalance(userId),
      pnlTotal: holdingsWithValues.reduce((sum, h) => sum + h.pnl, 0),
      pnl24h: await this.calculate24hPNL(userId),
      pnlPercent24h: await this.calculate24hPNLPercent(userId),
      holdings: holdingsWithValues,
      allocation,
      performance
    };

    // Cache for 5 minutes
    await this.redisClient.setex(cacheKey, 300, JSON.stringify(portfolioOverview));

    return portfolioOverview;
  }

  async getUserHoldings(userId: string): Promise<Omit<Holding, 'currentPrice' | 'value' | 'valueChange24h' | 'valueChangePercent24h' | 'avgBuyPrice' | 'pnl' | 'pnlPercent'>[]> {
    const query = `
      SELECT
        currency,
        available,
        locked,
        total as amount
      FROM user_balances
      WHERE user_id = $1
      ORDER BY currency
    `;

    const result = await this.dbPool.query(query, [userId]);

    return result.rows.map(row => ({
      currency: row.currency,
      amount: parseFloat(row.amount),
      available: parseFloat(row.available),
      locked: parseFloat(row.locked),
      staked: 0 // Will be populated separately
    }));
  }

  async getUserStakingPositions(userId: string): Promise<any[]> {
    const query = `
      SELECT
        sp.id,
        sp.amount,
        sp.start_date,
        sp.unlock_date,
        sp.rewards_claimed,
        p.name as pool_name,
        p.duration_days,
        p.apy
      FROM staking_positions sp
      JOIN staking_pools p ON sp.pool_id = p.id
      WHERE sp.user_id = $1
      ORDER BY sp.start_date DESC
    `;

    const result = await this.dbPool.query(query, [userId]);
    return result.rows;
  }

  async getStakedBalance(userId: string): Promise<number> {
    const stakingPositions = await this.getUserStakingPositions(userId);
    const dlyPrice = await this.getCurrentPrice('DLY');

    return stakingPositions.reduce((total, position) => {
      return total + (parseFloat(position.amount) * dlyPrice);
    }, 0);
  }

  async getTransactionHistory(userId: string, offset: number = 0, limit: number = 50): Promise<TransactionHistory[]> {
    const query = `
      SELECT
        id,
        type,
        currency,
        amount,
        fee,
        status,
        reference_id,
        metadata,
        created_at
      FROM transactions
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const result = await this.dbPool.query(query, [userId, limit, offset]);

    return result.rows.map(row => ({
      id: row.id,
      type: row.type,
      currency: row.currency,
      amount: parseFloat(row.amount),
      fee: parseFloat(row.fee),
      status: row.status,
      referenceId: row.reference_id,
      metadata: row.metadata,
      createdAt: row.created_at
    }));
  }

  async getPortfolioStats(userId: string): Promise<PortfolioStats> {
    const cacheKey = `portfolio:stats:${userId}`;
    const cached = await this.redisClient.get(cacheKey);

    if (cached) {
      return JSON.parse(cached);
    }

    // Get total deposits and withdrawals
    const depositsQuery = `
      SELECT COALESCE(SUM(amount), 0) as total
      FROM transactions
      WHERE user_id = $1 AND type = 'deposit' AND status = 'completed'
    `;

    const withdrawalsQuery = `
      SELECT COALESCE(SUM(amount), 0) as total
      FROM transactions
      WHERE user_id = $1 AND type = 'withdrawal' AND status = 'completed'
    `;

    const tradesQuery = `
      SELECT COUNT(*) as count
      FROM orders
      WHERE user_id = $1 AND status IN ('filled', 'partial')
    `;

    const feesQuery = `
      SELECT COALESCE(SUM(fee), 0) as total
      FROM transactions
      WHERE user_id = $1 AND type = 'fee' AND status = 'completed'
    `;

    const rewardsQuery = `
      SELECT COALESCE(SUM(amount), 0) as total
      FROM transactions
      WHERE user_id = $1 AND type = 'reward' AND status = 'completed'
    `;

    const [depositsResult, withdrawalsResult, tradesResult, feesResult, rewardsResult] = await Promise.all([
      this.dbPool.query(depositsQuery, [userId]),
      this.dbPool.query(withdrawalsQuery, [userId]),
      this.dbPool.query(tradesQuery, [userId]),
      this.dbPool.query(feesQuery, [userId]),
      this.dbPool.query(rewardsQuery, [userId])
    ]);

    // Get most traded pair
    const mostTradedPairQuery = `
      SELECT pair, COUNT(*) as trade_count
      FROM orders
      WHERE user_id = $1 AND status IN ('filled', 'partial')
      GROUP BY pair
      ORDER BY trade_count DESC
      LIMIT 1
    `;

    const mostTradedResult = await this.dbPool.query(mostTradedPairQuery, [userId]);
    const mostTradedPair = mostTradedResult.rows[0]?.pair || 'N/A';

    // Calculate trading volume
    const tradingVolumeQuery = `
      SELECT COALESCE(SUM(amount * price), 0) as volume
      FROM orders o
      WHERE o.user_id = $1 AND o.status IN ('filled', 'partial')
    `;

    const tradingVolumeResult = await this.dbPool.query(tradingVolumeQuery, [userId]);
    const tradingVolume = parseFloat(tradingVolumeResult.rows[0]?.volume || 0);

    // Calculate average trade size
    const averageTradeSize = tradesResult.rows[0]?.count > 0
      ? tradingVolume / parseInt(tradesResult.rows[0]?.count)
      : 0;

    const stats: PortfolioStats = {
      totalDeposits: parseFloat(depositsResult.rows[0]?.total || 0),
      totalWithdrawals: parseFloat(withdrawalsResult.rows[0]?.total || 0),
      totalTrades: parseInt(tradesResult.rows[0]?.count || 0),
      totalFeesPaid: parseFloat(feesResult.rows[0]?.total || 0),
      totalRewardsEarned: parseFloat(rewardsResult.rows[0]?.total || 0),
      averageTradeSize,
      mostTradedPair,
      tradingVolume
    };

    // Cache for 10 minutes
    await this.redisClient.setex(cacheKey, 600, JSON.stringify(stats));

    return stats;
  }

  async getPerformanceChartData(userId: string, period: '1d' | '7d' | '30d' | '90d' | '1y' | 'all' = '30d'): Promise<{ timestamp: Date; value: number }[]> {
    const cacheKey = `portfolio:chart:${userId}:${period}`;
    const cached = await this.redisClient.get(cacheKey);

    if (cached) {
      return JSON.parse(cached);
    }

    let interval = '1 hour';
    let lookbackDays = 30;

    switch (period) {
      case '1d':
        interval = '5 minutes';
        lookbackDays = 1;
        break;
      case '7d':
        interval = '1 hour';
        lookbackDays = 7;
        break;
      case '30d':
        interval = '6 hours';
        lookbackDays = 30;
        break;
      case '90d':
        interval = '1 day';
        lookbackDays = 90;
        break;
      case '1y':
        interval = '1 week';
        lookbackDays = 365;
        break;
      case 'all':
        interval = '1 month';
        lookbackDays = 365 * 5; // 5 years
        break;
    }

    // This is a simplified implementation
    // In production, you would need to calculate portfolio value at each time interval
    // For now, we'll return mock data
    const data = this.generateMockChartData(lookbackDays, interval);

    // Cache for 15 minutes
    await this.redisClient.setex(cacheKey, 900, JSON.stringify(data));

    return data;
  }

  private generateMockChartData(lookbackDays: number, interval: string): { timestamp: Date; value: number }[] {
    const data = [];
    const now = new Date();
    const baseValue = 10000;
    let currentValue = baseValue;

    // Generate data points
    for (let i = lookbackDays * 24; i >= 0; i--) {
      const timestamp = new Date(now.getTime() - i * 60 * 60 * 1000);

      // Simulate market movements
      const change = (Math.random() - 0.5) * 0.02; // ±1% change
      currentValue *= (1 + change);

      data.push({
        timestamp,
        value: currentValue
      });
    }

    return data;
  }

  private async getCurrentPrice(currency: string): Promise<number> {
    if (currency === 'USDT') return 1;

    try {
      const pair = `${currency}/USDT`;
      const price = await this.priceOracleService.getPrice(pair);
      return price || 0;
    } catch (error) {
      console.error(`Error getting price for ${currency}:`, error);
      return 0;
    }
  }

  private async get24hPrice(currency: string): Promise<number> {
    if (currency === 'USDT') return 1;

    try {
      const pair = `${currency}/USDT`;
      // Get price from 24 hours ago (simplified)
      // In production, you would query price_history table
      const currentPrice = await this.getCurrentPrice(currency);
      const changePercent = await this.priceOracleService.get24hChange(pair);

      return currentPrice / (1 + (changePercent || 0) / 100);
    } catch (error) {
      console.error(`Error getting 24h price for ${currency}:`, error);
      return await this.getCurrentPrice(currency);
    }
  }

  private async getAverageBuyPrice(userId: string, currency: string): Promise<number> {
    const query = `
      SELECT AVG(price) as avg_price
      FROM orders
      WHERE user_id = $1
        AND side = 'buy'
        AND status IN ('filled', 'partial')
        AND pair LIKE $2
    `;

    const result = await this.dbPool.query(query, [userId, `${currency}/%`]);
    return parseFloat(result.rows[0]?.avg_price || 0);
  }

  private async calculatePNL(userId: string, currency: string): Promise<number> {
    const currentPrice = await this.getCurrentPrice(currency);
    const avgBuyPrice = await this.getAverageBuyPrice(userId, currency);

    if (avgBuyPrice === 0) return 0;

    const holdings = await this.getUserHoldings(userId);
    const holding = holdings.find(h => h.currency === currency);

    if (!holding) return 0;

    return (currentPrice - avgBuyPrice) * holding.amount;
  }

  private async calculatePNLPercent(userId: string, currency: string): Promise<number> {
    const avgBuyPrice = await this.getAverageBuyPrice(userId, currency);

    if (avgBuyPrice === 0) return 0;

    const currentPrice = await this.getCurrentPrice(currency);
    return ((currentPrice - avgBuyPrice) / avgBuyPrice) * 100;
  }

  private async calculate24hPNL(userId: string): Promise<number> {
    const holdings = await this.getUserHoldings(userId);
    let totalPNL = 0;

    for (const holding of holdings) {
      const currentPrice = await this.getCurrentPrice(holding.currency);
      const price24hAgo = await this.get24hPrice(holding.currency);
      totalPNL += (currentPrice - price24hAgo) * holding.amount;
    }

    return totalPNL;
  }

  private async calculate24hPNLPercent(userId: string): Promise<number> {
    const totalValue24hAgo = await this.calculatePortfolioValue24hAgo(userId);

    if (totalValue24hAgo === 0) return 0;

    const pnl24h = await this.calculate24hPNL(userId);
    return (pnl24h / totalValue24hAgo) * 100;
  }

  private async calculatePortfolioValue24hAgo(userId: string): Promise<number> {
    const holdings = await this.getUserHoldings(userId);
    let totalValue = 0;

    for (const holding of holdings) {
      const price24hAgo = await this.get24hPrice(holding.currency);
      totalValue += holding.amount * price24hAgo;
    }

    return totalValue;
  }

  private async calculatePerformanceMetrics(userId: string, currentValue: number): Promise<PerformanceMetrics> {
    // Simplified implementation
    // In production, you would calculate these based on historical data
    return {
      totalReturn: currentValue - 10000, // Assuming starting with $10,000
      totalReturnPercent: ((currentValue - 10000) / 10000) * 100,
      dailyReturn: await this.calculate24hPNL(userId),
      weeklyReturn: await this.calculate24hPNL(userId) * 7, // Simplified
      monthlyReturn: await this.calculate24hPNL(userId) * 30, // Simplified
      yearlyReturn: await this.calculate24hPNL(userId) * 365, // Simplified
      sharpeRatio: 1.2, // Mock
      volatility: 0.15, // Mock (15% volatility)
      maxDrawdown: -0.08, // Mock (-8% max drawdown)
      winRate: 0.65 // Mock (65% win rate)
    };
  }

  async exportTransactionHistory(userId: string, format: 'csv' | 'json' = 'csv'): Promise<string> {
    const transactions = await this.getTransactionHistory(userId, 0, 10000); // Get all transactions

    if (format === 'json') {
      return JSON.stringify(transactions, null, 2);
    }

    // Generate CSV
    const headers = ['Date', 'Type', 'Currency', 'Amount', 'Fee', 'Status', 'Reference ID'];
    const rows = transactions.map(tx => [
      tx.createdAt.toISOString(),
      tx.type,
      tx.currency,
      tx.amount.toString(),
      tx.fee.toString(),
      tx.status,
      tx.referenceId || ''
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    return csvContent;
  }

  async getRiskMetrics(userId: string): Promise<{
    concentrationRisk: number;
    liquidityRisk: number;
    volatilityRisk: number;
    overallRiskScore: number;
    recommendations: string[];
  }> {
    const portfolio = await this.getPortfolioOverview(userId);

    // Calculate concentration risk (Herfindahl-Hirschman Index)
    let hhi = 0;
    for (const allocation of portfolio.allocation) {
      const share = allocation.percentage / 100;
      hhi += share * share;
    }
    const concentrationRisk = hhi * 100; // Scale to 0-100

    // Calculate liquidity risk (based on trading volume and market cap)
    const liquidityRisk = 20; // Mock - would need real market data

    // Calculate volatility risk (based on asset volatility)
    const volatilityRisk = portfolio.performance.volatility * 100;

    // Overall risk score (weighted average)
    const overallRiskScore = (
      concentrationRisk * 0.4 +
      liquidityRisk * 0.3 +
      volatilityRisk * 0.3
    );

    // Generate recommendations
    const recommendations: string[] = [];
    if (concentrationRisk > 70) {
      recommendations.push('Consider diversifying your portfolio to reduce concentration risk');
    }
    if (liquidityRisk > 50) {
      recommendations.push('Increase allocation to more liquid assets');
    }
    if (volatilityRisk > 20) {
      recommendations.push('Consider adding stable assets to reduce volatility');
    }
    if (overallRiskScore > 60) {
      recommendations.push('Portfolio risk level is high. Consider rebalancing.');
    }

    return {
      concentrationRisk,
      liquidityRisk,
      volatilityRisk,
      overallRiskScore,
      recommendations
    };
  }

  async getTaxReport(userId: string, year: number): Promise<{
    totalProceeds: number;
    totalCostBasis: number;
    totalGains: number;
    shortTermGains: number;
    longTermGains: number;
    transactions: any[];
  }> {
    // Simplified tax report
    // In production, you would need to implement proper tax lot accounting
    const transactions = await this.getTransactionHistory(userId, 0, 10000);
    const yearTransactions = transactions.filter(tx =>
      tx.createdAt.getFullYear() === year
    );

    let totalProceeds = 0;
    let totalCostBasis = 0;
    let totalGains = 0;
    let shortTermGains = 0;
    let longTermGains = 0;

    // Mock calculation
    for (const tx of yearTransactions) {
      if (tx.type === 'trade') {
        // Simplified: assume 10% gain on each trade
        const proceeds = tx.amount * 1.1;
        const costBasis = tx.amount;
        const gain = proceeds - costBasis;

        totalProceeds += proceeds;
        totalCostBasis += costBasis;
        totalGains += gain;

        // Assume all are short-term for now
        shortTermGains += gain;
      }
    }

    return {
      totalProceeds,
      totalCostBasis,
      totalGains,
      shortTermGains,
      longTermGains,
      transactions: yearTransactions
    };
  }
}