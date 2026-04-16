import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { onRampService } from '../services';
import { authenticate, authorize } from '../middleware/auth';

interface CreateOnRampRequest {
  fiatAmount: number;
  fiatCurrency: string;
  cryptoCurrency: string;
  paymentMethod?: 'credit_card' | 'debit_card' | 'bank_transfer' | 'apple_pay' | 'google_pay';
}

interface CreateOffRampRequest {
  cryptoAmount: number;
  cryptoCurrency: string;
  fiatCurrency: string;
  payoutMethod?: 'bank_transfer' | 'credit_card' | 'debit_card' | 'paypal';
  payoutAccountDetails?: Record<string, any>;
}

interface TransakWebhookRequest {
  event: string;
  data: {
    orderId: string;
    status: string;
    fiatAmount: number;
    fiatCurrency: string;
    cryptoAmount: number;
    cryptoCurrency: string;
    walletAddress: string;
    [key: string]: any;
  };
}

export default async function onrampRoutes(fastify: FastifyInstance) {
  // Get supported currencies
  fastify.get('/currencies', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const [fiatCurrencies, cryptoCurrencies] = await Promise.all([
        onRampService.getSupportedFiatCurrencies(),
        onRampService.getSupportedCryptoCurrencies()
      ]);

      reply.send({
        success: true,
        fiatCurrencies,
        cryptoCurrencies,
      });
    } catch (error: any) {
      console.error('Get currencies error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get supported currencies',
      });
    }
  });

  // Get exchange rate
  fastify.get('/exchange-rate', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { from, to } = request.query as any;

    if (!from || !to) {
      reply.code(400).send({ error: 'Missing from or to currency' });
      return;
    }

    try {
      const rate = await onRampService.getExchangeRate(from, to);

      reply.send({
        success: true,
        from,
        to,
        rate,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      console.error('Get exchange rate error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get exchange rate',
      });
    }
  });

  // Create on-ramp transaction
  fastify.post<{ Body: CreateOnRampRequest }>('/onramp/create', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { fiatAmount, fiatCurrency, cryptoCurrency, paymentMethod } = request.body;
    const user = (request as any).user;

    if (!fiatAmount || !fiatCurrency || !cryptoCurrency) {
      reply.code(400).send({ error: 'Missing required fields' });
      return;
    }

    if (fiatAmount <= 0) {
      reply.code(400).send({ error: 'Amount must be greater than 0' });
      return;
    }

    try {
      const transaction = await onRampService.createOnRampTransaction({
        userId: user.id,
        fiatAmount,
        fiatCurrency,
        cryptoCurrency,
        paymentMethod,
        userEmail: user.email,
        userCountry: user.country,
      });

      reply.send({
        success: true,
        transaction,
        message: 'On-ramp transaction created successfully',
      });
    } catch (error: any) {
      console.error('Create on-ramp error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to create on-ramp transaction',
      });
    }
  });

  // Create off-ramp transaction
  fastify.post<{ Body: CreateOffRampRequest }>('/offramp/create', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { cryptoAmount, cryptoCurrency, fiatCurrency, payoutMethod, payoutAccountDetails } = request.body;
    const user = (request as any).user;

    if (!cryptoAmount || !cryptoCurrency || !fiatCurrency) {
      reply.code(400).send({ error: 'Missing required fields' });
      return;
    }

    if (cryptoAmount <= 0) {
      reply.code(400).send({ error: 'Amount must be greater than 0' });
      return;
    }

    try {
      const transaction = await onRampService.createOffRampTransaction({
        userId: user.id,
        cryptoAmount,
        cryptoCurrency,
        fiatCurrency,
        payoutMethod,
        payoutAccountDetails,
        userEmail: user.email,
        userCountry: user.country,
      });

      reply.send({
        success: true,
        transaction,
        message: 'Off-ramp transaction created successfully',
      });
    } catch (error: any) {
      console.error('Create off-ramp error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to create off-ramp transaction',
      });
    }
  });

  // Get user's on-ramp transactions
  fastify.get('/onramp/transactions', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { limit = 50, offset = 0 } = request.query as any;

    try {
      const transactions = await onRampService.getUserOnRampTransactions(user.id, parseInt(limit), parseInt(offset));

      reply.send({
        success: true,
        transactions,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          total: transactions.length,
        },
      });
    } catch (error: any) {
      console.error('Get on-ramp transactions error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get on-ramp transactions',
      });
    }
  });

  // Get user's off-ramp transactions
  fastify.get('/offramp/transactions', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { limit = 50, offset = 0 } = request.query as any;

    try {
      const transactions = await onRampService.getUserOffRampTransactions(user.id, parseInt(limit), parseInt(offset));

      reply.send({
        success: true,
        transactions,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          total: transactions.length,
        },
      });
    } catch (error: any) {
      console.error('Get off-ramp transactions error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get off-ramp transactions',
      });
    }
  });

  // Get specific on-ramp transaction
  fastify.get<{ Params: { transactionId: string } }>('/onramp/transactions/:transactionId', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { transactionId } = request.params as any;
    const user = (request as any).user;

    try {
      const transaction = await onRampService.getOnRampTransaction(transactionId);

      if (!transaction) {
        reply.code(404).send({ error: 'Transaction not found' });
        return;
      }

      // Check if user owns this transaction
      if (transaction.userId !== user.id && user.role !== 'admin') {
        reply.code(403).send({ error: 'Access denied' });
        return;
      }

      reply.send({
        success: true,
        transaction,
      });
    } catch (error: any) {
      console.error('Get on-ramp transaction error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get transaction',
      });
    }
  });

  // Get specific off-ramp transaction
  fastify.get<{ Params: { transactionId: string } }>('/offramp/transactions/:transactionId', {
    preHandler: [authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { transactionId } = request.params as any;
    const user = (request as any).user;

    try {
      const transaction = await onRampService.getOffRampTransaction(transactionId);

      if (!transaction) {
        reply.code(404).send({ error: 'Transaction not found' });
        return;
      }

      // Check if user owns this transaction
      if (transaction.userId !== user.id && user.role !== 'admin') {
        reply.code(403).send({ error: 'Access denied' });
        return;
      }

      reply.send({
        success: true,
        transaction,
      });
    } catch (error: any) {
      console.error('Get off-ramp transaction error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get transaction',
      });
    }
  });

  // Transak webhook handler
  fastify.post('/webhook/transak', async (request: FastifyRequest, reply: FastifyReply) => {
    const payload = request.body;
    const signature = request.headers['x-transak-signature'] as string;

    if (!signature) {
      reply.code(401).send({ error: 'Missing signature' });
      return;
    }

    try {
      const isValid = await onRampService.handleTransakWebhook(payload, signature);

      if (isValid) {
        reply.send({ success: true, message: 'Webhook processed' });
      } else {
        reply.code(400).send({ error: 'Invalid webhook' });
      }
    } catch (error: any) {
      console.error('Webhook error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to process webhook',
      });
    }
  });

  // Admin: Get all on-ramp transactions
  fastify.get('/admin/onramp/transactions', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { status, userId, limit = 50, offset = 0 } = request.query as any;

    try {
      // In a real implementation, this would query with filters
      // For now, return mock data
      const transactions = [
        {
          id: 'onramp-1',
          userId: 'user-1',
          fiatAmount: 1000,
          fiatCurrency: 'USD',
          cryptoAmount: 10000,
          cryptoCurrency: 'DLY',
          status: 'completed',
          createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
          completedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        },
        {
          id: 'onramp-2',
          userId: 'user-2',
          fiatAmount: 500,
          fiatCurrency: 'EUR',
          cryptoAmount: 4545.45,
          cryptoCurrency: 'DLY',
          status: 'pending',
          createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        },
      ];

      reply.send({
        success: true,
        transactions,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          total: transactions.length,
        },
      });
    } catch (error: any) {
      console.error('Get all on-ramp transactions error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get transactions',
      });
    }
  });

  // Admin: Get all off-ramp transactions
  fastify.get('/admin/offramp/transactions', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { status, userId, limit = 50, offset = 0 } = request.query as any;

    try {
      // In a real implementation, this would query with filters
      // For now, return mock data
      const transactions = [
        {
          id: 'offramp-1',
          userId: 'user-1',
          cryptoAmount: 5000,
          cryptoCurrency: 'DLY',
          fiatAmount: 500,
          fiatCurrency: 'USD',
          status: 'completed',
          createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
          completedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        },
        {
          id: 'offramp-2',
          userId: 'user-3',
          cryptoAmount: 10000,
          cryptoCurrency: 'DLY',
          fiatAmount: 1000,
          fiatCurrency: 'USD',
          status: 'processing',
          createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        },
      ];

      reply.send({
        success: true,
        transactions,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          total: transactions.length,
        },
      });
    } catch (error: any) {
      console.error('Get all off-ramp transactions error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get transactions',
      });
    }
  });

  // Admin: Get on/off ramp statistics
  fastify.get('/admin/stats', {
    preHandler: [authenticate, authorize(['admin', 'moderator'])],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const [onRampStats, offRampStats] = await Promise.all([
        onRampService.getOnRampStats(),
        onRampService.getOffRampStats()
      ]);

      reply.send({
        success: true,
        onRamp: onRampStats,
        offRamp: offRampStats,
        totalVolume: onRampStats.totalVolume + offRampStats.totalVolume,
        totalTransactions: onRampStats.totalTransactions + offRampStats.totalTransactions,
      });
    } catch (error: any) {
      console.error('Get ramp stats error:', error);
      reply.code(400).send({
        success: false,
        error: error.message || 'Failed to get statistics',
      });
    }
  });
}