import { Pool } from 'pg';
import Redis from 'ioredis';

export interface Notification {
  id: string;
  userId: string;
  type: 'trade' | 'deposit' | 'withdrawal' | 'staking' | 'kyc' | 'security' | 'system' | 'marketing';
  title: string;
  message: string;
  data?: Record<string, any>;
  read: boolean;
  createdAt: Date;
  readAt?: Date;
}

export interface NotificationPreferences {
  userId: string;
  email: boolean;
  push: boolean;
  inApp: boolean;
  types: Record<string, boolean>;
  mutedUntil?: Date;
}

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  html: string;
  text: string;
  variables: string[];
  isActive: boolean;
}

export class NotificationService {
  private dbPool: Pool;
  private redisClient: Redis;
  private emailEnabled: boolean = false;
  private pushEnabled: boolean = false;

  constructor(dbPool: Pool, redisClient: Redis) {
    this.dbPool = dbPool;
    this.redisClient = redisClient;
  }

  async start(): Promise<void> {
    console.log('🚀 Starting NotificationService...');

    // Check if email service is configured
    const emailConfig = process.env.EMAIL_SERVICE;
    this.emailEnabled = !!emailConfig;

    // Check if push service is configured
    const pushConfig = process.env.PUSH_SERVICE;
    this.pushEnabled = !!pushConfig;

    console.log(`📧 Email notifications: ${this.emailEnabled ? 'ENABLED' : 'DISABLED'}`);
    console.log(`📱 Push notifications: ${this.pushEnabled ? 'ENABLED' : 'DISABLED'}`);
    console.log('✅ NotificationService started');
  }

  async stop(): Promise<void> {
    console.log('🛑 Stopping NotificationService...');
    // Cleanup if needed
    console.log('✅ NotificationService stopped');
  }

  async sendNotification(
    userId: string,
    type: Notification['type'],
    title: string,
    message: string,
    data?: Record<string, any>
  ): Promise<Notification> {
    const client = await this.dbPool.connect();

    try {
      await client.query('BEGIN');

      // Create notification record
      const notificationQuery = `
        INSERT INTO notifications (
          user_id, type, title, message, data, read, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
      `;

      const notificationResult = await client.query(notificationQuery, [
        userId,
        type,
        title,
        message,
        data ? JSON.stringify(data) : null,
        false,
        new Date()
      ]);

      const notification = this.mapNotificationRow(notificationResult.rows[0]);

      // Get user preferences
      const preferences = await this.getUserPreferences(userId);

      // Send notifications based on preferences
      await this.deliverNotification(notification, preferences);

      // Update unread count in Redis for real-time updates
      await this.updateUnreadCount(userId);

      await client.query('COMMIT');

      return notification;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getUserNotifications(
    userId: string,
    limit: number = 50,
    offset: number = 0,
    unreadOnly: boolean = false
  ): Promise<Notification[]> {
    let query = `
      SELECT *
      FROM notifications
      WHERE user_id = $1
    `;

    const params: any[] = [userId];

    if (unreadOnly) {
      query += ' AND read = false';
    }

    query += ' ORDER BY created_at DESC LIMIT $2 OFFSET $3';
    params.push(limit, offset);

    const result = await this.dbPool.query(query, params);
    return result.rows.map(row => this.mapNotificationRow(row));
  }

  async markAsRead(notificationId: string, userId: string): Promise<void> {
    const query = `
      UPDATE notifications
      SET read = true, read_at = $1
      WHERE id = $2 AND user_id = $3
    `;

    await this.dbPool.query(query, [new Date(), notificationId, userId]);

    // Update unread count in Redis
    await this.updateUnreadCount(userId);
  }

  async markAllAsRead(userId: string): Promise<void> {
    const query = `
      UPDATE notifications
      SET read = true, read_at = $1
      WHERE user_id = $2 AND read = false
    `;

    await this.dbPool.query(query, [new Date(), userId]);

    // Update unread count in Redis
    await this.redisClient.del(`notifications:unread:${userId}`);
  }

  async getUnreadCount(userId: string): Promise<number> {
    // Try to get from Redis cache first
    const cachedCount = await this.redisClient.get(`notifications:unread:${userId}`);

    if (cachedCount !== null) {
      return parseInt(cachedCount);
    }

    // Query database if not in cache
    const query = `
      SELECT COUNT(*) as count
      FROM notifications
      WHERE user_id = $1 AND read = false
    `;

    const result = await this.dbPool.query(query, [userId]);
    const count = parseInt(result.rows[0].count);

    // Cache for 30 seconds
    await this.redisClient.setex(`notifications:unread:${userId}`, 30, count.toString());

    return count;
  }

  async getUserPreferences(userId: string): Promise<NotificationPreferences> {
    const query = `
      SELECT *
      FROM notification_preferences
      WHERE user_id = $1
    `;

    const result = await this.dbPool.query(query, [userId]);

    if (result.rows.length === 0) {
      // Return default preferences
      return {
        userId,
        email: true,
        push: true,
        inApp: true,
        types: {
          trade: true,
          deposit: true,
          withdrawal: true,
          staking: true,
          kyc: true,
          security: true,
          system: true,
          marketing: false
        }
      };
    }

    return this.mapPreferencesRow(result.rows[0]);
  }

  async updateUserPreferences(
    userId: string,
    updates: Partial<NotificationPreferences>
  ): Promise<NotificationPreferences> {
    const existing = await this.getUserPreferences(userId);

    const merged = {
      ...existing,
      ...updates,
      userId // Ensure userId is preserved
    };

    const query = `
      INSERT INTO notification_preferences (
        user_id, email, push, in_app, types, muted_until
      ) VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (user_id) DO UPDATE SET
        email = EXCLUDED.email,
        push = EXCLUDED.push,
        in_app = EXCLUDED.in_app,
        types = EXCLUDED.types,
        muted_until = EXCLUDED.muted_until,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;

    const result = await this.dbPool.query(query, [
      merged.userId,
      merged.email,
      merged.push,
      merged.inApp,
      JSON.stringify(merged.types),
      merged.mutedUntil
    ]);

    return this.mapPreferencesRow(result.rows[0]);
  }

  async createEmailTemplate(template: Omit<EmailTemplate, 'id'>): Promise<EmailTemplate> {
    const query = `
      INSERT INTO email_templates (
        name, subject, html, text, variables, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;

    const result = await this.dbPool.query(query, [
      template.name,
      template.subject,
      template.html,
      template.text,
      JSON.stringify(template.variables),
      template.isActive
    ]);

    return this.mapEmailTemplateRow(result.rows[0]);
  }

  async sendEmail(
    userId: string,
    templateName: string,
    variables: Record<string, any>
  ): Promise<boolean> {
    if (!this.emailEnabled) {
      console.log('Email service not configured, skipping email');
      return false;
    }

    try {
      // Get user email
      const userQuery = `
        SELECT email
        FROM users
        WHERE id = $1
      `;

      const userResult = await this.dbPool.query(userQuery, [userId]);

      if (userResult.rows.length === 0) {
        throw new Error('User not found');
      }

      const userEmail = userResult.rows[0].email;

      // Get template
      const templateQuery = `
        SELECT *
        FROM email_templates
        WHERE name = $1 AND is_active = true
      `;

      const templateResult = await this.dbPool.query(templateQuery, [templateName]);

      if (templateResult.rows.length === 0) {
        throw new Error(`Email template not found: ${templateName}`);
      }

      const template = this.mapEmailTemplateRow(templateResult.rows[0]);

      // Replace variables in template
      let subject = template.subject;
      let html = template.html;
      let text = template.text;

      for (const [key, value] of Object.entries(variables)) {
        const placeholder = `{{${key}}}`;
        subject = subject.replace(new RegExp(placeholder, 'g'), value);
        html = html.replace(new RegExp(placeholder, 'g'), value);
        text = text.replace(new RegExp(placeholder, 'g'), value);
      }

      // Send email (placeholder - integrate with actual email service)
      console.log(`📧 Sending email to ${userEmail}`);
      console.log(`Subject: ${subject}`);
      console.log(`Template: ${templateName}`);

      // In production, you would integrate with:
      // - SendGrid
      // - Amazon SES
      // - Mailgun
      // - etc.

      return true;
    } catch (error) {
      console.error('Error sending email:', error);
      return false;
    }
  }

  async sendTradeNotification(
    userId: string,
    tradeData: {
      orderId: string;
      pair: string;
      side: 'buy' | 'sell';
      amount: number;
      price: number;
      total: number;
      status: 'filled' | 'partial' | 'cancelled';
    }
  ): Promise<Notification> {
    const title = `Trade ${tradeData.status === 'filled' ? 'Completed' : tradeData.status}`;
    const message = `Your ${tradeData.side} order for ${tradeData.amount} ${tradeData.pair.split('/')[0]} at ${tradeData.price} ${tradeData.pair.split('/')[1]} has been ${tradeData.status}`;

    return this.sendNotification(
      userId,
      'trade',
      title,
      message,
      tradeData
    );
  }

  async sendDepositNotification(
    userId: string,
    depositData: {
      currency: string;
      amount: number;
      txHash: string;
      status: 'pending' | 'confirmed' | 'failed';
    }
  ): Promise<Notification> {
    const title = `Deposit ${depositData.status}`;
    const message = `Your deposit of ${depositData.amount} ${depositData.currency} is ${depositData.status}`;

    return this.sendNotification(
      userId,
      'deposit',
      title,
      message,
      depositData
    );
  }

  async sendSecurityNotification(
    userId: string,
    securityData: {
      event: 'login' | 'password_change' | '2fa_enabled' | '2fa_disabled' | 'device_added';
      ip?: string;
      location?: string;
      device?: string;
    }
  ): Promise<Notification> {
    const eventTitles = {
      login: 'New Login Detected',
      password_change: 'Password Changed',
      '2fa_enabled': '2FA Enabled',
      '2fa_disabled': '2FA Disabled',
      device_added: 'New Device Added'
    };

    const title = eventTitles[securityData.event];
    const message = `Security event: ${securityData.event} from ${securityData.location || 'unknown location'}`;

    return this.sendNotification(
      userId,
      'security',
      title,
      message,
      securityData
    );
  }

  async sendKYCNotification(
    userId: string,
    kycData: {
      status: 'submitted' | 'approved' | 'rejected' | 'pending';
      level: string;
      reason?: string;
    }
  ): Promise<Notification> {
    const title = `KYC ${kycData.status}`;
    const message = `Your KYC verification for ${kycData.level} has been ${kycData.status}${kycData.reason ? `: ${kycData.reason}` : ''}`;

    return this.sendNotification(
      userId,
      'kyc',
      title,
      message,
      kycData
    );
  }

  private async deliverNotification(
    notification: Notification,
    preferences: NotificationPreferences
  ): Promise<void> {
    // Check if user has muted notifications
    if (preferences.mutedUntil && new Date(preferences.mutedUntil) > new Date()) {
      console.log(`User ${notification.userId} has muted notifications until ${preferences.mutedUntil}`);
      return;
    }

    // Check if this notification type is enabled
    if (!preferences.types[notification.type]) {
      console.log(`Notification type ${notification.type} is disabled for user ${notification.userId}`);
      return;
    }

    // Send in-app notification (always)
    console.log(`📱 In-app notification sent to user ${notification.userId}: ${notification.title}`);

    // Send email if enabled
    if (preferences.email && this.emailEnabled) {
      await this.sendEmailNotification(notification);
    }

    // Send push notification if enabled
    if (preferences.push && this.pushEnabled) {
      await this.sendPushNotification(notification);
    }
  }

  private async sendEmailNotification(notification: Notification): Promise<void> {
    try {
      // Determine email template based on notification type
      let templateName = '';
      let variables: Record<string, any> = {
        title: notification.title,
        message: notification.message,
        notificationId: notification.id,
        timestamp: notification.createdAt.toISOString()
      };

      switch (notification.type) {
        case 'trade':
          templateName = 'trade_notification';
          variables = { ...variables, ...notification.data };
          break;
        case 'deposit':
          templateName = 'deposit_notification';
          variables = { ...variables, ...notification.data };
          break;
        case 'security':
          templateName = 'security_notification';
          variables = { ...variables, ...notification.data };
          break;
        default:
          templateName = 'general_notification';
      }

      await this.sendEmail(notification.userId, templateName, variables);
    } catch (error) {
      console.error('Error sending email notification:', error);
    }
  }

  private async sendPushNotification(notification: Notification): Promise<void> {
    try {
      // Placeholder for push notification service integration
      // In production, you would integrate with:
      // - Firebase Cloud Messaging (FCM)
      // - Apple Push Notification Service (APNS)
      // - Expo Push Notifications
      console.log(`📲 Push notification sent to user ${notification.userId}: ${notification.title}`);
    } catch (error) {
      console.error('Error sending push notification:', error);
    }
  }

  private async updateUnreadCount(userId: string): Promise<void> {
    const count = await this.getUnreadCount(userId);
    await this.redisClient.setex(`notifications:unread:${userId}`, 30, count.toString());
  }

  private mapNotificationRow(row: any): Notification {
    return {
      id: row.id,
      userId: row.user_id,
      type: row.type,
      title: row.title,
      message: row.message,
      data: row.data ? JSON.parse(row.data) : undefined,
      read: row.read,
      createdAt: new Date(row.created_at),
      readAt: row.read_at ? new Date(row.read_at) : undefined
    };
  }

  private mapPreferencesRow(row: any): NotificationPreferences {
    return {
      userId: row.user_id,
      email: row.email,
      push: row.push,
      inApp: row.in_app,
      types: row.types ? JSON.parse(row.types) : {},
      mutedUntil: row.muted_until ? new Date(row.muted_until) : undefined
    };
  }

  private mapEmailTemplateRow(row: any): EmailTemplate {
    return {
      id: row.id,
      name: row.name,
      subject: row.subject,
      html: row.html,
      text: row.text,
      variables: row.variables ? JSON.parse(row.variables) : [],
      isActive: row.is_active
    };
  }
}