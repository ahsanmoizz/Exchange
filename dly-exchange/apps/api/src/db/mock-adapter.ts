import fs from 'fs';
import path from 'path';
import { config } from 'dotenv';

config();

// Load mock data from JSON file
let mockData: any = null;

function loadMockData() {
  if (mockData) return mockData;

  const dbUrl = process.env.DATABASE_URL || 'mock://./mock-db.json';
  const dbPath = dbUrl.replace('mock://', '');
  const fullPath = path.isAbsolute(dbPath) ? dbPath : path.join(process.cwd(), dbPath);

  try {
    const data = fs.readFileSync(fullPath, 'utf8');
    mockData = JSON.parse(data);
    console.log(`✅ Loaded mock data from: ${fullPath}`);
  } catch (error) {
    console.error(`❌ Failed to load mock data from ${fullPath}:`, error);
    // Create default mock data
    mockData = {
      users: [],
      markets: [],
      user_balances: [],
      orders: [],
      trades: [],
      price_history: []
    };
  }

  return mockData;
}

function saveMockData() {
  const dbUrl = process.env.DATABASE_URL || 'mock://./mock-db.json';
  const dbPath = dbUrl.replace('mock://', '');
  const fullPath = path.isAbsolute(dbPath) ? dbPath : path.join(process.cwd(), dbPath);

  try {
    fs.writeFileSync(fullPath, JSON.stringify(mockData, null, 2));
  } catch (error) {
    console.error(`❌ Failed to save mock data to ${fullPath}:`, error);
  }
}

// Mock Pool class to match PostgreSQL interface
export class MockPool {
  async connect() {
    loadMockData();

    // Return a mock client that mimics pg.Client interface
    return {
      query: async (text: string, params?: any[]) => {
        // Simple query parser for mock data
        const upperText = text.trim().toUpperCase();

        if (upperText.startsWith('SELECT')) {
          // Parse table name from SELECT query
          const match = text.match(/FROM\s+(\w+)/i);
          if (match) {
            const tableName = match[1].toLowerCase();
            const tableData = mockData[tableName] || [];

            // Apply simple WHERE clause parsing
            let filteredData = [...tableData];
            if (text.includes('WHERE')) {
              const whereMatch = text.match(/WHERE\s+(.+?)(?:\s+ORDER BY|\s+LIMIT|$)/i);
              if (whereMatch) {
                const whereClause = whereMatch[1];
                filteredData = filteredData.filter((row: any) => {
                  // Simple equality check for WHERE id = $1
                  if (whereClause.includes('=')) {
                    const [column, placeholder] = whereClause.split('=').map(s => s.trim());
                    // Handle table aliases (e.g., u.email -> email)
                    const cleanColumn = column.includes('.') ? column.split('.')[1] : column;
                    if (placeholder === '$1' && params && params[0] !== undefined) {
                      return row[cleanColumn] == params[0];
                    }
                  }
                  return true;
                });
              }
            }

            return { rows: filteredData, rowCount: filteredData.length };
          }
        } else if (upperText.startsWith('INSERT')) {
          // Parse table name from INSERT query
          const match = text.match(/INSERT INTO\s+(\w+)/i);
          if (match) {
            const tableName = match[1].toLowerCase();
            if (!mockData[tableName]) mockData[tableName] = [];

            // Generate ID
            const newId = mockData[tableName].length > 0
              ? Math.max(...mockData[tableName].map((r: any) => r.id)) + 1
              : 1;

            // Create new row (simplified - in real implementation, parse column names)
            const newRow = { id: newId };
            if (params && params.length > 0) {
              // Simple mapping: assume params correspond to columns in order
              const columnMatch = text.match(/\(([^)]+)\)/);
              if (columnMatch) {
                const columns = columnMatch[1].split(',').map(c => c.trim());
                columns.forEach((col, index) => {
                  if (params[index] !== undefined) {
                    newRow[col] = params[index];
                  }
                });
              }
            }

            newRow['created_at'] = new Date().toISOString();
            newRow['updated_at'] = new Date().toISOString();

            mockData[tableName].push(newRow);
            saveMockData();

            return { rows: [newRow], rowCount: 1 };
          }
        } else if (upperText.startsWith('UPDATE')) {
          // Parse table name from UPDATE query
          const match = text.match(/UPDATE\s+(\w+)/i);
          if (match) {
            const tableName = match[1].toLowerCase();
            const tableData = mockData[tableName] || [];

            // Simple WHERE clause parsing for UPDATE
            let updatedCount = 0;
            if (text.includes('WHERE')) {
              const whereMatch = text.match(/WHERE\s+(.+?)(?:\s+RETURNING|$)/i);
              if (whereMatch) {
                const whereClause = whereMatch[1];
                tableData.forEach((row: any) => {
                  // Simple equality check for WHERE id = $1
                  if (whereClause.includes('=')) {
                    const [column, placeholder] = whereClause.split('=').map(s => s.trim());
                    // Handle table aliases (e.g., u.id -> id)
                    const cleanColumn = column.includes('.') ? column.split('.')[1] : column;
                    if (placeholder === '$1' && params && params[0] !== undefined && row[cleanColumn] == params[0]) {
                      // Parse SET clause
                      const setMatch = text.match(/SET\s+(.+?)\s+WHERE/i);
                      if (setMatch) {
                        const setClause = setMatch[1];
                        const assignments = setClause.split(',').map(a => a.trim());
                        assignments.forEach(assignment => {
                          const [col, valuePlaceholder] = assignment.split('=').map(s => s.trim());
                          if (valuePlaceholder === '$2' && params && params[1] !== undefined) {
                            row[col] = params[1];
                            updatedCount++;
                          }
                        });
                      }
                    }
                  }
                });
              }
            }

            saveMockData();
            return { rows: [], rowCount: updatedCount };
          }
        }

        // Default response for other queries
        return { rows: [], rowCount: 0 };
      },
      release: () => {
        // No-op for mock
      }
    };
  }

  async end() {
    // No-op for mock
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

// Mock Redis client (in-memory cache)
export class MockRedis {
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

  async expire(key: string, ttl: number) {
    const entry = this.cache.get(key);
    if (!entry) return 0;

    entry.expires = Date.now() + ttl * 1000;
    return 1;
  }

  pipeline() {
    const commands: Array<[string, ...any[]]> = [];
    const pipeline = {
      set: (key: string, value: any) => {
        commands.push(['set', key, value]);
        return pipeline;
      },
      expire: (key: string, ttl: number) => {
        commands.push(['expire', key, ttl]);
        return pipeline;
      },
      exec: async () => {
        const results: any[] = [];
        for (const [cmd, ...args] of commands) {
          if (cmd === 'set') {
            const [key, value] = args;
            // Handle ttl if provided as third arg
            const ttl = args[2];
            await this.set(key, value, ttl);
            results.push([null, 'OK']);
          } else if (cmd === 'expire') {
            const [key, ttl] = args;
            // For mock, we handle expire in set with ttl
            results.push([null, 1]);
          }
        }
        return results;
      }
    };
    return pipeline;
  }
}

// Export mock instances
export const dbPool = new MockPool();
export const redisClient = new MockRedis();

// Test database connection
export async function testDatabaseConnection(): Promise<boolean> {
  try {
    loadMockData();
    console.log('✅ Mock database connection established');
    return true;
  } catch (error) {
    console.error('❌ Mock database connection failed:', error);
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
  console.log('🛑 Shutting down mock database connections...');
  // Nothing to shutdown for mock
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