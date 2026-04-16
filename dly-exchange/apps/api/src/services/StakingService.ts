import { Pool } from 'pg';
import Redis from 'ioredis';
import { EventEmitter } from 'events';
import { config } from 'dotenv';

config();

export interface StakingPool {
  id: string;
  name: string;
  description: string;
  tokenSymbol: string;
  apy: number;
  lockPeriodDays: number;
  minStakeAmount: number;
  maxStakeAmount: number;
  totalStaked: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StakingPosition {
  id: string;
  userId: string;
  poolId: string;
  amount: number;
  rewardsClaimed: number;
  rewardsPending: number;
  startDate: Date;
  unlockDate: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StakingReward {
  id: string;
  positionId: string;
  userId: string;
  poolId: string;
  rewardAmount: number;
  periodStart: Date;
  periodEnd: Date;
  claimed: boolean;
  claimedAt: Date | null;
  createdAt: Date;
}

export class StakingService extends EventEmitter {
  private dbPool: Pool;
  private redisClient: Redis;
  private isRunning = false;
  private rewardDistributionInterval: NodeJS.Timeout | null = null;

  constructor(dbPool: Pool, redisClient: Redis) {
    super();
    this.dbPool = dbPool;
    this.redisClient = redisClient;
  }

  /**
   * Start the staking service
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.warn('StakingService is already running');
      return;
    }

    console.log('🚀 Starting StakingService...');
    this.isRunning = true;

    // Start reward distribution scheduler
    await this.startRewardDistribution();

    console.log('✅ StakingService started successfully');
  }

  /**
   * Stop the staking service
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    console.log('🛑 Stopping StakingService...');
    this.isRunning = false;

    if (this.rewardDistributionInterval) {
      clearInterval(this.rewardDistributionInterval);
      this.rewardDistributionInterval = null;
    }

    await this.redisClient.quit();
    console.log('✅ StakingService stopped');
  }

  /**
   * Start reward distribution scheduler
   */
  private async startRewardDistribution(): Promise<void> {
    const interval = Number(process.env.REWARD_DISTRIBUTION_INTERVAL) || 86400; // 24 hours in seconds

    // Initial distribution
    await this.distributeRewards();

    // Set up periodic distribution
    this.rewardDistributionInterval = setInterval(async () => {
      try {
        await this.distributeRewards();
      } catch (error) {
        console.error('Error in reward distribution:', error);
      }
    }, interval * 1000);

    console.log(`⏰ Reward distribution scheduled every ${interval} seconds`);
  }

  /**
   * Distribute rewards to all active staking positions
   */
  async distributeRewards(): Promise<void> {
    console.log('💰 Distributing staking rewards...');

    const client = await this.dbPool.connect();

    try {
      await client.query('BEGIN');

      // Get all active staking pools
      const pools = await this.getActivePools(client);

      for (const pool of pools) {
        await this.distributePoolRewards(pool, client);
      }

      await client.query('COMMIT');
      console.log(`✅ Distributed rewards for ${pools.length} pools`);
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error distributing rewards:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Distribute rewards for a specific pool
   */
  private async distributePoolRewards(pool: StakingPool, client: any): Promise<void> {
    // Get all active positions in this pool
    const positions = await this.getActivePoolPositions(pool.id, client);

    for (const position of positions) {
      await this.calculateAndDistributeReward(position, pool, client);
    }

    console.log(`   Pool "${pool.name}": Distributed to ${positions.length} positions`);
  }

  /**
   * Calculate and distribute reward for a position
   */
  private async calculateAndDistributeReward(
    position: StakingPosition,
    pool: StakingPool,
    client: any
  ): Promise<void> {
    // Calculate daily reward
    const dailyAPY = pool.apy / 365;
    const dailyReward = position.amount * (dailyAPY / 100);

    // Create reward record
    const periodEnd = new Date();
    const periodStart = new Date(periodEnd.getTime() - 24 * 60 * 60 * 1000); // 24 hours ago

    await client.query(
      `INSERT INTO staking_rewards (
        position_id, user_id, pool_id, reward_amount,
        period_start, period_end, claimed, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        position.id,
        position.userId,
        pool.id,
        dailyReward,
        periodStart,
        periodEnd,
        false,
        new Date()
      ]
    );

    // Update position's pending rewards
    await client.query(
      `UPDATE staking_positions
       SET rewards_pending = rewards_pending + $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [dailyReward, position.id]
    );

    // Update pool total staked (in case of changes)
    await client.query(
      `UPDATE staking_pools
       SET total_staked = (
         SELECT COALESCE(SUM(amount), 0)
         FROM staking_positions
         WHERE pool_id = $1 AND is_active = true
       ),
       updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [pool.id]
    );
  }

  /**
   * Get all active staking pools
   */
  private async getActivePools(client?: any): Promise<StakingPool[]> {
    const queryClient = client || this.dbPool;

    const result = await queryClient.query(
      `SELECT * FROM staking_pools WHERE is_active = true ORDER BY apy DESC`
    );

    return result.rows.map(row => ({
      id: row.id,
      name: row.name,
      description: row.description,
      tokenSymbol: row.token_symbol,
      apy: Number(row.apy),
      lockPeriodDays: row.lock_period_days,
      minStakeAmount: Number(row.min_stake_amount),
      maxStakeAmount: Number(row.max_stake_amount),
      totalStaked: Number(row.total_staked),
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));
  }

  /**
   * Get active positions in a pool
   */
  private async getActivePoolPositions(poolId: string, client?: any): Promise<StakingPosition[]> {
    const queryClient = client || this.dbPool;

    const result = await queryClient.query(
      `SELECT * FROM staking_positions
       WHERE pool_id = $1 AND is_active = true
       ORDER BY created_at ASC`,
      [poolId]
    );

    return result.rows.map(row => ({
      id: row.id,
      userId: row.user_id,
      poolId: row.pool_id,
      amount: Number(row.amount),
      rewardsClaimed: Number(row.rewards_claimed),
      rewardsPending: Number(row.rewards_pending),
      startDate: row.start_date,
      unlockDate: row.unlock_date,
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));
  }

  /**
   * Stake tokens into a pool
   */
  async stakeTokens(
    userId: string,
    poolId: string,
    amount: number
  ): Promise<StakingPosition> {
    const client = await this.dbPool.connect();

    try {
      await client.query('BEGIN');

      // Get pool details
      const pool = await this.getPoolById(poolId, client);
      if (!pool || !pool.isActive) {
        throw new Error('Staking pool not found or inactive');
      }

      // Validate stake amount
      if (amount < pool.minStakeAmount) {
        throw new Error(`Minimum stake amount is ${pool.minStakeAmount}`);
      }

      if (pool.maxStakeAmount > 0 && amount > pool.maxStakeAmount) {
        throw new Error(`Maximum stake amount is ${pool.maxStakeAmount}`);
      }

      // Check user balance
      const userBalance = await this.getUserBalance(userId, pool.tokenSymbol, client);
      if (userBalance.available < amount) {
        throw new Error('Insufficient balance');
      }

      // Lock user tokens
      await this.updateUserBalance(
        userId,
        pool.tokenSymbol,
        -amount,
        amount,
        client
      );

      // Calculate unlock date
      const unlockDate = new Date();
      unlockDate.setDate(unlockDate.getDate() + pool.lockPeriodDays);

      // Create staking position
      const positionResult = await client.query(
        `INSERT INTO staking_positions (
          user_id, pool_id, amount, rewards_claimed, rewards_pending,
          start_date, unlock_date, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *`,
        [
          userId,
          poolId,
          amount,
          0, // rewards_claimed
          0, // rewards_pending
          new Date(), // start_date
          unlockDate,
          true // is_active
        ]
      );

      const position = positionResult.rows[0];

      // Update pool total staked
      await client.query(
        `UPDATE staking_pools
         SET total_staked = total_staked + $1,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [amount, poolId]
      );

      await client.query('COMMIT');

      const stakingPosition: StakingPosition = {
        id: position.id,
        userId: position.user_id,
        poolId: position.pool_id,
        amount: Number(position.amount),
        rewardsClaimed: Number(position.rewards_claimed),
        rewardsPending: Number(position.rewards_pending),
        startDate: position.start_date,
        unlockDate: position.unlock_date,
        isActive: position.is_active,
        createdAt: position.created_at,
        updatedAt: position.updated_at
      };

      // Emit event
      this.emit('stake', {
        userId,
        poolId,
        amount,
        position: stakingPosition
      });

      console.log(`✅ User ${userId} staked ${amount} ${pool.tokenSymbol} in pool "${pool.name}"`);
      return stakingPosition;
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error staking tokens:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Unstake tokens from a position
   */
  async unstakeTokens(positionId: string, userId: string): Promise<boolean> {
    const client = await this.dbPool.connect();

    try {
      await client.query('BEGIN');

      // Get position details
      const position = await this.getPositionById(positionId, userId, client);
      if (!position) {
        throw new Error('Staking position not found');
      }

      if (!position.isActive) {
        throw new Error('Position is already inactive');
      }

      // Check if lock period has passed
      if (new Date() < position.unlockDate) {
        throw new Error('Lock period has not ended yet');
      }

      // Get pool details
      const pool = await this.getPoolById(position.poolId, client);
      if (!pool) {
        throw new Error('Staking pool not found');
      }

      // Claim any pending rewards first
      await this.claimRewards(positionId, userId, client);

      // Mark position as inactive
      await client.query(
        `UPDATE staking_positions
         SET is_active = false, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND user_id = $2`,
        [positionId, userId]
      );

      // Unlock user tokens
      await this.updateUserBalance(
        userId,
        pool.tokenSymbol,
        position.amount,
        -position.amount,
        client
      );

      // Update pool total staked
      await client.query(
        `UPDATE staking_pools
         SET total_staked = total_staked - $1,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [position.amount, position.poolId]
      );

      await client.query('COMMIT');

      // Emit event
      this.emit('unstake', {
        userId,
        positionId,
        amount: position.amount,
        poolId: position.poolId
      });

      console.log(`✅ User ${userId} unstaked ${position.amount} ${pool.tokenSymbol} from position ${positionId}`);
      return true;
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error unstaking tokens:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Claim rewards from a staking position
   */
  async claimRewards(positionId: string, userId: string, client?: any): Promise<number> {
    const queryClient = client || this.dbPool;
    const useExternalClient = !!client;

    try {
      if (!useExternalClient) {
        await queryClient.query('BEGIN');
      }

      // Get position details
      const position = await this.getPositionById(positionId, userId, queryClient);
      if (!position) {
        throw new Error('Staking position not found');
      }

      if (!position.isActive) {
        throw new Error('Position is inactive');
      }

      // Get pool details
      const pool = await this.getPoolById(position.poolId, queryClient);
      if (!pool) {
        throw new Error('Staking pool not found');
      }

      // Get unclaimed rewards
      const rewardsResult = await queryClient.query(
        `SELECT * FROM staking_rewards
         WHERE position_id = $1 AND user_id = $2 AND claimed = false
         ORDER BY period_start ASC`,
        [positionId, userId]
      );

      const unclaimedRewards = rewardsResult.rows;
      const totalReward = unclaimedRewards.reduce((sum, reward) => sum + Number(reward.reward_amount), 0);

      if (totalReward <= 0) {
        return 0;
      }

      // Mark rewards as claimed
      await queryClient.query(
        `UPDATE staking_rewards
         SET claimed = true, claimed_at = CURRENT_TIMESTAMP
         WHERE position_id = $1 AND user_id = $2 AND claimed = false`,
        [positionId, userId]
      );

      // Update position rewards
      await queryClient.query(
        `UPDATE staking_positions
         SET rewards_claimed = rewards_claimed + $1,
             rewards_pending = rewards_pending - $1,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [totalReward, positionId]
      );

      // Transfer rewards to user
      await this.updateUserBalance(
        userId,
        pool.tokenSymbol,
        totalReward,
        0,
        queryClient
      );

      if (!useExternalClient) {
        await queryClient.query('COMMIT');
      }

      // Emit event
      this.emit('claim', {
        userId,
        positionId,
        amount: totalReward,
        poolId: position.poolId
      });

      console.log(`✅ User ${userId} claimed ${totalReward} ${pool.tokenSymbol} rewards from position ${positionId}`);
      return totalReward;
    } catch (error) {
      if (!useExternalClient) {
        await queryClient.query('ROLLBACK');
      }
      console.error('Error claiming rewards:', error);
      throw error;
    } finally {
      if (!useExternalClient && client) {
        client.release();
      }
    }
  }

  /**
   * Get pool by ID
   */
  private async getPoolById(poolId: string, client?: any): Promise<StakingPool | null> {
    const queryClient = client || this.dbPool;

    const result = await queryClient.query(
      `SELECT * FROM staking_pools WHERE id = $1`,
      [poolId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      tokenSymbol: row.token_symbol,
      apy: Number(row.apy),
      lockPeriodDays: row.lock_period_days,
      minStakeAmount: Number(row.min_stake_amount),
      maxStakeAmount: Number(row.max_stake_amount),
      totalStaked: Number(row.total_staked),
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  /**
   * Get position by ID and user ID
   */
  private async getPositionById(positionId: string, userId: string, client?: any): Promise<StakingPosition | null> {
    const queryClient = client || this.dbPool;

    const result = await queryClient.query(
      `SELECT * FROM staking_positions WHERE id = $1 AND user_id = $2`,
      [positionId, userId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      id: row.id,
      userId: row.user_id,
      poolId: row.pool_id,
      amount: Number(row.amount),
      rewardsClaimed: Number(row.rewards_claimed),
      rewardsPending: Number(row.rewards_pending),
      startDate: row.start_date,
      unlockDate: row.unlock_date,
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}
