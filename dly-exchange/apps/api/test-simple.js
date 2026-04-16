console.log('Testing...');
try {
  require('dotenv').config();
  console.log('dotenv loaded');

  const { Pool } = require('pg');
  console.log('pg loaded');

  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/dly_exchange'
  });

  console.log('Trying to connect...');
  pool.connect((err, client, release) => {
    if (err) {
      console.error('Connection error:', err.message);
    } else {
      console.log('Connected!');
      client.query('SELECT 1 as test', (err, result) => {
        if (err) {
          console.error('Query error:', err.message);
        } else {
          console.log('Query result:', result.rows[0]);
        }
        release();
        pool.end();
      });
    }
  });
} catch (e) {
  console.error('Error:', e.message);
}