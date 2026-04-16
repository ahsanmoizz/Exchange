import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import { config } from 'dotenv';
import { healthCheck, closeDatabaseConnections } from './db';
import { initializeServices, shutdownServices } from './services';
import authRoutes from './routes/auth';
import tradingRoutes from './routes/trading';
import stakingRoutes from './routes/staking';
import kycRoutes from './routes/kyc';
import priceRoutes from './routes/price';
import web3Routes from './routes/web3';
import onrampRoutes from './routes/onramp';
import portfolioRoutes from './routes/portfolio';
import feeRoutes from './routes/fee';
import notificationRoutes from './routes/notifications';
import adminRoutes from './routes/admin';
import { orderMatchingEngine, priceOracleService, stakingService, kycService, web3Service } from './services';

// Load environment variables
config();

const fastify = Fastify({
  logger: true,
});

// Register plugins
fastify.register(cors, {
  origin: process.env.NODE_ENV === 'production'
    ? ['https://your-domain.com']
    : ['http://localhost:3000'],
  credentials: true,
});

fastify.register(helmet);
fastify.register(websocket);

fastify.register(jwt, {
  secret: process.env.JWT_SECRET || 'your-jwt-secret',
});

fastify.register(rateLimit, {
  max: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  timeWindow: process.env.RATE_LIMIT_WINDOW_MS || '1 minute',
});

// Add authenticate method to fastify instance for route usage
fastify.decorate('authenticate', async (request, reply) => {
  try {
    await request.jwtVerify();
  } catch (error) {
    reply.code(401).send({ error: 'Invalid or expired token' });
  }
});

// Health check endpoint
fastify.get('/health', async () => {
  return { status: 'ok', timestamp: new Date().toISOString() };
});

// Register API routes
fastify.register(authRoutes, { prefix: '/api/auth' });
fastify.register(tradingRoutes, { prefix: '/api/trading' });
fastify.register(stakingRoutes, { prefix: '/api/staking' });
fastify.register(kycRoutes, { prefix: '/api/kyc' });
fastify.register(priceRoutes, { prefix: '/api/price' });
fastify.register(web3Routes, { prefix: '/api/web3' });
fastify.register(onrampRoutes, { prefix: '/api/onramp' });
fastify.register(portfolioRoutes, { prefix: '/api/portfolio' });
fastify.register(feeRoutes, { prefix: '/api/fee' });
fastify.register(notificationRoutes, { prefix: '/api/notifications' });
fastify.register(adminRoutes, { prefix: '/api/admin' });

// WebSocket endpoint for real-time data
fastify.register(async (fastify) => {
  fastify.get('/ws', { websocket: true }, (connection, req) => {
    const clientId = Math.random().toString(36).substring(7);
    console.log(`WebSocket client connected: ${clientId}`);

    // Send initial connection message
    connection.socket.send(JSON.stringify({
      type: 'connected',
      clientId,
      message: 'Connected to DLY Exchange WebSocket',
      timestamp: Date.now(),
    }));

    // Subscribe to real-time events from services
    const priceUpdateHandler = (data: any) => {
      connection.socket.send(JSON.stringify({
        type: 'price_update',
        data,
        timestamp: Date.now(),
      }));
    };

    const tradeUpdateHandler = (data: any) => {
      connection.socket.send(JSON.stringify({
        type: 'trade_update',
        data,
        timestamp: Date.now(),
      }));
    };

    const orderBookUpdateHandler = (data: any) => {
      connection.socket.send(JSON.stringify({
        type: 'orderbook_update',
        data,
        timestamp: Date.now(),
      }));
    };

    const blockchainEventHandler = (data: any) => {
      connection.socket.send(JSON.stringify({
        type: 'blockchain_event',
        data,
        timestamp: Date.now(),
      }));
    };

    // Subscribe to service events
    priceOracleService.on('priceUpdate', priceUpdateHandler);
    orderMatchingEngine.on('trade', tradeUpdateHandler);
    orderMatchingEngine.on('orderbook', orderBookUpdateHandler);
    web3Service.on('blockchainEvent', blockchainEventHandler);

    connection.socket.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());
        console.log(`WebSocket message from ${clientId}:`, data);

        // Handle subscription requests
        if (data.type === 'subscribe') {
          const { channel, pair } = data;
          connection.socket.send(JSON.stringify({
            type: 'subscription_confirmed',
            channel,
            pair,
            timestamp: Date.now(),
          }));
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    connection.socket.on('close', () => {
      console.log(`WebSocket client disconnected: ${clientId}`);

      // Unsubscribe from service events
      priceOracleService.off('priceUpdate', priceUpdateHandler);
      orderMatchingEngine.off('trade', tradeUpdateHandler);
      orderMatchingEngine.off('orderbook', orderBookUpdateHandler);
      web3Service.off('blockchainEvent', blockchainEventHandler);
    });
  });
});

// Start server
const start = async () => {
  try {
    // Initialize database connections
    console.log('Initializing database connections...');
    const dbHealth = await healthCheck();
    if (!dbHealth.postgres || !dbHealth.redis) {
      throw new Error(`Database connection failed: PostgreSQL=${dbHealth.postgres}, Redis=${dbHealth.redis}`);
    }
    console.log('Database connections established');

    // Initialize services
    console.log('Initializing services...');
    await initializeServices();
    console.log('Services initialized');

    const port = Number(process.env.PORT) || 3001;
    await fastify.listen({ port, host: '0.0.0.0' });
    console.log(`🚀 Server running on http://localhost:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

// Graceful shutdown
const shutdown = async () => {
  console.log('Shutting down server...');

  try {
    // Close Fastify server
    await fastify.close();
    console.log('Fastify server closed');

    // Shutdown services
    await shutdownServices();
    console.log('Services shut down');

    // Close database connections
    await closeDatabaseConnections();
    console.log('Database connections closed');

    console.log('Server shutdown complete');
    process.exit(0);
  } catch (error) {
    console.error('Error during shutdown:', error);
    process.exit(1);
  }
};

// Handle shutdown signals
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

start();