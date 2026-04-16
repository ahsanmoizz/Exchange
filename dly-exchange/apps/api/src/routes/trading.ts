import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { orderMatchingEngine } from '../services';
import { authenticate, requireKYCLevel } from '../middleware/auth';

interface SubmitOrderRequest {
  pair: string;
  side: 'buy' | 'sell';
  type: 'market' | 'limit';
  amount: number;
  price?: number;
  timeInForce?: 'GTC' | 'IOC' | 'FOK';
  postOnly?: boolean;
  reduceOnly?: boolean;
  clientOrderId?: string;
}

interface CancelOrderRequest {
  orderId: string;
}

interface GetOrderBookRequest {
  pair: string;
  depth?: number;
}

export default async function tradingRoutes(fastify: FastifyInstance) {
  // Submit new order
  fastify.post<{ Body: SubmitOrderRequest }>('/orders', {
    preHandler: [authenticate, requireKYCLevel('tier1')],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { pair, side, type, amount, price, timeInForce, postOnly, reduceOnly, clientOrderId } = request.body;
    const user = (request as any).user;

    try {
      // Validate order parameters
      if (amount <= 0) {
        reply.code(400).send({ error: 'Amount must be greater than 0' });
        return;
      }

      if (type === 'limit' && (!price || price <= 0)) {
        reply.code(400).send({ error: 'Price is required for limit orders' });
        return;
      }

      // Submit order to matching engine
      const order = await orderMatchingEngine.submitOrder({
        userId: user.id,
        pair,
        side,
        type,
        amount,
        price: type === 'limit' ? price : 0, // Price is required for limit orders
        timeInForce: timeInForce || 'GTC',
        postOnly: postOnly || false,
        reduceOnly: reduceOnly || false,
        clientOrderId: clientOrderId
      });

      reply.send({
        success: true,
        order,
      });
    } catch (error: any) {
      console.error('Submit order error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to submit order',
      });
    }
  });

  // Cancel order
  fastify.post<{ Body: CancelOrderRequest }>('/orders/cancel', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { orderId } = request.body;
    const user = (request as any).user;

    try {
      const success = await orderMatchingEngine.cancelOrder(orderId, user.id);

      if (success) {
        reply.send({
          success: true,
          message: 'Order cancelled successfully',
        });
      } else {
        reply.code(404).send({
          success: false,
          error: 'Order not found or cannot be cancelled',
        });
      }
    } catch (error: any) {
      console.error('Cancel order error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to cancel order',
      });
    }
  });

  // Get order book
  fastify.get<{ Querystring: GetOrderBookRequest }>('/orderbook', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { pair, depth = 50 } = request.query;

    try {
      const orderBook = await orderMatchingEngine.getOrderBook(pair, depth);

      reply.send({
        success: true,
        pair,
        orderBook,
      });
    } catch (error: any) {
      console.error('Get order book error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get order book',
      });
    }
  });

  // Test endpoint - get order book without authentication
  fastify.get<{ Querystring: GetOrderBookRequest }>('/orderbook-test', {
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { pair, depth = 50 } = request.query;

    try {
      const orderBook = await orderMatchingEngine.getOrderBook(pair, depth);

      reply.send({
        success: true,
        pair,
        orderBook,
      });
    } catch (error: any) {
      console.error('Get order book error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get order book',
      });
    }
  });

  // Test endpoint - submit order without authentication
  fastify.post<{ Body: SubmitOrderRequest }>('/orders-test', {
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { pair, side, type, amount, price, timeInForce, postOnly, reduceOnly, clientOrderId } = request.body;

    try {
      // Validate order parameters
      if (amount <= 0) {
        reply.code(400).send({ error: 'Amount must be greater than 0' });
        return;
      }

      if (type === 'limit' && (!price || price <= 0)) {
        reply.code(400).send({ error: 'Price is required for limit orders' });
        return;
      }

      // Submit order to matching engine with test user ID
      const order = await orderMatchingEngine.submitOrder({
        userId: '1',
        pair,
        side,
        type,
        amount,
        price: price || 0,
        timeInForce: timeInForce || 'GTC',
        postOnly: postOnly || false,
        reduceOnly: reduceOnly || false,
      });

      reply.send({
        success: true,
        order,
      });
    } catch (error: any) {
      console.error('Submit order error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to submit order',
      });
    }
  });

  // Get user's open orders
  fastify.get('/orders/open', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;

    try {
      const openOrders = await orderMatchingEngine.getUserOrders(user.id);

      reply.send({
        success: true,
        orders: openOrders,
      });
    } catch (error: any) {
      console.error('Get open orders error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get open orders',
      });
    }
  });

  // Get user's trade history
  fastify.get('/trades/history', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { limit = 50 } = request.query as any;

    try {
      const trades = await orderMatchingEngine.getUserTrades(user.id, limit);

      reply.send({
        success: true,
        trades,
        metadata: {
          count: trades.length,
          limit,
        },
      });
    } catch (error: any) {
      console.error('Get trade history error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get trade history',
      });
    }
  });

  // Get market pairs
  fastify.get('/markets', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      // Supported pairs are hardcoded in OrderMatchingEngine
      const pairs = ['DLY/USDT', 'DLY/BTC', 'DLY/ETH', 'DLY/BNB', 'DLY/USDC', 'DLY/PKR', 'DLY/AED', 'DLY/EUR'];

      reply.send({
        success: true,
        pairs,
      });
    } catch (error: any) {
      console.error('Get markets error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get markets',
      });
    }
  });

  // Get recent trades (public endpoint)
  fastify.get<{ Querystring: { pair: string; limit?: number } }>('/trades/recent', async (request: FastifyRequest, reply: FastifyReply) => {
    const { pair, limit = 50 } = request.query;

    try {
      // Get recent trades from database
      const result = await orderMatchingEngine.getRecentTradesFromDatabase(pair, limit);

      reply.send({
        success: true,
        pair,
        trades: result,
        metadata: {
          count: result.length,
          limit,
        },
      });
    } catch (error: any) {
      console.error('Get recent trades error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get recent trades',
      });
    }
  });

  // Get user balance for trading
  fastify.get('/balance', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;

    try {
      // Get all balances for user
      const result = await orderMatchingEngine.getUserBalances(user.id);

      reply.send({
        success: true,
        balances: result,
      });
    } catch (error: any) {
      console.error('Get balance error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get balance',
      });
    }
  });
}