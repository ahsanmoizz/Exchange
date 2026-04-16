import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import bcrypt from 'bcrypt';
import { dbPool } from '../db';
import { AuthService, RegisterCredentials, LoginCredentials, WalletSignature } from '../services/AuthService';

interface LoginRequest {
  email: string;
  password: string;
}

interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  walletAddress: string;
}

interface WalletRegisterRequest {
  walletAddress: string;
}

interface WalletVerifyRequest {
  walletAddress: string;
  signature: string;
  nonce: string;
  email?: string;
}

interface Verify2FARequest {
  token: string;
}

interface Setup2FARequest {
  password: string;
}

interface Enable2FARequest {
  token: string;
}

interface Disable2FARequest {
  password: string;
}

interface RequestPasswordResetRequest {
  email: string;
}

interface ResetPasswordRequest {
  token: string;
  newPassword: string;
}

interface VerifyEmailRequest {
  token: string;
}

interface ResendVerificationRequest {
  email: string;
}

interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

interface UpdateProfileRequest {
  firstName?: string;
  lastName?: string;
  phone?: string;
  country?: string;
  dateOfBirth?: string;
}

interface RefreshTokenRequest {
  refreshToken: string;
}

export default async function authRoutes(fastify: FastifyInstance) {
  const authService = new AuthService();

  // Register new user with email/password
  fastify.post<{ Body: RegisterRequest }>('/register', async (request, reply) => {
    const { email, password, firstName, lastName, walletAddress } = request.body;

    try {
      const credentials: RegisterCredentials = {
        email,
        password,
        firstName,
        lastName,
        walletAddress,
      };

      const result = await authService.register(credentials);

      // Generate JWT tokens
      const accessToken = fastify.jwt.sign({
        id: result.user.id,
        email: result.user.email,
        role: result.user.role,
        walletAddress: result.user.walletAddress,
      });

      const refreshToken = fastify.jwt.sign(
        { id: result.user.id, type: 'refresh' },
        { expiresIn: '7d' }
      );

      // Store refresh token
      await dbPool.query(
        'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
        [result.user.id, refreshToken, new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)]
      );

      reply.send({
        user: result.user,
        tokens: {
          accessToken,
          refreshToken,
        },
        requiresEmailVerification: result.requiresEmailVerification,
      });
    } catch (error: any) {
      console.error('Registration error:', error);
      const statusCode = error.message.includes('already registered') ? 409 : 500;
      reply.code(statusCode).send({ error: error.message || 'Registration failed' });
    }
  });

  // Login user with email/password
  fastify.post<{ Body: LoginRequest }>('/login', async (request, reply) => {
    const { email, password } = request.body;
    const ipAddress = request.ip;
    const userAgent = request.headers['user-agent'];

    try {
      const credentials: LoginCredentials = { email, password };
      const result = await authService.login(credentials, ipAddress, userAgent);

      if (result.requires2FA) {
        // Return session ID for 2FA verification
        const sessionToken = await authService.createSession(result.user.id, ipAddress, userAgent);

        reply.send({
          requires2FA: true,
          sessionToken,
          user: result.user,
        });
        return;
      }

      // Generate JWT tokens
      const accessToken = fastify.jwt.sign({
        id: result.user.id,
        email: result.user.email,
        role: result.user.role,
        walletAddress: result.user.walletAddress,
      });

      const refreshToken = fastify.jwt.sign(
        { id: result.user.id, type: 'refresh' },
        { expiresIn: '7d' }
      );

      // Store refresh token
      await dbPool.query(
        'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
        [result.user.id, refreshToken, new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)]
      );

      reply.send({
        user: result.user,
        tokens: {
          accessToken,
          refreshToken,
        },
        requires2FA: false,
      });
    } catch (error: any) {
      console.error('Login error:', error);
      const statusCode = error.message.includes('Invalid credentials') ? 401 :
                        error.message.includes('locked') ? 423 :
                        error.message.includes('deactivated') ? 403 : 500;
      reply.code(statusCode).send({ error: error.message || 'Login failed' });
    }
  });

  // Wallet-based registration initiation
  fastify.post<{ Body: WalletRegisterRequest }>('/wallet/register', async (request, reply) => {
    const { walletAddress } = request.body;

    try {
      const result = await authService.registerWithWallet(walletAddress);
      reply.send(result);
    } catch (error: any) {
      console.error('Wallet registration error:', error);
      const statusCode = error.message.includes('already registered') ? 409 : 500;
      reply.code(statusCode).send({ error: error.message || 'Wallet registration failed' });
    }
  });

  // Verify wallet signature and complete registration/login
  fastify.post<{ Body: WalletVerifyRequest }>('/wallet/verify', async (request, reply) => {
    const { walletAddress, signature, nonce, email } = request.body;
    const ipAddress = request.ip;
    const userAgent = request.headers['user-agent'];

    try {
      const result = await authService.verifyWalletSignature(walletAddress, signature, nonce, email);

      // Generate JWT tokens
      const accessToken = fastify.jwt.sign({
        id: result.user.id,
        email: result.user.email,
        role: result.user.role,
        walletAddress: result.user.walletAddress,
      });

      const refreshToken = fastify.jwt.sign(
        { id: result.user.id, type: 'refresh' },
        { expiresIn: '7d' }
      );

      // Store refresh token
      await dbPool.query(
        'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
        [result.user.id, refreshToken, new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)]
      );

      // Create session
      await authService.createSession(result.user.id, ipAddress, userAgent);

      reply.send({
        user: result.user,
        tokens: {
          accessToken,
          refreshToken,
        },
      });
    } catch (error: any) {
      console.error('Wallet verification error:', error);
      const statusCode = error.message.includes('Invalid') ? 401 : 500;
      reply.code(statusCode).send({ error: error.message || 'Wallet verification failed' });
    }
  });

  // Verify 2FA code
  fastify.post<{ Body: Verify2FARequest }>('/2fa/verify', async (request, reply) => {
    const { token } = request.body;
    const sessionToken = request.headers['x-session-token'] as string;

    try {
      // Validate session first
      const user = await authService.validateSession(sessionToken);
      if (!user) {
        reply.code(401).send({ error: 'Invalid or expired session' });
        return;
      }

      const result = await authService.verify2FA(user.id, token);

      // Generate JWT tokens
      const accessToken = fastify.jwt.sign({
        id: user.id,
        email: user.email,
        role: user.role,
        walletAddress: user.walletAddress,
      });

      const refreshToken = fastify.jwt.sign(
        { id: user.id, type: 'refresh' },
        { expiresIn: '7d' }
      );

      // Store refresh token
      await dbPool.query(
        'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)',
        [user.id, refreshToken, new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)]
      );

      // Terminate session after successful 2FA verification
      await authService.terminateSession(sessionToken);

      reply.send({
        user,
        tokens: {
          accessToken,
          refreshToken,
        },
      });
    } catch (error: any) {
      console.error('2FA verification error:', error);
      reply.code(401).send({ error: error.message || '2FA verification failed' });
    }
  });

  // Refresh token
  fastify.post<{ Body: RefreshTokenRequest }>('/refresh', async (request, reply) => {
    const { refreshToken } = request.body;

    try {
      // Verify refresh token
      const decoded = fastify.jwt.verify(refreshToken) as { id: string; type: string };

      if (decoded.type !== 'refresh') {
        reply.code(401).send({ error: 'Invalid token type' });
        return;
      }

      // Check if token exists in database
      const tokenResult = await dbPool.query(
        'SELECT * FROM refresh_tokens WHERE token = $1 AND expires_at > NOW()',
        [refreshToken]
      );

      if (tokenResult.rows.length === 0) {
        reply.code(401).send({ error: 'Invalid or expired refresh token' });
        return;
      }

      // Get user details
      const userResult = await dbPool.query(
        'SELECT id, email, role FROM users WHERE id = $1 AND is_active = true',
        [decoded.id]
      );

      if (userResult.rows.length === 0) {
        reply.code(401).send({ error: 'User not found' });
        return;
      }

      const user = userResult.rows[0];

      // Generate new tokens
      const newAccessToken = fastify.jwt.sign({
        id: user.id,
        email: user.email,
        role: user.role,
      });

      const newRefreshToken = fastify.jwt.sign(
        { id: user.id, type: 'refresh' },
        { expiresIn: '7d' }
      );

      // Update refresh token in database
      await dbPool.query(
        'UPDATE refresh_tokens SET token = $1, expires_at = $2 WHERE token = $3',
        [newRefreshToken, new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), refreshToken]
      );

      reply.send({
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      });
    } catch (error) {
      reply.code(401).send({ error: 'Invalid refresh token' });
    }
  });

  // Logout
  fastify.post('/logout', async (request, reply) => {
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      reply.code(401).send({ error: 'No token provided' });
      return;
    }

    const token = authHeader.substring(7);

    try {
      // Remove refresh token
      await dbPool.query('DELETE FROM refresh_tokens WHERE token = $1', [token]);

      reply.send({ message: 'Logged out successfully' });
    } catch (error) {
      console.error('Logout error:', error);
      reply.code(500).send({ error: 'Logout failed' });
    }
  });

  // Get current user profile
  fastify.get('/me', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;

    try {
      const result = await dbPool.query(
        `SELECT id, email, first_name, last_name, phone, country, date_of_birth,
                role, kyc_level, is_active, created_at, updated_at, last_login
         FROM users WHERE id = $1`,
        [user.id]
      );

      if (result.rows.length === 0) {
        reply.code(404).send({ error: 'User not found' });
        return;
      }

      const userData = result.rows[0];

      reply.send({
        user: {
          id: userData.id,
          email: userData.email,
          firstName: userData.first_name,
          lastName: userData.last_name,
          role: userData.role,
          kycLevel: userData.kyc_level || 'none',
          isActive: userData.is_active,
          createdAt: userData.created_at,
          updatedAt: userData.updated_at,
          lastLogin: userData.last_login,
        },
      });
    } catch (error) {
      console.error('Get profile error:', error);
      reply.code(500).send({ error: 'Failed to get profile' });
    }
  });

  // Setup 2FA
  fastify.post<{ Body: Setup2FARequest }>('/2fa/setup', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { password } = request.body;

    try {
      // Verify password first
      const userResult = await dbPool.query(
        'SELECT password_hash FROM users WHERE id = $1',
        [user.id]
      );

      if (userResult.rows.length === 0) {
        reply.code(404).send({ error: 'User not found' });
        return;
      }

      const passwordValid = await bcrypt.compare(password, userResult.rows[0].password_hash);
      if (!passwordValid) {
        reply.code(401).send({ error: 'Invalid password' });
        return;
      }

      const result = await authService.setup2FA(user.id);
      reply.send(result);
    } catch (error: any) {
      console.error('2FA setup error:', error);
      reply.code(500).send({ error: error.message || '2FA setup failed' });
    }
  });

  // Enable 2FA
  fastify.post<{ Body: Enable2FARequest }>('/2fa/enable', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { token } = request.body;

    try {
      await authService.enable2FA(user.id, token);
      reply.send({ message: '2FA enabled successfully' });
    } catch (error: any) {
      console.error('2FA enable error:', error);
      reply.code(400).send({ error: error.message || '2FA enable failed' });
    }
  });

  // Disable 2FA
  fastify.post<{ Body: Disable2FARequest }>('/2fa/disable', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { password } = request.body;

    try {
      await authService.disable2FA(user.id, password);
      reply.send({ message: '2FA disabled successfully' });
    } catch (error: any) {
      console.error('2FA disable error:', error);
      reply.code(400).send({ error: error.message || '2FA disable failed' });
    }
  });

  // Request password reset
  fastify.post<{ Body: RequestPasswordResetRequest }>('/password/forgot', async (request, reply) => {
    const { email } = request.body;

    try {
      await authService.requestPasswordReset(email);
      reply.send({ message: 'Password reset email sent if account exists' });
    } catch (error: any) {
      console.error('Password reset request error:', error);
      reply.code(500).send({ error: error.message || 'Password reset request failed' });
    }
  });

  // Reset password
  fastify.post<{ Body: ResetPasswordRequest }>('/password/reset', async (request, reply) => {
    const { token, newPassword } = request.body;

    try {
      await authService.resetPassword(token, newPassword);
      reply.send({ message: 'Password reset successfully' });
    } catch (error: any) {
      console.error('Password reset error:', error);
      reply.code(400).send({ error: error.message || 'Password reset failed' });
    }
  });

  // Verify email
  fastify.post<{ Body: VerifyEmailRequest }>('/email/verify', async (request, reply) => {
    const { token } = request.body;

    try {
      await authService.verifyEmail(token);
      reply.send({ message: 'Email verified successfully' });
    } catch (error: any) {
      console.error('Email verification error:', error);
      reply.code(400).send({ error: error.message || 'Email verification failed' });
    }
  });

  // Resend verification email
  fastify.post<{ Body: ResendVerificationRequest }>('/email/resend-verification', async (request, reply) => {
    const { email } = request.body;

    try {
      await authService.resendVerificationEmail(email);
      reply.send({ message: 'Verification email sent if account exists' });
    } catch (error: any) {
      console.error('Resend verification error:', error);
      reply.code(500).send({ error: error.message || 'Resend verification failed' });
    }
  });

  // Change password
  fastify.post<{ Body: ChangePasswordRequest }>('/password/change', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { currentPassword, newPassword } = request.body;

    try {
      await authService.changePassword(user.id, currentPassword, newPassword);
      reply.send({ message: 'Password changed successfully' });
    } catch (error: any) {
      console.error('Change password error:', error);
      reply.code(400).send({ error: error.message || 'Password change failed' });
    }
  });

  // Update profile
  fastify.put<{ Body: UpdateProfileRequest }>('/profile', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const updates = request.body;

    try {
      const updatedUser = await authService.updateProfile(user.id, updates);
      reply.send({ user: updatedUser, message: 'Profile updated successfully' });
    } catch (error: any) {
      console.error('Update profile error:', error);
      reply.code(400).send({ error: error.message || 'Profile update failed' });
    }
  });
}