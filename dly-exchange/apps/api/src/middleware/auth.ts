import { FastifyRequest, FastifyReply } from 'fastify';
import { dbPool } from '../db';

export interface AuthenticatedRequest extends FastifyRequest {
  user: {
    id: string;
    email: string;
    role: 'user' | 'admin' | 'moderator';
    kycLevel: 'tier1' | 'tier2' | 'tier3' | 'none';
    isActive: boolean;
  };
}

// Authentication middleware
export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();

    const decoded = request.user as { id: string; email: string; role: string };

    // Verify user exists and is active
    const userResult = await dbPool.query(
      `SELECT id, email, role, kyc_level, is_active FROM users WHERE id = $1`,
      [decoded.id]
    );

    if (userResult.rows.length === 0) {
      reply.code(401).send({ error: 'User not found' });
      return;
    }

    const user = userResult.rows[0];

    if (!user.is_active) {
      reply.code(403).send({ error: 'Account is deactivated' });
      return;
    }

    // Attach user to request
    (request as AuthenticatedRequest).user = {
      id: user.id,
      email: user.email,
      role: user.role,
      kycLevel: user.kyc_level || 'none',
      isActive: user.is_active,
    };
  } catch (error) {
    reply.code(401).send({ error: 'Invalid or expired token' });
  }
}

// Role-based authorization middleware
export function authorize(roles: string[]) {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const authRequest = request as AuthenticatedRequest;

    if (!authRequest.user) {
      reply.code(401).send({ error: 'Authentication required' });
      return;
    }

    if (!roles.includes(authRequest.user.role)) {
      reply.code(403).send({ error: 'Insufficient permissions' });
      return;
    }
  };
}

// KYC level check middleware
export function requireKYCLevel(level: 'tier1' | 'tier2' | 'tier3') {
  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const authRequest = request as AuthenticatedRequest;

    if (!authRequest.user) {
      reply.code(401).send({ error: 'Authentication required' });
      return;
    }

    const kycLevels = ['none', 'tier1', 'tier2', 'tier3'];
    const userLevelIndex = kycLevels.indexOf(authRequest.user.kycLevel);
    const requiredLevelIndex = kycLevels.indexOf(level);

    if (userLevelIndex < requiredLevelIndex) {
      reply.code(403).send({
        error: `KYC level ${level} required. Current level: ${authRequest.user.kycLevel}`
      });
      return;
    }
  };
}

// Generate JWT token
export async function generateToken(
  userId: string,
  email: string,
  role: string
): Promise<string> {
  // This would be called from the fastify instance
  // For now, return a placeholder
  return `jwt-token-for-${userId}`;
}

// Refresh token
export async function refreshToken(
  refreshToken: string
): Promise<{ accessToken: string; refreshToken: string } | null> {
  try {
    // Verify refresh token and generate new tokens
    // This is a simplified implementation
    return {
      accessToken: 'new-access-token',
      refreshToken: 'new-refresh-token',
    };
  } catch (error) {
    return null;
  }
}