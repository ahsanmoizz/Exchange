// Test adding an order through the API
const http = require('http');

const orderData = {
  pair: "DLY/USDT",
  side: "buy",
  type: "limit",
  amount: 0.5,
  price: 45000,
  timeInForce: "GTC",
  postOnly: false,
  reduceOnly: false,
  clientOrderId: "test-order-001"
};

const postData = JSON.stringify(orderData);

const options = {
  hostname: 'localhost',
  port: 3002,
  path: '/api/trading/orders',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': postData.length
  }
};

const req = http.request(options, (res) => {
  console.log(`Status: ${res.statusCode}`);

  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    console.log('Response:', data);
  });
});

req.on('error', (error) => {
  console.error('Error:', error);
});

req.write(postData);
req.end();