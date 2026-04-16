import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import { config } from 'dotenv';

config();

// SQLite database instance
let dbInstance: Database | null = null;

// Mock Pool class to match PostgreSQL interface
export class SQLitePool {
  private db: Database;

  constructor(db: Database) {
    this.db = db;
  }

  async connect() {
    // Return a mock client that mimics pg.Client interface
    return {
      query: async (text: string, params?: any[]) => {
        try {
          if (text.trim().toUpperCase().startsWith('SELECT')) {
            const result = await this.db.all(text, ...(params || []));
            return { rows: result, rowCount: result.length };
          } else if (text.trim().toUpperCase().startsWith('INSERT')) {
            const result = await this.db.run(text, ...(params || []));
            return { rows: [{ id: result.lastID }], rowCount: 1 };
          } else {
            const result = await this.db.run(text, ...(params || []));
            return { rows: [], rowCount: result.changes || 0 };
          }
        } catch (error) {
          console.error('SQLite query error:', error);
          throw error;
        }
      },
      release: () => {
        // No-op for SQLite
      }
    };
  }

  async end() {
    if (this.db) {
      await this.db.close();
    }
  }

  async query(text: string, params?: any[]) {
    const client = await this.connect();
    try {
      return await client.query(text, params);
    } finally {
      client.release();
    }
  }
}

// Initialize SQLite database
export async function initSQLite(): Promise<SQLitePool> {
  if (dbInstance) {
    return new SQLitePool(dbInstance);
  }

  const dbPath = process.env.DATABASE_URL?.replace('sqlite://', '') || './dev.db';
  console.log(`Opening SQLite database at: ${dbPath}`);

  dbInstance = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });

  // Enable foreign keys
  await dbInstance.run('PRAGMA foreign_keys = ON');

  return new SQLitePool(dbInstance);
}

// Mock Redis client for SQLite (in-memory cache)
export class SQLiteRedis {
  private cache: Map<string, { value: any; expires: number }> = new Map();

  async set(key: string, value: any, ttl?: number) {
    const expires = ttl ? Date.now() + ttl * 1000 : 0;
    this.cache.set(key, { value, expires });
    return 'OK';
  }

  async get(key: string) {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (entry.expires && Date.now() > entry.expires) {
      this.cache.delete(key);
      return null;
    }

    return entry.value;
  }

  async del(key: string) {
    this.cache.delete(key);
    return 1;
  }

  async quit() {
    this.cache.clear();
  }

  async ping() {
    return 'PONG';
  }
}

// Export mock instances
export const dbPool = await initSQLite();
export const redisClient = new SQLiteRedis();

// Test database connection
export async function testDatabaseConnection(): Promise<boolean> {
  try {
    await dbPool.query('SELECT 1');
    console.log('✅ SQLite connection established');
    return true;
  } catch (error) {
    console.error('❌ SQLite connection failed:', error);
    return false;
  }
}

// Test Redis connection
export async function testRedisConnection(): Promise<boolean> {
  try {
    await redisClient.ping();
    console.log('✅ Redis (mock) connection established');
    return true;
  } catch (error) {
    console.error('❌ Redis (mock) connection failed:', error);
    return false;
  }
}

// Graceful shutdown
export async function shutdown(): Promise<void> {
  console.log('🛑 Shutting down database connections...');

  try {
    await dbPool.end();
    console.log('✅ SQLite connection closed');
  } catch (error) {
    console.error('Error closing SQLite connection:', error);
  }

  try {
    await redisClient.quit();
    console.log('✅ Redis (mock) connection closed');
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