import { Pool, PoolClient } from 'pg';
import Redis from 'ioredis';

export interface FeeConfiguration {
  id: string;
  feeType: string;
  baseRate: number;
  discountTiers: DiscountTier[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DiscountTier {
  minDlyHoldings: number;
  discount: number; // percentage discount
}

export interface CalculatedFee {
  feeType: string;
  baseRate: number;
  appliedRate: number;
  discount: number;
  discountPercent: number;
  amount: number;
  feeAmount: number;
  netAmount: number;
}

export interface FeeTransaction {
  userId: string;
  feeType: string;
  amount: number;
  feeAmount: number;
  currency: string;
  referenceId: string;
  metadata?: any;
}

export class FeeService {
  private dbPool: Pool;
  private redisClient: Redis;

  constructor(dbPool: Pool, redisClient: Redis) {
    this.dbPool = dbPool;
    this.redisClient = redisClient;
  }

  async start(): Promise<void> {
    console.log('FeeService started');
  }

  async stop(): Promise<void> {
    console.log('FeeService stopped');
  }

  async getFeeConfiguration(feeType: string): Promise<FeeConfiguration | null> {
    const cacheKey = `fee:config:${feeType}`;
    const cached = await this.redisClient.get(cacheKey);

    if (cached) {
      return JSON.parse(cached);
    }

    const query = `
      SELECT
        id,
        fee_type,
        base_rate,
        discount_tiers,
        is_active,
        created_at,
        updated_at
      FROM fee_configurations
      WHERE fee_type = $1 AND is_active = true
    `;

    const result = await this.dbPool.query(query, [feeType]);

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    const config: FeeConfiguration = {
      id: row.id,
      feeType: row.fee_type,
      baseRate: parseFloat(row.base_rate),
      discountTiers: row.discount_tiers || [],
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };

    // Cache for 5 minutes
    await this.redisClient.setex(cacheKey, 300, JSON.stringify(config));

    return config;
  }

  async getAllFeeConfigurations(): Promise<FeeConfiguration[]> {
    const cacheKey = 'fee:config:all';
    const cached = await this.redisClient.get(cacheKey);

    if (cached) {
      return JSON.parse(cached);
    }

    const query = `
      SELECT
        id,
        fee_type,
        base_rate,
        discount_tiers,
        is_active,
        created_at,
        updated_at
      FROM fee_configurations
      ORDER BY fee_type
    `;

    const result = await this.dbPool.query(query);

    const configs = result.rows.map(row => ({
      id: row.id,
      feeType: row.fee_type,
      baseRate: parseFloat(row.base_rate),
      discountTiers: row.discount_tiers || [],
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));

    // Cache for 5 minutes
    await this.redisClient.setex(cacheKey, 300, JSON.stringify(configs));

    return configs;
  }

  async updateFeeConfiguration(
    feeType: string,
    updates: Partial<{
      baseRate: number;
      discountTiers: DiscountTier[];
      isActive: boolean;
    }>
  ): Promise<FeeConfiguration> {
    const updateFields: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (updates.baseRate !== undefined) {
      updateFields.push(`base_rate = $${paramIndex}`);
      values.push(updates.baseRate);
      paramIndex++;
    }

    if (updates.discountTiers !== undefined) {
      updateFields.push(`discount_tiers = $${paramIndex}`);
      values.push(JSON.stringify(updates.discountTiers));
      paramIndex++;
    }

    if (updates.isActive !== undefined) {
      updateFields.push(`is_active = $${paramIndex}`);
      values.push(updates.isActive);
      paramIndex++;
    }

    if (updateFields.length === 0) {
      throw new Error('No fields to update');
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(feeType);

    const query = `
      UPDATE fee_configurations
      SET ${updateFields.join(', ')}
      WHERE fee_type = $${paramIndex}
      RETURNING *
    `;

    const result = await this.dbPool.query(query, values);

    if (result.rows.length === 0) {
      throw new Error(`Fee configuration not found: ${feeType}`);
    }

    const row = result.rows[0];
    const config: FeeConfiguration = {
      id: row.id,
      feeType: row.fee_type,
      baseRate: parseFloat(row.base_rate),
      discountTiers: row.discount_tiers || [],
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };

    // Clear cache
    await this.redisClient.del(`fee:config:${feeType}`);
    await this.redisClient.del('fee:config:all');

    return config;
  }

  async getUserDlyHoldings(userId: string): Promise<number> {
    const cacheKey = `fee:dly:holdings:${userId}`;
    const cached = await this.redisClient.get(cacheKey);

    if (cached) {
      return parseFloat(cached);
    }

    const query = `
      SELECT COALESCE(available + locked, 0) as dly_holdings
      FROM user_balances
      WHERE user_id = $1 AND currency = 'DLY'
    `;

    const result = await this.dbPool.query(query, [userId]);

    const holdings = parseFloat(result.rows[0]?.dly_holdings || 0);

    // Cache for 1 minute
    await this.redisClient.setex(cacheKey, 60, holdings.toString());

    return holdings;
  }

  async calculateFee(
    userId: string,
    feeType: string,
    amount: number,
    currency: string = 'USDT'
  ): Promise<CalculatedFee> {
    const [config, dlyHoldings] = await Promise.all([
      this.getFeeConfiguration(feeType),
      this.getUserDlyHoldings(userId)
    ]);

    if (!config) {
      throw new Error(`Fee configuration not found: ${feeType}`);
    }

    // Find applicable discount tier
    let discount = 0;
    let applicableTier: DiscountTier | null = null;

    // Sort tiers by minDlyHoldings descending to find the highest applicable tier
    const sortedTiers = [...config.discountTiers].sort((a, b) => b.minDlyHoldings - a.minDlyHoldings);

    for (const tier of sortedTiers) {
      if (dlyHoldings >= tier.minDlyHoldings) {
        applicableTier = tier;
        discount = tier.discount;
        break;
      }
    }

    // Calculate applied rate
    const appliedRate = config.baseRate * (1 - discount / 100);
    const feeAmount = amount * appliedRate;
    const netAmount = amount - feeAmount;

    return {
      feeType,
      baseRate: config.baseRate,
      appliedRate,
      discount,
      discountPercent: discount,
      amount,
      feeAmount,
      netAmount
    };
  }

  async recordFeeTransaction(feeTransaction: FeeTransaction): Promise<void> {
    const client = await this.dbPool.connect();

    try {
      await client.query('BEGIN');

      // Insert fee transaction
      const feeQuery = `
        INSERT INTO transactions (
          user_id,
          type,
          currency,
          amount,
          fee,
          status,
          reference_id,
          metadata
        ) VALUES ($1, 'fee', $2, $3, $4, 'completed', $5, $6)
      `;

      await client.query(feeQuery, [
        feeTransaction.userId,
        feeTransaction.currency,
        feeTransaction.amount,
        feeTransaction.feeAmount,
        feeTransaction.referenceId,
        feeTransaction.metadata || {}
      ]);

      // Update fee statistics
      const statsQuery = `
        INSERT INTO fee_stats (fee_type, total_fees, transaction_count)
        VALUES ($1, $2, 1)
        ON CONFLICT (fee_type) DO UPDATE SET
          total_fees = fee_stats.total_fees + EXCLUDED.total_fees,
          transaction_count = fee_stats.transaction_count + 1,
          updated_at = CURRENT_TIMESTAMP
      `;

      await client.query(statsQuery, [feeTransaction.feeType, feeTransaction.feeAmount]);

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getFeeStats(timeframe: '24h' | '7d' | '30d' | '90d' | 'all' = '30d'): Promise<any> {
    let interval = '1 day';
    let lookbackDays = 30;

    switch (timeframe) {
      case '24h':
        interval = '1 hour';
        lookbackDays = 1;
        break;
      case '7d':
        interval = '1 day';
        lookbackDays = 7;
        break;
      case '30d':
        interval = '1 day';
        lookbackDays = 30;
        break;
      case '90d':
        interval = '1 week';
        lookbackDays = 90;
        break;
      case 'all':
        interval = '1 month';
        lookbackDays = 365 * 5;
        break;
    }

    // Query aggregated fee data
    const feeByTypeQuery = `
      SELECT
        fee_type,
        SUM(total_fees) as total_fees,
        SUM(transaction_count) as transaction_count
      FROM fee_stats
      WHERE updated_at >= CURRENT_TIMESTAMP - INTERVAL '${lookbackDays} days'
      GROUP BY fee_type
      ORDER BY total_fees DESC
    `;

    const topFeePayersQuery = `
      SELECT
        user_id,
        SUM(fee) as total_fees,
        COUNT(*) as transaction_count
      FROM transactions
      WHERE type = 'fee'
        AND created_at >= CURRENT_TIMESTAMP - INTERVAL '${lookbackDays} days'
      GROUP BY user_id
      ORDER BY total_fees DESC
      LIMIT 10
    `;

    const [feeByTypeResult, topFeePayersResult] = await Promise.all([
      this.dbPool.query(feeByTypeQuery),
      this.dbPool.query(topFeePayersQuery)
    ]);

    const feeByType = feeByTypeResult.rows.map(row => ({
      feeType: row.fee_type,
      amount: parseFloat(row.total_fees),
      transactionCount: parseInt(row.transaction_count)
    }));

    const totalFees = feeByType.reduce((sum, item) => sum + item.amount, 0);

    // Add percentage to each fee type
    const feeByTypeWithPercentage = feeByType.map(item => ({
      ...item,
      percentage: totalFees > 0 ? (item.amount / totalFees * 100) : 0
    }));

    // Get DLY holdings for top fee payers
    const topFeePayers = await Promise.all(
      topFeePayersResult.rows.map(async (row) => {
        const holdings = await this.getUserDlyHoldings(row.user_id);
        return {
          userId: row.user_id,
          totalFees: parseFloat(row.total_fees),
          transactionCount: parseInt(row.transaction_count),
          dlyHoldings: holdings
        };
      })
    );

    // Calculate discount utilization (simplified - would need more complex query in production)
    const discountQuery = `
      SELECT
        COUNT(DISTINCT user_id) as total_users_with_fees,
        AVG(
          CASE
            WHEN metadata->>'discount' IS NOT NULL
            THEN (metadata->>'discount')::DECIMAL
            ELSE 0
          END
        ) as average_discount
      FROM transactions
      WHERE type = 'fee'
        AND created_at >= CURRENT_TIMESTAMP - INTERVAL '${lookbackDays} days'
    `;

    const discountResult = await this.dbPool.query(discountQuery);
    const totalUsersWithFees = parseInt(discountResult.rows[0]?.total_users_with_fees || 0);
    const averageDiscount = parseFloat(discountResult.rows[0]?.average_discount || 0);

    return {
      timeframe,
      totalFees,
      averageDailyFees: totalFees / lookbackDays,
      feeByType: feeByTypeWithPercentage,
      topFeePayers,
      discountUtilization: {
        totalUsers: totalUsersWithFees,
        usersWithDiscount: Math.round(totalUsersWithFees * (averageDiscount > 0 ? 0.65 : 0)), // Estimate
        averageDiscount,
        totalDiscountsGiven: totalFees * (averageDiscount / 100)
      }
    };
  }

  async getUserFeeHistory(userId: string, limit: number = 50, offset: number = 0): Promise<any[]> {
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
      WHERE user_id = $1 AND type = 'fee'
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

  async getFeeBreakdown(userId: string): Promise<{
    totalFeesPaid: number;
    feesByType: Record<string, number>;
    averageFeeRate: number;
    totalDiscounts: number;
  }> {
    const query = `
      SELECT
        COALESCE(SUM(fee), 0) as total_fees,
        COUNT(*) as transaction_count,
        COALESCE(AVG(
          CASE
            WHEN metadata->>'discount' IS NOT NULL
            THEN (metadata->>'discount')::DECIMAL
            ELSE 0
          END
        ), 0) as average_discount,
        COALESCE(AVG(
          CASE
            WHEN metadata->>'appliedRate' IS NOT NULL
            THEN (metadata->>'appliedRate')::DECIMAL
            ELSE 0
          END
        ), 0) as average_applied_rate
      FROM transactions
      WHERE user_id = $1 AND type = 'fee' AND status = 'completed'
    `;

    const result = await this.dbPool.query(query, [userId]);

    // Get detailed breakdown by fee type
    const feeByTypeQuery = `
      SELECT
        COALESCE(metadata->>'feeType', 'unknown') as fee_type,
        SUM(fee) as total_fees,
        COUNT(*) as transaction_count
      FROM transactions
      WHERE user_id = $1 AND type = 'fee' AND status = 'completed'
      GROUP BY metadata->>'feeType'
    `;

    const feeByTypeResult = await this.dbPool.query(feeByTypeQuery, [userId]);

    const feesByType: Record<string, number> = {};
    feeByTypeResult.rows.forEach(row => {
      feesByType[row.fee_type] = parseFloat(row.total_fees);
    });

    const totalFeesPaid = parseFloat(result.rows[0]?.total_fees || 0);
    const transactionCount = parseInt(result.rows[0]?.transaction_count || 0);
    const averageDiscount = parseFloat(result.rows[0]?.average_discount || 0);
    const averageAppliedRate = parseFloat(result.rows[0]?.average_applied_rate || 0);

    return {
      totalFeesPaid,
      feesByType,
      averageFeeRate: averageAppliedRate > 0 ? averageAppliedRate : 0.0015,
      totalDiscounts: totalFeesPaid * (averageDiscount / 100)
    };
  }
}