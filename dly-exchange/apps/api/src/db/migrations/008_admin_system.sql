-- Migration 008: Admin System
-- Adds admin-specific tables for monitoring and management

-- Create admin_activities table
CREATE TABLE IF NOT EXISTS admin_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type VARCHAR(50) NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  data JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_admin_activities_user_id (user_id),
  INDEX idx_admin_activities_type (type),
  INDEX idx_admin_activities_created_at (created_at DESC)
);

-- Create admin_alerts table
CREATE TABLE IF NOT EXISTS admin_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  level VARCHAR(20) NOT NULL CHECK (level IN ('info', 'warning', 'error', 'critical')),
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  data JSONB,
  acknowledged BOOLEAN DEFAULT FALSE,
  acknowledged_by UUID REFERENCES users(id),
  acknowledged_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_admin_alerts_level (level),
  INDEX idx_admin_alerts_acknowledged (acknowledged),
  INDEX idx_admin_alerts_created_at (created_at DESC)
);

-- Create system_logs table
CREATE TABLE IF NOT EXISTS system_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  level VARCHAR(20) NOT NULL CHECK (level IN ('info', 'warning', 'error', 'critical')),
  service VARCHAR(100) NOT NULL,
  message TEXT NOT NULL,
  data JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_system_logs_level (level),
  INDEX idx_system_logs_service (service),
  INDEX idx_system_logs_created_at (created_at DESC)
);

-- Create audit_logs table
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  resource_type VARCHAR(50),
  resource_id UUID,
  details JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_logs_user_id (user_id),
  INDEX idx_audit_logs_action (action),
  INDEX idx_audit_logs_resource (resource_type, resource_id),
  INDEX idx_audit_logs_created_at (created_at DESC)
);

-- Create fee_transactions table (for fee tracking)
CREATE TABLE IF NOT EXISTS fee_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
  transaction_id UUID REFERENCES transactions(id) ON DELETE SET NULL,
  fee_type VARCHAR(50) NOT NULL CHECK (fee_type IN ('maker', 'taker', 'withdrawal', 'staking', 'onramp', 'offramp')),
  amount DECIMAL(30, 18) NOT NULL,
  currency VARCHAR(10) NOT NULL,
  tier_discount DECIMAL(5, 2) DEFAULT 0,
  final_amount DECIMAL(30, 18) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_fee_transactions_user_id (user_id),
  INDEX idx_fee_transactions_fee_type (fee_type),
  INDEX idx_fee_transactions_created_at (created_at DESC)
);

-- Create view for admin dashboard statistics
CREATE OR REPLACE VIEW admin_dashboard_stats AS
SELECT
  -- User statistics
  (SELECT COUNT(*) FROM users) as total_users,
  (SELECT COUNT(*) FROM users WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours') as new_users_24h,
  (SELECT COUNT(DISTINCT user_id) FROM user_sessions WHERE last_activity_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours') as active_users_24h,
  (SELECT COUNT(*) FROM users WHERE email_verified = true) as verified_users,
  (SELECT COUNT(DISTINCT user_id) FROM kyc_submissions WHERE status = 'approved') as kyc_verified_users,

  -- Trading statistics
  (SELECT COALESCE(SUM(amount * price), 0) FROM orders WHERE status = 'filled' AND updated_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours') as daily_volume,
  (SELECT COUNT(*) FROM orders WHERE status = 'filled' AND updated_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours') as daily_trades,
  (SELECT COUNT(DISTINCT pair) FROM orders WHERE status = 'filled' AND updated_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours') as active_pairs,

  -- Financial statistics
  (SELECT COALESCE(SUM(available + locked), 0) FROM user_balances) as total_assets,
  (SELECT COALESCE(SUM(amount), 0) FROM fee_transactions WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours') as daily_fees,
  (SELECT COALESCE(SUM(fiat_amount), 0) FROM onramp_transactions WHERE status = 'completed' AND created_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours') as daily_onramp,
  (SELECT COALESCE(SUM(fiat_amount), 0) FROM offramp_transactions WHERE status = 'completed' AND created_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours') as daily_offramp,

  -- Pending actions
  (SELECT COUNT(*) FROM kyc_submissions WHERE status = 'pending') as pending_kyc,
  (SELECT COUNT(*) FROM onramp_transactions WHERE status = 'pending') as pending_onramp,
  (SELECT COUNT(*) FROM offramp_transactions WHERE status = 'pending') as pending_offramp,
  (SELECT COUNT(*) FROM withdrawal_requests WHERE status = 'pending') as pending_withdrawals,

  -- System metrics
  (SELECT COUNT(*) FROM admin_alerts WHERE acknowledged = false AND created_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours') as unacknowledged_alerts,
  (SELECT COUNT(*) FROM system_logs WHERE level IN ('error', 'critical') AND created_at >= CURRENT_TIMESTAMP - INTERVAL '1 hour') as recent_errors;

-- Create view for user tier distribution
CREATE OR REPLACE VIEW user_tier_distribution AS
SELECT
  COALESCE(kyc_tier, 0) as tier,
  COUNT(*) as user_count,
  ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM users), 2) as percentage
FROM users
LEFT JOIN (
  SELECT DISTINCT ON (user_id) user_id, kyc_tier
  FROM kyc_submissions
  WHERE status = 'approved'
  ORDER BY user_id, submitted_at DESC
) kyc ON users.id = kyc.user_id
GROUP BY COALESCE(kyc_tier, 0)
ORDER BY tier;

-- Create view for trading volume by pair (last 24h)
CREATE OR REPLACE VIEW trading_volume_by_pair_24h AS
SELECT
  pair,
  COUNT(*) as trade_count,
  SUM(amount * price) as volume,
  ROUND(SUM(amount * price) * 100.0 / NULLIF((SELECT SUM(amount * price) FROM orders WHERE status = 'filled' AND updated_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours'), 0), 2) as percentage
FROM orders
WHERE status = 'filled'
  AND updated_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours'
GROUP BY pair
ORDER BY volume DESC;

-- Create view for fee revenue by type (last 7 days)
CREATE OR REPLACE VIEW fee_revenue_7d AS
SELECT
  fee_type,
  COUNT(*) as transaction_count,
  SUM(amount) as total_fees,
  AVG(amount) as average_fee,
  MIN(amount) as min_fee,
  MAX(amount) as max_fee
FROM fee_transactions
WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '7 days'
GROUP BY fee_type
ORDER BY total_fees DESC;

-- Create view for user growth (last 30 days)
CREATE OR REPLACE VIEW user_growth_30d AS
SELECT
  DATE(created_at) as date,
  COUNT(*) as new_users,
  SUM(COUNT(*)) OVER (ORDER BY DATE(created_at)) as cumulative_users
FROM users
WHERE created_at >= CURRENT_TIMESTAMP - INTERVAL '30 days'
GROUP BY DATE(created_at)
ORDER BY date;

-- Create view for KYC submission trends
CREATE OR REPLACE VIEW kyc_submission_trends AS
SELECT
  DATE(submitted_at) as date,
  status,
  COUNT(*) as submission_count
FROM kyc_submissions
WHERE submitted_at >= CURRENT_TIMESTAMP - INTERVAL '30 days'
GROUP BY DATE(submitted_at), status
ORDER BY date DESC, status;

-- Create function to log admin activity
CREATE OR REPLACE FUNCTION log_admin_activity(
  p_type VARCHAR(50),
  p_user_id UUID,
  p_description TEXT,
  p_data JSONB DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_activity_id UUID;
BEGIN
  INSERT INTO admin_activities (type, user_id, description, data)
  VALUES (p_type, p_user_id, p_description, p_data)
  RETURNING id INTO v_activity_id;

  RETURN v_activity_id;
END;
$$ LANGUAGE plpgsql;

-- Create function to log system event
CREATE OR REPLACE FUNCTION log_system_event(
  p_level VARCHAR(20),
  p_service VARCHAR(100),
  p_message TEXT,
  p_data JSONB DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_log_id UUID;
BEGIN
  INSERT INTO system_logs (level, service, message, data)
  VALUES (p_level, p_service, p_message, p_data)
  RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$ LANGUAGE plpgsql;

-- Create function to log audit trail
CREATE OR REPLACE FUNCTION log_audit_trail(
  p_user_id UUID,
  p_action VARCHAR(100),
  p_resource_type VARCHAR(50) DEFAULT NULL,
  p_resource_id UUID DEFAULT NULL,
  p_details JSONB DEFAULT NULL,
  p_ip_address INET DEFAULT NULL,
  p_user_agent TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_audit_id UUID;
BEGIN
  INSERT INTO audit_logs (
    user_id,
    action,
    resource_type,
    resource_id,
    details,
    ip_address,
    user_agent
  )
  VALUES (
    p_user_id,
    p_action,
    p_resource_type,
    p_resource_id,
    p_details,
    p_ip_address,
    p_user_agent
  )
  RETURNING id INTO v_audit_id;

  RETURN v_audit_id;
END;
$$ LANGUAGE plpgsql;

-- Create function to record fee transaction
CREATE OR REPLACE FUNCTION record_fee_transaction(
  p_user_id UUID,
  p_order_id UUID DEFAULT NULL,
  p_transaction_id UUID DEFAULT NULL,
  p_fee_type VARCHAR(50),
  p_amount DECIMAL(30, 18),
  p_currency VARCHAR(10),
  p_tier_discount DECIMAL(5, 2) DEFAULT 0
)
RETURNS UUID AS $$
DECLARE
  v_fee_id UUID;
  v_final_amount DECIMAL(30, 18);
BEGIN
  -- Calculate final amount after discount
  v_final_amount := p_amount * (1 - p_tier_discount / 100);

  INSERT INTO fee_transactions (
    user_id,
    order_id,
    transaction_id,
    fee_type,
    amount,
    currency,
    tier_discount,
    final_amount
  )
  VALUES (
    p_user_id,
    p_order_id,
    p_transaction_id,
    p_fee_type,
    p_amount,
    p_currency,
    p_tier_discount,
    v_final_amount
  )
  RETURNING id INTO v_fee_id;

  RETURN v_fee_id;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to log user status changes
CREATE OR REPLACE FUNCTION log_user_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    PERFORM log_audit_trail(
      NEW.id,
      'user_status_update',
      'user',
      NEW.id,
      jsonb_build_object(
        'old_status', OLD.status,
        'new_status', NEW.status,
        'timestamp', CURRENT_TIMESTAMP
      )
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_log_user_status_change ON users;
CREATE TRIGGER trigger_log_user_status_change
  AFTER UPDATE OF status ON users
  FOR EACH ROW
  EXECUTE FUNCTION log_user_status_change();

-- Create trigger to log KYC submission status changes
CREATE OR REPLACE FUNCTION log_kyc_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    PERFORM log_audit_trail(
      NEW.reviewer_id,
      'kyc_status_update',
      'kyc_submission',
      NEW.id,
      jsonb_build_object(
        'user_id', NEW.user_id,
        'old_status', OLD.status,
        'new_status', NEW.status,
        'kyc_tier', NEW.kyc_tier,
        'timestamp', CURRENT_TIMESTAMP
      )
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_log_kyc_status_change ON kyc_submissions;
CREATE TRIGGER trigger_log_kyc_status_change
  AFTER UPDATE OF status ON kyc_submissions
  FOR EACH ROW
  WHEN (NEW.reviewer_id IS NOT NULL)
  EXECUTE FUNCTION log_kyc_status_change();

-- Create trigger to log order status changes
CREATE OR REPLACE FUNCTION log_order_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    PERFORM log_audit_trail(
      NEW.user_id,
      'order_status_update',
      'order',
      NEW.id,
      jsonb_build_object(
        'pair', NEW.pair,
        'side', NEW.side,
        'type', NEW.type,
        'old_status', OLD.status,
        'new_status', NEW.status,
        'amount', NEW.amount,
        'price', NEW.price,
        'timestamp', CURRENT_TIMESTAMP
      )
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_log_order_status_change ON orders;
CREATE TRIGGER trigger_log_order_status_change
  AFTER UPDATE OF status ON orders
  FOR EACH ROW
  EXECUTE FUNCTION log_order_status_change();

-- Insert initial admin alerts for system monitoring
INSERT INTO admin_alerts (level, title, message, data) VALUES
  (
    'info',
    'System Initialized',
    'Admin system has been successfully initialized and is ready for monitoring.',
    '{"system": "admin", "version": "1.0.0", "timestamp": "' || CURRENT_TIMESTAMP || '"}'
  ),
  (
    'info',
    'Database Migration Complete',
    'Migration 008: Admin System has been applied successfully.',
    '{"migration": "008", "tables_created": 5, "views_created": 7, "functions_created": 4, "triggers_created": 3}'
  )
ON CONFLICT DO NOTHING;