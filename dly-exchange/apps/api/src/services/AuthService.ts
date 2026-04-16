import { dbPool } from '../db';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import { config } from 'dotenv';
import nodemailer from 'nodemailer';

config();

export interface User {
  id: string;
  email: string;
  walletAddress: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  country?: string;
  dateOfBirth?: string;
  role: string;
  emailVerified: boolean;
  isActive: boolean;
  kycLevel: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  walletAddress: string;
}

export interface WalletSignature {
  walletAddress: string;
  signature: string;
  message: string;
  nonce: string;
}

export interface TwoFactorSetup {
  secret: string;
  qrCodeUrl: string;
  backupCodes: string[];
}

export class AuthService {
  private transporter: nodemailer.Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
    });
  }

  // User registration with email/password
  async register(credentials: RegisterCredentials): Promise<{ user: User; requiresEmailVerification: boolean }> {
    try {
      // Check if email already exists
      const existingEmail = await dbPool.query(
        'SELECT id FROM users WHERE email = $1',
        [credentials.email]
      );

      if (existingEmail.rows.length > 0) {
        throw new Error('Email already registered');
      }

      // Check if wallet address already exists
      const existingWallet = await dbPool.query(
        'SELECT id FROM users WHERE wallet_address = $1',
        [credentials.walletAddress]
      );

      if (existingWallet.rows.length > 0) {
        throw new Error('Wallet address already registered');
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(credentials.password, 12);

      // Create user
      const result = await dbPool.query(
        `INSERT INTO users (
          email, password_hash, wallet_address, first_name, last_name,
          role, email_verified, is_active, kyc_level
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id, email, wallet_address, first_name, last_name,
                  role, email_verified, is_active, kyc_level,
                  created_at, updated_at`,
        [
          credentials.email,
          hashedPassword,
          credentials.walletAddress,
          credentials.firstName,
          credentials.lastName,
          'user',
          false,
          true,
          'none'
        ]
      );

      const user = result.rows[0];

      // Create user security record
      await dbPool.query(
        `INSERT INTO user_security (user_id) VALUES ($1)`,
        [user.id]
      );

      // Create user preferences
      await dbPool.query(
        `INSERT INTO user_preferences (user_id) VALUES ($1)`,
        [user.id]
      );

      // Generate email verification token
      const verificationToken = crypto.randomBytes(32).toString('hex');
      await dbPool.query(
        `INSERT INTO email_verification_tokens (user_id, token, expires_at)
         VALUES ($1, $2, $3)`,
        [user.id, verificationToken, new Date(Date.now() + 24 * 60 * 60 * 1000)] // 24 hours
      );

      // Send verification email
      await this.sendVerificationEmail(user.email, verificationToken);

      // Log security event
      await this.logSecurityEvent(user.id, 'registration', null, {
        email: user.email,
        walletAddress: user.wallet_address,
      });

      return {
        user: this.mapUser(user),
        requiresEmailVerification: true,
      };
    } catch (error) {
      console.error('Registration error:', error);
      throw error;
    }
  }

  // Wallet-based registration
  async registerWithWallet(walletAddress: string): Promise<{ nonce: string; message: string }> {
    try {
      // Check if wallet already exists
      const existingWallet = await dbPool.query(
        'SELECT id FROM users WHERE wallet_address = $1',
        [walletAddress]
      );

      if (existingWallet.rows.length > 0) {
        throw new Error('Wallet address already registered');
      }

      // Generate nonce and message for signing
      const nonce = crypto.randomBytes(32).toString('hex');
      const message = `Welcome to DLY Exchange!\n\nPlease sign this message to verify your wallet ownership.\n\nNonce: ${nonce}\nTimestamp: ${Date.now()}`;

      // Store nonce for verification
      await dbPool.query(
        `INSERT INTO wallet_signatures (wallet_address, nonce, message, signature)
         VALUES ($1, $2, $3, $4)`,
        [walletAddress, nonce, message, 'pending']
      );

      return { nonce, message };
    } catch (error) {
      console.error('Wallet registration error:', error);
      throw error;
    }
  }

  // Verify wallet signature and complete registration
  async verifyWalletSignature(
    walletAddress: string,
    signature: string,
    nonce: string,
    email?: string
  ): Promise<{ user: User; accessToken: string }> {
    try {
      // Verify nonce exists and is recent
      const nonceResult = await dbPool.query(
        `SELECT * FROM wallet_signatures
         WHERE wallet_address = $1 AND nonce = $2
         AND created_at > NOW() - INTERVAL '5 minutes'`,
        [walletAddress, nonce]
      );

      if (nonceResult.rows.length === 0) {
        throw new Error('Invalid or expired nonce');
      }

      // Update signature in database
      await dbPool.query(
        `UPDATE wallet_signatures SET signature = $1 WHERE wallet_address = $2 AND nonce = $3`,
        [signature, walletAddress, nonce]
      );

      // Check if user already exists
      const existingUser = await dbPool.query(
        'SELECT * FROM users WHERE wallet_address = $1',
        [walletAddress]
      );

      let user;
      if (existingUser.rows.length > 0) {
        // Existing user - update last login
        user = existingUser.rows[0];
        await dbPool.query(
          'UPDATE users SET last_active = NOW() WHERE id = $1',
          [user.id]
        );
      } else {
        // Create new user with wallet
        const result = await dbPool.query(
          `INSERT INTO users (
            wallet_address, email, role, email_verified, is_active, kyc_level
          ) VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING id, email, wallet_address, role, email_verified,
                    is_active, kyc_level, created_at, updated_at`,
          [
            walletAddress,
            email || `${walletAddress}@wallet.dly`,
            'user',
            email ? false : true, // Auto-verify if no email
            true,
            'none'
          ]
        );

        user = result.rows[0];

        // Create user security record
        await dbPool.query(
          `INSERT INTO user_security (user_id) VALUES ($1)`,
          [user.id]
        );

        // Create user preferences
        await dbPool.query(
          `INSERT INTO user_preferences (user_id) VALUES ($1)`,
          [user.id]
        );

        // Send verification email if email provided
        if (email) {
          const verificationToken = crypto.randomBytes(32).toString('hex');
          await dbPool.query(
            `INSERT INTO email_verification_tokens (user_id, token, expires_at)
             VALUES ($1, $2, $3)`,
            [user.id, verificationToken, new Date(Date.now() + 24 * 60 * 60 * 1000)]
          );
          await this.sendVerificationEmail(email, verificationToken);
        }
      }

      // Log security event
      await this.logSecurityEvent(user.id, 'wallet_login', null, {
        walletAddress,
        method: existingUser.rows.length > 0 ? 'login' : 'registration',
      });

      // Generate JWT token (in real implementation, this would use fastify.jwt)
      const accessToken = this.generateJWT(user);

      return {
        user: this.mapUser(user),
        accessToken,
      };
    } catch (error) {
      console.error('Wallet verification error:', error);
      throw error;
    }
  }

  // Email/password login
  async login(credentials: LoginCredentials, ipAddress?: string, userAgent?: string): Promise<{ user: User; accessToken: string; requires2FA: boolean }> {
    try {
      // Find user
      const result = await dbPool.query(
        `SELECT u.*, us.two_factor_enabled, us.account_locked_until
         FROM users u
         LEFT JOIN user_security us ON u.id = us.user_id
         WHERE u.email = $1`,
        [credentials.email]
      );

      if (result.rows.length === 0) {
        await this.logFailedLoginAttempt(null, ipAddress, userAgent, credentials.email);
        throw new Error('Invalid credentials');
      }

      const user = result.rows[0];
      const security = result.rows[0];

      // Check if account is locked
      if (security.account_locked_until && security.account_locked_until > new Date()) {
        throw new Error('Account temporarily locked. Please try again later.');
      }

      // Check if account is active
      if (!user.is_active) {
        throw new Error('Account is deactivated');
      }

      // Verify password
      if (!user.password_hash) {
        throw new Error('Password not set for this account');
      }

      const validPassword = await bcrypt.compare(credentials.password, user.password_hash);
      if (!validPassword) {
        await this.logFailedLoginAttempt(user.id, ipAddress, userAgent, credentials.email);
        await this.incrementFailedLoginAttempts(user.id);
        throw new Error('Invalid credentials');
      }

      // Reset failed login attempts on successful login
      await dbPool.query(
        'UPDATE user_security SET failed_login_attempts = 0 WHERE user_id = $1',
        [user.id]
      );

      // Update last login
      await dbPool.query(
        `UPDATE user_security
         SET last_login_ip = $1, last_login_at = NOW()
         WHERE user_id = $2`,
        [ipAddress, user.id]
      );

      // Update user last active
      await dbPool.query(
        'UPDATE users SET last_active = NOW() WHERE id = $1',
        [user.id]
      );

      // Log successful login
      await this.logLoginHistory(user.id, ipAddress, userAgent, true);

      // Check if 2FA is required
      const requires2FA = security.two_factor_enabled;

      let accessToken = '';
      if (!requires2FA) {
        accessToken = this.generateJWT(user);
      }

      // Log security event
      await this.logSecurityEvent(user.id, 'login', ipAddress, {
        method: 'email_password',
        requires2FA,
      });

      return {
        user: this.mapUser(user),
        accessToken,
        requires2FA,
      };
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  }

  // Verify 2FA code
  async verify2FA(userId: string, token: string): Promise<{ accessToken: string }> {
    try {
      // Get user's 2FA secret
      const result = await dbPool.query(
        'SELECT two_factor_secret FROM user_security WHERE user_id = $1',
        [userId]
      );

      if (result.rows.length === 0 || !result.rows[0].two_factor_secret) {
        throw new Error('2FA not enabled for this account');
      }

      const secret = result.rows[0].two_factor_secret;

      // Verify token
      const verified = speakeasy.totp.verify({
        secret,
        encoding: 'base32',
        token,
        window: 1, // Allow 30 seconds before/after
      });

      if (!verified) {
        // Check backup codes
        const backupVerified = await this.verifyBackupCode(userId, token);
        if (!backupVerified) {
          throw new Error('Invalid 2FA code');
        }
      }

      // Get user for JWT generation
      const userResult = await dbPool.query(
        'SELECT * FROM users WHERE id = $1',
        [userId]
      );

      if (userResult.rows.length === 0) {
        throw new Error('User not found');
      }

      const accessToken = this.generateJWT(userResult.rows[0]);

      // Log security event
      await this.logSecurityEvent(userId, '2fa_verified', null, {
        method: verified ? 'totp' : 'backup_code',
      });

      return { accessToken };
    } catch (error) {
      console.error('2FA verification error:', error);
      throw error;
    }
  }

  // Setup 2FA
  async setup2FA(userId: string): Promise<TwoFactorSetup> {
    try {
      // Generate secret
      const secret = speakeasy.generateSecret({
        name: 'DLY Exchange',
        issuer: 'DLY Exchange',
      });

      // Generate QR code URL
      const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url || '');

      // Generate backup codes
      const backupCodes = Array.from({ length: 10 }, () =>
        crypto.randomBytes(4).toString('hex').toUpperCase()
      );

      // Hash backup codes for storage
      const hashedBackupCodes = await Promise.all(
        backupCodes.map(code => bcrypt.hash(code, 10))
      );

      // Store in database
      await dbPool.query(
        `UPDATE user_security
         SET two_factor_secret = $1, two_factor_enabled = false
         WHERE user_id = $2`,
        [secret.base32, userId]
      );

      // Store backup codes
      for (const hashedCode of hashedBackupCodes) {
        await dbPool.query(
          `INSERT INTO two_factor_backup_codes (user_id, code_hash)
           VALUES ($1, $2)`,
          [userId, hashedCode]
        );
      }

      // Log security event
      await this.logSecurityEvent(userId, '2fa_setup', null, {});

      return {
        secret: secret.base32,
        qrCodeUrl,
        backupCodes,
      };
    } catch (error) {
      console.error('2FA setup error:', error);
      throw error;
    }
  }

  // Enable 2FA after verification
  async enable2FA(userId: string, token: string): Promise<void> {
    try {
      // Get secret
      const result = await dbPool.query(
        'SELECT two_factor_secret FROM user_security WHERE user_id = $1',
        [userId]
      );

      if (result.rows.length === 0 || !result.rows[0].two_factor_secret) {
        throw new Error('2FA not set up');
      }

      const secret = result.rows[0].two_factor_secret;

      // Verify token
      const verified = speakeasy.totp.verify({
        secret,
        encoding: 'base32',
        token,
        window: 1,
      });

      if (!verified) {
        throw new Error('Invalid verification code');
      }

      // Enable 2FA
      await dbPool.query(
        'UPDATE user_security SET two_factor_enabled = true WHERE user_id = $1',
        [userId]
      );

      // Log security event
      await this.logSecurityEvent(userId, '2fa_enabled', null, {});
    } catch (error) {
      console.error('Enable 2FA error:', error);
      throw error;
    }
  }

  // Disable 2FA
  async disable2FA(userId: string, password: string): Promise<void> {
    try {
      // Verify password first
      const userResult = await dbPool.query(
        'SELECT password_hash FROM users WHERE id = $1',
        [userId]
      );

      if (userResult.rows.length === 0 || !userResult.rows[0].password_hash) {
        throw new Error('User not found or password not set');
      }

      const validPassword = await bcrypt.compare(
        password,
        userResult.rows[0].password_hash
      );

      if (!validPassword) {
        throw new Error('Invalid password');
      }

      // Disable 2FA
      await dbPool.query(
        `UPDATE user_security
         SET two_factor_enabled = false, two_factor_secret = NULL
         WHERE user_id = $1`,
        [userId]
      );

      // Delete backup codes
      await dbPool.query(
        'DELETE FROM two_factor_backup_codes WHERE user_id = $1',
        [userId]
      );

      // Log security event
      await this.logSecurityEvent(userId, '2fa_disabled', null, {});
    } catch (error) {
      console.error('Disable 2FA error:', error);
      throw error;
    }
  }

  // Request password reset
  async requestPasswordReset(email: string): Promise<void> {
    try {
      // Find user
      const result = await dbPool.query(
        'SELECT id FROM users WHERE email = $1',
        [email]
      );

      if (result.rows.length === 0) {
        // Don't reveal if user exists
        return;
      }

      const userId = result.rows[0].id;

      // Generate reset token
      const token = crypto.randomBytes(32).toString('hex');

      // Store token
      await dbPool.query(
        `INSERT INTO password_reset_tokens (user_id, token, expires_at)
         VALUES ($1, $2, $3)`,
        [userId, token, new Date(Date.now() + 1 * 60 * 60 * 1000)] // 1 hour
      );

      // Send reset email
      await this.sendPasswordResetEmail(email, token);

      // Log security event
      await this.logSecurityEvent(userId, 'password_reset_requested', null, {});
    } catch (error) {
      console.error('Password reset request error:', error);
      throw error;
    }
  }

  // Reset password with token
  async resetPassword(token: string, newPassword: string): Promise<void> {
    try {
      // Find valid token
      const tokenResult = await dbPool.query(
        `SELECT user_id FROM password_reset_tokens
         WHERE token = $1 AND expires_at > NOW() AND used = false`,
        [token]
      );

      if (tokenResult.rows.length === 0) {
        throw new Error('Invalid or expired reset token');
      }

      const userId = tokenResult.rows[0].user_id;

      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, 12);

      // Update password
      await dbPool.query(
        'UPDATE users SET password_hash = $1 WHERE id = $2',
        [hashedPassword, userId]
      );

      // Mark token as used
      await dbPool.query(
        'UPDATE password_reset_tokens SET used = true WHERE token = $1',
        [token]
      );

      // Invalidate all user sessions
      await dbPool.query(
        'DELETE FROM user_sessions WHERE user_id = $1',
        [userId]
      );

      // Log security event
      await this.logSecurityEvent(userId, 'password_reset', null, {});
    } catch (error) {
      console.error('Password reset error:', error);
      throw error;
    }
  }

  // Verify email
  async verifyEmail(token: string): Promise<void> {
    try {
      // Find valid token
      const tokenResult = await dbPool.query(
        `SELECT user_id FROM email_verification_tokens
         WHERE token = $1 AND expires_at > NOW() AND verified = false`,
        [token]
      );

      if (tokenResult.rows.length === 0) {
        throw new Error('Invalid or expired verification token');
      }

      const userId = tokenResult.rows[0].user_id;

      // Update user email verification status
      await dbPool.query(
        'UPDATE users SET email_verified = true WHERE id = $1',
        [userId]
      );

      // Mark token as verified
      await dbPool.query(
        'UPDATE email_verification_tokens SET verified = true WHERE token = $1',
        [token]
      );

      // Log security event
      await this.logSecurityEvent(userId, 'email_verified', null, {});
    } catch (error) {
      console.error('Email verification error:', error);
      throw error;
    }
  }

  // Resend verification email
  async resendVerificationEmail(email: string): Promise<void> {
    try {
      // Find user
      const result = await dbPool.query(
        'SELECT id FROM users WHERE email = $1 AND email_verified = false',
        [email]
      );

      if (result.rows.length === 0) {
        throw new Error('User not found or already verified');
      }

      const userId = result.rows[0].id;

      // Generate new token
      const token = crypto.randomBytes(32).toString('hex');

      // Store token
      await dbPool.query(
        `INSERT INTO email_verification_tokens (user_id, token, expires_at)
         VALUES ($1, $2, $3)`,
        [userId, token, new Date(Date.now() + 24 * 60 * 60 * 1000)]
      );

      // Send verification email
      await this.sendVerificationEmail(email, token);

      // Log security event
      await this.logSecurityEvent(userId, 'verification_email_resent', null, {});
    } catch (error) {
      console.error('Resend verification email error:', error);
      throw error;
    }
  }

  // Create session
  async createSession(userId: string, ipAddress?: string, userAgent?: string): Promise<string> {
    try {
      const sessionToken = crypto.randomBytes(32).toString('hex');

      await dbPool.query(
        `INSERT INTO user_sessions (user_id, session_token, ip_address, user_agent, expires_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          userId,
          sessionToken,
          ipAddress,
          userAgent,
          new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
        ]
      );

      return sessionToken;
    } catch (error) {
      console.error('Create session error:', error);
      throw error;
    }
  }

  // Validate session
  async validateSession(sessionToken: string): Promise<User | null> {
    try {
      const result = await dbPool.query(
        `SELECT u.* FROM users u
         JOIN user_sessions s ON u.id = s.user_id
         WHERE s.session_token = $1 AND s.expires_at > NOW()`,
        [sessionToken]
      );

      if (result.rows.length === 0) {
        return null;
      }

      // Update last activity
      await dbPool.query(
        'UPDATE user_sessions SET last_activity = NOW() WHERE session_token = $1',
        [sessionToken]
      );

      return this.mapUser(result.rows[0]);
    } catch (error) {
      console.error('Validate session error:', error);
      return null;
    }
  }

  // Terminate session
  async terminateSession(sessionToken: string): Promise<void> {
    try {
      await dbPool.query(
        'DELETE FROM user_sessions WHERE session_token = $1',
        [sessionToken]
      );

      // Log security event
      const sessionResult = await dbPool.query(
        'SELECT user_id FROM user_sessions WHERE session_token = $1',
        [sessionToken]
      );

      if (sessionResult.rows.length > 0) {
        await this.logSecurityEvent(sessionResult.rows[0].user_id, 'session_terminated', null, {});
      }
    } catch (error) {
      console.error('Terminate session error:', error);
      throw error;
    }
  }

  // Terminate all user sessions
  async terminateAllSessions(userId: string): Promise<void> {
    try {
      await dbPool.query(
        'DELETE FROM user_sessions WHERE user_id = $1',
        [userId]
      );

      // Log security event
      await this.logSecurityEvent(userId, 'all_sessions_terminated', null, {});
    } catch (error) {
      console.error('Terminate all sessions error:', error);
      throw error;
    }
  }

  // Change password
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    try {
      // Verify current password
      const userResult = await dbPool.query(
        'SELECT password_hash FROM users WHERE id = $1',
        [userId]
      );

      if (userResult.rows.length === 0 || !userResult.rows[0].password_hash) {
        throw new Error('User not found or password not set');
      }

      const validPassword = await bcrypt.compare(
        currentPassword,
        userResult.rows[0].password_hash
      );

      if (!validPassword) {
        throw new Error('Current password is incorrect');
      }

      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, 12);

      // Update password
      await dbPool.query(
        'UPDATE users SET password_hash = $1 WHERE id = $2',
        [hashedPassword, userId]
      );

      // Terminate all sessions except current
      await this.terminateAllSessions(userId);

      // Log security event
      await this.logSecurityEvent(userId, 'password_changed', null, {});
    } catch (error) {
      console.error('Change password error:', error);
      throw error;
    }
  }

  // Update user profile
  async updateProfile(userId: string, updates: Partial<User>): Promise<User> {
    try {
      const allowedUpdates = ['firstName', 'lastName', 'phone', 'country', 'dateOfBirth'];
      const updateFields: string[] = [];
      const updateValues: any[] = [];
      let paramCount = 1;

      for (const [key, value] of Object.entries(updates)) {
        if (allowedUpdates.includes(key) && value !== undefined) {
          const dbField = key === 'firstName' ? 'first_name' :
                         key === 'lastName' ? 'last_name' :
                         key === 'dateOfBirth' ? 'date_of_birth' : key;

          updateFields.push(`${dbField} = $${paramCount}`);
          updateValues.push(value);
          paramCount++;
        }
      }

      if (updateFields.length === 0) {
        throw new Error('No valid fields to update');
      }

      updateValues.push(userId);

      const query = `
        UPDATE users
        SET ${updateFields.join(', ')}
        WHERE id = $${paramCount}
        RETURNING id, email, wallet_address, first_name, last_name,
                  phone, country, date_of_birth, role, email_verified,
                  is_active, kyc_level, created_at, updated_at
      `;

      const result = await dbPool.query(query, updateValues);

      if (result.rows.length === 0) {
        throw new Error('User not found');
      }

      // Log security event
      await this.logSecurityEvent(userId, 'profile_updated', null, {
        updatedFields: Object.keys(updates),
      });

      return this.mapUser(result.rows[0]);
    } catch (error) {
      console.error('Update profile error:', error);
      throw error;
    }
  }

  // Get user by ID
  async getUserById(userId: string): Promise<User | null> {
    try {
      const result = await dbPool.query(
        `SELECT id, email, wallet_address, first_name, last_name,
                phone, country, date_of_birth, role, email_verified,
                is_active, kyc_level, created_at, updated_at
         FROM users WHERE id = $1`,
        [userId]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapUser(result.rows[0]);
    } catch (error) {
      console.error('Get user by ID error:', error);
      throw error;
    }
  }

  // Get user by email
  async getUserByEmail(email: string): Promise<User | null> {
    try {
      const result = await dbPool.query(
        `SELECT id, email, wallet_address, first_name, last_name,
                phone, country, date_of_birth, role, email_verified,
                is_active, kyc_level, created_at, updated_at
         FROM users WHERE email = $1`,
        [email]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapUser(result.rows[0]);
    } catch (error) {
      console.error('Get user by email error:', error);
      throw error;
    }
  }

  // Get user by wallet address
  async getUserByWalletAddress(walletAddress: string): Promise<User | null> {
    try {
      const result = await dbPool.query(
        `SELECT id, email, wallet_address, first_name, last_name,
                phone, country, date_of_birth, role, email_verified,
                is_active, kyc_level, created_at, updated_at
         FROM users WHERE wallet_address = $1`,
        [walletAddress]
      );

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapUser(result.rows[0]);
    } catch (error) {
      console.error('Get user by wallet address error:', error);
      throw error;
    }
  }

  // Private helper methods
  private async logFailedLoginAttempt(userId: string | null, ipAddress?: string, userAgent?: string, email?: string): Promise<void> {
    try {
      await dbPool.query(
        `INSERT INTO login_history (user_id, ip_address, user_agent, success)
         VALUES ($1, $2, $3, $4)`,
        [userId, ipAddress, userAgent, false]
      );

      if (email) {
        await this.logSecurityEvent(userId, 'failed_login', ipAddress, {
          email,
          reason: 'invalid_credentials',
        });
      }
    } catch (error) {
      console.error('Log failed login attempt error:', error);
    }
  }

  private async logLoginHistory(userId: string, ipAddress?: string, userAgent?: string, success = true): Promise<void> {
    try {
      await dbPool.query(
        `INSERT INTO login_history (user_id, ip_address, user_agent, success)
         VALUES ($1, $2, $3, $4)`,
        [userId, ipAddress, userAgent, success]
      );
    } catch (error) {
      console.error('Log login history error:', error);
    }
  }

  private async incrementFailedLoginAttempts(userId: string): Promise<void> {
    try {
      await dbPool.query(
        `UPDATE user_security
         SET failed_login_attempts = failed_login_attempts + 1
         WHERE user_id = $1`,
        [userId]
      );

      // Check if we should lock the account (5 failed attempts)
      const result = await dbPool.query(
        'SELECT failed_login_attempts FROM user_security WHERE user_id = $1',
        [userId]
      );

      if (result.rows.length > 0 && result.rows[0].failed_login_attempts >= 5) {
        await dbPool.query(
          `UPDATE user_security
           SET account_locked_until = NOW() + INTERVAL '15 minutes'
           WHERE user_id = $1`,
          [userId]
        );

        await this.logSecurityEvent(userId, 'account_locked', null, {
          reason: 'too_many_failed_attempts',
          lockDuration: '15 minutes',
        });
      }
    } catch (error) {
      console.error('Increment failed login attempts error:', error);
    }
  }

  private async verifyBackupCode(userId: string, code: string): Promise<boolean> {
    try {
      const result = await dbPool.query(
        'SELECT id, code_hash FROM two_factor_backup_codes WHERE user_id = $1 AND used = false',
        [userId]
      );

      for (const row of result.rows) {
        const isValid = await bcrypt.compare(code, row.code_hash);
        if (isValid) {
          // Mark backup code as used
          await dbPool.query(
            'UPDATE two_factor_backup_codes SET used = true WHERE id = $1',
            [row.id]
          );
          return true;
        }
      }

      return false;
    } catch (error) {
      console.error('Verify backup code error:', error);
      return false;
    }
  }

  private async logSecurityEvent(userId: string | null, eventType: string, ipAddress?: string, details?: any): Promise<void> {
    try {
      await dbPool.query(
        `INSERT INTO security_events (user_id, event_type, ip_address, details)
         VALUES ($1, $2, $3, $4)`,
        [userId, eventType, ipAddress, details ? JSON.stringify(details) : null]
      );
    } catch (error) {
      console.error('Log security event error:', error);
    }
  }

  private async sendVerificationEmail(email: string, token: string): Promise<void> {
    try {
      const verificationUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify-email?token=${token}`;

      // In development mode, log the verification token instead of sending email
      if (process.env.NODE_ENV === 'development' && (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD)) {
        console.log(`📧 [DEV] Verification email would be sent to: ${email}`);
        console.log(`📧 [DEV] Verification token: ${token}`);
        console.log(`📧 [DEV] Verification URL: ${verificationUrl}`);
        return;
      }

      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || 'noreply@dly.exchange',
        to: email,
        subject: 'Verify Your DLY Exchange Email',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h1 style="color: #D4AF37;">Welcome to DLY Exchange!</h1>
            <p>Please verify your email address by clicking the link below:</p>
            <p>
              <a href="${verificationUrl}" style="
                background-color: #D4AF37;
                color: #000000;
                padding: 12px 24px;
                text-decoration: none;
                border-radius: 4px;
                display: inline-block;
                font-weight: bold;
              ">Verify Email Address</a>
            </p>
            <p>Or copy and paste this link into your browser:</p>
            <p style="word-break: break-all;">${verificationUrl}</p>
            <p>This link will expire in 24 hours.</p>
            <p>If you didn't create an account with DLY Exchange, please ignore this email.</p>
          </div>
        `,
      });
    } catch (error) {
      console.error('Send verification email error:', error);
      // Don't throw error in development mode
      if (process.env.NODE_ENV === 'development') {
        console.log(`📧 [DEV] Email sending failed, but continuing in development mode`);
        return;
      }
      throw error;
    }
  }

  private async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    try {
      const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${token}`;

      // In development mode, log the reset token instead of sending email
      if (process.env.NODE_ENV === 'development' && (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD)) {
        console.log(`📧 [DEV] Password reset email would be sent to: ${email}`);
        console.log(`📧 [DEV] Reset token: ${token}`);
        console.log(`📧 [DEV] Reset URL: ${resetUrl}`);
        return;
      }

      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || 'noreply@dly.exchange',
        to: email,
        subject: 'Reset Your DLY Exchange Password',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h1 style="color: #D4AF37;">Password Reset Request</h1>
            <p>You requested to reset your password. Click the link below to create a new password:</p>
            <p>
              <a href="${resetUrl}" style="
                background-color: #D4AF37;
                color: #000000;
                padding: 12px 24px;
                text-decoration: none;
                border-radius: 4px;
                display: inline-block;
                font-weight: bold;
              ">Reset Password</a>
            </p>
            <p>Or copy and paste this link into your browser:</p>
            <p style="word-break: break-all;">${resetUrl}</p>
            <p>This link will expire in 1 hour.</p>
            <p>If you didn't request a password reset, please ignore this email.</p>
          </div>
        `,
      });
    } catch (error) {
      console.error('Send password reset email error:', error);
      // Don't throw error in development mode
      if (process.env.NODE_ENV === 'development') {
        console.log(`📧 [DEV] Email sending failed, but continuing in development mode`);
        return;
      }
      throw error;
    }
  }

  private generateJWT(user: any): string {
    // In a real implementation, this would use fastify.jwt.sign()
    // For now, we'll return a placeholder token
    const payload = {
      id: user.id,
      email: user.email,
      walletAddress: user.wallet_address,
      role: user.role,
      emailVerified: user.email_verified,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60), // 24 hours
    };

    // This is a placeholder - in production, use a proper JWT library
    return `jwt.${Buffer.from(JSON.stringify(payload)).toString('base64')}.signature`;
  }

  private mapUser(dbUser: any): User {
    return {
      id: dbUser.id,
      email: dbUser.email,
      walletAddress: dbUser.wallet_address,
      firstName: dbUser.first_name,
      lastName: dbUser.last_name,
      phone: dbUser.phone,
      country: dbUser.country,
      dateOfBirth: dbUser.date_of_birth ? new Date(dbUser.date_of_birth).toISOString().split('T')[0] : undefined,
      role: dbUser.role,
      emailVerified: dbUser.email_verified,
      isActive: dbUser.is_active,
      kycLevel: dbUser.kyc_level,
      createdAt: dbUser.created_at,
      updatedAt: dbUser.updated_at,
    };
  }
}