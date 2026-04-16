# DLY Exchange Database

This directory contains the PostgreSQL database schema, migrations, and seed data for the DLY Token Micro Exchange.

## Database Structure

### Core Tables
- **users** - User accounts with authentication
- **user_balances** - Token balances for each user
- **user_security** - Security settings (2FA, login history)
- **orders** - Trading orders (buy/sell)
- **trades** - Executed trades
- **price_history** - Historical price data for charts

### Staking System
- **staking_pools** - Available staking pools with APY rates
- **staking_positions** - User staking positions
- **staking_rewards** - Reward distribution tracking

### Financial Operations
- **deposit_transactions** - Incoming deposits
- **withdrawal_requests** - Withdrawal requests
- **trade_fees** - Trading fee tracking

### KYC & Compliance
- **kyc_submissions** - KYC application submissions
- **kyc_documents** - Document storage for KYC

### Security & Monitoring
- **login_history** - Security audit logs
- **api_keys** - API key management
- **system_metrics** - System performance metrics
- **admin_logs** - Administrative action logs

### Notifications & Configuration
- **notifications** - User notifications
- **fee_config** - Trading fee configuration

## Setup Instructions

### 1. Create Database
```bash
# Connect to PostgreSQL
psql -U postgres

# Create database and extensions
CREATE DATABASE dly_exchange;
\c dly_exchange;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
```

### 2. Run Complete Setup
```bash
# From the db directory
psql -U postgres -d dly_exchange -f setup.sql
```

### 3. Run Individual Components
```bash
# Base schema only
psql -U postgres -d dly_exchange -f schema.sql

# Run migration
psql -U postgres -d dly_exchange -f migrations/001_enhance_schema.sql

# Insert seed data
psql -U postgres -d dly_exchange -f seed.sql
```

## Seed Data

The seed data includes:

### Test Users
1. **admin_user** - System administrator (ID: 11111111-1111-1111-1111-111111111111)
2. **trader_john** - Active trader with portfolio (ID: 22222222-2222-2222-2222-222222222222)
3. **crypto_jane** - Crypto enthusiast (ID: 33333333-3333-3333-3333-333333333333)
4. **investor_mike** - Large investor (ID: 44444444-4444-4444-4444-444444444444)
5. **staking_lisa** - Staking-focused user (ID: 55555555-5555-5555-5555-555555555555)

### Staking Pools
1. **Flexible Pool** - 12.5% APY, no lock period
2. **30-Day Lock** - 18.2% APY, 30-day lock
3. **90-Day Lock** - 24.8% APY, 90-day lock
4. **180-Day Lock** - 32.5% APY, 180-day lock

### Trading Pairs
1. **DLY/USDT** - Main trading pair
2. **BTC/USDT** - Bitcoin trading
3. **ETH/USDT** - Ethereum trading

## Database Views

### User Portfolio Summary
```sql
SELECT * FROM user_portfolio_summary;
```
Shows each user's token balances and total portfolio value.

### Admin Dashboard Stats
```sql
SELECT * FROM admin_dashboard_stats;
```
Provides real-time statistics for the admin dashboard.

## Functions

### get_user_trading_stats(user_uuid UUID)
Returns trading statistics for a specific user:
- Total trades
- Total volume
- Average trade size
- Win rate
- Total fees paid

```sql
SELECT * FROM get_user_trading_stats('22222222-2222-2222-2222-222222222222');
```

## Performance Indexes

The database includes optimized indexes for:
- User balances by user_id and token_symbol
- Orders by user_id and status
- Trades by pair and executed_at
- Price history by pair and timestamp
- Login history by user_id and created_at

## Triggers

Automatic `updated_at` triggers are set up for:
- user_balances
- user_security
- withdrawal_requests
- deposit_transactions
- api_keys

## Connection String

For the backend API:
```
postgresql://postgres:password@localhost:5432/dly_exchange
```

Update the connection string in your environment variables or configuration files.