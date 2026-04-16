import { AuthService } from '../services/auth';
import { dbPool, redis } from '../db';

jest.mock('../db');

describe('AuthService', () => {
  let authService: AuthService;

  beforeEach(() => {
    authService = new AuthService();
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should register a new user successfully', async () => {
      const mockUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        password_hash: 'hashed_password',
        created_at: new Date(),
      };

      (dbPool.query as jest.Mock).mockResolvedValueOnce({
        rows: [],
      }).mockResolvedValueOnce({
        rows: [mockUser],
      });

      const result = await authService.register(
        'test@example.com',
        'Password123!',
        'Test User'
      );

      expect(result).toEqual(mockUser);
      expect(dbPool.query).toHaveBeenCalledTimes(2);
    });

    it('should throw error if email already exists', async () => {
      (dbPool.query as jest.Mock).mockResolvedValueOnce({
        rows: [{ id: 'existing-user-id' }],
      });

      await expect(
        authService.register('existing@example.com', 'Password123!', 'Test User')
      ).rejects.toThrow('Email already registered');
    });
  });

  describe('login', () => {
    it('should login user successfully', async () => {
      const mockUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
        password_hash: '$2b$10$hashedpassword',
        two_factor_enabled: false,
        status: 'active',
      };

      (dbPool.query as jest.Mock).mockResolvedValueOnce({
        rows: [mockUser],
      });

      (redis.set as jest.Mock).mockResolvedValue('OK');

      const result = await authService.login('test@example.com', 'Password123!');

      expect(result).toHaveProperty('token');
      expect(result).toHaveProperty('user');
      expect(result.user.email).toBe('test@example.com');
    });

    it('should throw error for invalid credentials', async () => {
      (dbPool.query as jest.Mock).mockResolvedValueOnce({
        rows: [],
      });

      await expect(
        authService.login('nonexistent@example.com', 'Password123!')
      ).rejects.toThrow('Invalid credentials');
    });
  });

  describe('verifyToken', () => {
    it('should verify valid token', async () => {
      const mockUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
      };

      (redis.get as jest.Mock).mockResolvedValue(JSON.stringify(mockUser));

      const result = await authService.verifyToken('valid-token');

      expect(result).toEqual(mockUser);
    });

    it('should throw error for invalid token', async () => {
      (redis.get as jest.Mock).mockResolvedValue(null);

      await expect(authService.verifyToken('invalid-token')).rejects.toThrow(
        'Invalid or expired token'
      );
    });
  });
});