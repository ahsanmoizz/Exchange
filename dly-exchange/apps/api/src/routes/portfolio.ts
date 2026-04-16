import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { portfolioService } from '../services';
import { authenticate, authorize } from '../middleware/auth';

export default async function portfolioRoutes(fastify: FastifyInstance) {
  // Get portfolio overview
  fastify.get('/overview', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;

    try {
      const portfolio = await portfolioService.getPortfolioOverview(user.id);

      reply.send({
        success: true,
        portfolio,
      });
    } catch (error: any) {
      console.error('Get portfolio overview error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get portfolio overview',
      });
    }
  });

  // Get portfolio statistics
  fastify.get('/stats', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;

    try {
      const stats = await portfolioService.getPortfolioStats(user.id);

      reply.send({
        success: true,
        stats,
      });
    } catch (error: any) {
      console.error('Get portfolio stats error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get portfolio statistics',
      });
    }
  });

  // Get transaction history
  fastify.get('/transactions', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { limit = 50, offset = 0, type, currency } = request.query as any;

    try {
      let transactions = await portfolioService.getTransactionHistory(user.id, parseInt(offset), parseInt(limit));

      // Apply filters if provided
      if (type) {
        transactions = transactions.filter(tx => tx.type === type);
      }

      if (currency) {
        transactions = transactions.filter(tx => tx.currency === currency);
      }

      reply.send({
        success: true,
        transactions,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          total: transactions.length,
        },
      });
    } catch (error: any) {
      console.error('Get transaction history error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get transaction history',
      });
    }
  });

  // Get performance chart data
  fastify.get('/performance/chart', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { period = '30d' } = request.query as any;

    if (!['1d', '7d', '30d', '90d', '1y', 'all'].includes(period)) {
      reply.code(400).send({ error: 'Invalid period. Must be one of: 1d, 7d, 30d, 90d, 1y, all' });
      return;
    }

    try {
      const chartData = await portfolioService.getPerformanceChartData(user.id, period as any);

      reply.send({
        success: true,
        period,
        chartData,
      });
    } catch (error: any) {
      console.error('Get performance chart error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get performance chart data',
      });
    }
  });

  // Get risk metrics
  fastify.get('/risk', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;

    try {
      const riskMetrics = await portfolioService.getRiskMetrics(user.id);

      reply.send({
        success: true,
        riskMetrics,
      });
    } catch (error: any) {
      console.error('Get risk metrics error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get risk metrics',
      });
    }
  });

  // Export transaction history
  fastify.get('/export', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { format = 'csv', year } = request.query as any;

    if (!['csv', 'json'].includes(format)) {
      reply.code(400).send({ error: 'Invalid format. Must be csv or json' });
      return;
    }

    try {
      let content: string;
      let filename: string;

      if (year) {
        // Tax report for specific year
        const taxReport = await portfolioService.getTaxReport(user.id, parseInt(year));
        content = JSON.stringify(taxReport, null, 2);
        filename = `tax-report-${year}.json`;
      } else {
        // Transaction history export
        content = await portfolioService.exportTransactionHistory(user.id, format as 'csv' | 'json');
        filename = `transactions-${new Date().toISOString().split('T')[0]}.${format}`;
      }

      reply
        .header('Content-Disposition', `attachment; filename="${filename}"`)
        .header('Content-Type', format === 'csv' ? 'text/csv' : 'application/json')
        .send(content);
    } catch (error: any) {
      console.error('Export error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to export data',
      });
    }
  });

  // Get tax report
  fastify.get('/tax/:year', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { year } = request.params as any;

    const yearNum = parseInt(year);
    if (isNaN(yearNum) || yearNum < 2000 || yearNum > new Date().getFullYear()) {
      reply.code(400).send({ error: 'Invalid year' });
      return;
    }

    try {
      const taxReport = await portfolioService.getTaxReport(user.id, yearNum);

      reply.send({
        success: true,
        year: yearNum,
        taxReport,
      });
    } catch (error: any) {
      console.error('Get tax report error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get tax report',
      });
    }
  });

  // Admin: Get user portfolio (for support/admin purposes)
  fastify.get('/admin/user/:userId', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { userId } = request.params as any;

    try {
      const portfolio = await portfolioService.getPortfolioOverview(userId);
      const stats = await portfolioService.getPortfolioStats(userId);

      reply.send({
        success: true,
        userId,
        portfolio,
        stats,
      });
    } catch (error: any) {
      console.error('Admin get user portfolio error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get user portfolio',
      });
    }
  });

  // Admin: Get portfolio analytics across all users
  fastify.get('/admin/analytics', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { timeframe = '30d' } = request.query as any;

    try {
      // In production, you would query aggregated analytics from the database
      // For now, return mock analytics
      const analytics = {
        timeframe,
        totalUsers: 1250,
        totalPortfolioValue: 12500000,
        averagePortfolioValue: 10000,
        medianPortfolioValue: 5200,
        topHoldings: [
          { currency: 'DLY', percentage: 45.2 },
          { currency: 'USDT', percentage: 28.7 },
          { currency: 'ETH', percentage: 15.3 },
          { currency: 'BTC', percentage: 8.4 },
          { currency: 'BNB', percentage: 2.4 },
        ],
        userDistribution: [
          { range: '0-1k', count: 320, percentage: 25.6 },
          { range: '1k-5k', count: 450, percentage: 36.0 },
          { range: '5k-10k', count: 280, percentage: 22.4 },
          { range: '10k-50k', count: 150, percentage: 12.0 },
          { range: '50k+', count: 50, percentage: 4.0 },
        ],
        activeTraders: 420,
        averageTradesPerUser: 8.7,
        totalFeesCollected: 125000,
        averageRiskScore: 42.3,
      };

      reply.send({
        success: true,
        analytics,
      });
    } catch (error: any) {
      console.error('Get portfolio analytics error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get portfolio analytics',
      });
    }
  });
}