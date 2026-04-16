-- Migration 005: On/Off Ramp System
-- Adds tables for fiat-to-crypto on-ramp and crypto-to-fiat off-ramp transactions

-- On-ramp transactions (fiat to crypto)
CREATE TABLE onramp_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    external_id VARCHAR(255) UNIQUE, -- Transak transaction ID
    provider VARCHAR(50) NOT NULL DEFAULT 'transak' CHECK (provider IN ('transak', 'moonpay', 'ramp')),

    -- Transaction details
    fiat_amount DECIMAL(20, 2) NOT NULL,
    fiat_currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    crypto_amount DECIMAL(30, 18) NOT NULL,
    crypto_currency VARCHAR(10) NOT NULL DEFAULT 'DLY',
    exchange_rate DECIMAL(20, 8) NOT NULL,

    -- Payment details
    payment_method VARCHAR(50) CHECK (payment_method IN ('credit_card', 'debit_card', 'bank_transfer', 'apple_pay', 'google_pay')),
    payment_provider VARCHAR(50),

    -- User information for compliance
    user_email VARCHAR(255),
    user_country VARCHAR(2),
    user_kyc_tier INTEGER NOT NULL DEFAULT 0,

    -- Status tracking
    status VARCHAR(50) NOT NULL DEFAULT 'created' CHECK (status IN (
        'created', 'pending', 'processing', 'awaiting_payment',
        'payment_received', 'crypto_sent', 'completed', 'failed',
        'cancelled', 'refunded', 'expired'
    )),

    -- Provider webhook data
    provider_status VARCHAR(100),
    provider_message TEXT,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,

    -- Metadata
    metadata JSONB DEFAULT '{}',

    -- Indexes
    INDEX idx_onramp_user_id (user_id),
    INDEX idx_onramp_status (status),
    INDEX idx_onramp_created_at (created_at),
    INDEX idx_onramp_external_id (external_id)
);

-- Off-ramp transactions (crypto to fiat)
CREATE TABLE offramp_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    external_id VARCHAR(255) UNIQUE, -- Transak transaction ID
    provider VARCHAR(50) NOT NULL DEFAULT 'transak' CHECK (provider IN ('transak', 'moonpay', 'ramp')),

    -- Transaction details
    crypto_amount DECIMAL(30, 18) NOT NULL,
    crypto_currency VARCHAR(10) NOT NULL DEFAULT 'DLY',
    fiat_amount DECIMAL(20, 2) NOT NULL,
    fiat_currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    exchange_rate DECIMAL(20, 8) NOT NULL,

    -- Payout details
    payout_method VARCHAR(50) CHECK (payout_method IN ('bank_transfer', 'credit_card', 'debit_card', 'paypal')),
    payout_account_details JSONB,

    -- User information for compliance
    user_email VARCHAR(255),
    user_country VARCHAR(2),
    user_kyc_tier INTEGER NOT NULL DEFAULT 0,

    -- Status tracking
    status VARCHAR(50) NOT NULL DEFAULT 'created' CHECK (status IN (
        'created', 'pending', 'processing', 'awaiting_crypto',
        'crypto_received', 'fiat_sent', 'completed', 'failed',
        'cancelled', 'refunded', 'expired'
    )),

    -- Provider webhook data
    provider_status VARCHAR(100),
    provider_message TEXT,

    -- Blockchain details
    crypto_tx_hash VARCHAR(255),
    crypto_from_address VARCHAR(42),
    crypto_to_address VARCHAR(42),

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,

    -- Metadata
    metadata JSONB DEFAULT '{}',

    -- Indexes
    INDEX idx_offramp_user_id (user_id),
    INDEX idx_offramp_status (status),
    INDEX idx_offramp_created_at (created_at),
    INDEX idx_offramp_external_id (external_id)
);

-- Supported fiat currencies
CREATE TABLE supported_fiat_currencies (
    code VARCHAR(3) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    symbol VARCHAR(10),
    country VARCHAR(100),
    min_amount DECIMAL(20, 2) DEFAULT 10.00,
    max_amount DECIMAL(20, 2) DEFAULT 10000.00,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Supported crypto currencies for on/off ramp
CREATE TABLE supported_crypto_currencies (
    code VARCHAR(10) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    symbol VARCHAR(10),
    network VARCHAR(50) NOT NULL,
    contract_address VARCHAR(42),
    decimals INTEGER NOT NULL DEFAULT 18,
    min_amount DECIMAL(30, 18) DEFAULT 0.01,
    max_amount DECIMAL(30, 18) DEFAULT 1000.00,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Provider configurations
CREATE TABLE ramp_providers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('onramp', 'offramp', 'both')),
    api_key VARCHAR(255),
    api_secret VARCHAR(255),
    webhook_secret VARCHAR(255),
    base_url VARCHAR(255) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    config JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Insert default supported fiat currencies
INSERT INTO supported_fiat_currencies (code, name, symbol, country, min_amount, max_amount) VALUES
('USD', 'US Dollar', '$', 'United States', 10.00, 10000.00),
('EUR', 'Euro', '€', 'European Union', 10.00, 10000.00),
('GBP', 'British Pound', '£', 'United Kingdom', 10.00, 10000.00),
('CAD', 'Canadian Dollar', 'C$', 'Canada', 10.00, 10000.00),
('AUD', 'Australian Dollar', 'A$', 'Australia', 10.00, 10000.00),
('JPY', 'Japanese Yen', '¥', 'Japan', 1000.00, 1000000.00),
('CHF', 'Swiss Franc', 'CHF', 'Switzerland', 10.00, 10000.00),
('CNY', 'Chinese Yuan', '¥', 'China', 100.00, 100000.00),
('PKR', 'Pakistani Rupee', '₨', 'Pakistan', 1000.00, 1000000.00),
('AED', 'UAE Dirham', 'د.إ', 'United Arab Emirates', 50.00, 50000.00);

-- Insert default supported crypto currencies
INSERT INTO supported_crypto_currencies (code, name, symbol, network, contract_address, decimals, min_amount, max_amount) VALUES
('DLY', 'Daily Token', 'DLY', 'Ethereum', NULL, 18, 10.00, 10000.00),
('ETH', 'Ethereum', 'ETH', 'Ethereum', NULL, 18, 0.01, 100.00),
('BTC', 'Bitcoin', 'BTC', 'Bitcoin', NULL, 8, 0.0001, 10.00),
('BNB', 'Binance Coin', 'BNB', 'Binance Smart Chain', NULL, 18, 0.01, 1000.00),
('USDC', 'USD Coin', 'USDC', 'Ethereum', '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', 6, 10.00, 10000.00),
('USDT', 'Tether', 'USDT', 'Ethereum', '0xdAC17F958D2ee523a2206206994597C13D831ec7', 6, 10.00, 10000.00);

-- Insert default provider configuration for Transak
INSERT INTO ramp_providers (name, type, api_key, api_secret, webhook_secret, base_url, config) VALUES
('Transak', 'both', NULL, NULL, NULL, 'https://api.transak.com', '{"supported_countries": ["US", "GB", "EU"], "min_amount": 10, "max_amount": 10000}');

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_onramp_updated_at BEFORE UPDATE ON onramp_transactions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_offramp_updated_at BEFORE UPDATE ON offramp_transactions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_fiat_currencies_updated_at BEFORE UPDATE ON supported_fiat_currencies FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_crypto_currencies_updated_at BEFORE UPDATE ON supported_crypto_currencies FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_ramp_providers_updated_at BEFORE UPDATE ON ramp_providers FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Add comments
COMMENT ON TABLE onramp_transactions IS 'Fiat-to-crypto on-ramp transactions';
COMMENT ON TABLE offramp_transactions IS 'Crypto-to-fiat off-ramp transactions';
COMMENT ON TABLE supported_fiat_currencies IS 'Supported fiat currencies for on/off ramp';
COMMENT ON TABLE supported_crypto_currencies IS 'Supported crypto currencies for on/off ramp';
COMMENT ON TABLE ramp_providers IS 'On/off ramp provider configurations';