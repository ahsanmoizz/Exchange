import { dbPool } from './index';
import { readFileSync } from 'fs';
import { join } from 'path';
import { config } from 'dotenv';

config();

async function runMigration() {
  console.log('🚀 Starting database migrations...');

  const client = await dbPool.connect();

  try {
    await client.query('BEGIN');

    // Create migrations table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Get already applied migrations
    const appliedResult = await client.query('SELECT name FROM migrations ORDER BY id');
    const appliedMigrations = new Set(appliedResult.rows.map(row => row.name));

    // Migration files in order
    const migrationFiles = [
      '001_enhance_schema.sql',
      '002_auth_system.sql',
      '003_price_oracle_enhancement.sql',
      '004_trading_engine_enhancement.sql'
    ];

    for (const migrationFile of migrationFiles) {
      if (appliedMigrations.has(migrationFile)) {
        console.log(`✅ Migration ${migrationFile} already applied`);
        continue;
      }

      console.log(`📝 Applying migration: ${migrationFile}`);

      const migrationPath = join(__dirname, 'migrations', migrationFile);
      console.log(`Reading migration from: ${migrationPath}`);

      try {
        const migrationSQL = readFileSync(migrationPath, 'utf8');
        console.log(`Migration SQL length: ${migrationSQL.length} characters`);

        // Execute the entire migration as one query
        await client.query(migrationSQL);

        // Record migration
        await client.query('INSERT INTO migrations (name) VALUES ($1)', [migrationFile]);
        console.log(`✅ Applied migration: ${migrationFile}`);
      } catch (fileError) {
        console.error(`❌ Error reading migration file ${migrationFile}:`, fileError);
        throw fileError;
      }
    }

    await client.query('COMMIT');
    console.log('🎉 All migrations completed successfully');

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    client.release();
    await dbPool.end();
  }
}

// Handle unhandled promise rejections
process.on('unhandledRejection', (error) => {
  console.error('Unhandled promise rejection:', error);
  process.exit(1);
});

runMigration().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});