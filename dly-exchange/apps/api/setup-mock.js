const fs = require('fs');
const path = require('path');

console.log('🚀 Setting up mock database for development...');

// Create a simple mock database file
const mockData = {
  users: [
    {
      id: 1,
      email: 'test@example.com',
      username: 'testuser',
      password_hash: '$2b$10$hashedpassword',
      first_name: 'Test',
      last_name: 'User',
      is_active: true,
      is_admin: false,
      created_at: new Date().toISOString()
    }
  ],
  markets: [
    {
      id: 1,
      symbol: 'BTC/USD',
      base_currency: 'BTC',
      quote_currency: 'USD',
      min_order_amount: 0.0001,
      max_order_amount: 1000000,
      price_precision: 8,
      amount_precision: 8,
      is_active: true,
      created_at: new Date().toISOString()
    },
    {
      id: 2,
      symbol: 'ETH/USD',
      base_currency: 'ETH',
      quote_currency: 'USD',
      min_order_amount: 0.0001,
      max_order_amount: 1000000,
      price_precision: 8,
      amount_precision: 8,
      is_active: true,
      created_at: new Date().toISOString()
    }
  ],
  user_balances: [
    {
      id: 1,
      user_id: 1,
      currency: 'USD',
      available_balance: 10000,
      locked_balance: 0
    },
    {
      id: 2,
      user_id: 1,
      currency: 'BTC',
      available_balance: 1,
      locked_balance: 0
    }
  ],
  orders: [],
  trades: [],
  price_history: [
    {
      id: 1,
      market_id: 1,
      price: 50000,
      volume: 10,
      timestamp: new Date(Date.now() - 3600000).toISOString(),
      source: 'aggregated'
    },
    {
      id: 2,
      market_id: 1,
      price: 51000,
      volume: 15,
      timestamp: new Date(Date.now() - 1800000).toISOString(),
      source: 'aggregated'
    },
    {
      id: 3,
      market_id: 1,
      price: 52000,
      volume: 20,
      timestamp: new Date().toISOString(),
      source: 'aggregated'
    }
  ]
};

const dbPath = path.join(__dirname, 'mock-db.json');
fs.writeFileSync(dbPath, JSON.stringify(mockData, null, 2));

console.log('✅ Mock database created at:', dbPath);
console.log('\n📋 Sample data:');
console.log('- User: test@example.com / testuser');
console.log('- Markets: BTC/USD, ETH/USD');
console.log('- Balances: 10,000 USD, 1 BTC');
console.log('- Price history for BTC/USD');
console.log('\n🔧 To use this mock database, update your .env file:');
console.log('DATABASE_URL=mock://./mock-db.json');
console.log('\nNote: This is for development/testing only.');
console.log('The trading endpoints will work with in-memory data.');