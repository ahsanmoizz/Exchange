-- DLY Exchange Trading Engine Enhancement Migration
-- Adds missing tables and columns for OrderMatchingEngine functionality

-- 1. Create user_balances table for tracking user token balances
CREATE TABLE user_balances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_symbol VARCHAR(10) NOT NULL,
    available DECIMAL(20, 8) NOT NULL DEFAULT 0 CHECK (available >= 0),
    locked DECIMAL(20, 8) NOT NULL DEFAULT 0 CHECK (locked >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, token_symbol)
);

-- 2. Add missing columns to orders table
ALTER TABLE orders
ADD COLUMN IF NOT EXISTS time_in_force VARCHAR(3) NOT NULL DEFAULT 'GTC' CHECK (time_in_force IN ('GTC', 'IOC', 'FOK')),
ADD COLUMN IF NOT EXISTS post_only BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS reduce_only BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS client_order_id VARCHAR(50);

-- 3. Add fee_token column to trades table
ALTER TABLE trades
ADD COLUMN IF NOT EXISTS fee_token VARCHAR(10) NOT NULL DEFAULT 'USDT';

-- 4. Create trade_fees table for recording trade fees
CREATE TABLE trade_fees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trade_id UUID NOT NULL REFERENCES trades(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    fee_type VARCHAR(10) NOT NULL CHECK (fee_type IN ('maker', 'taker')),
    fee_amount DECIMAL(20, 8) NOT NULL CHECK (fee_amount >= 0),
    fee_token VARCHAR(10) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Update orders table CHECK constraint to match expanded pair list from price oracle
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_pair_check;
ALTER TABLE orders
ADD CONSTRAINT orders_pair_check
CHECK (pair IN (
    'DLY/USDT', 'DLY/BTC', 'DLY/ETH', 'DLY/BNB', 'DLY/USDC', 'DLY/PKR', 'DLY/AED', 'DLY/EUR'
));

-- 6. Add status column values to match OrderMatchingEngine interface
-- Note: 'pending' status is used for orders being processed
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders
ADD CONSTRAINT orders_status_check
CHECK (status IN ('pending', 'open', 'filled', 'cancelled', 'partial', 'rejected'));

-- 7. Create indexes for performance
CREATE INDEX idx_user_balances_user_id_token ON user_balances(user_id, token_symbol);
CREATE INDEX idx_user_balances_available ON user_balances(available DESC) WHERE available > 0;
CREATE INDEX idx_trade_fees_user_id ON trade_fees(user_id);
CREATE INDEX idx_trade_fees_trade_id ON trade_fees(trade_id);
CREATE INDEX idx_orders_time_in_force ON orders(time_in_force);
CREATE INDEX idx_orders_client_order_id ON orders(client_order_id);

-- 8. Create function to initialize user balances for new users
CREATE OR REPLACE FUNCTION initialize_user_balances(p_user_id UUID)
RETURNS VOID AS $$
DECLARE
    token_symbols TEXT[] := ARRAY['DLY', 'USDT', 'BTC', 'ETH', 'BNB', 'USDC', 'PKR', 'AED', 'EUR'];
    token_symbol TEXT;
BEGIN
    FOREACH token_symbol IN ARRAY token_symbols LOOP
        INSERT INTO user_balances (user_id, token_symbol, available, locked)
        VALUES (p_user_id, token_symbol, 0, 0)
        ON CONFLICT (user_id, token_symbol) DO NOTHING;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- 9. Create trigger to initialize balances when new user is created
CREATE OR REPLACE FUNCTION trigger_initialize_user_balances()
RETURNS TRIGGER AS $$
BEGIN
    PERFORM initialize_user_balances(NEW.id);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_initialize_user_balances
AFTER INSERT ON users
FOR EACH ROW
EXECUTE FUNCTION trigger_initialize_user_balances();

-- 10. Create function to calculate user's total portfolio value
CREATE OR REPLACE FUNCTION calculate_portfolio_value(p_user_id UUID)
RETURNS DECIMAL(20, 8) AS $$
DECLARE
    total_value DECIMAL(20, 8) := 0;
    balance_record RECORD;
    current_price DECIMAL(20, 8);
    usdt_price DECIMAL(20, 8);
BEGIN
    -- First, get DLY/USDT price to use as reference
    SELECT price INTO usdt_price
    FROM price_history
    WHERE pair = 'DLY/USDT'
    ORDER BY timestamp DESC
    LIMIT 1;

    IF usdt_price IS NULL THEN
        usdt_price := 0.85; -- Default fallback price
    END IF;

    FOR balance_record IN
        SELECT ub.token_symbol, ub.available, ub.locked
        FROM user_balances ub
        WHERE ub.user_id = p_user_id
    LOOP
        -- Handle DLY token (base currency)
        IF balance_record.token_symbol = 'DLY' THEN
            total_value := total_value + (balance_record.available + balance_record.locked) * usdt_price;
        -- Handle quote currencies (convert to DLY value first, then to USD)
        ELSIF balance_record.token_symbol IN ('USDT', 'BTC', 'ETH', 'BNB', 'USDC', 'PKR', 'AED', 'EUR') THEN
            -- Try to get current price for DLY/[quote] pair
            BEGIN
                SELECT price INTO current_price
                FROM price_history
                WHERE pair = 'DLY/' || balance_record.token_symbol
                ORDER BY timestamp DESC
                LIMIT 1;

                IF current_price IS NOT NULL AND current_price > 0 THEN
                    -- Convert quote currency to DLY value, then to USD
                    total_value := total_value + ((balance_record.available + balance_record.locked) / current_price) * usdt_price;
                END IF;
            EXCEPTION
                WHEN OTHERS THEN
                    -- Token price not available, skip
                    CONTINUE;
            END;
        END IF;
    END LOOP;

    RETURN total_value;
END;
$$ LANGUAGE plpgsql;

-- 11. Create view for user portfolio summary
CREATE VIEW user_portfolio_summary AS
SELECT
    u.id as user_id,
    u.wallet_address,
    calculate_portfolio_value(u.id) as total_value,
    COUNT(DISTINCT ub.token_symbol) as token_count,
    SUM(ub.available) as total_available,
    SUM(ub.locked) as total_locked,
    COUNT(DISTINCT o.id) as open_orders,
    COUNT(DISTINCT t.id) as total_trades
FROM users u
LEFT JOIN user_balances ub ON u.id = ub.user_id
LEFT JOIN orders o ON u.id = o.user_id AND o.status IN ('open', 'pending')
LEFT JOIN trades t ON (t.buy_order_id = o.id OR t.sell_order_id = o.id)
GROUP BY u.id, u.wallet_address;

-- 12. Create function to get order book depth
CREATE OR REPLACE FUNCTION get_order_book_depth(
    p_pair VARCHAR(10),
    p_depth INTEGER DEFAULT 20
)
RETURNS TABLE (
    side VARCHAR(4),
    price DECIMAL(20, 8),
    total_amount DECIMAL(20, 8),
    order_count INTEGER
) AS $$
BEGIN
    -- Bids (buy orders)
    RETURN QUERY
    SELECT
        'buy' as side,
        o.price,
        SUM(o.amount - o.filled) as total_amount,
        COUNT(*) as order_count
    FROM orders o
    WHERE o.pair = p_pair
      AND o.side = 'buy'
      AND o.status = 'open'
      AND o.amount > o.filled
    GROUP BY o.price
    ORDER BY o.price DESC
    LIMIT p_depth;

    -- Asks (sell orders)
    RETURN QUERY
    SELECT
        'sell' as side,
        o.price,
        SUM(o.amount - o.filled) as total_amount,
        COUNT(*) as order_count
    FROM orders o
    WHERE o.pair = p_pair
      AND o.side = 'sell'
      AND o.status = 'open'
      AND o.amount > o.filled
    GROUP BY o.price
    ORDER BY o.price ASC
    LIMIT p_depth;
END;
$$ LANGUAGE plpgsql;

-- 13. Create function to clean up old trade data
CREATE OR REPLACE FUNCTION cleanup_old_trade_data(
    p_retention_days INTEGER DEFAULT 90
)
RETURNS INTEGER AS $$
DECLARE
    deleted_trades INTEGER;
    deleted_fees INTEGER;
BEGIN
    -- Delete old trade fees first (due to foreign key constraint)
    DELETE FROM trade_fees tf
    WHERE tf.created_at < NOW() - (p_retention_days || ' days')::INTERVAL
      AND NOT EXISTS (
          SELECT 1 FROM trades t
          WHERE t.id = tf.trade_id
          AND t.executed_at >= NOW() - (p_retention_days || ' days')::INTERVAL
      );

    GET DIAGNOSTICS deleted_fees = ROW_COUNT;

    -- Delete old trades
    DELETE FROM trades
    WHERE executed_at < NOW() - (p_retention_days || ' days')::INTERVAL;

    GET DIAGNOSTICS deleted_trades = ROW_COUNT;

    RETURN deleted_trades + deleted_fees;
END;
$$ LANGUAGE plpgsql;

-- 14. Create materialized view for trading statistics
CREATE MATERIALIZED VIEW trading_statistics AS
SELECT
    pair,
    DATE(executed_at) as date,
    COUNT(*) as trade_count,
    SUM(amount) as total_volume,
    AVG(price) as avg_price,
    MIN(price) as min_price,
    MAX(price) as max_price,
    SUM(fee) as total_fees,
    COUNT(DISTINCT buy_order_id) as buy_orders,
    COUNT(DISTINCT sell_order_id) as sell_orders
FROM trades
GROUP BY pair, DATE(executed_at)
ORDER BY pair, date;

-- 15. Create index on the materialized view
CREATE INDEX idx_trading_statistics_pair_date ON trading_statistics(pair, date);

-- 16. Create function to refresh trading statistics
CREATE OR REPLACE FUNCTION refresh_trading_statistics()
RETURNS VOID AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY trading_statistics;
END;
$$ LANGUAGE plpgsql;

-- 17. Add updated_at trigger for user_balances table
CREATE TRIGGER update_user_balances_updated_at BEFORE UPDATE ON user_balances
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 18. Insert initial balance for demo users (optional - for testing)
-- Uncomment and modify as needed for your testing environment
/*
DO $$
DECLARE
    demo_user_id UUID;
BEGIN
    -- Get a demo user ID (assuming you have at least one user)
    SELECT id INTO demo_user_id FROM users LIMIT 1;

    IF demo_user_id IS NOT NULL THEN
        -- Initialize balances for demo user
        PERFORM initialize_user_balances(demo_user_id);

        -- Add some demo balances
        UPDATE user_balances
        SET available = 10000
        WHERE user_id = demo_user_id AND token_symbol = 'USDT';

        UPDATE user_balances
        SET available = 1000
        WHERE user_id = demo_user_id AND token_symbol = 'DLY';
    END IF;
END $$;
*/

-- 19. Create function to validate order before insertion
CREATE OR REPLACE FUNCTION validate_order_before_insert()
RETURNS TRIGGER AS $$
DECLARE
    user_balance RECORD;
    required_amount DECIMAL(20, 8);
    base_token VARCHAR(10);
    quote_token VARCHAR(10);
BEGIN
    -- Split pair into tokens
    base_token := SPLIT_PART(NEW.pair, '/', 1);
    quote_token := SPLIT_PART(NEW.pair, '/', 2);

    IF NEW.side = 'buy' THEN
        -- For buy orders, need quote token balance
        required_amount := NEW.amount * COALESCE(NEW.price, 0);

        SELECT available INTO user_balance
        FROM user_balances
        WHERE user_id = NEW.user_id AND token_symbol = quote_token;

        IF user_balance.available < required_amount THEN
            RAISE EXCEPTION 'Insufficient % balance. Required: %, Available: %',
                quote_token, required_amount, user_balance.available;
        END IF;
    ELSE
        -- For sell orders, need base token balance
        SELECT available INTO user_balance
        FROM user_balances
        WHERE user_id = NEW.user_id AND token_symbol = base_token;

        IF user_balance.available < NEW.amount THEN
            RAISE EXCEPTION 'Insufficient % balance. Required: %, Available: %',
                base_token, NEW.amount, user_balance.available;
        END IF;
    END IF;

    RETURN NEW;
EXCEPTION
    WHEN NO_DATA_FOUND THEN
        RAISE EXCEPTION 'No balance found for required token';
END;
$$ LANGUAGE plpgsql;

-- 20. Create trigger to validate orders before insertion
CREATE TRIGGER trigger_validate_order_before_insert
BEFORE INSERT ON orders
FOR EACH ROW
EXECUTE FUNCTION validate_order_before_insert();

-- Migration complete
SELECT 'Migration 004: Trading Engine Enhancement completed successfully' as result;