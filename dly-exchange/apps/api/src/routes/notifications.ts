import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { notificationService } from '../services';
import { authenticate, authorize } from '../middleware/auth';

export default async function notificationRoutes(fastify: FastifyInstance) {
  // Get user notifications
  fastify.get('/', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { limit = 50, offset = 0, unreadOnly = false } = request.query as any;

    try {
      const notifications = await notificationService.getUserNotifications(
        user.id,
        parseInt(limit),
        parseInt(offset),
        unreadOnly === 'true'
      );

      reply.send({
        success: true,
        notifications,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          total: notifications.length,
        },
      });
    } catch (error: any) {
      console.error('Get notifications error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get notifications',
      });
    }
  });

  // Get unread notification count
  fastify.get('/unread-count', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;

    try {
      const count = await notificationService.getUnreadCount(user.id);

      reply.send({
        success: true,
        count,
      });
    } catch (error: any) {
      console.error('Get unread count error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get unread count',
      });
    }
  });

  // Mark notification as read
  fastify.put('/:id/read', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { id } = request.params as any;

    try {
      await notificationService.markAsRead(id, user.id);

      reply.send({
        success: true,
        message: 'Notification marked as read',
      });
    } catch (error: any) {
      console.error('Mark as read error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to mark notification as read',
      });
    }
  });

  // Mark all notifications as read
  fastify.put('/mark-all-read', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;

    try {
      await notificationService.markAllAsRead(user.id);

      reply.send({
        success: true,
        message: 'All notifications marked as read',
      });
    } catch (error: any) {
      console.error('Mark all as read error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to mark all notifications as read',
      });
    }
  });

  // Get user notification preferences
  fastify.get('/preferences', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;

    try {
      const preferences = await notificationService.getUserPreferences(user.id);

      reply.send({
        success: true,
        preferences,
      });
    } catch (error: any) {
      console.error('Get preferences error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get notification preferences',
      });
    }
  });

  // Update user notification preferences
  fastify.put('/preferences', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const updates = request.body as any;

    try {
      const preferences = await notificationService.updateUserPreferences(user.id, updates);

      reply.send({
        success: true,
        preferences,
        message: 'Notification preferences updated',
      });
    } catch (error: any) {
      console.error('Update preferences error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to update notification preferences',
      });
    }
  });

  // Mute notifications for a period
  fastify.post('/mute', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { hours = 1 } = request.body as any;

    if (hours < 0.25 || hours > 168) {
      reply.code(400).send({
        success: false,
        error: 'Mute duration must be between 15 minutes (0.25) and 7 days (168)',
      });
      return;
    }

    try {
      const mutedUntil = new Date();
      mutedUntil.setHours(mutedUntil.getHours() + hours);

      const preferences = await notificationService.updateUserPreferences(user.id, {
        mutedUntil,
      });

      reply.send({
        success: true,
        preferences,
        message: `Notifications muted until ${mutedUntil.toISOString()}`,
      });
    } catch (error: any) {
      console.error('Mute notifications error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to mute notifications',
      });
    }
  });

  // Unmute notifications
  fastify.post('/unmute', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;

    try {
      const preferences = await notificationService.updateUserPreferences(user.id, {
        mutedUntil: undefined,
      });

      reply.send({
        success: true,
        preferences,
        message: 'Notifications unmuted',
      });
    } catch (error: any) {
      console.error('Unmute notifications error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to unmute notifications',
      });
    }
  });

  // Send test notification
  fastify.post('/test', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { type = 'system' } = request.body as any;

    const validTypes = ['trade', 'deposit', 'withdrawal', 'staking', 'kyc', 'security', 'system', 'marketing'];

    if (!validTypes.includes(type)) {
      reply.code(400).send({
        success: false,
        error: `Invalid notification type. Must be one of: ${validTypes.join(', ')}`,
      });
      return;
    }

    try {
      const notification = await notificationService.sendNotification(
        user.id,
        type,
        'Test Notification',
        'This is a test notification to verify your notification settings are working correctly.',
        { test: true, timestamp: new Date().toISOString() }
      );

      reply.send({
        success: true,
        notification,
        message: 'Test notification sent successfully',
      });
    } catch (error: any) {
      console.error('Send test notification error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to send test notification',
      });
    }
  });

  // Admin: Get notification analytics
  fastify.get('/admin/analytics', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { days = 30 } = request.query as any;

    try {
      const query = `
        SELECT
          DATE(created_at) as date,
          type,
          COUNT(*) as total_notifications,
          COUNT(CASE WHEN read = true THEN 1 END) as read_notifications,
          COUNT(CASE WHEN read = false THEN 1 END) as unread_notifications,
          ROUND(COUNT(CASE WHEN read = true THEN 1 END) * 100.0 / COUNT(*), 2) as read_rate
        FROM notifications
        WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '${days} days'
        GROUP BY DATE(created_at), type
        ORDER BY date DESC, type
      `;

      const result = await (notificationService as any).dbPool.query(query);

      reply.send({
        success: true,
        analytics: result.rows,
        timeframe: `${days} days`,
      });
    } catch (error: any) {
      console.error('Get analytics error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get notification analytics',
      });
    }
  });

  // Admin: Send notification to user
  fastify.post('/admin/send', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { userId, type, title, message, data } = request.body as any;

    if (!userId || !type || !title || !message) {
      reply.code(400).send({
        success: false,
        error: 'Missing required fields: userId, type, title, message',
      });
      return;
    }

    const validTypes = ['trade', 'deposit', 'withdrawal', 'staking', 'kyc', 'security', 'system', 'marketing'];

    if (!validTypes.includes(type)) {
      reply.code(400).send({
        success: false,
        error: `Invalid notification type. Must be one of: ${validTypes.join(', ')}`,
      });
      return;
    }

    try {
      const notification = await notificationService.sendNotification(
        userId,
        type,
        title,
        message,
        data
      );

      reply.send({
        success: true,
        notification,
        message: 'Notification sent successfully',
      });
    } catch (error: any) {
      console.error('Send notification error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to send notification',
      });
    }
  });

  // Admin: Get email templates
  fastify.get('/admin/email-templates', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const query = `
        SELECT *
        FROM email_templates
        ORDER BY name
      `;

      const result = await (notificationService as any).dbPool.query(query);

      reply.send({
        success: true,
        templates: result.rows.map((row: any) => ({
          id: row.id,
          name: row.name,
          subject: row.subject,
          isActive: row.is_active,
          variables: row.variables ? JSON.parse(row.variables) : [],
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        })),
      });
    } catch (error: any) {
      console.error('Get email templates error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get email templates',
      });
    }
  });

  // Admin: Update email template
  fastify.put('/admin/email-templates/:name', {
    preHandler: [authenticate, authorize(['admin'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { name } = request.params as any;
    const updates = request.body as any;

    try {
      const query = `
        UPDATE email_templates
        SET
          subject = COALESCE($1, subject),
          html = COALESCE($2, html),
          text = COALESCE($3, text),
          variables = COALESCE($4::JSONB, variables),
          is_active = COALESCE($5, is_active),
          updated_at = CURRENT_TIMESTAMP
        WHERE name = $6
        RETURNING *
      `;

      const result = await (notificationService as any).dbPool.query(query, [
        updates.subject,
        updates.html,
        updates.text,
        updates.variables ? JSON.stringify(updates.variables) : null,
        updates.isActive,
        name,
      ]);

      if (result.rows.length === 0) {
        reply.code(404).send({
          success: false,
          error: `Email template not found: ${name}`,
        });
        return;
      }

      reply.send({
        success: true,
        template: {
          id: result.rows[0].id,
          name: result.rows[0].name,
          subject: result.rows[0].subject,
          isActive: result.rows[0].is_active,
          variables: result.rows[0].variables ? JSON.parse(result.rows[0].variables) : [],
          createdAt: result.rows[0].created_at,
          updatedAt: result.rows[0].updated_at,
        },
        message: 'Email template updated',
      });
    } catch (error: any) {
      console.error('Update email template error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to update email template',
      });
    }
  });
}