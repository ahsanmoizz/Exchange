const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);
require('dotenv').config();

async function testPostgreSQL() {
  console.log('🔍 Testing PostgreSQL setup...');

  // Try common PostgreSQL connection strings
  const testConnections = [
    'postgresql://postgres:password@localhost:5432/postgres', // Default postgres database
    'postgresql://postgres:@localhost:5432/postgres', // Empty password
    'postgresql://postgres:postgres@localhost:5432/postgres', // Common password
    'postgresql://postgres:admin@localhost:5432/postgres', // Another common password
  ];

  const { Pool } = require('pg');

  for (const connectionString of testConnections) {
    console.log(`\nTrying: ${connectionString.replace(/:([^:@]+)@/, ':****@')}`);
    const pool = new Pool({ connectionString });

    try {
      const client = await pool.connect();
      console.log('✅ Connected successfully!');

      // Check if dly_exchange database exists
      const dbCheck = await client.query(`
        SELECT 1 FROM pg_database WHERE datname = 'dly_exchange'
      `);

      if (dbCheck.rows.length > 0) {
        console.log('✅ Database "dly_exchange" exists');
      } else {
        console.log('❌ Database "dly_exchange" does not exist');
        console.log('To create it: CREATE DATABASE dly_exchange;');
      }

      // List all databases
      const dbs = await client.query('SELECT datname FROM pg_database WHERE datistemplate = false');
      console.log('\nAvailable databases:');
      dbs.rows.forEach(row => console.log(`  - ${row.datname}`));

      client.release();
      await pool.end();

      // Update .env file if we found a working connection
      if (connectionString.includes('postgres:')) {
        const workingURL = connectionString.replace('/postgres', '/dly_exchange');
        console.log(`\n💡 Update your .env file with:`);
        console.log(`DATABASE_URL=${workingURL}`);
        return workingURL;
      }

    } catch (error) {
      console.log(`❌ Failed: ${error.message}`);
      await pool.end();
    }
  }

  console.log('\n🔧 PostgreSQL Setup Instructions:');
  console.log('1. Make sure PostgreSQL is running:');
  console.log('   Windows: Check Services (postgresql-x64-15)');
  console.log('   Mac: brew services start postgresql');
  console.log('   Linux: sudo systemctl start postgresql');
  console.log('\n2. Connect to PostgreSQL:');
  console.log('   psql -U postgres');
  console.log('\n3. Create database:');
  console.log('   CREATE DATABASE dly_exchange;');
  console.log('\n4. Update .env file with correct credentials');

  return null;
}

async function checkRedis() {
  console.log('\n🔍 Testing Redis...');
  try {
    const Redis = require('ioredis');
    const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

    await new Promise((resolve, reject) => {
      redis.on('connect', () => {
        console.log('✅ Redis connected');
        resolve();
      });

      redis.on('error', (err) => {
        console.log('❌ Redis connection failed:', err.message);
        console.log('To start Redis:');
        console.log('  Windows: Download and run Redis from https://github.com/microsoftarchive/redis/releases');
        console.log('  Mac: brew install redis && brew services start redis');
        console.log('  Linux: sudo apt install redis-server && sudo systemctl start redis');
        reject(err);
      });

      setTimeout(() => {
        console.log('❌ Redis connection timeout');
        reject(new Error('Timeout'));
      }, 5000);
    });

    await redis.quit();
  } catch (error) {
    // Already handled in event handlers
  }
}

async function main() {
  console.log('🚀 DLY Exchange Environment Setup Check\n');

  console.log('📁 Current directory:', process.cwd());
  console.log('📄 .env DATABASE_URL:', process.env.DATABASE_URL ? 'Set' : 'Not set');
  console.log('📄 .env REDIS_URL:', process.env.REDIS_URL ? 'Set' : 'Not set');

  await testPostgreSQL();
  await checkRedis();

  console.log('\n🎯 Next steps:');
  console.log('1. Fix PostgreSQL connection (see above)');
  console.log('2. Start Redis if needed');
  console.log('3. Run migrations: npm run migrate');
  console.log('4. Start server: npm run dev');
  console.log('5. Test API endpoints');
}

main().catch(console.error);