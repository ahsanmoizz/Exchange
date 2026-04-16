import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { feeService } from '../services';
import { authenticate, authorize } from '../middleware/auth';

export default async function feeRoutes(fastify: FastifyInstance) {
  // Get fee configuration
  fastify.get('/config/:feeType', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { feeType } = request.params as any;

    try {
      const config = await feeService.getFeeConfiguration(feeType);

      if (!config) {
        reply.code(404).send({
          success: false,
          error: `Fee configuration not found: ${feeType}`,
        });
        return;
      }

      reply.send({
        success: true,
        config,
      });
    } catch (error: any) {
      console.error('Get fee config error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get fee configuration',
      });
    }
  });

  // Get all fee configurations
  fastify.get('/config', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const configs = await feeService.getAllFeeConfigurations();

      reply.send({
        success: true,
        configs,
      });
    } catch (error: any) {
      console.error('Get all fee configs error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get fee configurations',
      });
    }
  });

  // Calculate fee
  fastify.post('/calculate', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { feeType, amount, currency = 'USDT' } = request.body as any;

    if (!feeType || !amount) {
      reply.code(400).send({
        success: false,
        error: 'Missing required fields: feeType, amount',
      });
      return;
    }

    try {
      const calculatedFee = await feeService.calculateFee(
        user.id,
        feeType,
        parseFloat(amount),
        currency
      );

      reply.send({
        success: true,
        calculatedFee,
      });
    } catch (error: any) {
      console.error('Calculate fee error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to calculate fee',
      });
    }
  });

  // Get user fee history
  fastify.get('/history', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { limit = 50, offset = 0 } = request.query as any;

    try {
      const history = await feeService.getUserFeeHistory(user.id, parseInt(limit), parseInt(offset));

      reply.send({
        success: true,
        history,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          total: history.length,
        },
      });
    } catch (error: any) {
      console.error('Get fee history error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get fee history',
      });
    }
  });

  // Get fee breakdown for user
  fastify.get('/breakdown', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;

    try {
      const breakdown = await feeService.getFeeBreakdown(user.id);

      reply.send({
        success: true,
        breakdown,
      });
    } catch (error: any) {
      console.error('Get fee breakdown error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get fee breakdown',
      });
    }
  });

  // Get user DLY holdings (for discount calculation)
  fastify.get('/dly-holdings', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;

    try {
      const holdings = await feeService.getUserDlyHoldings(user.id);

      reply.send({
        success: true,
        holdings,
      });
    } catch (error: any) {
      console.error('Get DLY holdings error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get DLY holdings',
      });
    }
  });

  // Admin: Update fee configuration
  fastify.put('/admin/config/:feeType', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { feeType } = request.params as any;
    const updates = request.body as any;

    try {
      const updatedConfig = await feeService.updateFeeConfiguration(feeType, updates);

      reply.send({
        success: true,
        config: updatedConfig,
      });
    } catch (error: any) {
      console.error('Update fee config error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to update fee configuration',
      });
    }
  });

  // Admin: Get fee statistics
  fastify.get('/admin/stats', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { timeframe = '30d' } = request.query as any;

    if (!['24h', '7d', '30d', '90d', 'all'].includes(timeframe)) {
      reply.code(400).send({
        success: false,
        error: 'Invalid timeframe. Must be one of: 24h, 7d, 30d, 90d, all',
      });
      return;
    }

    try {
      const stats = await feeService.getFeeStats(timeframe as any);

      reply.send({
        success: true,
        stats,
      });
    } catch (error: any) {
      console.error('Get fee stats error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get fee statistics',
      });
    }
  });

  // Admin: Record fee transaction (for manual adjustments)
  fastify.post('/admin/transaction', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const transaction = request.body as any;

    if (!transaction.userId || !transaction.feeType || !transaction.amount || !transaction.feeAmount || !transaction.currency || !transaction.referenceId) {
      reply.code(400).send({
        success: false,
        error: 'Missing required fields: userId, feeType, amount, feeAmount, currency, referenceId',
      });
      return;
    }

    try {
      await feeService.recordFeeTransaction(transaction);

      reply.send({
        success: true,
        message: 'Fee transaction recorded successfully',
      });
    } catch (error: any) {
      console.error('Record fee transaction error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to record fee transaction',
      });
    }
  });
}