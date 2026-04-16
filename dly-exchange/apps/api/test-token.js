// Simple JWT token generator using the same secret as the server
const jwt = require('jsonwebtoken');

const secret = 'your-super-secret-jwt-key-change-this-in-production';
const payload = {
  id: '1',
  email: 'test@example.com',
  role: 'user',
  walletAddress: '0xabcdef1234567890abcdef1234567890abcdef12'
};

const token = jwt.sign(payload, secret, { expiresIn: '1h' });

console.log('JWT Token:');
console.log(token);
console.log('\nTest command:');
console.log(`curl -X GET "http://localhost:3002/api/trading/orderbook?pair=DLY/USDT&depth=5" \\`);
console.log(`  -H "Authorization: Bearer ${token}" \\`);
console.log(`  -H "Content-Type: application/json"`);