-- Migration 007: Notifications System
-- Adds notifications, preferences, and email templates tables

-- Create notifications table
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL CHECK (type IN ('trade', 'deposit', 'withdrawal', 'staking', 'kyc', 'security', 'system', 'marketing')),
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  data JSONB,
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  read_at TIMESTAMP WITH TIME ZONE,
  INDEX idx_notifications_user_id (user_id),
  INDEX idx_notifications_user_read (user_id, read),
  INDEX idx_notifications_created_at (created_at DESC)
);

-- Create notification_preferences table
CREATE TABLE IF NOT EXISTS notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  email BOOLEAN DEFAULT TRUE,
  push BOOLEAN DEFAULT TRUE,
  in_app BOOLEAN DEFAULT TRUE,
  types JSONB DEFAULT '{
    "trade": true,
    "deposit": true,
    "withdrawal": true,
    "staking": true,
    "kyc": true,
    "security": true,
    "system": true,
    "marketing": false
  }',
  muted_until TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create email_templates table
CREATE TABLE IF NOT EXISTS email_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL UNIQUE,
  subject VARCHAR(255) NOT NULL,
  html TEXT NOT NULL,
  text TEXT NOT NULL,
  variables JSONB DEFAULT '[]',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Insert default email templates
INSERT INTO email_templates (name, subject, html, text, variables, is_active) VALUES
  (
    'welcome_email',
    'Welcome to Daily Exchange!',
    '<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to Daily Exchange</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
    .content { padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px; }
    .button { display: inline-block; background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
    .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Welcome to Daily Exchange!</h1>
  </div>
  <div class="content">
    <p>Hello {{name}},</p>
    <p>Thank you for joining Daily Exchange! We''re excited to have you on board.</p>
    <p>Your account has been successfully created and is ready to use.</p>
    <p>To get started, please verify your email address by clicking the button below:</p>
    <p style="text-align: center;">
      <a href="{{verificationLink}}" class="button">Verify Email Address</a>
    </p>
    <p>If you didn''t create this account, please ignore this email.</p>
    <p>Best regards,<br>The Daily Exchange Team</p>
  </div>
  <div class="footer">
    <p>© 2024 Daily Exchange. All rights reserved.</p>
    <p>This email was sent to {{email}}. If you no longer wish to receive these emails, you can update your notification preferences in your account settings.</p>
  </div>
</body>
</html>',
    'Welcome to Daily Exchange!

Hello {{name}},

Thank you for joining Daily Exchange! We''re excited to have you on board.

Your account has been successfully created and is ready to use.

To get started, please verify your email address by visiting: {{verificationLink}}

If you didn''t create this account, please ignore this email.

Best regards,
The Daily Exchange Team

© 2024 Daily Exchange. All rights reserved.',
    '["name", "email", "verificationLink"]',
    TRUE
  ),
  (
    'trade_notification',
    'Trade {{status}} - {{pair}}',
    '<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Trade Notification</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: {{color}}; color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; }
    .content { padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px; }
    .trade-details { background: white; padding: 20px; border-radius: 5px; margin: 20px 0; border-left: 4px solid {{color}}; }
    .detail-row { display: flex; justify-content: space-between; margin: 10px 0; }
    .detail-label { font-weight: bold; color: #666; }
    .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <h2>Trade {{status}}</h2>
  </div>
  <div class="content">
    <p>Hello {{name}},</p>
    <p>Your {{side}} order has been {{status}}.</p>

    <div class="trade-details">
      <div class="detail-row">
        <span class="detail-label">Order ID:</span>
        <span>{{orderId}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Pair:</span>
        <span>{{pair}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Side:</span>
        <span style="color: {{sideColor}}; font-weight: bold;">{{side}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Amount:</span>
        <span>{{amount}} {{baseCurrency}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Price:</span>
        <span>{{price}} {{quoteCurrency}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Total:</span>
        <span>{{total}} {{quoteCurrency}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Time:</span>
        <span>{{timestamp}}</span>
      </div>
    </div>

    <p>You can view your trade history in your account dashboard.</p>
    <p>Best regards,<br>The Daily Exchange Team</p>
  </div>
  <div class="footer">
    <p>© 2024 Daily Exchange. All rights reserved.</p>
    <p>This is an automated notification. Please do not reply to this email.</p>
  </div>
</body>
</html>',
    'Trade Notification

Hello {{name}},

Your {{side}} order has been {{status}}.

Order Details:
- Order ID: {{orderId}}
- Pair: {{pair}}
- Side: {{side}}
- Amount: {{amount}} {{baseCurrency}}
- Price: {{price}} {{quoteCurrency}}
- Total: {{total}} {{quoteCurrency}}
- Time: {{timestamp}}

You can view your trade history in your account dashboard.

Best regards,
The Daily Exchange Team

© 2024 Daily Exchange. All rights reserved.',
    '["name", "orderId", "pair", "side", "amount", "price", "total", "status", "timestamp", "baseCurrency", "quoteCurrency", "color", "sideColor"]',
    TRUE
  ),
  (
    'security_notification',
    'Security Alert: {{event}}',
    '<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Security Notification</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #dc3545; color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; }
    .content { padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px; }
    .security-details { background: white; padding: 20px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #dc3545; }
    .detail-row { display: flex; justify-content: space-between; margin: 10px 0; }
    .detail-label { font-weight: bold; color: #666; }
    .warning { background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 5px; margin: 20px 0; }
    .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <h2>Security Alert</h2>
  </div>
  <div class="content">
    <p>Hello {{name}},</p>
    <p>A security event has been detected on your account.</p>

    <div class="security-details">
      <div class="detail-row">
        <span class="detail-label">Event:</span>
        <span>{{event}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Time:</span>
        <span>{{timestamp}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">IP Address:</span>
        <span>{{ip}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Location:</span>
        <span>{{location}}</span>
      </div>
      <div class="detail-row">
        <span class="detail-label">Device:</span>
        <span>{{device}}</span>
      </div>
    </div>

    <div class="warning">
      <p><strong>Important:</strong> If you did not perform this action, please secure your account immediately:</p>
      <ol>
        <li>Change your password</li>
        <li>Enable two-factor authentication (2FA)</li>
        <li>Review your active sessions</li>
        <li>Contact support if needed</li>
      </ol>
    </div>

    <p>Best regards,<br>The Daily Exchange Security Team</p>
  </div>
  <div class="footer">
    <p>© 2024 Daily Exchange. All rights reserved.</p>
    <p>This is an automated security notification. Please do not reply to this email.</p>
  </div>
</body>
</html>',
    'Security Alert

Hello {{name}},

A security event has been detected on your account.

Event Details:
- Event: {{event}}
- Time: {{timestamp}}
- IP Address: {{ip}}
- Location: {{location}}
- Device: {{device}}

IMPORTANT: If you did not perform this action, please secure your account immediately:
1. Change your password
2. Enable two-factor authentication (2FA)
3. Review your active sessions
4. Contact support if needed

Best regards,
The Daily Exchange Security Team

© 2024 Daily Exchange. All rights reserved.',
    '["name", "event", "timestamp", "ip", "location", "device"]',
    TRUE
  ),
  (
    'general_notification',
    '{{title}}',
    '<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{{title}}</title>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #667eea; color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; }
    .content { padding: 30px; background: #f9f9f9; border-radius: 0 0 10px 10px; }
    .message-box { background: white; padding: 20px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #667eea; }
    .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <h2>{{title}}</h2>
  </div>
  <div class="content">
    <p>Hello {{name}},</p>

    <div class="message-box">
      <p>{{message}}</p>
    </div>

    {{#if actionLink}}
    <p style="text-align: center;">
      <a href="{{actionLink}}" style="display: inline-block; background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; margin: 20px 0;">{{actionText}}</a>
    </p>
    {{/if}}

    <p>Best regards,<br>The Daily Exchange Team</p>
  </div>
  <div class="footer">
    <p>© 2024 Daily Exchange. All rights reserved.</p>
    <p>This is an automated notification. Please do not reply to this email.</p>
  </div>
</body>
</html>',
    'Notification

Hello {{name}},

{{message}}

{{#if actionLink}}
{{actionText}}: {{actionLink}}
{{/if}}

Best regards,
The Daily Exchange Team

© 2024 Daily Exchange. All rights reserved.',
    '["name", "title", "message", "actionLink", "actionText"]',
    TRUE
  )
ON CONFLICT (name) DO NOTHING;

-- Create function to update notification_preferences updated_at
CREATE OR REPLACE FUNCTION update_notification_preferences_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for notification_preferences
DROP TRIGGER IF EXISTS trigger_update_notification_preferences_updated_at ON notification_preferences;
CREATE TRIGGER trigger_update_notification_preferences_updated_at
  BEFORE UPDATE ON notification_preferences
  FOR EACH ROW
  EXECUTE FUNCTION update_notification_preferences_updated_at();

-- Create function to update email_templates updated_at
CREATE OR REPLACE FUNCTION update_email_templates_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for email_templates
DROP TRIGGER IF EXISTS trigger_update_email_templates_updated_at ON email_templates;
CREATE TRIGGER trigger_update_email_templates_updated_at
  BEFORE UPDATE ON email_templates
  FOR EACH ROW
  EXECUTE FUNCTION update_email_templates_updated_at();

-- Create view for notification analytics
CREATE OR REPLACE VIEW notification_analytics AS
SELECT
  DATE(created_at) as date,
  type,
  COUNT(*) as total_notifications,
  COUNT(CASE WHEN read = true THEN 1 END) as read_notifications,
  COUNT(CASE WHEN read = false THEN 1 END) as unread_notifications,
  ROUND(COUNT(CASE WHEN read = true THEN 1 END) * 100.0 / COUNT(*), 2) as read_rate
FROM notifications
GROUP BY DATE(created_at), type
ORDER BY date DESC, type;

-- Create view for user notification summary
CREATE OR REPLACE VIEW user_notification_summary AS
SELECT
  user_id,
  COUNT(*) as total_notifications,
  COUNT(CASE WHEN read = true THEN 1 END) as read_count,
  COUNT(CASE WHEN read = false THEN 1 END) as unread_count,
  MIN(created_at) as first_notification,
  MAX(created_at) as last_notification,
  ROUND(COUNT(CASE WHEN read = true THEN 1 END) * 100.0