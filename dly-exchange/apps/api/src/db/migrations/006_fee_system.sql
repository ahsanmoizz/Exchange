-- Migration 006: Fee System
-- Adds fee configurations, fee stats, and fee-related tables

-- Create fee_configurations table
CREATE TABLE IF NOT EXISTS fee_configurations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fee_type VARCHAR(50) NOT NULL UNIQUE,
  base_rate DECIMAL(10, 8) NOT NULL DEFAULT 0.002, -- 0.2% default
  discount_tiers JSONB DEFAULT '[]',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create fee_stats table for aggregated fee statistics
CREATE TABLE IF NOT EXISTS fee_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fee_type VARCHAR(50) NOT NULL,
  total_fees DECIMAL(20, 8) DEFAULT 0,
  transaction_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(fee_type)
);

-- Add fee column to transactions table if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'transactions' AND column_name = 'fee') THEN
    ALTER TABLE transactions ADD COLUMN fee DECIMAL(20, 8) DEFAULT 0;
  END IF;
END $$;

-- Add type column to transactions table if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'transactions' AND column_name = 'type') THEN
    ALTER TABLE transactions ADD COLUMN type VARCHAR(50) DEFAULT 'trade';
  END IF;
END $$;

-- Create index on transactions for fee queries
CREATE INDEX IF NOT EXISTS idx_transactions_type_fee ON transactions(type, fee);
CREATE INDEX IF NOT EXISTS idx_transactions_user_type ON transactions(user_id, type);

-- Insert default fee configurations
INSERT INTO fee_configurations (fee_type, base_rate, discount_tiers, is_active) VALUES
  ('maker', 0.0015, '[{"minDlyHoldings": 0, "discount": 0}, {"minDlyHoldings": 1000, "discount": 10}, {"minDlyHoldings": 5000, "discount": 20}, {"minDlyHoldings": 10000, "discount": 30}, {"minDlyHoldings": 50000, "discount": 40}]', TRUE),
  ('taker', 0.0025, '[{"minDlyHoldings": 0, "discount": 0}, {"minDlyHoldings": 1000, "discount": 5}, {"minDlyHoldings": 5000, "discount": 10}, {"minDlyHoldings": 10000, "discount": 15}, {"minDlyHoldings": 50000, "discount": 20}]', TRUE),
  ('withdrawal', 0.001, '[{"minDlyHoldings": 0, "discount": 0}, {"minDlyHoldings": 5000, "discount": 25}, {"minDlyHoldings": 20000, "discount": 50}, {"minDlyHoldings": 100000, "discount": 75}]', TRUE),
  ('staking', 0.0005, '[{"minDlyHoldings": 0, "discount": 0}, {"minDlyHoldings": 10000, "discount": 50}]', TRUE),
  ('deposit', 0.0000, '[]', TRUE),
  ('transfer', 0.0005, '[{"minDlyHoldings": 0, "discount": 0}, {"minDlyHoldings": 5000, "discount": 50}]', TRUE)
ON CONFLICT (fee_type) DO NOTHING;

-- Create function to update fee_stats
CREATE OR REPLACE FUNCTION update_fee_stats()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.type = 'fee' AND NEW.fee > 0 THEN
    -- Determine fee_type from metadata or use default
    DECLARE
      fee_type_val VARCHAR(50) := COALESCE((NEW.metadata->>'feeType')::VARCHAR, 'unknown');
    BEGIN
      INSERT INTO fee_stats (fee_type, total_fees, transaction_count)
      VALUES (fee_type_val, NEW.fee, 1)
      ON CONFLICT (fee_type) DO UPDATE SET
        total_fees = fee_stats.total_fees + NEW.fee,
        transaction_count = fee_stats.transaction_count + 1,
        updated_at = CURRENT_TIMESTAMP;
    END;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update fee_stats
DROP TRIGGER IF EXISTS trigger_update_fee_stats ON transactions;
CREATE TRIGGER trigger_update_fee_stats
  AFTER INSERT ON transactions
  FOR EACH ROW
  EXECUTE FUNCTION update_fee_stats();

-- Create view for fee analytics
CREATE OR REPLACE VIEW fee_analytics AS
SELECT
  fc.fee_type,
  fc.base_rate,
  fc.is_active,
  COALESCE(fs.total_fees, 0) as total_fees_collected,
  COALESCE(fs.transaction_count, 0) as transaction_count,
  COALESCE(fs.total_fees / NULLIF(fs.transaction_count, 0), 0) as average_fee_per_transaction,
  fc.created_at as config_created,
  fc.updated_at as config_updated
FROM fee_configurations fc
LEFT JOIN fee_stats fs ON fc.fee_type = fs.fee_type;

-- Create view for user fee summary
CREATE OR REPLACE VIEW user_fee_summary AS
SELECT
  user_id,
  COUNT(*) as total_fee_transactions,
  SUM(fee) as total_fees_paid,
  AVG(fee) as average_fee,
  MIN(created_at) as first_fee_date,
  MAX(created_at) as last_fee_date
FROM transactions
WHERE type = 'fee'
GROUP BY user_id;

-- Create function to calculate user discount tier
CREATE OR REPLACE FUNCTION get_user_discount_tier(user_id_val UUID)
RETURNS TABLE (
  dly_holdings DECIMAL(20, 8),
  discount_tier JSONB,
  discount_percentage DECIMAL(5, 2)
) AS $$
DECLARE
  holdings DECIMAL(20, 8);
BEGIN
  -- Get user DLY holdings
  SELECT COALESCE(available + locked, 0) INTO holdings
  FROM user_balances
  WHERE user_id = user_id_val AND currency = 'DLY';

  -- Return holdings and empty tier (actual tier calculation done in application)
  RETURN QUERY SELECT
    COALESCE(holdings, 0),
    '{}'::JSONB,
    0::DECIMAL(5, 2);
END;
$$ LANGUAGE plpgsql;

-- Add comments
COMMENT ON TABLE fee_configurations IS 'Fee configurations for different transaction types with tier-based discounts';
COMMENT ON TABLE fee_stats IS 'Aggregated fee statistics by fee type';
COMMENT ON VIEW fee_analytics IS 'Analytics view combining fee configurations and statistics';
COMMENT ON VIEW user_fee_summary IS 'Summary of fee payments by user';
COMMENT ON FUNCTION get_user_discount_tier(UUID) IS 'Get user DLY holdings for discount tier calculation';