import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { AdminService } from '../services/AdminService';
import { PriceOracleService } from '../services/PriceOracleService';
import { authenticate, authorize } from '../middleware/auth';
import { dbPool, redisClient } from '../db';

export default async function adminRoutes(fastify: FastifyInstance) {
  const adminService = new AdminService(dbPool, redisClient);

  // Initialize admin service
  fastify.addHook('onReady', async () => {
    await adminService.start();
    console.log('✅ AdminService initialized');
  });

  // Get admin dashboard
  fastify.get('/dashboard', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const dashboard = await adminService.getDashboard();

      reply.send({
        success: true,
        dashboard,
      });
    } catch (error: any) {
      console.error('Get dashboard error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get dashboard data',
      });
    }
  });

  // Get user statistics
  fastify.get('/stats/users', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const stats = await adminService.getUserStats();

      reply.send({
        success: true,
        stats,
      });
    } catch (error: any) {
      console.error('Get user stats error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get user statistics',
      });
    }
  });

  // Get trading statistics
  fastify.get('/stats/trading', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const stats = await adminService.getTradingStats();

      reply.send({
        success: true,
        stats,
      });
    } catch (error: any) {
      console.error('Get trading stats error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get trading statistics',
      });
    }
  });

  // Get system statistics
  fastify.get('/stats/system', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const stats = await adminService.getSystemStats();

      reply.send({
        success: true,
        stats,
      });
    } catch (error: any) {
      console.error('Get system stats error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get system statistics',
      });
    }
  });

  // Search users
  fastify.get('/users/search', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const filters = request.query as any;
    const { limit = 50, offset = 0 } = request.query as any;

    try {
      const result = await adminService.searchUsers(filters, parseInt(limit), parseInt(offset));

      reply.send({
        success: true,
        users: result.users,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          total: result.total,
        },
      });
    } catch (error: any) {
      console.error('Search users error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to search users',
      });
    }
  });

  // Get user details
  fastify.get('/users/:userId', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { userId } = request.params as any;

    try {
      const userDetails = await adminService.getUserDetails(userId);

      reply.send({
        success: true,
        ...userDetails,
      });
    } catch (error: any) {
      console.error('Get user details error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get user details',
      });
    }
  });

  // Update user status
  fastify.put('/users/:userId/status', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { userId } = request.params as any;
    const { status, reason } = request.body as any;

    if (!status || !['active', 'suspended', 'banned'].includes(status)) {
      reply.code(400).send({
        success: false,
        error: 'Invalid status. Must be one of: active, suspended, banned',
      });
      return;
    }

    try {
      await adminService.updateUserStatus(userId, status, reason);

      reply.send({
        success: true,
        message: `User status updated to ${status}`,
      });
    } catch (error: any) {
      console.error('Update user status error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to update user status',
      });
    }
  });

  // Update user KYC status
  fastify.put('/users/:userId/kyc', {
    preHandler: [authenticate, authorize(['admin', 'kyc_reviewer'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { userId } = request.params as any;
    const { status, tier, reviewerId, rejectionReason } = request.body as any;

    if (!status || !['pending', 'approved', 'rejected'].includes(status)) {
      reply.code(400).send({
        success: false,
        error: 'Invalid status. Must be one of: pending, approved, rejected',
      });
      return;
    }

    if (status === 'approved' && (tier === undefined || tier < 0 || tier > 2)) {
      reply.code(400).send({
        success: false,
        error: 'Tier must be 0, 1, or 2 for approved status',
      });
      return;
    }

    try {
      await adminService.updateUserKYCStatus(
        userId,
        status,
        tier,
        reviewerId,
        rejectionReason
      );

      reply.send({
        success: true,
        message: `User KYC status updated to ${status}${tier !== undefined ? ` (Tier ${tier})` : ''}`,
      });
    } catch (error: any) {
      console.error('Update user KYC error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to update user KYC status',
      });
    }
  });

  // Get system logs
  fastify.get('/logs/system', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { level, from, to, limit = 100, offset = 0 } = request.query as any;

    try {
      const result = await adminService.getSystemLogs(
        level,
        from ? new Date(from) : undefined,
        to ? new Date(to) : undefined,
        parseInt(limit),
        parseInt(offset)
      );

      reply.send({
        success: true,
        logs: result.logs,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          total: result.total,
        },
      });
    } catch (error: any) {
      console.error('Get system logs error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get system logs',
      });
    }
  });

  // Get audit logs
  fastify.get('/logs/audit', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { userId, action, from, to, limit = 100, offset = 0 } = request.query as any;

    try {
      const result = await adminService.getAuditLogs(
        userId,
        action,
        from ? new Date(from) : undefined,
        to ? new Date(to) : undefined,
        parseInt(limit),
        parseInt(offset)
      );

      reply.send({
        success: true,
        logs: result.logs,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          total: result.total,
        },
      });
    } catch (error: any) {
      console.error('Get audit logs error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get audit logs',
      });
    }
  });

  // Get system metrics
  fastify.get('/metrics/system', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const metrics = await adminService.getSystemMetrics();

      reply.send({
        success: true,
        metrics,
      });
    } catch (error: any) {
      console.error('Get system metrics error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get system metrics',
      });
    }
  });

  // Get recent activities
  fastify.get('/activities', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { limit = 20 } = request.query as any;

    try {
      const activities = await adminService.getRecentActivities(parseInt(limit));

      reply.send({
        success: true,
        activities,
      });
    } catch (error: any) {
      console.error('Get activities error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get recent activities',
      });
    }
  });

  // Get alerts
  fastify.get('/alerts', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { limit = 10 } = request.query as any;

    try {
      const alerts = await adminService.getAlerts(parseInt(limit));

      reply.send({
        success: true,
        alerts,
      });
    } catch (error: any) {
      console.error('Get alerts error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get alerts',
      });
    }
  });

  // Create alert
  fastify.post('/alerts', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { level, title, message, data } = request.body as any;

    if (!level || !['info', 'warning', 'error', 'critical'].includes(level)) {
      reply.code(400).send({
        success: false,
        error: 'Invalid level. Must be one of: info, warning, error, critical',
      });
      return;
    }

    if (!title || !message) {
      reply.code(400).send({
        success: false,
        error: 'Title and message are required',
      });
      return;
    }

    try {
      const alertId = await adminService.createAlert(level, title, message, data);

      reply.send({
        success: true,
        alertId,
        message: 'Alert created successfully',
      });
    } catch (error: any) {
      console.error('Create alert error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to create alert',
      });
    }
  });

  // Acknowledge alert
  fastify.put('/alerts/:alertId/acknowledge', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { alertId } = request.params as any;
    const user = (request as any).user;

    try {
      await adminService.acknowledgeAlert(alertId, user.id);

      reply.send({
        success: true,
        message: 'Alert acknowledged',
      });
    } catch (error: any) {
      console.error('Acknowledge alert error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to acknowledge alert',
      });
    }
  });

  // Get fee statistics
  fastify.get('/stats/fees', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { days = 30 } = request.query as any;

    try {
      const query = `
        SELECT
          DATE(created_at) as date,
          fee_type,
          SUM(amount) as total_fees,
          COUNT(*) as transaction_count,
          AVG(amount) as average_fee
        FROM fee_transactions
        WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '${days} days'
        GROUP BY DATE(created_at), fee_type
        ORDER BY date DESC, fee_type
      `;

      const result = await dbPool.query(query);

      reply.send({
        success: true,
        stats: result.rows,
        timeframe: `${days} days`,
      });
    } catch (error: any) {
      console.error('Get fee stats error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get fee statistics',
      });
    }
  });

  // Get KYC statistics
  fastify.get('/stats/kyc', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { days = 30 } = request.query as any;

    try {
      const query = `
        SELECT
          DATE(submitted_at) as date,
          status,
          kyc_tier,
          COUNT(*) as submission_count
        FROM kyc_submissions
        WHERE submitted_at >= CURRENT_TIMESTAMP - INTERVAL '${days} days'
        GROUP BY DATE(submitted_at), status, kyc_tier
        ORDER BY date DESC, status, kyc_tier
      `;

      const result = await dbPool.query(query);

      reply.send({
        success: true,
        stats: result.rows,
        timeframe: `${days} days`,
      });
    } catch (error: any) {
      console.error('Get KYC stats error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get KYC statistics',
      });
    }
  });

  // Get on/off ramp statistics
  fastify.get('/stats/ramp', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { days = 30 } = request.query as any;

    try {
      const onRampQuery = `
        SELECT
          DATE(created_at) as date,
          status,
          fiat_currency,
          crypto_currency,
          COUNT(*) as transaction_count,
          SUM(fiat_amount) as total_fiat_amount,
          SUM(crypto_amount) as total_crypto_amount
        FROM onramp_transactions
        WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '${days} days'
        GROUP BY DATE(created_at), status, fiat_currency, crypto_currency
        ORDER BY date DESC, status
      `;

      const offRampQuery = `
        SELECT
          DATE(created_at) as date,
          status,
          crypto_currency,
          fiat_currency,
          COUNT(*) as transaction_count,
          SUM(crypto_amount) as total_crypto_amount,
          SUM(fiat_amount) as total_fiat_amount
        FROM offramp_transactions
        WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '${days} days'
        GROUP BY DATE(created_at), status, crypto_currency, fiat_currency
        ORDER BY date DESC, status
      `;

      const [onRampResult, offRampResult] = await Promise.all([
        dbPool.query(onRampQuery),
        dbPool.query(offRampQuery),
      ]);

      reply.send({
        success: true,
        onRamp: onRampResult.rows,
        offRamp: offRampResult.rows,
        timeframe: `${days} days`,
      });
    } catch (error: any) {
      console.error('Get ramp stats error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get ramp statistics',
      });
    }
  });

  // Get staking statistics
  fastify.get('/stats/staking', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { days = 30 } = request.query as any;

    try {
      const query = `
        SELECT
          DATE(created_at) as date,
          pool_id,
          action,
          COUNT(*) as transaction_count,
          SUM(amount) as total_amount
        FROM staking_transactions
        WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '${days} days'
        GROUP BY DATE(created_at), pool_id, action
        ORDER BY date DESC, pool_id, action
      `;

      const result = await dbPool.query(query);

      reply.send({
        success: true,
        stats: result.rows,
        timeframe: `${days} days`,
      });
    } catch (error: any) {
      console.error('Get staking stats error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get staking statistics',
      });
    }
  });

  // Export user data (CSV)
  fastify.get('/export/users', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { from, to } = request.query as any;

    try {
      const query = `
        SELECT
          u.id,
          u.email,
          u.username,
          u.email_verified,
          u.status,
          u.created_at,
          u.last_login_at,
          k.status as kyc_status,
          k.kyc_tier,
          COALESCE(ub.total_balance, 0) as total_balance
        FROM users u
        LEFT JOIN (
          SELECT DISTINCT ON (user_id) user_id, status, kyc_tier
          FROM kyc_submissions
          ORDER BY user_id, submitted_at DESC
        ) k ON u.id = k.user_id
        LEFT JOIN (
          SELECT user_id, SUM(available + locked) as total_balance
          FROM user_balances
          GROUP BY user_id
        ) ub ON u.id = ub.user_id
        WHERE 1=1
        ${from ? `AND u.created_at >= '${from}'` : ''}
        ${to ? `AND u.created_at <= '${to}'` : ''}
        ORDER BY u.created_at DESC
      `;

      const result = await dbPool.query(query);

      // Convert to CSV
      const csvRows = [];
      if (result.rows.length > 0) {
        // Add headers
        const headers = Object.keys(result.rows[0]);
        csvRows.push(headers.join(','));

        // Add data rows
        for (const row of result.rows) {
          const values = headers.map(header => {
            const value = row[header];
            // Escape quotes and wrap in quotes if contains comma
            const escaped = String(value).replace(/"/g, '""');
            return escaped.includes(',') ? `"${escaped}"` : escaped;
          });
          csvRows.push(values.join(','));
        }
      }

      const csvContent = csvRows.join('\n');

      reply.header('Content-Type', 'text/csv');
      reply.header('Content-Disposition', 'attachment; filename="users_export.csv"');
      reply.send(csvContent);
    } catch (error: any) {
      console.error('Export users error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to export user data',
      });
    }
  });

  // Export transaction data (CSV)
  fastify.get('/export/transactions', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { type, from, to } = request.query as any;

    try {
      let query = '';
      let filename = '';

      if (type === 'trades') {
        filename = 'trades_export.csv';
        query = `
          SELECT
            id,
            user_id,
            pair,
            side,
            type,
            amount,
            price,
            status,
            created_at,
            updated_at
          FROM orders
          WHERE 1=1
          ${from ? `AND created_at >= '${from}'` : ''}
          ${to ? `AND created_at <= '${to}'` : ''}
          ORDER BY created_at DESC
        `;
      } else if (type === 'deposits_withdrawals') {
        filename = 'deposits_withdrawals_export.csv';
        query = `
          SELECT
            id,
            user_id,
            type,
            currency,
            amount,
            fee,
            status,
            reference_id,
            created_at
          FROM transactions
          WHERE type IN ('deposit', 'withdrawal')
          ${from ? `AND created_at >= '${from}'` : ''}
          ${to ? `AND created_at <= '${to}'` : ''}
          ORDER BY created_at DESC
        `;
      } else if (type === 'onramp') {
        filename = 'onramp_export.csv';
        query = `
          SELECT
            id,
            user_id,
            fiat_currency,
            crypto_currency,
            fiat_amount,
            crypto_amount,
            exchange_rate,
            status,
            provider,
            created_at,
            completed_at
          FROM onramp_transactions
          WHERE 1=1
          ${from ? `AND created_at >= '${from}'` : ''}
          ${to ? `AND created_at <= '${to}'` : ''}
          ORDER BY created_at DESC
        `;
      } else if (type === 'offramp') {
        filename = 'offramp_export.csv';
        query = `
          SELECT
            id,
            user_id,
            crypto_currency,
            fiat_currency,
            crypto_amount,
            fiat_amount,
            exchange_rate,
            status,
            provider,
            created_at,
            completed_at
          FROM offramp_transactions
          WHERE 1=1
          ${from ? `AND created_at >= '${from}'` : ''}
          ${to ? `AND created_at <= '${to}'` : ''}
          ORDER BY created_at DESC
        `;
      } else {
        reply.code(400).send({
          success: false,
          error: 'Invalid export type. Must be one of: trades, deposits_withdrawals, onramp, offramp',
        });
        return;
      }

      const result = await dbPool.query(query);

      // Convert to CSV
      const csvRows = [];
      if (result.rows.length > 0) {
        // Add headers
        const headers = Object.keys(result.rows[0]);
        csvRows.push(headers.join(','));

        // Add data rows
        for (const row of result.rows) {
          const values = headers.map(header => {
            const value = row[header];
            // Escape quotes and wrap in quotes if contains comma
            const escaped = String(value).replace(/"/g, '""');
            return escaped.includes(',') ? `"${escaped}"` : escaped;
          });
          csvRows.push(values.join(','));
        }
      }

      const csvContent = csvRows.join('\n');

      reply.header('Content-Type', 'text/csv');
      reply.header('Content-Disposition', `attachment; filename="${filename}"`);
      reply.send(csvContent);
    } catch (error: any) {
      console.error('Export transactions error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to export transaction data',
      });
    }
  });

  // Health check endpoint for admin
  fastify.get('/health', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const dbHealthQuery = `
        SELECT
          (SELECT COUNT(*) FROM users) as user_count,
          (SELECT COUNT(*) FROM orders WHERE status = 'filled') as total_trades,
          (SELECT COUNT(*) FROM kyc_submissions WHERE status = 'pending') as pending_kyc,
          (SELECT COUNT(*) FROM onramp_transactions WHERE status = 'pending') as pending_onramp,
          (SELECT COUNT(*) FROM offramp_transactions WHERE status = 'pending') as pending_offramp
      `;

      const [dbResult, redisPing] = await Promise.all([
        dbPool.query(dbHealthQuery),
        redisClient.ping().catch(() => 'FAILED'),
      ]);

      const dbHealth = dbResult.rows[0];

      reply.send({
        success: true,
        status: 'ok',
        timestamp: new Date().toISOString(),
        database: {
          connected: true,
          userCount: parseInt(dbHealth.user_count),
          totalTrades: parseInt(dbHealth.total_trades),
          pendingKYC: parseInt(dbHealth.pending_kyc),
          pendingOnRamp: parseInt(dbHealth.pending_onramp),
          pendingOffRamp: parseInt(dbHealth.pending_offramp),
        },
        redis: {
          connected: redisPing === 'PONG',
        },
        services: await getServiceStatus(),
      });
    } catch (error: any) {
      console.error('Admin health check error:', error);
      reply.code(500).send({
        success: false,
        status: 'error',
        error: error.message || 'Health check failed',
      });
    }
  });

  // Price Configuration Endpoints
  const priceOracleService = new PriceOracleService();

  // Get current price configuration
  fastify.get('/price/config', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const config = priceOracleService.getConfig();

      reply.send({
        success: true,
        config,
      });
    } catch (error: any) {
      console.error('Get price config error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get price configuration',
      });
    }
  });

  // Update price configuration
  fastify.put('/price/config', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { mode, mockPrice, dexSpreadPercent, dlyBasePrice, dlyVolatility, priceUpdateIntervalMs, priceCacheTtlSeconds } = request.body as any;

    try {
      // Validate mode
      if (mode && !['mock', 'dex', 'live'].includes(mode)) {
        reply.code(400).send({
          success: false,
          error: 'Invalid mode. Must be one of: mock, dex, live',
        });
        return;
      }

      // Validate numeric values
      if (mockPrice !== undefined && (isNaN(mockPrice) || mockPrice <= 0)) {
        reply.code(400).send({
          success: false,
          error: 'Mock price must be a positive number',
        });
        return;
      }

      if (dexSpreadPercent !== undefined && (isNaN(dexSpreadPercent) || dexSpreadPercent < 0 || dexSpreadPercent > 100)) {
        reply.code(400).send({
          success: false,
          error: 'DEX spread percent must be between 0 and 100',
        });
        return;
      }

      if (dlyBasePrice !== undefined && (isNaN(dlyBasePrice) || dlyBasePrice <= 0)) {
        reply.code(400).send({
          success: false,
          error: 'DLY base price must be a positive number',
        });
        return;
      }

      if (dlyVolatility !== undefined && (isNaN(dlyVolatility) || dlyVolatility < 0 || dlyVolatility > 1)) {
        reply.code(400).send({
          success: false,
          error: 'DLY volatility must be between 0 and 1',
        });
        return;
      }

      if (priceUpdateIntervalMs !== undefined && (isNaN(priceUpdateIntervalMs) || priceUpdateIntervalMs < 1000)) {
        reply.code(400).send({
          success: false,
          error: 'Price update interval must be at least 1000ms',
        });
        return;
      }

      if (priceCacheTtlSeconds !== undefined && (isNaN(priceCacheTtlSeconds) || priceCacheTtlSeconds < 1)) {
        reply.code(400).send({
          success: false,
          error: 'Price cache TTL must be at least 1 second',
        });
        return;
      }

      // Update configuration
      const updatedConfig = priceOracleService.updateConfig({
        mode,
        mockPrice,
        dexSpreadPercent,
        dlyBasePrice,
        dlyVolatility,
        priceUpdateIntervalMs,
        priceCacheTtlSeconds,
      });

      reply.send({
        success: true,
        message: 'Price configuration updated successfully',
        config: updatedConfig,
      });
    } catch (error: any) {
      console.error('Update price config error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to update price configuration',
      });
    }
  });

  // Get current prices for all pairs
  fastify.get('/price/current', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const prices = await priceOracleService.getAllPrices();

      reply.send({
        success: true,
        prices,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Get current prices error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get current prices',
      });
    }
  });

  // Get price history for a specific pair
  fastify.get('/price/history/:pair', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { pair } = request.params as any;
    const { limit = 100 } = request.query as any;

    try {
      // Validate pair
      const supportedPairs = process.env.SUPPORTED_TRADING_PAIRS?.split(',') || [];
      if (!supportedPairs.includes(pair)) {
        reply.code(400).send({
          success: false,
          error: `Unsupported trading pair. Supported pairs: ${supportedPairs.join(', ')}`,
        });
        return;
      }

      const query = `
        SELECT
          id,
          pair,
          price,
          volume,
          change_24h,
          high_24h,
          low_24h,
          timestamp
        FROM price_history
        WHERE pair = $1
        ORDER BY timestamp DESC
        LIMIT $2
      `;

      const result = await dbPool.query(query, [pair, parseInt(limit)]);

      reply.send({
        success: true,
        pair,
        history: result.rows,
        count: result.rows.length,
      });
    } catch (error: any) {
      console.error('Get price history error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get price history',
      });
    }
  });

  // Force refresh all prices
  fastify.post('/price/refresh', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await priceOracleService.fetchAllPrices();

      reply.send({
        success: true,
        message: 'Prices refreshed successfully',
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Refresh prices error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to refresh prices',
      });
    }
  });

  // Get price statistics
  fastify.get('/price/stats', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { pair, days = 7 } = request.query as any;

    try {
      const query = `
        SELECT
          pair,
          COUNT(*) as data_points,
          MIN(timestamp) as first_record,
          MAX(timestamp) as last_record,
          AVG(price) as avg_price,
          MIN(price) as min_price,
          MAX(price) as max_price,
          SUM(volume) as total_volume,
          AVG(change_24h) as avg_change_24h
        FROM price_history
        WHERE timestamp >= CURRENT_TIMESTAMP - INTERVAL '${days} days'
        ${pair ? `AND pair = '${pair}'` : ''}
        GROUP BY pair
        ORDER BY pair
      `;

      const result = await dbPool.query(query);

      reply.send({
        success: true,
        stats: result.rows,
        timeframe: `${days} days`,
      });
    } catch (error: any) {
      console.error('Get price stats error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get price statistics',
      });
    }
  });

  // Get price mode information
  fastify.get('/price/mode-info', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const config = priceOracleService.getConfig();
      const currentPrices = await priceOracleService.getAllPrices();

      const modeInfo = {
        currentMode: config.mode,
        description: '',
        features: [] as string[],
        limitations: [] as string[],
        recommendedUse: '',
      };

      switch (config.mode) {
        case 'mock':
          modeInfo.description = 'Mock price mode - generates simulated prices for testing';
          modeInfo.features = [
            'Controlled price generation',
            'Predictable price movements',
            'No external API dependencies',
            'Ideal for development and testing',
          ];
          modeInfo.limitations = [
            'Prices are not real market prices',
            'No actual market depth',
            'Limited to configured volatility range',
          ];
          modeInfo.recommendedUse = 'Development, testing, and demo environments';
          break;

        case 'dex':
          modeInfo.description = 'DEX price mode - simulates decentralized exchange prices';
          modeInfo.features = [
            'Simulates DEX price discovery',
            'Includes configurable spread',
            'More realistic than mock mode',
            'No external API dependencies',
          ];
          modeInfo.limitations = [
            'Prices are simulated, not actual DEX prices',
            'Spread is fixed, not dynamic',
            'No actual liquidity consideration',
          ];
          modeInfo.recommendedUse = 'Staging environments and controlled testing';
          break;

        case 'live':
          modeInfo.description = 'Live price mode - fetches real market prices';
          modeInfo.features = [
            'Real market prices',
            'Actual market depth consideration',
            'Supports all trading pairs',
            'Professional trading environment',
          ];
          modeInfo.limitations = [
            'Requires stable internet connection',
            'Subject to API rate limits',
            'External dependency on price sources',
          ];
          modeInfo.recommendedUse = 'Production environments and live trading';
          break;
      }

      reply.send({
        success: true,
        modeInfo,
        config,
        samplePrices: Object.keys(currentPrices).slice(0, 3).reduce((acc, pair) => {
          acc[pair] = currentPrices[pair];
          return acc;
        }, {} as Record<string, any>),
      });
    } catch (error: any) {
      console.error('Get price mode info error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get price mode information',
      });
    }
  });
}

// Import getServiceStatus from services
import { getServiceStatus } from '../services';
