// Test manually interacting with OrderMatchingEngine
const { OrderMatchingEngine } = require('./dist/services/OrderMatchingEngine');
const { mockDbPool, mockRedisClient } = require('./dist/db/mock-adapter');

async function testManualOrder() {
  try {
    console.log('Creating OrderMatchingEngine instance...');
    const engine = new OrderMatchingEngine(mockDbPool, mockRedisClient);

    console.log('Starting engine...');
    await engine.start();

    console.log('Testing order submission...');

    // Try to submit a test order
    const order = await engine.submitOrder({
      userId: '1',
      pair: 'DLY/USDT',
      side: 'buy',
      type: 'limit',
      amount: 0.1,
      price: 45000,
      timeInForce: 'GTC',
      postOnly: false,
      reduceOnly: false
    });

    console.log('Order submitted successfully:', order);

    // Check orderbook
    const orderBook = await engine.getOrderBook('DLY/USDT', 5);
    console.log('Order book:', JSON.stringify(orderBook, null, 2));

    await engine.stop();
  } catch (error) {
    console.error('Error:', error);
  }
}

testManualOrder();