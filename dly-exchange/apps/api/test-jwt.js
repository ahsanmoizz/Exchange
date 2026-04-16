const jwt = require('jsonwebtoken');

// Create a test JWT token for user id 1
const secret = process.env.JWT_SECRET || 'test-secret-key-change-in-production';
const payload = {
  id: '1',
  email: 'test@example.com',
  role: 'user',
  walletAddress: '0xabcdef1234567890abcdef1234567890abcdef12'
};

const token = jwt.sign(payload, secret, { expiresIn: '1h' });

console.log('Test JWT Token:');
console.log(token);
console.log('\nUse this token in Authorization header:');
console.log(`Authorization: Bearer ${token}`);

// Also create a simple test script
const testScript = `
// Test orderbook endpoint with curl
curl -X GET "http://localhost:3002/api/trading/orderbook?pair=DLY/USDT&depth=5" \\
  -H "Authorization: Bearer ${token}" \\
  -H "Content-Type: application/json"
`;

console.log('\nTest command:');
console.log(testScript);