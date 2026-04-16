const sqlite3 = require('sqlite3').verbose();
const { open } = require('sqlite');
const fs = require('fs');
const path = require('path');

async function setupSQLite() {
  console.log('🚀 Setting up SQLite database for development...');

  const dbPath = path.join(__dirname, 'dev.db');
  console.log(`Database path: ${dbPath}`);

  // Remove existing database file if it exists
  if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
    console.log('Removed existing database file');
  }

  const db = await open({
    filename: dbPath,
    driver: sqlite3.Database
  });

  console.log('📝 Creating tables...');

  // Create users table
  await db.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      first_name TEXT,
      last_name TEXT,
      phone TEXT,
      country TEXT,
      date_of_birth TEXT,
      kyc_status TEXT DEFAULT 'pending',
      kyc_level TEXT DEFAULT 'tier1',
      kyc_verified_at TEXT,
      is_active BOOLEAN DEFAULT true,
      is_admin BOOLEAN DEFAULT false,
      two_factor_enabled BOOLEAN DEFAULT false,
      two_factor_secret TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create markets table
  await db.exec(`
    CREATE TABLE markets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      symbol TEXT UNIQUE NOT NULL,
      base_currency TEXT NOT NULL,
      quote_currency TEXT NOT NULL,
      min_order_amount REAL DEFAULT 0.0001,
      max_order_amount REAL DEFAULT 1000000,
      price_precision INTEGER DEFAULT 8,
      amount_precision INTEGER DEFAULT 8,
      is_active BOOLEAN DEFAULT true,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create orders table
  await db.exec(`
    CREATE TABLE orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      market_id INTEGER NOT NULL,
      order_type TEXT NOT NULL CHECK (order_type IN ('limit', 'market')),
      side TEXT NOT NULL CHECK (side IN ('buy', 'sell')),
      price REAL,
      amount REAL NOT NULL,
      filled_amount REAL DEFAULT 0,
      status TEXT DEFAULT 'open' CHECK (status IN ('open', 'partially_filled', 'filled', 'cancelled', 'rejected')),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users (id),
      FOREIGN KEY (market_id) REFERENCES markets (id)
    )
  `);

  // Create trades table
  await db.exec(`
    CREATE TABLE trades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      market_id INTEGER NOT NULL,
      buyer_order_id INTEGER,
      seller_order_id INTEGER,
      price REAL NOT NULL,
      amount REAL NOT NULL,
      taker_side TEXT CHECK (taker_side IN ('buy', 'sell')),
      maker_fee REAL DEFAULT 0.00075,
      taker_fee REAL DEFAULT 0.001,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (market_id) REFERENCES markets (id),
      FOREIGN KEY (buyer_order_id) REFERENCES orders (id),
      FOREIGN KEY (seller_order_id) REFERENCES orders (id)
    )
  `);

  // Create user_balances table
  await db.exec(`
    CREATE TABLE user_balances (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      currency TEXT NOT NULL,
      available_balance REAL DEFAULT 0,
      locked_balance REAL DEFAULT 0,
      total_balance REAL GENERATED ALWAYS AS (available_balance + locked_balance) VIRTUAL,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, currency),
      FOREIGN KEY (user_id) REFERENCES users (id)
    )
  `);

  // Create price_history table
  await db.exec(`
    CREATE TABLE price_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      market_id INTEGER NOT NULL,
      price REAL NOT NULL,
      volume REAL DEFAULT 0,
      timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
      source TEXT DEFAULT 'aggregated',
      FOREIGN KEY (market_id) REFERENCES markets (id)
    )
  `);

  // Insert sample data
  console.log('📊 Inserting sample data...');

  // Insert a sample user
  await db.run(`
    INSERT INTO users (email, username, password_hash, first_name, last_name, is_active)
    VALUES ('test@example.com', 'testuser', '$2b$10$hashedpassword', 'Test', 'User', true)
  `);

  // Insert sample markets
  await db.run(`
    INSERT INTO markets (symbol, base_currency, quote_currency)
    VALUES ('BTC/USD', 'BTC', 'USD')
  `);

  await db.run(`
    INSERT INTO markets (symbol, base_currency, quote_currency)
    VALUES ('ETH/USD', 'ETH', 'USD')
  `);

  // Insert sample balances for test user
  await db.run(`
    INSERT INTO user_balances (user_id, currency, available_balance)
    VALUES (1, 'USD', 10000)
  `);

  await db.run(`
    INSERT INTO user_balances (user_id, currency, available_balance)
    VALUES (1, 'BTC', 1)
  `);

  // Insert sample price data
  await db.run(`
    INSERT INTO price_history (market_id, price, volume, timestamp)
    VALUES (1, 50000, 10, datetime('now', '-1 hour'))
  `);

  await db.run(`
    INSERT INTO price_history (market_id, price, volume, timestamp)
    VALUES (1, 51000, 15, datetime('now', '-30 minutes'))
  `);

  await db.run(`
    INSERT INTO price_history (market_id, price, volume, timestamp)
    VALUES (1, 52000, 20, datetime('now'))
  `);

  console.log('✅ SQLite database setup complete!');
  console.log('\n📋 Sample data:');
  console.log('- User: test@example.com / testuser');
  console.log('- Markets: BTC/USD, ETH/USD');
  console.log('- Balances: 10,000 USD, 1 BTC');
  console.log('- Price history for BTC/USD');

  await db.close();

  console.log('\n🔧 To use this database, update your .env file:');
  console.log('DATABASE_URL=sqlite://./dev.db');
  console.log('\nNote: This is for development/testing only.');
  console.log('For production, use PostgreSQL as specified in the original setup.');
}

setupSQLite().catch(console.error);