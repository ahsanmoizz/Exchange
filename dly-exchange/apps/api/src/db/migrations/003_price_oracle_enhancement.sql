-- DLY Exchange Price Oracle Enhancement Migration
-- Adds missing columns to price_history table and expands supported pairs

-- 1. Add missing columns to price_history table
ALTER TABLE price_history
ADD COLUMN IF NOT EXISTS change_24h DECIMAL(10, 4) NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS high_24h DECIMAL(20, 8) NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS low_24h DECIMAL(20, 8) NOT NULL DEFAULT 0;

-- 2. Expand the CHECK constraint to include more trading pairs
-- First, we need to drop the existing constraint
ALTER TABLE price_history DROP CONSTRAINT IF EXISTS price_history_pair_check;

-- Then add the new constraint with expanded pair list
ALTER TABLE price_history
ADD CONSTRAINT price_history_pair_check
CHECK (pair IN (
    'DLY/USDT', 'DLY/BTC', 'DLY/ETH', 'DLY/BNB', 'DLY/USDC', 'DLY/PKR', 'DLY/AED', 'DLY/EUR'
));

-- 3. Also update the orders table to support the same expanded pair list
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_pair_check;
ALTER TABLE orders
ADD CONSTRAINT orders_pair_check
CHECK (pair IN (
    'DLY/USDT', 'DLY/BTC', 'DLY/ETH', 'DLY/BNB', 'DLY/USDC', 'DLY/PKR', 'DLY/AED', 'DLY/EUR'
));

-- 4. Create a function to calculate price statistics
CREATE OR REPLACE FUNCTION calculate_price_statistics(
    p_pair VARCHAR(10),
    p_lookback_interval INTERVAL DEFAULT '24 hours'
)
RETURNS TABLE (
    current_price DECIMAL(20, 8),
    avg_price DECIMAL(20, 8),
    min_price DECIMAL(20, 8),
    max_price DECIMAL(20, 8),
    price_change DECIMAL(10, 4),
    total_volume DECIMAL(20, 8)
) AS $$
BEGIN
    RETURN QUERY
    WITH recent_prices AS (
        SELECT
            price,
            volume,
            timestamp
        FROM price_history
        WHERE pair = p_pair
          AND timestamp >= NOW() - p_lookback_interval
        ORDER BY timestamp DESC
    ),
    latest_price AS (
        SELECT price FROM recent_prices LIMIT 1
    ),
    oldest_price AS (
        SELECT price FROM recent_prices ORDER BY timestamp ASC LIMIT 1
    )
    SELECT
        (SELECT price FROM latest_price) as current_price,
        COALESCE(AVG(rp.price), 0) as avg_price,
        COALESCE(MIN(rp.price), 0) as min_price,
        COALESCE(MAX(rp.price), 0) as max_price,
        CASE
            WHEN (SELECT price FROM oldest_price) > 0
            THEN (((SELECT price FROM latest_price) - (SELECT price FROM oldest_price)) / (SELECT price FROM oldest_price)) * 100
            ELSE 0
        END as price_change,
        COALESCE(SUM(rp.volume), 0) as total_volume
    FROM recent_prices rp;
END;
$$ LANGUAGE plpgsql;

-- 5. Create a view for price summary
CREATE VIEW price_summary AS
SELECT
    pair,
    COUNT(*) as data_points,
    MIN(timestamp) as first_record,
    MAX(timestamp) as last_record,
    AVG(price) as avg_price,
    MIN(price) as min_price,
    MAX(price) as max_price,
    SUM(volume) as total_volume
FROM price_history
GROUP BY pair
ORDER BY pair;

-- 6. Create index for faster price history queries
CREATE INDEX IF NOT EXISTS idx_price_history_pair_timestamp_comprehensive
ON price_history(pair, timestamp DESC)
INCLUDE (price, volume, change_24h, high_24h, low_24h);

-- 7. Create function to clean up old price data (keep 90 days by default)
CREATE OR REPLACE FUNCTION cleanup_old_price_data(
    p_retention_days INTEGER DEFAULT 90
)
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM price_history
    WHERE timestamp < NOW() - (p_retention_days || ' days')::INTERVAL;

    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- 8. Create materialized view for daily price aggregates (refreshed daily)
CREATE MATERIALIZED VIEW daily_price_aggregates AS
SELECT
    pair,
    DATE(timestamp) as date,
    COUNT(*) as samples,
    AVG(price) as avg_price,
    MIN(price) as min_price,
    MAX(price) as max_price,
    FIRST_VALUE(price) OVER (PARTITION BY pair, DATE(timestamp) ORDER BY timestamp) as open_price,
    LAST_VALUE(price) OVER (PARTITION BY pair, DATE(timestamp) ORDER BY timestamp) as close_price,
    SUM(volume) as total_volume,
    AVG(change_24h) as avg_change_24h
FROM price_history
GROUP BY pair, DATE(timestamp)
ORDER BY pair, date;

-- 9. Create index on the materialized view
CREATE INDEX idx_daily_aggregates_pair_date ON daily_price_aggregates(pair, date);

-- 10. Create function to refresh materialized view
CREATE OR REPLACE FUNCTION refresh_daily_price_aggregates()
RETURNS VOID AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY daily_price_aggregates;
END;
$$ LANGUAGE plpgsql;

-- 11. Create trigger to automatically update price statistics
CREATE OR REPLACE FUNCTION update_price_statistics()
RETURNS TRIGGER AS $$
BEGIN
    -- Update the daily aggregates when new price data is inserted
    -- This is a simplified version - in production you might want to use a scheduled job
    IF (EXTRACT(HOUR FROM NEW.timestamp) = 0 AND EXTRACT(MINUTE FROM NEW.timestamp) < 5) THEN
        PERFORM refresh_daily_price_aggregates();
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_price_statistics
AFTER INSERT ON price_history
FOR EACH ROW
EXECUTE FUNCTION update_price_statistics();

-- 12. Insert sample price data for new pairs if table is empty
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM price_history LIMIT 1) THEN
        INSERT INTO price_history (pair, price, volume, change_24h, high_24h, low_24h, timestamp)
        VALUES
            ('DLY/USDT', 0.85, 2500000.00, 2.5, 0.89, 0.81, NOW() - INTERVAL '1 hour'),
            ('DLY/BTC', 0.00001308, 500000.00, 2.3, 0.00001350, 0.00001280, NOW() - INTERVAL '1 hour'),
            ('DLY/ETH', 0.00024286, 750000.00, 2.1, 0.00025000, 0.00023800, NOW() - INTERVAL '1 hour'),
            ('DLY/BNB', 0.00146552, 300000.00, 1.8, 0.00150000, 0.00144000, NOW() - INTERVAL '1 hour'),
            ('DLY/USDC', 0.85, 1000000.00, 2.4, 0.88, 0.82, NOW() - INTERVAL '1 hour'),
            ('DLY/PKR', 235.50, 500000.00, 2.2, 240.00, 232.00, NOW() - INTERVAL '1 hour'),
            ('DLY/AED', 3.12, 300000.00, 2.0, 3.18, 3.08, NOW() - INTERVAL '1 hour'),
            ('DLY/EUR', 0.78, 400000.00, 1.9, 0.80, 0.76, NOW() - INTERVAL '1 hour');
    END IF;
END $$;