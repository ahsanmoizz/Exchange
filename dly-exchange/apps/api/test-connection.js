const { Pool } = require('pg');
require('dotenv').config();

async function testConnection() {
  console.log('Testing PostgreSQL connection...');
  console.log('DATABASE_URL:', process.env.DATABASE_URL);

  const connectionStrings = [
    process.env.DATABASE_URL,
    'postgresql://postgres:password@localhost:5432/postgres',
    'postgresql://postgres:@localhost:5432/postgres',
    'postgresql://postgres:postgres@localhost:5432/postgres',
    'postgresql://postgres:admin@localhost:5432/postgres',
    'postgresql://localhost:5432/postgres?user=postgres',
  ];

  for (const connStr of connectionStrings) {
    if (!connStr) continue;

    console.log(`\nTrying: ${connStr.replace(/:([^:@]+)@/, ':****@')}`);

    try {
      const pool = new Pool({ connectionString: connStr });
      const client = await pool.connect();
      console.log('✅ Connected!');

      const result = await client.query('SELECT version()');
      console.log('PostgreSQL version:', result.rows[0].version);

      client.release();
      await pool.end();

      // If we got here, update .env with working connection
      if (connStr !== process.env.DATABASE_URL) {
        console.log(`\n💡 Update .env DATABASE_URL to: ${connStr.replace('/postgres', '/dly_exchange')}`);
      }
      return;

    } catch (error) {
      console.log(`❌ Failed: ${error.message}`);
    }
  }

  console.log('\n🔧 PostgreSQL troubleshooting:');
  console.log('1. Check if PostgreSQL is installed and running');
  console.log('2. On Windows, check Services for "postgresql-x64-15"');
  console.log('3. Try connecting with pgAdmin or another PostgreSQL client');
  console.log('4. Default credentials are often: user=postgres, password=postgres or password');
  console.log('5. If PostgreSQL is not installed, download from: https://www.postgresql.org/download/');
}

testConnection().catch(console.error);