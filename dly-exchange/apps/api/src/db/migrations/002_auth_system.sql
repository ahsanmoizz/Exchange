-- DLY Exchange Auth System Migration
-- Adds missing authentication and security tables

-- 1. Add password_reset_tokens table
CREATE TABLE password_reset_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Add email_verification_tokens table
CREATE TABLE email_verification_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    verified BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Add two_factor_backup_codes table
CREATE TABLE two_factor_backup_codes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code_hash VARCHAR(255) NOT NULL,
    used BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Add user_sessions table for session management
CREATE TABLE user_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_token VARCHAR(64) NOT NULL UNIQUE,
    ip_address INET,
    user_agent TEXT,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    last_activity TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Add wallet_signatures table for wallet-based registration
CREATE TABLE wallet_signatures (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    wallet_address VARCHAR(42) NOT NULL,
    signature TEXT NOT NULL,
    message TEXT NOT NULL,
    nonce VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Add security_events table for security auditing
CREATE TABLE security_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    event_type VARCHAR(50) NOT NULL CHECK (event_type IN (
        'login', 'logout', 'password_change', '2fa_enabled', '2fa_disabled',
        'wallet_linked', 'wallet_unlinked', 'email_verified', 'password_reset',
        'session_created', 'session_terminated', 'suspicious_activity'
    )),
    ip_address INET,
    user_agent TEXT,
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Add user_preferences table
CREATE TABLE user_preferences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE UNIQUE,
    email_notifications BOOLEAN NOT NULL DEFAULT true,
    push_notifications BOOLEAN NOT NULL DEFAULT true,
    two_factor_method VARCHAR(20) DEFAULT 'app' CHECK (two_factor_method IN ('app', 'sms', 'email')),
    language VARCHAR(10) DEFAULT 'en',
    theme VARCHAR(10) DEFAULT 'dark' CHECK (theme IN ('light', 'dark', 'system')),
    timezone VARCHAR(50) DEFAULT 'UTC',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Add missing columns to users table for auth
ALTER TABLE users
ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255),
ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin', 'moderator', 'arbitrator')),
ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;

-- 9. Add indexes for performance
CREATE INDEX idx_password_reset_tokens_token ON password_reset_tokens(token);
CREATE INDEX idx_password_reset_tokens_user_id ON password_reset_tokens(user_id);
CREATE INDEX idx_email_verification_tokens_token ON email_verification_tokens(token);
CREATE INDEX idx_email_verification_tokens_user_id ON email_verification_tokens(user_id);
CREATE INDEX idx_two_factor_backup_codes_user_id ON two_factor_backup_codes(user_id);
CREATE INDEX idx_user_sessions_session_token ON user_sessions(session_token);
CREATE INDEX idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX idx_user_sessions_expires_at ON user_sessions(expires_at);
CREATE INDEX idx_wallet_signatures_wallet_address ON wallet_signatures(wallet_address);
CREATE INDEX idx_wallet_signatures_user_id ON wallet_signatures(user_id);
CREATE INDEX idx_security_events_user_id_created_at ON security_events(user_id, created_at DESC);
CREATE INDEX idx_security_events_event_type_created_at ON security_events(event_type, created_at DESC);

-- 10. Add triggers for updated_at
CREATE TRIGGER update_user_preferences_updated_at BEFORE UPDATE ON user_preferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 11. Insert default user preferences for existing users
INSERT INTO user_preferences (user_id)
SELECT id FROM users
ON CONFLICT (user_id) DO NOTHING;

-- 12. Create function to generate secure nonce for wallet signing
CREATE OR REPLACE FUNCTION generate_wallet_nonce()
RETURNS VARCHAR(64) AS $$
DECLARE
    nonce VARCHAR(64);
BEGIN
    nonce := encode(gen_random_bytes(32), 'hex');
    RETURN nonce;
END;
$$ LANGUAGE plpgsql;

-- 13. Create function to validate wallet signature
CREATE OR REPLACE FUNCTION validate_wallet_signature(
    p_wallet_address VARCHAR(42),
    p_signature TEXT,
    p_message TEXT,
    p_nonce VARCHAR(64)
)
RETURNS BOOLEAN AS $$
BEGIN
    -- This function would typically call an external service or use a library
    -- For now, we'll just check if the nonce exists and hasn't been used recently
    RETURN EXISTS (
        SELECT 1 FROM wallet_signatures
        WHERE wallet_address = p_wallet_address
        AND nonce = p_nonce
        AND created_at > NOW() - INTERVAL '5 minutes'
    );
END;
$$ LANGUAGE plpgsql;

-- 14. Create view for user security overview
CREATE VIEW user_security_overview AS
SELECT
    u.id as user_id,
    u.email,
    u.wallet_address,
    u.email_verified,
    u.role,
    us.two_factor_enabled,
    us.last_login_at,
    us.failed_login_attempts,
    up.two_factor_method,
    COUNT(DISTINCT s.id) as active_sessions,
    COUNT(DISTINCT le.id) FILTER (WHERE le.success = false AND le.created_at > NOW() - INTERVAL '24 hours') as recent_failed_logins
FROM users u
LEFT JOIN user_security us ON u.id = us.user_id
LEFT JOIN user_preferences up ON u.id = up.user_id
LEFT JOIN user_sessions s ON u.id = s.user_id AND s.expires_at > NOW()
LEFT JOIN login_history le ON u.id = le.user_id
GROUP BY u.id, u.email, u.wallet_address, u.email_verified, u.role,
         us.two_factor_enabled, us.last_login_at, us.failed_login_attempts,
         up.two_factor_method;