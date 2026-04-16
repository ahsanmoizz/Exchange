console.log('Testing Node.js environment...');
console.log('Node version:', process.version);

try {
  require('dotenv').config();
  console.log('dotenv loaded');

  const { Pool } = require('pg');
  console.log('pg module loaded');

  console.log('DATABASE_URL:', process.env.DATABASE_URL ? 'Set' : 'Not set');
} catch (error) {
  console.error('Error:', error.message);
}