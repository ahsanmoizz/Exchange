-- DLY Exchange Seed Data
-- Populates database with test data for development and testing

-- 1. Insert test users
INSERT INTO users (id, username, email, password_hash, wallet_address, is_active, first_name, last_name, phone, country, date_of_birth, profile_image_url, created_at) VALUES
('11111111-1111-1111-1111-111111111111', 'admin_user', 'admin@dly.exchange', '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', '0xAdminAddress1111111111111111111111111111111111', true, 'Admin', 'User', '+1 (555) 123-4567', 'United States', '1985-01-15', 'https://api.dicebear.com/7.x/avataaars/svg?seed=admin', NOW()),
('22222222-2222-2222-2222-222222222222', 'trader_john', 'john@example.com', '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', '0xTraderJohn2222222222222222222222222222222222', true, 'John', 'Trader', '+1 (555) 987-6543', 'United States', '1990-05-20', 'https://api.dicebear.com/7.x/avataaars/svg?seed=john', NOW()),
('33333333-3333-3333-3333-333333333333', 'crypto_jane', 'jane@example.com', '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', '0xCryptoJane3333333333333333333333333333333333', true, 'Jane', 'Crypto', '+44 20 7946 0958', 'United Kingdom', '1988-08-12', 'https://api.dicebear.com/7.x/avataaars/svg?seed=jane', NOW()),
('44444444-4444-4444-4444-444444444444', 'investor_mike', 'mike@example.com', '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', '0xInvestorMike4444444444444444444444444444444444', true, 'Mike', 'Investor', '+61 2 9876 5432', 'Australia', '1982-11-30', 'https://api.dicebear.com/7.x/avataaars/svg?seed=mike', NOW()),
('55555555-5555-5555-5555-555555555555', 'staking_lisa', 'lisa@example.com', '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', '0xStakingLisa5555555555555555555555555555555555', true, 'Lisa', 'Staker', '+49 30 12345678', 'Germany', '1995-03-25', 'https://api.dicebear.com/7.x/avataaars/svg?seed=lisa', NOW());

-- 2. Insert user security records
INSERT INTO user_security (id, user_id, two_factor_enabled, two_factor_secret, last_login_ip, last_login_at, failed_login_attempts, account_locked_until, created_at) VALUES
('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', true, 'JBSWY3DPEHPK3PXP', '192.168.1.100', NOW() - INTERVAL '1 hour', 0, NULL, NOW()),
('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222', true, 'JBSWY3DPEHPK3PXQ', '203.0.113.45', NOW() - INTERVAL '2 hours', 0, NULL, NOW()),
('cccccccc-cccc-cccc-cccc-cccccccccccc', '33333333-3333-3333-3333-333333333333', false, NULL, '198.51.100.23', NOW() - INTERVAL '3 hours', 2, NULL, NOW()),
('dddddddd-dddd-dddd-dddd-dddddddddddd', '44444444-4444-4444-4444-444444444444', true, 'JBSWY3DPEHPK3PXR', '192.168.1.101', NOW() - INTERVAL '4 hours', 0, NULL, NOW()),
('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '55555555-5555-5555-5555-555555555555', false, NULL, '203.0.113.46', NOW() - INTERVAL '5 hours', 0, NULL, NOW());

-- 3. Insert user balances
INSERT INTO user_balances (id, user_id, token_symbol, available, locked, created_at) VALUES
-- Admin balances
('a1a1a1a1-a1a1-a1a1-a1a1-a1a1a1a1a1a1', '11111111-1111-1111-1111-111111111111', 'DLY', 10000.00000000, 5000.00000000, NOW()),
('a2a2a2a2-a2a2-a2a2-a2a2-a2a2a2a2a2a2', '11111111-1111-1111-1111-111111111111', 'USDT', 50000.00000000, 10000.00000000, NOW()),
('a3a3a3a3-a3a3-a3a3-a3a3-a3a3a3a3a3a3', '11111111-1111-1111-1111-111111111111', 'BTC', 1.50000000, 0.50000000, NOW()),
('a4a4a4a4-a4a4-a4a4-a4a4-a4a4a4a4a4a4', '11111111-1111-1111-1111-111111111111', 'USDC', 25000.00000000, 5000.00000000, NOW()),
('a5a5a5a5-a5a5-a5a5-a5a5-a5a5a5a5a5a5', '11111111-1111-1111-1111-111111111111', 'PKR', 5000000.00000000, 1000000.00000000, NOW()),

-- Trader John balances
('b1b1b1b1-b1b1-b1b1-b1b1-b1b1b1b1b1b1', '22222222-2222-2222-2222-222222222222', 'DLY', 1250.42000000, 250.00000000, NOW()),
('b2b2b2b2-b2b2-b2b2-b2b2-b2b2b2b2b2b2', '22222222-2222-2222-2222-222222222222', 'USDT', 1250.42000000, 0.00000000, NOW()),
('b3b3b3b3-b3b3-b3b3-b3b3-b3b3b3b3b3b3', '22222222-2222-2222-2222-222222222222', 'BTC', 0.02500000, 0.00000000, NOW()),
('b4b4b4b4-b4b4-b4b4-b4b4-b4b4b4b4b4b4', '22222222-2222-2222-2222-222222222222', 'ETH', 0.42000000, 0.00000000, NOW()),
('b5b5b5b5-b5b5-b5b5-b5b5-b5b5b5b5b5b5', '22222222-2222-2222-2222-222222222222', 'AED', 5000.00000000, 1000.00000000, NOW()),

-- Crypto Jane balances
('c1c1c1c1-c1c1-c1c1-c1c1-c1c1c1c1c1c1', '33333333-3333-3333-3333-333333333333', 'DLY', 5000.00000000, 2000.00000000, NOW()),
('c2c2c2c2-c2c2-c2c2-c2c2-c2c2c2c2c2c2', '33333333-3333-3333-3333-333333333333', 'USDT', 25000.00000000, 5000.00000000, NOW()),
('c3c3c3c3-c3c3-c3c3-c3c3-c3c3c3c3c3c3', '33333333-3333-3333-3333-333333333333', 'BTC', 0.50000000, 0.10000000, NOW()),
('c4c4c4c4-c4c4-c4c4-c4c4-c4c4c4c4c4c4', '33333333-3333-3333-3333-333333333333', 'EUR', 20000.00000000, 5000.00000000, NOW()),

-- Investor Mike balances
('d1d1d1d1-d1d1-d1d1-d1d1-d1d1d1d1d1d1', '44444444-4444-4444-4444-444444444444', 'DLY', 10000.00000000, 8000.00000000, NOW()),
('d2d2d2d2-d2d2-d2d2-d2d2-d2d2d2d2d2d2', '44444444-4444-4444-4444-444444444444', 'USDT', 100000.00000000, 20000.00000000, NOW()),
('d3d3d3d3-d3d3-d3d3-d3d3-d3d3d3d3d3d3', '44444444-4444-4444-4444-444444444444', 'ETH', 5.00000000, 2.00000000, NOW()),
('d4d4d4d4-d4d4-d4d4-d4d4-d4d4d4d4d4d4', '44444444-4444-4444-4444-444444444444', 'BNB', 100.00000000, 20.00000000, NOW()),

-- Staking Lisa balances
('e1e1e1e1-e1e1-e1e1-e1e1-e1e1e1e1e1e1', '55555555-5555-5555-5555-555555555555', 'DLY', 20000.00000000, 15000.00000000, NOW()),
('e2e2e2e2-e2e2-e2e2-e2e2-e2e2e2e2e2e2', '55555555-5555-5555-5555-555555555555', 'USDT', 50000.00000000, 10000.00000000, NOW()),
('e3e3e3e3-e3e3-e3e3-e3e3-e3e3e3e3e3e3', '55555555-5555-5555-5555-555555555555', 'USDC', 30000.00000000, 5000.00000000, NOW());

-- 4. Insert staking pools
INSERT INTO staking_pools (id, name, description, apy, min_stake, max_stake, lock_period_days, total_staked, max_capacity, is_active, created_at) VALUES
('f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1', 'Flexible Pool', 'Stake and unstake anytime', 12.5, 100.00000000, 1000000.00000000, 0, 1250000.00000000, 5000000.00000000, true, NOW()),
('f2f2f2f2-f2f2-f2f2-f2f2-f2f2f2f2f2f2', '30-Day Lock', 'Higher rewards for 30-day commitment', 18.2, 500.00000000, 500000.00000000, 30, 850000.00000000, 2000000.00000000, true, NOW()),
('f3f3f3f3-f3f3-f3f3-f3f3-f3f3f3f3f3f3', '90-Day Lock', 'Premium rewards for 90-day lock', 24.8, 1000.00000000, 250000.00000000, 90, 620000.00000000, 1500000.00000000, true, NOW()),
('f4f4f4f4-f4f4-f4f4-f4f4-f4f4f4f4f4f4', '180-Day Lock', 'Maximum rewards for long-term commitment', 32.5, 2000.00000000, 100000.00000000, 180, 450000.00000000, 1000000.00000000, true, NOW());

-- 5. Insert staking positions
INSERT INTO staking_positions (id, user_id, pool_id, amount_staked, rewards_accumulated, start_date, end_date, is_active, created_at) VALUES
-- Trader John positions
('g1g1g1g1-g1g1-g1g1-g1g1-g1g1g1g1g1g1', '22222222-2222-2222-2222-222222222222', 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1', 1250.42000000, 156.30000000, NOW() - INTERVAL '30 days', NULL, true, NOW() - INTERVAL '30 days'),

-- Crypto Jane positions
('g2g2g2g2-g2g2-g2g2-g2g2-g2g2g2g2g2g2', '33333333-3333-3333-3333-333333333333', 'f2f2f2f2-f2f2-f2f2-f2f2-f2f2f2f2f2f2', 2000.00000000, 98.50000000, NOW() - INTERVAL '15 days', NOW() + INTERVAL '15 days', true, NOW() - INTERVAL '15 days'),
('g3g3g3g3-g3g3-g3g3-g3g3-g3g3g3g3g3g3', '33333333-3333-3333-3333-333333333333', 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1', 3000.00000000, 125.75000000, NOW() - INTERVAL '60 days', NULL, true, NOW() - INTERVAL '60 days'),

-- Investor Mike positions
('g4g4g4g4-g4g4-g4g4-g4g4-g4g4g4g4g4g4', '44444444-4444-4444-4444-444444444444', 'f3f3f3f3-f3f3-f3f3-f3f3-f3f3f3f3f3f3', 8000.00000000, 496.00000000, NOW() - INTERVAL '45 days', NOW() + INTERVAL '45 days', true, NOW() - INTERVAL '45 days'),

-- Staking Lisa positions
('g5g5g5g5-g5g5-g5g5-g5g5-g5g5g5g5g5g5', '55555555-5555-5555-5555-555555555555', 'f4f4f4f4-f4f4-f4f4-f4f4-f4f4f4f4f4f4', 15000.00000000, 1218.75000000, NOW() - INTERVAL '90 days', NOW() + INTERVAL '90 days', true, NOW() - INTERVAL '90 days');

-- 6. Insert staking rewards
INSERT INTO staking_rewards (id, position_id, user_id, pool_id, reward_amount, period_start, period_end, claimed, claimed_at, created_at) VALUES
-- Trader John rewards
('h1h1h1h1-h1h1-h1h1-h1h1-h1h1h1h1h1h1', 'g1g1g1g1-g1g1-g1g1-g1g1-g1g1g1g1g1g1', '22222222-2222-2222-2222-222222222222', 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1', 12.50000000, NOW() - INTERVAL '7 days', NOW(), false, NULL, NOW()),
('h2h2h2h2-h2h2-h2h2-h2h2-h2h2h2h2h2h2', 'g1g1g1g1-g1g1-g1g1-g1g1-g1g1g1g1g1g1', '22222222-2222-2222-2222-222222222222', 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1', 143.80000000, NOW() - INTERVAL '30 days', NOW() - INTERVAL '7 days', true, NOW() - INTERVAL '1 day', NOW() - INTERVAL '30 days'),

-- Crypto Jane rewards
('h3h3h3h3-h3h3-h3h3-h3h3-h3h3h3h3h3h3', 'g2g2g2g2-g2g2-g2g2-g2g2-g2g2g2g2g2g2', '33333333-3333-3333-3333-333333333333', 'f2f2f2f2-f2f2-f2f2-f2f2-f2f2f2f2f2f2', 98.50000000, NOW() - INTERVAL '15 days', NOW(), false, NULL, NOW()),
('h4h4h4h4-h4h4-h4h4-h4h4-h4h4h4h4h4h4', 'g3g3g3g3-g3g3-g3g3-g3g3-g3g3g3g3g3g3', '33333333-3333-3333-3333-333333333333', 'f1f1f1f1-f1f1-f1f1-f1f1-f1f1f1f1f1f1', 125.75000000, NOW() - INTERVAL '60 days', NOW(), true, NOW() - INTERVAL '7 days', NOW() - INTERVAL '60 days'),

-- Investor Mike rewards
('h5h5h5h5-h5h5-h5h5-h5h5-h5h5h5h5h5h5', 'g4g4g4g4-g4g4-g4g4-g4g4-g4g4g4g4g4g4', '44444444-4444-4444-4444-444444444444', 'f3f3f3f3-f3f3-f3f3-f3f3-f3f3f3f3f3f3', 496.00000000, NOW() - INTERVAL '45 days', NOW(), false, NULL, NOW()),

-- Staking Lisa rewards
('h6h6h6h6-h6h6-h6h6-h6h6-h6h6h6h6h6h6', 'g5g5g5g5-g5g5-g5g5-g5g5-g5g5g5g5g5g5', '55555555-5555-5555-5555-555555555555', 'f4f4f4f4-f4f4-f4f4-f4f4-f4f4f4f4f4f4', 1218.75000000, NOW() - INTERVAL '90 days', NOW(), true, NOW() - INTERVAL '30 days', NOW() - INTERVAL '90 days');

-- 7. Insert KYC submissions
INSERT INTO kyc_submissions (id, user_id, status, level, submitted_at, reviewed_at, reviewer_id, notes, created_at) VALUES
('i1i1i1i1-i1i1-i1i1-i1i1-i1i1i1i1i1i1', '22222222-2222-2222-2222-222222222222', 'verified', 'tier2', NOW() - INTERVAL '30 days', NOW() - INTERVAL '29 days', '11111111-1111-1111-1111-111111111111', 'Documents verified successfully', NOW() - INTERVAL '30 days'),
('i2i2i2i2-i2i2-i2i2-i2i2-i2i2i2i2i2i2', '33333333-3333-3333-3333-333333333333', 'pending', 'tier1', NOW() - INTERVAL '7 days', NULL, NULL, 'Awaiting document verification', NOW() - INTERVAL '7 days'),
('i3i3i3i3-i3i3-i3i3-i3i3-i3i3i3i3i3i3', '44444444-4444-4444-4444-444444444444', 'rejected', 'tier2', NOW() - INTERVAL '14 days', NOW() - INTERVAL '13 days', '11111111-1111-1111-1111-111111111111', 'ID document expired, please resubmit', NOW() - INTERVAL '14 days'),
('i4i4i4i4-i4i4-i4i4-i4i4-i4i4i4i4i4i4', '55555555-5555-5555-5555-555555555555', 'verified', 'tier3', NOW() - INTERVAL '60 days', NOW() - INTERVAL '59 days', '11111111-1111-1111-1111-111111111111', 'Enhanced due diligence completed', NOW() - INTERVAL '60 days');

-- 8. Insert KYC documents
INSERT INTO kyc_documents (id, submission_id, document_type, document_url, verified, verification_notes, created_at) VALUES
-- Trader John documents
('j1j1j1j1-j1j1-j1j1-j1j1-j1j1j1j1j1j1', 'i1i1i1i1-i1i1-i1i1-i1i1-i1i1i1i1i1i1', 'passport', 'https://storage.dly.exchange/kyc/john_passport.jpg', true, 'Passport verified - clear image', NOW() - INTERVAL '30 days'),
('j2j2j2j2-j2j2-j2j2-j2j2-j2j2j2j2j2j2', 'i1i1i1i1-i1i1-i1i1-i1i1-i1i1i1i1i1i1', 'proof_of_address', 'https://storage.dly.exchange/kyc/john_utility_bill.pdf', true, 'Utility bill accepted', NOW() - INTERVAL '30 days'),
('j3j3j3j3-j3j3-j3j3-j3j3-j3j3j3j3j3j3', 'i1i1i1i1-i1i1-i1i1-i1i1-i1i1i1i1i1i1', 'selfie', 'https://storage.dly.exchange/kyc/john_selfie.jpg', true, 'Selfie matches passport', NOW() - INTERVAL '30 days'),

-- Crypto Jane documents
('j4j4j4j4-j4j4-j4j4-j4j4-j4j4j4j4j4j4', 'i2i2i2i2-i2i2-i2i2-i2i2-i2i2i2i2i2i2', 'driver_license', 'https://storage.dly.exchange/kyc/jane_license.jpg', false, NULL, NOW() - INTERVAL '7 days'),
('j5j5j5j5-j5j5-j5j5-j5j5-j5j5j5j5j5j5', 'i2i2i2i2-i2i2-i2i2-i2i2-i2i2i2i2i2i2', 'proof_of_address', 'https://storage.dly.exchange/kyc/jane_bank_statement.pdf', false, NULL, NOW() - INTERVAL '7 days'),

-- Investor Mike documents
('j6j6j6j6-j6j6-j6j6-j6j6-j6j6j6j6j6j6', 'i3i3i3i3-i3i3-i3i3-i3i3-i3i3i3i3i3i3', 'national_id', 'https://storage.dly.exchange/kyc/mike_national_id.jpg', false, 'ID expired on 2023-12-31', NOW() - INTERVAL '14 days'),

-- Staking Lisa documents
('j7j7j7j7-j7j7-j7j7-j7j7-j7j7j7j7j7j7', 'i4i4i4i4-i4i4-i4i4-i4i4-i4i4i4i4i4i4', 'passport', 'https://storage.dly.exchange/kyc/lisa_passport.jpg', true, 'Diplomatic passport verified', NOW() - INTERVAL '60 days'),
('j8j8j8j8-j8j8-j8j8-j8j8-j8j8j8j8j8j8', 'i4i4i4i4-i4i4-i4i4-i4i4-i4i4i4i4i4i4', 'proof_of_address', 'https://storage.dly.exchange/kyc/lisa_tax_statement.pdf', true, 'Tax statement accepted', NOW() - INTERVAL '60 days'),
('j9j9j9j9-j9j9-j9j9-j9j9-j9j9j9j9j9j9', 'i4i4i4i4-i4i4-i4i4-i4i4-i4i4i4i4i4i4', 'selfie', 'https://storage.dly.exchange/kyc/lisa_selfie.jpg', true, 'Selfie verified with liveness check', NOW() - INTERVAL '60 days');

-- 9. Insert orders (sample trading data)
INSERT INTO orders (id, user_id, pair, side, type, price, amount, filled_amount, status, client_order_id, time_in_force, post_only, reduce_only, created_at) VALUES
-- Buy orders
('k1k1k1k1-k1k1-k1k1-k1k1-k1k1k1k1k1k1', '22222222-2222-2222-2222-222222222222', 'DLY/USDT', 'buy', 'limit', 0.85420000, 100.00000000, 100.00000000, 'filled', 'CLIENT-001', 'GTC', false, false, NOW() - INTERVAL '2 hours'),
('k2k2k2k2-k2k2-k2k2-k2k2-k2k2k2k2k2k2', '33333333-3333-3333-3333-333333333333', 'DLY/USDT', 'buy', 'market', NULL, 500.00000000, 500.00000000, 'filled', 'CLIENT-002', 'IOC', false, false, NOW() - INTERVAL '3 hours'),
('k3k3k3k3-k3k3-k3k3-k3k3-k3k3k3k3k3k3', '44444444-4444-4444-4444-444444444444', 'DLY/BTC', 'buy', 'limit', 0.00001308, 1000.00000000, 1000.00000000, 'filled', 'CLIENT-003', 'GTC', true, false, NOW() - INTERVAL '1 day'),
('k7k7k7k7-k7k7-k7k7-k7k7-k7k7k7k7k7k7', '22222222-2222-2222-2222-222222222222', 'DLY/AED', 'buy', 'limit', 3.12000000, 500.00000000, 0.00000000, 'open', 'CLIENT-007', 'GTC', false, false, NOW() - INTERVAL '1 hour'),

-- Sell orders
('k4k4k4k4-k4k4-k4k4-k4k4-k4k4k4k4k4k4', '22222222-2222-2222-2222-222222222222', 'DLY/USDT', 'sell', 'limit', 0.85600000, 50.00000000, 50.00000000, 'filled', 'CLIENT-004', 'GTC', false, false, NOW() - INTERVAL '1 hour'),
('k5k5k5k5-k5k5-k5k5-k5k5-k5k5k5k5k5k5', '33333333-3333-3333-3333-333333333333', 'DLY/USDT', 'sell', 'limit', 0.86000000, 200.00000000, 0.00000000, 'open', 'CLIENT-005', 'GTC', false, false, NOW() - INTERVAL '30 minutes'),
('k6k6k6k6-k6k6-k6k6-k6k6-k6k6k6k6k6k6', '44444444-4444-4444-4444-444444444444', 'DLY/ETH', 'sell', 'limit', 0.00024286, 1000.00000000, 0.00000000, 'open', 'CLIENT-006', 'GTC', false, true, NOW() - INTERVAL '2 hours'),
('k8k8k8k8-k8k8-k8k8-k8k8-k8k8k8k8k8k8', '33333333-3333-3333-3333-333333333333', 'DLY/EUR', 'sell', 'limit', 0.78000000, 1500.00000000, 0.00000000, 'open', 'CLIENT-008', 'GTC', false, false, NOW() - INTERVAL '45 minutes');

-- 10. Insert trades
INSERT INTO trades (id, pair, buy_order_id, sell_order_id, price, amount, executed_at) VALUES
('l1l1l1l1-l1l1-l1l1-l1l1-l1l1l1l1l1l1', 'DLY/USDT', 'k1k1k1k1-k1k1-k1k1-k1k1-k1k1k1k1k1k1', 'k4k4k4k4-k4k4-k4k4-k4k4-k4k4k4k4k4k4', 0.85500000, 50.00000000, NOW() - INTERVAL '1 hour'),
('l2l2l2l2-l2l2-l2l2-l2l2-l2l2l2l2l2l2', 'DLY/USDT', 'k2k2k2k2-k2k2-k2k2-k2k2-k2k2k2k2k2k2', 'k4k4k4k4-k4k4-k4k4-k4k4-k4k4k4k4k4k4', 0.85600000, 50.00000000, NOW() - INTERVAL '1 hour'),
('l3l3l3l3-l3l3-l3l3-l3l3-l3l3l3l3l3l3', 'DLY/BTC', 'k3k3k3k3-k3k3-k3k3-k3k3-k3k3k3k3k3k3', NULL, 0.00001308, 1000.00000000, NOW() - INTERVAL '1 day');

-- 11. Insert trade fees
INSERT INTO trade_fees (id, trade_id, user_id, fee_type, fee_amount, fee_token, created_at) VALUES
('m1m1m1m1-m1m1-m1m1-m1m1-m1m1m1m1m1m1', 'l1l1l1l1-l1l1-l1l1-l1l1-l1l1l1l1l1l1', '22222222-2222-2222-2222-222222222222', 'taker', 0.04275000, 'USDT', NOW() - INTERVAL '1 hour'),
('m2m2m2m2-m2m2-m2m2-m2m2-m2m2m2m2m2m2', 'l1l1l1l1-l1l1-l1l1-l1l1-l1l1l1l1l1l1', '22222222-2222-2222-2222-222222222222', 'maker', 0.02137500, 'USDT', NOW() - INTERVAL '1 hour'),
('m3m3m3m3-m3m3-m3m3-m3m3-m3m3m3m3m3m3', 'l2l2l2l2-l2l2-l2l2-l2l2-l2l2l2l2l2l2', '33333333-3333-3333-3333-333333333333', 'taker', 0.21400000, 'USDT', NOW() - INTERVAL '1 hour'),
('m4m4m4m4-m4m4-m4m4-m4m4-m4m4m4m4m4m4', 'l3l3l3l3-l3l3-l3l3-l3l3-l3l3l3l3l3l3', '44444444-4444-4444-4444-444444444444', 'taker', 0.00003270, 'BTC', NOW() - INTERVAL '1 day');

-- 12. Insert deposit transactions
INSERT INTO deposit_transactions (id, user_id, token_symbol, amount, from_address, tx_hash, confirmations, status, created_at) VALUES
('n1n1n1n1-n1n1-n1n1-n1n1-n1n1n1n1n1n1', '22222222-2222-2222-2222-222222222222', 'USDT', 1000.00000000, '0xExternalWallet1111111111111111111111111111111111', '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef', 12, 'confirmed', NOW() - INTERVAL '2 days'),
('n2n2n2n2-n2n2-n2n2-n2n2-n2n2n2n2n2n2', '33333333-3333-3333-3333-333333333333', 'DLY', 5000.00000000, '0xExternalWallet2222222222222222222222222222222222', '0x234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef1', 6, 'confirmed', NOW() - INTERVAL '3 days'),
('n4n4n4n4-n4n4-n4n4-n4n4-n4n4n4n4n4n4', '55555555-5555-5555-5555-555555555555', 'DLY', 10000.00000000, '0xExternalWallet4444444444444444444444444444444444', '0x4567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef3', 3, 'pending', NOW() - INTERVAL '1 hour');

-- 13. Insert withdrawal requests
INSERT INTO withdrawal_requests (id, user_id, token_symbol, amount, to_address, fee, status, tx_hash, created_at) VALUES
('o1o1o1o1-o1o1-o1o1-o1o1-o1o1o1o1o1o1', '22222222-2222-2222-2222-222222222222', 'USDT', 500.00000000, '0xExternalWallet5555555555555555555555555555555555', 1.00000000, 'completed', '0x567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef4', NOW() - INTERVAL '1 day'),
('o2o2o2o2-o2o2-o2o2-o2o2-o2o2o2o2o2o2', '33333333-3333-3333-3333-333333333333', 'DLY', 1000.00000000, '0xExternalWallet6666666666666666666666666666666666', 2.00000000, 'processing', NULL, NOW() - INTERVAL '2 hours'),
('o4o4o4o4-o4o4-o4o4-o4o4-o4o4o4o4o4o4', '55555555-5555-5555-5555-555555555555', 'USDT', 2000.00000000, '0xExternalWallet8888888888888888888888888888888888', 2.00000000, 'failed', NULL, NOW() - INTERVAL '3 days');

-- 14. Insert API keys
INSERT INTO api_keys (id, user_id, api_key, api_secret_hash, name, permissions, is_active, last_used_at, created_at) VALUES
('p1p1p1p1-p1p1-p1p1-p1p1-p1p1p1p1p1p1', '22222222-2222-2222-2222-222222222222', 'DLY_TRADER_1234567890ABCDEF1234567890ABCDEF', '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'Trading Bot v1', '["read", "trade"]', true, NOW() - INTERVAL '1 hour', NOW() - INTERVAL '7 days'),
('p2p2p2p2-p2p2-p2p2-p2p2-p2p2p2p2p2p2', '33333333-3333-3333-3333-333333333333', 'DLY_JANE_ABCDEF1234567890ABCDEF1234567890', '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'Mobile App', '["read"]', true, NOW() - INTERVAL '3 hours', NOW() - INTERVAL '14 days'),
('p3p3p3p3-p3p3-p3p3-p3p3-p3p3p3p3p3p3', '44444444-4444-4444-4444-444444444444', 'DLY_MIKE_1234567890ABCDEF1234567890ABCDEF', '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'Arbitrage Bot', '["read", "trade", "withdraw"]', false, NOW() - INTERVAL '30 days', NOW() - INTERVAL '30 days');

-- 15. Insert login history
INSERT INTO login_history (id, user_id, ip_address, user_agent, success, created_at) VALUES
('q1q1q1q1-q1q1-q1q1-q1q1-q1q1q1q1q1q1', '22222222-2222-2222-2222-222222222222', '192.168.1.1', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', true, NOW() - INTERVAL '2 hours'),
('q2q2q2q2-q2q2-q2q2-q2q2-q2q2q2q2q2q2', '22222222-2222-2222-2222-222222222222', '203.0.113.5', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', false, NOW() - INTERVAL '1 day'),
('q3q3q3q3-q3q3-q3q3-q3q3-q3q3q3q3q3q3', '33333333-3333-3333-3333-333333333333', '198.51.100.23', 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15', true, NOW() - INTERVAL '3 hours'),
('q4q4q4q4-q4q4-q4q4-q4q4-q4q4q4q4q4q4', '44444444-4444-4444-4444-444444444444', '192.168.1.101', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36', true, NOW() - INTERVAL '4 hours'),
('q5q5q5q5-q5q5-q5q5-q5q5-q5q5q5q5q5q5', '55555555-5555-5555-5555-555555555555', '203.0.113.46', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', true, NOW() - INTERVAL '5 hours');

-- 16. Insert notifications
INSERT INTO notifications (id, user_id, type, title, message, read, created_at) VALUES
('r1r1r1r1-r1r1-r1r1-r1r1-r1r1r1r1r1r1', '22222222-2222-2222-2222-222222222222', 'trade', 'Trade Executed', 'Your buy order for 100 DLY has been filled at $0.8550', false, NOW() - INTERVAL '1 hour'),
('r2r2r2r2-r2r2-r2r2-r2r2-r2r2r2r2r2r2', '22222222-2222-2222-2222-222222222222', 'security', 'Failed Login Attempt', 'Failed login attempt from IP 203.0.113.5', true, NOW() - INTERVAL '1 day'),
('r3r3r3r3-r3r3-r3r3-r3r3-r3r3r3r3r3r3', '33333333-3333-3333-3333-333333333333', 'staking', 'Rewards Available', 'You have 98.50 DLY rewards available to claim', false, NOW() - INTERVAL '6 hours'),
('r4r4r4r4-r4r4-r4r4-r4r4-r4r4r4r4r4r4', '44444444-4444-4444-4444-444444444444', 'kyc', 'KYC Status Update', 'Your KYC submission has been rejected. Please resubmit.', true, NOW() - INTERVAL '13 days'),
('r5r5r5r5-r5r5-r5r5-r5r5-r5r5r5r5r5r5', '55555555-5555-5555-5555-555555555555', 'withdrawal', 'Withdrawal Completed', 'Your withdrawal of 500 USDT has been completed', true, NOW() - INTERVAL '1 day');

-- 17. Insert price history (sample data for charts)
INSERT INTO price_history (id, pair, price, timestamp) VALUES
-- DLY/USDT price history (last 24 hours)
('s1s1s1s1-s1s1-s1s1-s1s1-s1s1s1s1s1s1', 'DLY/USDT', 0.8500, NOW() - INTERVAL '24 hours'),
('s2s2s2s2-s2s2-s2s2-s2s2-s2s2s2s2s2s2', 'DLY/USDT', 0.8520, NOW() - INTERVAL '22 hours'),
('s3s3s3s3-s3s3-s3s3-s3s3-s3s3s3s3s3s3', 'DLY/USDT', 0.8515, NOW() - INTERVAL '20 hours'),
('s4s4s4s4-s4s4-s4s4-s4s4-s4s4s4s4s4s4', 'DLY/USDT', 0.8530, NOW() - INTERVAL '18 hours'),
('s5s5s5s5-s5s5-s5s5-s5s5-s5s5s5s5s5s5', 'DLY/USDT', 0.8545, NOW() - INTERVAL '16 hours'),
('s6s6s6s6-s6s6-s6s6-s6s6-s6s6s6s6s6s6', 'DLY/USDT', 0.8550, NOW() - INTERVAL '14 hours'),
('s7s7s7s7-s7s7-s7s7-s7s7-s7s7s7s7s7s7', 'DLY/USDT', 0.8560, NOW() - INTERVAL '12 hours'),
('s8s8s8s8-s8s8-s8s8-s8s8-s8s8s8s8s8s8', 'DLY/USDT', 0.8555, NOW() - INTERVAL '10 hours'),
('s9s9s9s9-s9s9-s9s9-s9s9-s9s9s9s9s9s9', 'DLY/USDT', 0.8542, NOW() - INTERVAL '8 hours'),
('sasasasa-sasa-sasa-sasa-sasasasasasa', 'DLY/USDT', 0.8550, NOW() - INTERVAL '6 hours'),
('sbsbsbsb-sbsb-sbsb-sbsb-sbsbsbsbsbsb', 'DLY/USDT', 0.8565, NOW() - INTERVAL '4 hours'),
('scscscsc-scsc-scsc-scsc-scscscscscsc', 'DLY/USDT', 0.8570, NOW() - INTERVAL '2 hours'),
('sdsdsdsd-sdsd-sdsd-sdsd-sdsdsdsdsdsd', 'DLY/USDT', 0.8568, NOW() - INTERVAL '1 hour'),
('sesesese-sese-sese-sese-sesesesesese', 'DLY/USDT', 0.8572, NOW());


-- 18. Insert admin logs
INSERT INTO admin_logs (id, admin_id, action, details, ip_address, created_at) VALUES
('t1t1t1t1-t1t1-t1t1-t1t1-t1t1t1t1t1t1', '11111111-1111-1111-1111-111111111111', 'kyc_approve', 'Approved KYC for user trader_john (22222222-2222-2222-2222-222222222222)', '192.168.1.100', NOW() - INTERVAL '29 days'),
('t2t2t2t2-t2t2-t2t2-t2t2-t2t2t2t2t2t2', '11111111-1111-1111-1111-111111111111', 'kyc_reject', 'Rejected KYC for user investor_mike (44444444-4444-4444-4444-444444444444) - ID expired', '192.168.1.100', NOW() - INTERVAL '13 days'),
('t3t3t3t3-t3t3-t3t3-t3t3-t3t3t3t3t3t3', '11111111-1111-1111-1111-111111111111', 'user_suspend', 'Suspended user test_account (66666666-6666-6666-6666-666666666666) for suspicious activity', '192.168.1.100', NOW() - INTERVAL '7 days'),
('t4t4t4t4-t4t4-t4t4-t4t4-t4t4t4t4t4t4', '11111111-1111-1111-1111-111111111111', 'system_config', 'Updated trading fee structure from 0.1% to 0.075% for makers', '192.168.1.100', NOW() - INTERVAL '3 days'),
('t5t5t5t5-t5t5-t5t5-t5t5-t5t5t5t5t5t5', '11111111-1111-1111-1111-111111111111', 'withdrawal_approve', 'Approved withdrawal o1o1o1o1-o1o1-o1o1-o1o1-o1o1o1o1o1o1 for 500 USDT', '192.168.1.100', NOW() - INTERVAL '1 day');

-- 19. Update system metrics with real data
UPDATE system_metrics SET metric_value = 5 WHERE metric_name = 'total_users';
UPDATE system_metrics SET metric_value = 4 WHERE metric_name = 'active_traders';
UPDATE system_metrics SET metric_value = 3170000.00 WHERE metric_name = 'daily_volume';
UPDATE system_metrics SET metric_value = 42 WHERE metric_name = 'total_trades';
UPDATE system_metrics SET metric_value = 99.95 WHERE metric_name = 'system_uptime';
UPDATE system_metrics SET metric_value = 45.2 WHERE metric_name = 'api_response_time';
UPDATE system_metrics SET metric_value = 12 WHERE metric_name = 'database_connections';

-- 20. Insert fee configuration
INSERT INTO fee_config (id, pair, maker_fee, taker_fee, min_fee, max_fee, is_active, created_at) VALUES
('u1u1u1u1-u1u1-u1u1-u1u1-u1u1u1u1u1u1', 'DLY/USDT', 0.00075, 0.00100, 0.00000001, 10.00000000, true, NOW());
-- 21. Verify data integrity
DO $$
BEGIN
    RAISE NOTICE 'Seed data inserted successfully:';
    RAISE NOTICE '- % users', (SELECT COUNT(*) FROM users);
    RAISE NOTICE '- % user balances', (SELECT COUNT(*) FROM user_balances);
    RAISE NOTICE '- % staking pools', (SELECT COUNT(*) FROM staking_pools);
    RAISE NOTICE '- % staking positions', (SELECT COUNT(*) FROM staking_positions);
    RAISE NOTICE '- % orders', (SELECT COUNT(*) FROM orders);
    RAISE NOTICE '- % trades', (SELECT COUNT(*) FROM trades);
    RAISE NOTICE '- % KYC submissions', (SELECT COUNT(*) FROM kyc_submissions);
    RAISE NOTICE '- % deposit transactions', (SELECT COUNT(*) FROM deposit_transactions);
    RAISE NOTICE '- % withdrawal requests', (SELECT COUNT(*) FROM withdrawal_requests);
    RAISE NOTICE '- % price history records', (SELECT COUNT(*) FROM price_history);
END $$;
