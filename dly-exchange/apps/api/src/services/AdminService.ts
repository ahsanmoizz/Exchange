import { Pool } from 'pg';
import Redis from 'ioredis';
import { getServiceStatus } from './index';

export interface UserStats {
  totalUsers: number;
  activeUsers24h: number;
  newUsers24h: number;
  verifiedUsers: number;
  kycVerifiedUsers: number;
  usersByTier: Record<string, number>;
}

export interface TradingStats {
  totalVolume24h: number;
  totalTrades24h: number;
  activePairs: number;
  averageTradeSize: number;
  volumeByPair: Array<{ pair: string; volume: number; percentage: number }>;
}

export interface SystemStats {
  uptime: number;
  memoryUsage: NodeJS.MemoryUsage;
  cpuUsage: number;
  activeConnections: number;
  queueSize: number;
  errorRate: number;
}

export interface AdminDashboard {
  userStats: UserStats;
  tradingStats: TradingStats;
  systemStats: SystemStats;
  recentActivities: Array<{
    id: string;
    type: string;
    userId: string;
    description: string;
    timestamp: Date;
  }>;
  alerts: Array<{
    id: string;
    level: 'info' | 'warning' | 'error' | 'critical';
    title: string;
    message: string;
    timestamp: Date;
    acknowledged: boolean;
  }>;
}

export interface UserSearchFilters {
  email?: string;
  username?: string;
  status?: 'active' | 'suspended' | 'banned';
  kycStatus?: 'pending' | 'approved' | 'rejected';
  kycTier?: number;
  createdAtFrom?: Date;
  createdAtTo?: Date;
  lastLoginFrom?: Date;
  lastLoginTo?: Date;
}

export class AdminService {
  private dbPool: Pool;
  private redisClient: Redis;
  private startTime: Date;

  constructor(dbPool: Pool, redisClient: Redis) {
    this.dbPool = dbPool;
    this.redisClient = redisClient;
    this.startTime = new Date();
  }

  async start(): Promise<void> {
    console.log('🚀 Starting AdminService...');
    console.log('✅ AdminService started');
  }

  async stop(): Promise<void> {
    console.log('🛑 Stopping AdminService...');
    console.log('✅ AdminService stopped');
  }

  async getDashboard(): Promise<AdminDashboard> {
    const [
      userStats,
      tradingStats,
      systemStats,
      recentActivities,
      alerts
    ] = await Promise.all([
      this.getUserStats(),
      this.getTradingStats(),
      this.getSystemStats(),
      this.getRecentActivities(),
      this.getAlerts()
    ]);

    return {
      userStats,
      tradingStats,
      systemStats,
      recentActivities,
      alerts
    };
  }

  async getUserStats(): Promise<UserStats> {
    // Get total users
    const totalUsersQuery = `
      SELECT COUNT(*) as count
      FROM users
    `;

    // Get active users (last 24h)
    const activeUsersQuery = `
      SELECT COUNT(DISTINCT user_id) as count
      FROM user_sessions
      WHERE last_activity_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours'
    `;

    // Get new users (last 24h)
    const newUsersQuery = `
      SELECT COUNT(*) as count
      FROM users
      WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours'
    `;

    // Get verified users
    const verifiedUsersQuery = `
      SELECT COUNT(*) as count
      FROM users
      WHERE email_verified = true
    `;

    // Get KYC verified users
    const kycVerifiedQuery = `
      SELECT COUNT(DISTINCT user_id) as count
      FROM kyc_submissions
      WHERE status = 'approved'
    `;

    // Get users by KYC tier
    const usersByTierQuery = `
      SELECT
        COALESCE(kyc_tier, 0) as tier,
        COUNT(*) as count
      FROM users
      LEFT JOIN (
        SELECT DISTINCT ON (user_id) user_id, kyc_tier
        FROM kyc_submissions
        WHERE status = 'approved'
        ORDER BY user_id, submitted_at DESC
      ) kyc ON users.id = kyc.user_id
      GROUP BY COALESCE(kyc_tier, 0)
      ORDER BY tier
    `;

    const [
      totalUsersResult,
      activeUsersResult,
      newUsersResult,
      verifiedUsersResult,
      kycVerifiedResult,
      usersByTierResult
    ] = await Promise.all([
      this.dbPool.query(totalUsersQuery),
      this.dbPool.query(activeUsersQuery),
      this.dbPool.query(newUsersQuery),
      this.dbPool.query(verifiedUsersQuery),
      this.dbPool.query(kycVerifiedQuery),
      this.dbPool.query(usersByTierQuery)
    ]);

    const usersByTier: Record<string, number> = {};
    usersByTierResult.rows.forEach(row => {
      usersByTier[`tier${row.tier}`] = parseInt(row.count);
    });

    return {
      totalUsers: parseInt(totalUsersResult.rows[0].count),
      activeUsers24h: parseInt(activeUsersResult.rows[0].count),
      newUsers24h: parseInt(newUsersResult.rows[0].count),
      verifiedUsers: parseInt(verifiedUsersResult.rows[0].count),
      kycVerifiedUsers: parseInt(kycVerifiedResult.rows[0].count),
      usersByTier
    };
  }

  async getTradingStats(): Promise<TradingStats> {
    // Get total volume (last 24h)
    const volumeQuery = `
      SELECT
        COALESCE(SUM(amount * price), 0) as total_volume,
        COUNT(*) as total_trades
      FROM orders
      WHERE status = 'filled'
        AND updated_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours'
    `;

    // Get active pairs
    const activePairsQuery = `
      SELECT COUNT(DISTINCT pair) as count
      FROM orders
      WHERE status = 'filled'
        AND updated_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours'
    `;

    // Get volume by pair
    const volumeByPairQuery = `
      SELECT
        pair,
        SUM(amount * price) as volume,
        COUNT(*) as trade_count
      FROM orders
      WHERE status = 'filled'
        AND updated_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours'
      GROUP BY pair
      ORDER BY volume DESC
      LIMIT 10
    `;

    const [
      volumeResult,
      activePairsResult,
      volumeByPairResult
    ] = await Promise.all([
      this.dbPool.query(volumeQuery),
      this.dbPool.query(activePairsQuery),
      this.dbPool.query(volumeByPairQuery)
    ]);

    const totalVolume = parseFloat(volumeResult.rows[0].total_volume);
    const totalTrades = parseInt(volumeResult.rows[0].total_trades);
    const activePairs = parseInt(activePairsResult.rows[0].count);

    const volumeByPair = volumeByPairResult.rows.map(row => ({
      pair: row.pair,
      volume: parseFloat(row.volume),
      percentage: totalVolume > 0 ? (parseFloat(row.volume) / totalVolume * 100) : 0
    }));

    return {
      totalVolume24h: totalVolume,
      totalTrades24h: totalTrades,
      activePairs,
      averageTradeSize: totalTrades > 0 ? totalVolume / totalTrades : 0,
      volumeByPair
    };
  }

  async getSystemStats(): Promise<SystemStats> {
    // Get uptime
    const uptime = Date.now() - this.startTime.getTime();

    // Get memory usage
    const memoryUsage = process.memoryUsage();

    // Get active connections from Redis
    const activeConnections = await this.redisClient.dbsize();

    // Get queue size (placeholder - would need actual queue implementation)
    const queueSize = 0;

    // Get error rate (last hour)
    const errorRateQuery = `
      SELECT
        COUNT(*) as total_requests,
        COUNT(CASE WHEN status >= 400 THEN 1 END) as error_requests
      FROM request_logs
      WHERE timestamp >= CURRENT_TIMESTAMP - INTERVAL '1 hour'
    `;

    const errorRateResult = await this.dbPool.query(errorRateQuery);
    const totalRequests = parseInt(errorRateResult.rows[0]?.total_requests || 0);
    const errorRequests = parseInt(errorRateResult.rows[0]?.error_requests || 0);
    const errorRate = totalRequests > 0 ? (errorRequests / totalRequests) * 100 : 0;

    return {
      uptime,
      memoryUsage,
      cpuUsage: 0, // Would need external monitoring
      activeConnections,
      queueSize,
      errorRate
    };
  }

  async getRecentActivities(limit: number = 20): Promise<Array<{
    id: string;
    type: string;
    userId: string;
    description: string;
    timestamp: Date;
  }>> {
    const query = `
      SELECT
        id,
        type,
        user_id,
        description,
        created_at
      FROM admin_activities
      ORDER BY created_at DESC
      LIMIT $1
    `;

    const result = await this.dbPool.query(query, [limit]);

    return result.rows.map(row => ({
      id: row.id,
      type: row.type,
      userId: row.user_id,
      description: row.description,
      timestamp: new Date(row.created_at)
    }));
  }

  async getAlerts(limit: number = 10): Promise<Array<{
    id: string;
    level: 'info' | 'warning' | 'error' | 'critical';
    title: string;
    message: string;
    timestamp: Date;
    acknowledged: boolean;
  }>> {
    const query = `
      SELECT
        id,
        level,
        title,
        message,
        created_at,
        acknowledged
      FROM admin_alerts
      WHERE acknowledged = false
        OR created_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours'
      ORDER BY
        CASE level
          WHEN 'critical' THEN 1
          WHEN 'error' THEN 2
          WHEN 'warning' THEN 3
          WHEN 'info' THEN 4
        END,
        created_at DESC
      LIMIT $1
    `;

    const result = await this.dbPool.query(query, [limit]);

    return result.rows.map(row => ({
      id: row.id,
      level: row.level,
      title: row.title,
      message: row.message,
      timestamp: new Date(row.created_at),
      acknowledged: row.acknowledged
    }));
  }

  async searchUsers(
    filters: UserSearchFilters,
    limit: number = 50,
    offset: number = 0
  ): Promise<{
    users: Array<any>;
    total: number;
  }> {
    let query = `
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
    `;

    const params: any[] = [];
    let paramCount = 0;

    if (filters.email) {
      paramCount++;
      query += ` AND u.email ILIKE $${paramCount}`;
      params.push(`%${filters.email}%`);
    }

    if (filters.username) {
      paramCount++;
      query += ` AND u.username ILIKE $${paramCount}`;
      params.push(`%${filters.username}%`);
    }

    if (filters.status) {
      paramCount++;
      query += ` AND u.status = $${paramCount}`;
      params.push(filters.status);
    }

    if (filters.kycStatus) {
      paramCount++;
      query += ` AND k.status = $${paramCount}`;
      params.push(filters.kycStatus);
    }

    if (filters.kycTier !== undefined) {
      paramCount++;
      query += ` AND k.kyc_tier = $${paramCount}`;
      params.push(filters.kycTier);
    }

    if (filters.createdAtFrom) {
      paramCount++;
      query += ` AND u.created_at >= $${paramCount}`;
      params.push(filters.createdAtFrom);
    }

    if (filters.createdAtTo) {
      paramCount++;
      query += ` AND u.created_at <= $${paramCount}`;
      params.push(filters.createdAtTo);
    }

    if (filters.lastLoginFrom) {
      paramCount++;
      query += ` AND u.last_login_at >= $${paramCount}`;
      params.push(filters.lastLoginFrom);
    }

    if (filters.lastLoginTo) {
      paramCount++;
      query += ` AND u.last_login_at <= $${paramCount}`;
      params.push(filters.lastLoginTo);
    }

    // Get total count
    const countQuery = `SELECT COUNT(*) as count FROM (${query}) as filtered`;
    const countResult = await this.dbPool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Get paginated results
    paramCount++;
    query += ` ORDER BY u.created_at DESC LIMIT $${paramCount}`;
    params.push(limit);

    paramCount++;
    query += ` OFFSET $${paramCount}`;
    params.push(offset);

    const result = await this.dbPool.query(query, params);

    const users = result.rows.map(row => ({
      id: row.id,
      email: row.email,
      username: row.username,
      emailVerified: row.email_verified,
      status: row.status,
      createdAt: row.created_at,
      lastLoginAt: row.last_login_at,
      kycStatus: row.kyc_status,
      kycTier: row.kyc_tier,
      totalBalance: parseFloat(row.total_balance)
    }));

    return { users, total };
  }

  async getUserDetails(userId: string): Promise<any> {
    const userQuery = `
      SELECT
        u.*,
        k.status as kyc_status,
        k.kyc_tier,
        k.submitted_at as kyc_submitted_at,
        k.reviewed_at as kyc_reviewed_at,
        k.reviewer_id as kyc_reviewer_id,
        k.rejection_reason as kyc_rejection_reason
      FROM users u
      LEFT JOIN (
        SELECT DISTINCT ON (user_id) *
        FROM kyc_submissions
        ORDER BY user_id, submitted_at DESC
      ) k ON u.id = k.user_id
      WHERE u.id = $1
    `;

    const balancesQuery = `
      SELECT
        currency,
        available,
        locked,
        available + locked as total
      FROM user_balances
      WHERE user_id = $1
      ORDER BY currency
    `;

    const ordersQuery = `
      SELECT
        id,
        pair,
        side,
        type,
        amount,
        price,
        status,
        created_at,
        updated_at
      FROM orders
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 20
    `;

    const transactionsQuery = `
      SELECT
        id,
        type,
        currency,
        amount,
        fee,
        status,
        reference_id,
        created_at
      FROM transactions
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 20
    `;

    const sessionsQuery = `
      SELECT
        id,
        ip_address,
        user_agent,
        created_at,
        last_activity_at,
        expires_at
      FROM user_sessions
      WHERE user_id = $1
      ORDER BY last_activity_at DESC
      LIMIT 10
    `;

    const [
      userResult,
      balancesResult,
      ordersResult,
      transactionsResult,
      sessionsResult
    ] = await Promise.all([
      this.dbPool.query(userQuery, [userId]),
      this.dbPool.query(balancesQuery, [userId]),
      this.dbPool.query(ordersQuery, [userId]),
      this.dbPool.query(transactionsQuery, [userId]),
      this.dbPool.query(sessionsQuery, [userId])
    ]);

    if (userResult.rows.length === 0) {
      throw new Error('User not found');
    }

    const user = userResult.rows[0];

    return {
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        emailVerified: user.email_verified,
        status: user.status,
        createdAt: user.created_at,
        lastLoginAt: user.last_login_at,
        twoFactorEnabled: user.two_factor_enabled,
        kyc: {
          status: user.kyc_status,
          tier: user.kyc_tier,
          submittedAt: user.kyc_submitted_at,
          reviewedAt: user.kyc_reviewed_at,
          reviewerId: user.kyc_reviewer_id,
          rejectionReason: user.kyc_rejection_reason
        }
      },
      balances: balancesResult.rows.map(row => ({
        currency: row.currency,
        available: parseFloat(row.available),
        locked: parseFloat(row.locked),
        total: parseFloat(row.total)
      })),
      recentOrders: ordersResult.rows.map(row => ({
        id: row.id,
        pair: row.pair,
        side: row.side,
        type: row.type,
        amount: parseFloat(row.amount),
        price: parseFloat(row.price),
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at
      })),
      recentTransactions: transactionsResult.rows.map(row => ({
        id: row.id,
        type: row.type,
        currency: row.currency,
        amount: parseFloat(row.amount),
        fee: parseFloat(row.fee),
        status: row.status,
        referenceId: row.reference_id,
        createdAt: row.created_at
      })),
      recentSessions: sessionsResult.rows.map(row => ({
        id: row.id,
        ipAddress: row.ip_address,
        userAgent: row.user_agent,
        createdAt: row.created_at,
        lastActivityAt: row.last_activity_at,
        expiresAt: row.expires_at
      }))
    };
  }

  async updateUserStatus(userId: string, status: 'active' | 'suspended' | 'banned', reason?: string): Promise<void> {
    const query = `
      UPDATE users
      SET status = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *
    `;

    const result = await this.dbPool.query(query, [status, userId]);

    if (result.rows.length === 0) {
      throw new Error('User not found');
    }

    // Log admin activity
    await this.logAdminActivity(
      'user_status_update',
      userId,
      `User status updated to ${status}: ${reason || 'No reason provided'}`
    );
  }

  async updateUserKYCStatus(
    userId: string,
    status: 'pending' | 'approved' | 'rejected',
    tier?: number,
    reviewerId?: string,
    rejectionReason?: string
  ): Promise<void> {
    const query = `
      INSERT INTO kyc_submissions (
        user_id,
        status,
        kyc_tier,
        reviewer_id,
        rejection_reason,
        submitted_at,
        reviewed_at
      )
      VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
    `;

    const result = await this.dbPool.query(query, [
      userId,
      status,
      tier || null,
      reviewerId || null,
      rejectionReason || null
    ]);

    if (result.rows.length === 0) {
      throw new Error('Failed to update KYC status');
    }

    // Update user's KYC tier if approved
    if (status === 'approved' && tier !== undefined) {
      const updateUserQuery = `
        UPDATE users
        SET kyc_tier = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
      `;
      await this.dbPool.query(updateUserQuery, [tier, userId]);
    }

    // Log admin activity
    await this.logAdminActivity(
      'kyc_review',
      userId,
      `KYC status updated to ${status}${tier ? ` (Tier ${tier})` : ''}`
    );
  }

  async getSystemLogs(
    level?: 'info' | 'warning' | 'error' | 'critical',
    from?: Date,
    to?: Date,
    limit: number = 100,
    offset: number = 0
  ): Promise<{
    logs: Array<any>;
    total: number;
  }> {
    let query = `
      SELECT
        id,
        level,
        service,
        message,
        data,
        created_at
      FROM system_logs
      WHERE 1=1
    `;

    const params: any[] = [];
    let paramCount = 0;

    if (level) {
      paramCount++;
      query += ` AND level = $${paramCount}`;
      params.push(level);
    }

    if (from) {
      paramCount++;
      query += ` AND created_at >= $${paramCount}`;
      params.push(from);
    }

    if (to) {
      paramCount++;
      query += ` AND created_at <= $${paramCount}`;
      params.push(to);
    }

    // Get total count
    const countQuery = `SELECT COUNT(*) as count FROM (${query}) as filtered`;
    const countResult = await this.dbPool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Get paginated results
    paramCount++;
    query += ` ORDER BY created_at DESC LIMIT $${paramCount}`;
    params.push(limit);

    paramCount++;
    query += ` OFFSET $${paramCount}`;
    params.push(offset);

    const result = await this.dbPool.query(query, params);

    const logs = result.rows.map(row => ({
      id: row.id,
      level: row.level,
      service: row.service,
      message: row.message,
      data: row.data ? JSON.parse(row.data) : null,
      createdAt: row.created_at
    }));

    return { logs, total };
  }

  async getAuditLogs(
    userId?: string,
    action?: string,
    from?: Date,
    to?: Date,
    limit: number = 100,
    offset: number = 0
  ): Promise<{
    logs: Array<any>;
    total: number;
  }> {
    let query = `
      SELECT
        id,
        user_id,
        action,
        resource_type,
        resource_id,
        details,
        ip_address,
        user_agent,
        created_at
      FROM audit_logs
      WHERE 1=1
    `;

    const params: any[] = [];
    let paramCount = 0;

    if (userId) {
      paramCount++;
      query += ` AND user_id = $${paramCount}`;
      params.push(userId);
    }

    if (action) {
      paramCount++;
      query += ` AND action = $${paramCount}`;
      params.push(action);
    }

    if (from) {
      paramCount++;
      query += ` AND created_at >= $${paramCount}`;
      params.push(from);
    }

    if (to) {
      paramCount++;
      query += ` AND created_at <= $${paramCount}`;
      params.push(to);
    }

    // Get total count
    const countQuery = `SELECT COUNT(*) as count FROM (${query}) as filtered`;
    const countResult = await this.dbPool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Get paginated results
    paramCount++;
    query += ` ORDER BY created_at DESC LIMIT $${paramCount}`;
    params.push(limit);

    paramCount++;
    query += ` OFFSET $${paramCount}`;
    params.push(offset);

    const result = await this.dbPool.query(query, params);

    const logs = result.rows.map(row => ({
      id: row.id,
      userId: row.user_id,
      action: row.action,
      resourceType: row.resource_type,
      resourceId: row.resource_id,
      details: row.details ? JSON.parse(row.details) : null,
      ipAddress: row.ip_address,
      userAgent: row.user_agent,
      createdAt: row.created_at
    }));

    return { logs, total };
  }

  async getSystemMetrics(): Promise<any> {
    // Get database metrics
    const dbMetricsQuery = `
      SELECT
        (SELECT COUNT(*) FROM users) as total_users,
        (SELECT COUNT(*) FROM orders WHERE status = 'filled' AND updated_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours') as daily_trades,
        (SELECT COALESCE(SUM(amount * price), 0) FROM orders WHERE status = 'filled' AND updated_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours') as daily_volume,
        (SELECT COUNT(*) FROM kyc_submissions WHERE status = 'pending') as pending_kyc,
        (SELECT COUNT(*) FROM onramp_transactions WHERE status = 'pending') as pending_onramp,
        (SELECT COUNT(*) FROM offramp_transactions WHERE status = 'pending') as pending_offramp
    `;

    // Get service status
    const serviceStatus = await getServiceStatus();

    // Get Redis metrics
    const redisInfo = await this.redisClient.info();
    const redisMetrics = this.parseRedisInfo(redisInfo);

    const dbMetricsResult = await this.dbPool.query(dbMetricsQuery);
    const dbMetrics = dbMetricsResult.rows[0];

    return {
      database: {
        totalUsers: parseInt(dbMetrics.total_users),
        dailyTrades: parseInt(dbMetrics.daily_trades),
        dailyVolume: parseFloat(dbMetrics.daily_volume),
        pendingKYC: parseInt(dbMetrics.pending_kyc),
        pendingOnRamp: parseInt(dbMetrics.pending_onramp),
        pendingOffRamp: parseInt(dbMetrics.pending_offramp)
      },
      services: serviceStatus,
      redis: redisMetrics,
      timestamp: new Date()
    };
  }

  private parseRedisInfo(info: string): any {
    const lines = info.split('\n');
    const metrics: any = {};

    for (const line of lines) {
      if (line.startsWith('#') || !line.includes(':')) continue;

      const [key, value] = line.split(':');
      if (key && value) {
        metrics[key.trim()] = value.trim();
      }
    }

    return {
      version: metrics.redis_version,
      mode: metrics.redis_mode,
      uptimeInSeconds: parseInt(metrics.uptime_in_seconds || '0'),
      connectedClients: parseInt(metrics.connected_clients || '0'),
      usedMemory: metrics.used_memory_human,
      totalCommandsProcessed: parseInt(metrics.total_commands_processed || '0'),
      keyspaceHits: parseInt(metrics.keyspace_hits || '0'),
      keyspaceMisses: parseInt(metrics.keyspace_misses || '0'),
      hitRate: metrics.keyspace_hits && metrics.keyspace_misses
        ? (parseInt(metrics.keyspace_hits) / (parseInt(metrics.keyspace_hits) + parseInt(metrics.keyspace_misses)) * 100).toFixed(2)
        : '0.00'
    };
  }

  async createAlert(
    level: 'info' | 'warning' | 'error' | 'critical',
    title: string,
    message: string,
    data?: any
  ): Promise<string> {
    const query = `
      INSERT INTO admin_alerts (level, title, message, data)
      VALUES ($1, $2, $3, $4)
      RETURNING id
    `;

    const result = await this.dbPool.query(query, [
      level,
      title,
      message,
      data ? JSON.stringify(data) : null
    ]);

    return result.rows[0].id;
  }

  async acknowledgeAlert(alertId: string, adminId: string): Promise<void> {
    const query = `
      UPDATE admin_alerts
      SET acknowledged = true, acknowledged_by = $1, acknowledged_at = CURRENT_TIMESTAMP
      WHERE id = $2
    `;

    await this.dbPool.query(query, [adminId, alertId]);
  }

  private async logAdminActivity(
    type: string,
    userId: string,
    description: string,
    data?: any
  ): Promise<void> {
    const query = `
      INSERT INTO admin_activities (type, user_id, description, data)
      VALUES ($1, $2, $3, $4)
    `;

    await this.dbPool.query(query, [
      type,
      userId,
      description,
      data ? JSON.stringify(data) : null
    ]);
  }
}
