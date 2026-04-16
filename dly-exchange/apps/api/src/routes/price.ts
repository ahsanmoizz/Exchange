import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { priceOracleService } from '../services';

interface GetPriceParams {
  pair: string;
}

interface GetPriceHistoryParams {
  pair: string;
  timeframe: '1h' | '24h' | '7d' | '30d';
}

interface GetMarketDataParams {
  token: string;
}

export default async function priceRoutes(fastify: FastifyInstance) {
  // Get current price for a trading pair
  fastify.get<{ Params: GetPriceParams }>('/:pair', async (request, reply) => {
    const { pair } = request.params;

    try {
      const price = await priceOracleService.getPrice(pair);

      if (!price) {
        reply.code(404).send({ error: `Price not found for pair: ${pair}` });
        return;
      }

      reply.send({
        success: true,
        data: price,
        message: `Current price for ${pair}`,
      });
    } catch (error: any) {
      console.error(`Error getting price for ${pair}:`, error);
      reply.code(500).send({ error: error.message || 'Failed to get price' });
    }
  });

  // Get price history for a trading pair
  fastify.get<{ Params: GetPriceHistoryParams }>('/:pair/history/:timeframe', async (request, reply) => {
    const { pair, timeframe } = request.params;

    // Validate timeframe
    const validTimeframes = ['1h', '24h', '7d', '30d'];
    if (!validTimeframes.includes(timeframe)) {
      reply.code(400).send({
        error: 'Invalid timeframe',
        validTimeframes
      });
      return;
    }

    try {
      const history = await priceOracleService.getPriceHistory(pair, timeframe as any);

      reply.send({
        success: true,
        data: history,
        message: `Price history for ${pair} (${timeframe})`,
        metadata: {
          pair,
          timeframe,
          count: history.length,
          from: history.length > 0 ? history[0].timestamp : null,
          to: history.length > 0 ? history[history.length - 1].timestamp : null,
        },
      });
    } catch (error: any) {
      console.error(`Error getting price history for ${pair}:`, error);
      reply.code(500).send({ error: error.message || 'Failed to get price history' });
    }
  });

  // Get market data for a token (currently only DLY supported)
  fastify.get<{ Params: GetMarketDataParams }>('/market/:token', async (request, reply) => {
    const { token } = request.params;

    if (token.toUpperCase() !== 'DLY') {
      reply.code(400).send({
        error: 'Only DLY token market data is currently supported',
        supportedTokens: ['DLY']
      });
      return;
    }

    try {
      const marketData = await priceOracleService.getDLYMarketData();

      reply.send({
        success: true,
        data: marketData,
        message: `Market data for ${token}`,
      });
    } catch (error: any) {
      console.error(`Error getting market data for ${token}:`, error);
      reply.code(500).send({ error: error.message || 'Failed to get market data' });
    }
  });

  // Get all current prices (summary)
  fastify.get('/summary', async (request, reply) => {
    try {
      const supportedPairs = ['DLY/USDT', 'BTC/USDT', 'ETH/USDT', 'BNB/USDT'];
      const prices: Record<string, any> = {};

      for (const pair of supportedPairs) {
        const price = await priceOracleService.getPrice(pair);
        if (price) {
          prices[pair] = price;
        }
      }

      reply.send({
        success: true,
        data: prices,
        message: 'Current price summary',
        metadata: {
          count: Object.keys(prices).length,
          pairs: Object.keys(prices),
          timestamp: new Date(),
        },
      });
    } catch (error: any) {
      console.error('Error getting price summary:', error);
      reply.code(500).send({ error: error.message || 'Failed to get price summary' });
    }
  });

  // Get supported trading pairs
  fastify.get('/pairs', async (request, reply) => {
    try {
      const supportedPairs = ['DLY/USDT', 'BTC/USDT', 'ETH/USDT', 'BNB/USDT'];

      reply.send({
        success: true,
        data: supportedPairs,
        message: 'Supported trading pairs',
        metadata: {
          count: supportedPairs.length,
        },
      });
    } catch (error: any) {
      console.error('Error getting supported pairs:', error);
      reply.code(500).send({ error: error.message || 'Failed to get supported pairs' });
    }
  });

  // Health check for price oracle
  fastify.get('/health', async (request, reply) => {
    try {
      // Try to get a price to verify service is working
      const price = await priceOracleService.getPrice('DLY/USDT');

      reply.send({
        success: true,
        data: {
          status: 'healthy',
          service: 'price-oracle',
          timestamp: new Date(),
          lastPrice: price ? price.timestamp : null,
        },
        message: 'Price oracle service is healthy',
      });
    } catch (error: any) {
      console.error('Price oracle health check failed:', error);
      reply.code(503).send({
        success: false,
        error: 'Price oracle service is unhealthy',
        details: error.message,
      });
    }
  });
}