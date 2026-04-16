import { Pool } from 'pg';
import Redis from 'ioredis';
import { config } from 'dotenv';
import { dbPool as mockDbPool, redisClient as mockRedisClient } from './mock-adapter';

config();

// Check if we should use mock adapter
const useMockAdapter = process.env.DATABASE_URL?.startsWith('mock://') || !process.env.DATABASE_URL;

// PostgreSQL connection pool (or mock adapter)
export const dbPool = useMockAdapter
  ? mockDbPool
  : new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.DATABASE_POOL_SIZE) || 10,
      idleTimeoutMillis: Number(process.env.DATABASE_IDLE_TIMEOUT) || 30000,
      connectionTimeoutMillis: Number(process.env.DATABASE_STATEMENT_TIMEOUT) || 30000,
    });

// Redis client (or mock adapter)
export const redisClient = useMockAdapter
  ? mockRedisClient
  : new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
      password: process.env.REDIS_PASSWORD || undefined,
      db: Number(process.env.REDIS_DB) || 0,
    });

// Test database connection
export async function testDatabaseConnection(): Promise<boolean> {
  try {
    const client = await dbPool.connect();
    await client.query('SELECT 1');
    client.release();
    console.log('✅ PostgreSQL connection established');
    return true;
  } catch (error) {
    console.error('❌ PostgreSQL connection failed:', error);
    return false;
  }
}

// Test Redis connection
export async function testRedisConnection(): Promise<boolean> {
  try {
    await redisClient.ping();
    console.log('✅ Redis connection established');
    return true;
  } catch (error) {
    console.error('❌ Redis connection failed:', error);
    return false;
  }
}

// Graceful shutdown
export async function shutdown(): Promise<void> {
  console.log('🛑 Shutting down database connections...');

  try {
    await dbPool.end();
    console.log('✅ PostgreSQL connection pool closed');
  } catch (error) {
    console.error('Error closing PostgreSQL pool:', error);
  }

  try {
    await redisClient.quit();
    console.log('✅ Redis connection closed');
  } catch (error) {
    console.error('Error closing Redis connection:', error);
  }
}

// Database health check
export async function healthCheck(): Promise<{
  postgres: boolean;
  redis: boolean;
  timestamp: Date;
}> {
  const postgres = await testDatabaseConnection();
  const redis = await testRedisConnection();

  return {
    postgres,
    redis,
    timestamp: new Date(),
  };
}