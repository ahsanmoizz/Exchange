-- DLY Exchange Enhanced Schema Migration
-- Adds missing tables and enhances existing ones

-- 1. Add user_balances table for tracking token balances
CREATE TABLE user_balances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_symbol VARCHAR(10) NOT NULL CHECK (token_symbol IN ('DLY', 'USDT', 'BTC', 'ETH', 'BNB', 'USDC', 'PKR', 'AED', 'EUR')),
    available DECIMAL(20, 8) NOT NULL DEFAULT 0 CHECK (available >= 0),
    locked DECIMAL(20, 8) NOT NULL DEFAULT 0 CHECK (locked >= 0),
    total DECIMAL(20, 8) GENERATED ALWAYS AS (available + locked) STORED,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, token_symbol)
);

-- 2. Add user_security table for 2FA, login history, etc.
CREATE TABLE user_security (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE UNIQUE,
    two_factor_enabled BOOLEAN NOT NULL DEFAULT false,
    two_factor_secret VARCHAR(32),
    last_login_ip INET,
    last_login_at TIMESTAMP WITH TIME ZONE,
    failed_login_attempts INTEGER NOT NULL DEFAULT 0,
    account_locked_until TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Add login_history table for security auditing
CREATE TABLE login_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ip_address INET NOT NULL,
    user_agent TEXT,
    success BOOLEAN NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Add withdrawal_requests table
CREATE TABLE withdrawal_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_symbol VARCHAR(10) NOT NULL CHECK (token_symbol IN ('DLY', 'USDT', 'BTC', 'ETH', 'BNB', 'USDC', 'PKR', 'AED', 'EUR')),
    amount DECIMAL(20, 8) NOT NULL CHECK (amount > 0),
    to_address VARCHAR(255) NOT NULL,
    fee DECIMAL(20, 8) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
    tx_hash VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Add deposit_transactions table
CREATE TABLE deposit_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_symbol VARCHAR(10) NOT NULL CHECK (token_symbol IN ('DLY', 'USDT', 'BTC', 'ETH', 'BNB', 'USDC', 'PKR', 'AED', 'EUR')),
    amount DECIMAL(20, 8) NOT NULL CHECK (amount > 0),
    from_address VARCHAR(255) NOT NULL,
    tx_hash VARCHAR(255) NOT NULL UNIQUE,
    confirmations INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'failed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Add system_metrics table for admin dashboard
CREATE TABLE system_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    metric_name VARCHAR(50) NOT NULL UNIQUE,
    metric_value DECIMAL(20, 8) NOT NULL,
    metric_type VARCHAR(20) NOT NULL CHECK (metric_type IN ('counter', 'gauge', 'histogram')),
    labels JSONB,
    collected_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Add api_keys table for trading API access
CREATE TABLE api_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    api_key VARCHAR(64) NOT NULL UNIQUE,
    api_secret_hash VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    permissions JSONB NOT NULL DEFAULT '["read", "trade"]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_used_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Add trade_fees table for detailed fee tracking
CREATE TABLE trade_fees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trade_id UUID NOT NULL REFERENCES trades(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    fee_type VARCHAR(10) NOT NULL CHECK (fee_type IN ('maker', 'taker')),
    fee_amount DECIMAL(20, 8) NOT NULL CHECK (fee_amount >= 0),
    fee_token VARCHAR(10) NOT NULL CHECK (fee_token IN ('DLY', 'USDT', 'BTC', 'ETH', 'BNB', 'USDC', 'PKR', 'AED', 'EUR')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Add staking_rewards table for reward distribution tracking
CREATE TABLE staking_rewards (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    position_id UUID NOT NULL REFERENCES staking_positions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pool_id UUID NOT NULL REFERENCES staking_pools(id),
    reward_amount DECIMAL(20, 8) NOT NULL CHECK (reward_amount > 0),
    period_start TIMESTAMP WITH TIME ZONE NOT NULL,
    period_end TIMESTAMP WITH TIME ZONE NOT NULL,
    claimed BOOLEAN NOT NULL DEFAULT false,
    claimed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 10. Add kyc_documents table for document storage
CREATE TABLE kyc_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    submission_id UUID NOT NULL REFERENCES kyc_submissions(id) ON DELETE CASCADE,
    document_type VARCHAR(50) NOT NULL CHECK (document_type IN ('passport', 'driver_license', 'national_id', 'proof_of_address', 'selfie')),
    document_url TEXT NOT NULL,
    verified BOOLEAN NOT NULL DEFAULT false,
    verification_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 11. Enhance users table with additional fields
ALTER TABLE users
ADD COLUMN IF NOT EXISTS phone VARCHAR(20),
ADD COLUMN IF NOT EXISTS country VARCHAR(100),
ADD COLUMN IF NOT EXISTS first_name VARCHAR(100),
ADD COLUMN IF NOT EXISTS last_name VARCHAR(100),
ADD COLUMN IF NOT EXISTS date_of_birth DATE,
ADD COLUMN IF NOT EXISTS profile_image_url TEXT,
ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN IF NOT EXISTS last_active TIMESTAMP WITH TIME ZONE;

-- 12. Enhance orders table with additional fields
ALTER TABLE orders
ADD COLUMN IF NOT EXISTS client_order_id VARCHAR(100),
ADD COLUMN IF NOT EXISTS time_in_force VARCHAR(10) DEFAULT 'GTC' CHECK (time_in_force IN ('GTC', 'IOC', 'FOK')),
ADD COLUMN IF NOT EXISTS post_only BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS reduce_only BOOLEAN DEFAULT false;

-- 13. Add indexes for performance
CREATE INDEX idx_user_balances_user_id ON user_balances(user_id);
CREATE INDEX idx_user_balances_token_symbol ON user_balances(token_symbol);
CREATE INDEX idx_user_security_user_id ON user_security(user_id);
CREATE INDEX idx_login_history_user_id_created_at ON login_history(user_id, created_at DESC);
CREATE INDEX idx_withdrawal_requests_user_id_status ON withdrawal_requests(user_id, status);
CREATE INDEX idx_withdrawal_requests_created_at ON withdrawal_requests(created_at DESC);
CREATE INDEX idx_deposit_transactions_user_id_status ON deposit_transactions(user_id, status);
CREATE INDEX idx_deposit_transactions_tx_hash ON deposit_transactions(tx_hash);
CREATE INDEX idx_system_metrics_collected_at ON system_metrics(collected_at DESC);
CREATE INDEX idx_api_keys_user_id ON api_keys(user_id);
CREATE INDEX idx_api_keys_api_key ON api_keys(api_key);
CREATE INDEX idx_trade_fees_user_id ON trade_fees(user_id);
CREATE INDEX idx_trade_fees_trade_id ON trade_fees(trade_id);
CREATE INDEX idx_staking_rewards_user_id_claimed ON staking_rewards(user_id, claimed);
CREATE INDEX idx_staking_rewards_position_id ON staking_rewards(position_id);
CREATE INDEX idx_kyc_documents_submission_id ON kyc_documents(submission_id);

-- 14. Add triggers for updated_at
CREATE TRIGGER update_user_balances_updated_at BEFORE UPDATE ON user_balances
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_security_updated_at BEFORE UPDATE ON user_security
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_withdrawal_requests_updated_at BEFORE UPDATE ON withdrawal_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_deposit_transactions_updated_at BEFORE UPDATE ON deposit_transactions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_api_keys_updated_at BEFORE UPDATE ON api_keys
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 15. Insert initial system metrics
INSERT INTO system_metrics (metric_name, metric_value, metric_type, labels) VALUES
    ('total_users', 0, 'gauge', '{"source": "database"}'),
    ('active_traders', 0, 'gauge', '{"source": "database"}'),
    ('daily_volume', 0, 'gauge', '{"source": "database"}'),
    ('total_trades', 0, 'counter', '{"source": "database"}'),
    ('system_uptime', 100, 'gauge', '{"source": "system"}'),
    ('api_response_time', 0, 'gauge', '{"source": "api"}'),
    ('database_connections', 0, 'gauge', '{"source": "database"}');

-- 16. Create view for user portfolio summary
CREATE VIEW user_portfolio_summary AS
SELECT
    u.id as user_id,
    u.username,
    u.wallet_address,
    jsonb_object_agg(
        ub.token_symbol,
        jsonb_build_object(
            'available', ub.available,
            'locked', ub.locked,
            'total', ub.total
        )
    ) as balances,
    COALESCE(SUM(ub.total), 0) as total_balance_value
FROM users u
LEFT JOIN user_balances ub ON u.id = ub.user_id
GROUP BY u.id, u.username, u.wallet_address;

-- 17. Create view for admin dashboard
CREATE VIEW admin_dashboard_stats AS
SELECT
    (SELECT COUNT(*) FROM users WHERE is_active = true) as total_users,
    (SELECT COUNT(*) FROM users WHERE last_active > NOW() - INTERVAL '24 hours') as active_users,
    (SELECT COUNT(*) FROM orders WHERE created_at > NOW() - INTERVAL '24 hours') as daily_orders,
    (SELECT SUM(amount * price) FROM trades WHERE executed_at > NOW() - INTERVAL '24 hours') as daily_volume,
    (SELECT COUNT(*) FROM kyc_submissions WHERE status = 'pending') as pending_kyc,
    (SELECT SUM(total_staked) FROM staking_pools) as total_staked,
    (SELECT AVG(apy) FROM staking_pools WHERE is_active = true) as avg_apy;

-- 18. Create function to calculate user trading stats
CREATE OR REPLACE FUNCTION get_user_trading_stats(user_uuid UUID)
RETURNS TABLE(
    total_trades BIGINT,
    total_volume DECIMAL(20, 8),
    avg_trade_size DECIMAL(20, 8),
    win_rate DECIMAL(5, 2),
    total_fees DECIMAL(20, 8)
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        COUNT(DISTINCT t.id) as total_trades,
        COALESCE(SUM(t.amount * t.price), 0) as total_volume,
        COALESCE(AVG(t.amount), 0) as avg_trade_size,
        COALESCE(
            (COUNT(CASE WHEN o.side = 'buy' AND t.price <= (SELECT AVG(price) FROM price_history WHERE pair = o.pair AND timestamp > t.executed_at - INTERVAL '1 hour') THEN 1 END)::DECIMAL /
             NULLIF(COUNT(CASE WHEN o.side = 'buy' THEN 1 END), 0)) * 100,
            0
        ) as win_rate,
        COALESCE(SUM(tf.fee_amount), 0) as total_fees
    FROM trades t
    JOIN orders o ON (t.buy_order_id = o.id OR t.sell_order_id = o.id)
    LEFT JOIN trade_fees tf ON t.id = tf.trade_id AND tf.user_id = user_uuid
    WHERE o.user_id = user_uuid;
END;
$$ LANGUAGE plpgsql;