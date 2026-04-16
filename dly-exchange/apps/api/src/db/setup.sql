-- DLY Exchange Database Setup Script
-- This script sets up the complete database from scratch

-- 1. Create database and extensions
-- Note: Run this part manually in PostgreSQL
/*
CREATE DATABASE dly_exchange;
\c dly_exchange;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
*/

-- 2. Create update_updated_at_column function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Run base schema
\i schema.sql

-- 4. Run all migrations in order
\i migrations/001_enhance_schema.sql
\i migrations/002_auth_system.sql
\i migrations/003_price_oracle_enhancement.sql
\i migrations/004_trading_engine_enhancement.sql

-- 5. Insert seed data
\i seed.sql

-- 6. Verify setup
SELECT
    'Database Setup Complete' as status,
    (SELECT COUNT(*) FROM users) as total_users,
    (SELECT COUNT(*) FROM user_balances) as total_balances,
    (SELECT COUNT(*) FROM orders) as total_orders,
    (SELECT COUNT(*) FROM trades) as total_trades,
    (SELECT COUNT(*) FROM staking_pools) as staking_pools,
    (SELECT COUNT(*) FROM kyc_submissions) as kyc_submissions,
    (SELECT COUNT(*) FROM price_history) as price_history_entries;