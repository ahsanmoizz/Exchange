import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { stakingService } from '../services';
import { authenticate, requireKYCLevel } from '../middleware/auth';

interface StakeRequest {
  poolId: string;
  amount: number;
}

interface UnstakeRequest {
  positionId: string;
}

interface ClaimRewardsRequest {
  positionId: string;
}

export default async function stakingRoutes(fastify: FastifyInstance) {
  // Get all staking pools
  fastify.get('/pools', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      // This would call stakingService.getActivePools()
      // For now, return mock data
      const pools = [
        {
          id: 'pool-1',
          name: 'DLY Standard Pool',
          description: 'Standard staking pool for DLY tokens',
          tokenSymbol: 'DLY',
          apy: 12.5,
          lockPeriodDays: 30,
          minStakeAmount: 100,
          maxStakeAmount: 100000,
          totalStaked: 2500000,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          id: 'pool-2',
          name: 'DLY Premium Pool',
          description: 'Premium staking pool with higher rewards',
          tokenSymbol: 'DLY',
          apy: 18.0,
          lockPeriodDays: 90,
          minStakeAmount: 1000,
          maxStakeAmount: 500000,
          totalStaked: 1500000,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      reply.send({
        success: true,
        pools,
      });
    } catch (error: any) {
      console.error('Get pools error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get staking pools',
      });
    }
  });

  // Get pool details
  fastify.get<{ Params: { poolId: string } }>('/pools/:poolId', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { poolId } = request.params as any;

    try {
      // This would call stakingService.getPoolById(poolId)
      // For now, return mock data
      const pool = {
        id: poolId,
        name: 'DLY Standard Pool',
        description: 'Standard staking pool for DLY tokens',
        tokenSymbol: 'DLY',
        apy: 12.5,
        lockPeriodDays: 30,
        minStakeAmount: 100,
        maxStakeAmount: 100000,
        totalStaked: 2500000,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      reply.send({
        success: true,
        pool,
      });
    } catch (error: any) {
      console.error('Get pool details error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get pool details',
      });
    }
  });

  // Stake tokens
  fastify.post<{ Body: StakeRequest }>('/stake', {
    preHandler: [authenticate, requireKYCLevel('tier2')],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { poolId, amount } = request.body;
    const user = (request as any).user;

    try {
      // Validate amount
      if (amount <= 0) {
        reply.code(400).send({ error: 'Amount must be greater than 0' });
        return;
      }

      // Stake tokens
      const position = await stakingService.stakeTokens(user.id, poolId, amount);

      reply.send({
        success: true,
        position,
        message: `Successfully staked ${amount} DLY tokens`,
      });
    } catch (error: any) {
      console.error('Stake error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to stake tokens',
      });
    }
  });

  // Unstake tokens
  fastify.post<{ Body: UnstakeRequest }>('/unstake', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { positionId } = request.body;
    const user = (request as any).user;

    try {
      // Unstake tokens
      const success = await stakingService.unstakeTokens(positionId, user.id);

      if (success) {
        reply.send({
          success: true,
          message: 'Successfully unstaked tokens',
        });
      } else {
        reply.code(400).send({
          success: false,
          error: 'Failed to unstake tokens',
        });
      }
    } catch (error: any) {
      console.error('Unstake error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to unstake tokens',
      });
    }
  });

  // Claim rewards
  fastify.post<{ Body: ClaimRewardsRequest }>('/claim', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { positionId } = request.body;
    const user = (request as any).user;

    try {
      // Claim rewards
      const rewardAmount = await stakingService.claimRewards(positionId, user.id);

      reply.send({
        success: true,
        rewardAmount,
        message: `Successfully claimed ${rewardAmount} DLY rewards`,
      });
    } catch (error: any) {
      console.error('Claim rewards error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to claim rewards',
      });
    }
  });

  // Get user's staking positions
  fastify.get('/positions', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;

    try {
      // This would call stakingService.getUserPositions(user.id)
      // For now, return mock data
      const positions = [
        {
          id: 'pos-1',
          userId: user.id,
          poolId: 'pool-1',
          amount: 5000,
          rewardsClaimed: 125.5,
          rewardsPending: 25.3,
          startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          unlockDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
          isActive: true,
          createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(),
        },
        {
          id: 'pos-2',
          userId: user.id,
          poolId: 'pool-2',
          amount: 10000,
          rewardsClaimed: 450.2,
          rewardsPending: 75.8,
          startDate: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
          unlockDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          isActive: true,
          createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
          updatedAt: new Date(),
        },
      ];

      reply.send({
        success: true,
        positions,
      });
    } catch (error: any) {
      console.error('Get positions error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get staking positions',
      });
    }
  });

  // Get position details
  fastify.get<{ Params: { positionId: string } }>('/positions/:positionId', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { positionId } = request.params as any;
    const user = (request as any).user;

    try {
      // This would call stakingService.getPositionById(positionId, user.id)
      // For now, return mock data
      const position = {
        id: positionId,
        userId: user.id,
        poolId: 'pool-1',
        amount: 5000,
        rewardsClaimed: 125.5,
        rewardsPending: 25.3,
        startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        unlockDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
        isActive: true,
        createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        updatedAt: new Date(),
      };

      reply.send({
        success: true,
        position,
      });
    } catch (error: any) {
      console.error('Get position details error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get position details',
      });
    }
  });

  // Get position rewards
  fastify.get<{ Params: { positionId: string } }>('/positions/:positionId/rewards', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { positionId } = request.params as any;
    const user = (request as any).user;

    try {
      // This would call stakingService.getPositionRewards(positionId, user.id)
      // For now, return mock data
      const rewards = [
        {
          id: 'reward-1',
          positionId,
          userId: user.id,
          poolId: 'pool-1',
          rewardAmount: 12.5,
          periodStart: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          periodEnd: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
          claimed: true,
          claimedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
          createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        },
        {
          id: 'reward-2',
          positionId,
          userId: user.id,
          poolId: 'pool-1',
          rewardAmount: 12.8,
          periodStart: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
          periodEnd: new Date(),
          claimed: false,
          claimedAt: null,
          createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        },
      ];

      reply.send({
        success: true,
        rewards,
      });
    } catch (error: any) {
      console.error('Get rewards error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get rewards',
      });
    }
  });

  // Get staking statistics
  fastify.get('/stats', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      // This would call stakingService.getStakingStats()
      // For now, return mock data
      const stats = {
        totalStaked: 4000000,
        totalRewardsDistributed: 125000,
        activePools: 2,
        activePositions: 1500,
        averageAPY: 15.25,
        dailyRewards: 2500,
      };

      reply.send({
        success: true,
        stats,
      });
    } catch (error: any) {
      console.error('Get staking stats error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get staking statistics',
      });
    }
  });
}