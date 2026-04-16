import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { web3Service } from '../services';
import { dbPool } from '../db';

interface GenerateNonceRequest {
  walletAddress: string;
}

interface VerifySignatureRequest {
  walletAddress: string;
  signature: string;
  nonce: string;
}

interface GetBalanceRequest {
  currency: string;
}

interface StakeTokensRequest {
  poolId: string;
  amount: string;
}

interface UnstakeTokensRequest {
  positionId: string;
}

interface ClaimRewardsRequest {
  positionId: string;
}

interface CreateEscrowRequest {
  recipientAddress: string;
  amount: string;
  unlockTime: number;
  description?: string;
}

interface ReleaseEscrowRequest {
  escrowId: string;
}

interface CancelEscrowRequest {
  escrowId: string;
}

interface TransferTokensRequest {
  recipientAddress: string;
  amount: string;
}

interface ApproveTokensRequest {
  spenderAddress: string;
  amount: string;
}

interface GetTransactionRequest {
  txHash: string;
}

interface GetGasPriceRequest {
  speed?: 'slow' | 'standard' | 'fast' | 'urgent';
}

interface EstimateGasRequest {
  to: string;
  data: string;
  value?: string;
}

interface GetContractEventsRequest {
  contractAddress: string;
  eventName: string;
  fromBlock?: number;
  toBlock?: number;
}

export default async function web3Routes(fastify: FastifyInstance) {
  // Generate nonce for wallet authentication
  fastify.post<{ Body: GenerateNonceRequest }>('/nonce', async (request, reply) => {
    const { walletAddress } = request.body;

    try {
      const nonce = await web3Service.generateNonce(walletAddress);
      reply.send({ nonce });
    } catch (error: any) {
      console.error('Generate nonce error:', error);
      reply.code(500).send({ error: error.message || 'Failed to generate nonce' });
    }
  });

  // Verify wallet signature
  fastify.post<{ Body: VerifySignatureRequest }>('/verify', async (request, reply) => {
    const { walletAddress, signature, nonce } = request.body;

    try {
      const isValid = await web3Service.verifySignature(walletAddress, signature, nonce);
      reply.send({ valid: isValid });
    } catch (error: any) {
      console.error('Verify signature error:', error);
      reply.code(400).send({ error: error.message || 'Signature verification failed' });
    }
  });

  // Get wallet balance (requires authentication)
  fastify.get<{ Querystring: GetBalanceRequest }>('/balance', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { currency } = request.query as GetBalanceRequest;

    try {
      // Get user's wallet address
      const userResult = await dbPool.query(
        'SELECT wallet_address FROM users WHERE id = $1',
        [user.id]
      );

      if (userResult.rows.length === 0) {
        reply.code(404).send({ error: 'User not found' });
        return;
      }

      const walletAddress = userResult.rows[0].wallet_address;
      const balance = await web3Service.getTokenBalance(walletAddress, currency);
      reply.send({ balance: balance.toString() });
    } catch (error: any) {
      console.error('Get balance error:', error);
      reply.code(500).send({ error: error.message || 'Failed to get balance' });
    }
  });

  // Stake tokens (requires authentication)
  fastify.post<{ Body: StakeTokensRequest }>('/stake', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { poolId, amount } = request.body;

    try {
      // Get user's wallet address
      const userResult = await dbPool.query(
        'SELECT wallet_address FROM users WHERE id = $1',
        [user.id]
      );

      if (userResult.rows.length === 0) {
        reply.code(404).send({ error: 'User not found' });
        return;
      }

      const walletAddress = userResult.rows[0].wallet_address;
      const txHash = await web3Service.stakeTokens(walletAddress, poolId, amount);

      reply.send({
        transactionHash: txHash,
        message: 'Staking transaction submitted successfully'
      });
    } catch (error: any) {
      console.error('Stake tokens error:', error);
      reply.code(500).send({ error: error.message || 'Failed to stake tokens' });
    }
  });

  // Unstake tokens (requires authentication)
  fastify.post<{ Body: UnstakeTokensRequest }>('/unstake', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { positionId } = request.body;

    try {
      // Get user's wallet address
      const userResult = await dbPool.query(
        'SELECT wallet_address FROM users WHERE id = $1',
        [user.id]
      );

      if (userResult.rows.length === 0) {
        reply.code(404).send({ error: 'User not found' });
        return;
      }

      const walletAddress = userResult.rows[0].wallet_address;
      const txHash = await web3Service.unstakeTokens(walletAddress, positionId);

      reply.send({
        transactionHash: txHash,
        message: 'Unstaking transaction submitted successfully'
      });
    } catch (error: any) {
      console.error('Unstake tokens error:', error);
      reply.code(500).send({ error: error.message || 'Failed to unstake tokens' });
    }
  });

  // Claim staking rewards (requires authentication)
  fastify.post<{ Body: ClaimRewardsRequest }>('/rewards/claim', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { positionId } = request.body;

    try {
      // Get user's wallet address
      const userResult = await dbPool.query(
        'SELECT wallet_address FROM users WHERE id = $1',
        [user.id]
      );

      if (userResult.rows.length === 0) {
        reply.code(404).send({ error: 'User not found' });
        return;
      }

      const walletAddress = userResult.rows[0].wallet_address;
      const txHash = await web3Service.claimRewards(walletAddress, positionId);

      reply.send({
        transactionHash: txHash,
        message: 'Rewards claim transaction submitted successfully'
      });
    } catch (error: any) {
      console.error('Claim rewards error:', error);
      reply.code(500).send({ error: error.message || 'Failed to claim rewards' });
    }
  });

  // Create escrow transaction (requires authentication)
  fastify.post<{ Body: CreateEscrowRequest }>('/escrow/create', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { recipientAddress, amount, unlockTime, description } = request.body;

    try {
      // Get user's wallet address
      const userResult = await dbPool.query(
        'SELECT wallet_address FROM users WHERE id = $1',
        [user.id]
      );

      if (userResult.rows.length === 0) {
        reply.code(404).send({ error: 'User not found' });
        return;
      }

      const senderAddress = userResult.rows[0].wallet_address;
      const txHash = await web3Service.createEscrowTransaction(
        senderAddress,
        recipientAddress,
        amount,
        unlockTime,
        description
      );

      reply.send({
        transactionHash: txHash,
        message: 'Escrow transaction created successfully'
      });
    } catch (error: any) {
      console.error('Create escrow error:', error);
      reply.code(500).send({ error: error.message || 'Failed to create escrow' });
    }
  });

  // Release escrow funds (requires authentication)
  fastify.post<{ Body: ReleaseEscrowRequest }>('/escrow/release', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { escrowId } = request.body;

    try {
      // Get user's wallet address
      const userResult = await dbPool.query(
        'SELECT wallet_address FROM users WHERE id = $1',
        [user.id]
      );

      if (userResult.rows.length === 0) {
        reply.code(404).send({ error: 'User not found' });
        return;
      }

      const walletAddress = userResult.rows[0].wallet_address;
      const txHash = await web3Service.releaseEscrow(walletAddress, escrowId);

      reply.send({
        transactionHash: txHash,
        message: 'Escrow released successfully'
      });
    } catch (error: any) {
      console.error('Release escrow error:', error);
      reply.code(500).send({ error: error.message || 'Failed to release escrow' });
    }
  });

  // Cancel escrow (requires authentication)
  fastify.post<{ Body: CancelEscrowRequest }>('/escrow/cancel', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { escrowId } = request.body;

    try {
      // Get user's wallet address
      const userResult = await dbPool.query(
        'SELECT wallet_address FROM users WHERE id = $1',
        [user.id]
      );

      if (userResult.rows.length === 0) {
        reply.code(404).send({ error: 'User not found' });
        return;
      }

      const walletAddress = userResult.rows[0].wallet_address;
      const txHash = await web3Service.cancelEscrow(walletAddress, escrowId);

      reply.send({
        transactionHash: txHash,
        message: 'Escrow cancelled successfully'
      });
    } catch (error: any) {
      console.error('Cancel escrow error:', error);
      reply.code(500).send({ error: error.message || 'Failed to cancel escrow' });
    }
  });

  // Transfer tokens (requires authentication)
  fastify.post<{ Body: TransferTokensRequest }>('/transfer', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { recipientAddress, amount } = request.body;

    try {
      // Get user's wallet address
      const userResult = await dbPool.query(
        'SELECT wallet_address FROM users WHERE id = $1',
        [user.id]
      );

      if (userResult.rows.length === 0) {
        reply.code(404).send({ error: 'User not found' });
        return;
      }

      const senderAddress = userResult.rows[0].wallet_address;
      const txHash = await web3Service.transferTokens(senderAddress, recipientAddress, amount);

      reply.send({
        transactionHash: txHash,
        message: 'Token transfer submitted successfully'
      });
    } catch (error: any) {
      console.error('Transfer tokens error:', error);
      reply.code(500).send({ error: error.message || 'Failed to transfer tokens' });
    }
  });

  // Approve token spending (requires authentication)
  fastify.post<{ Body: ApproveTokensRequest }>('/approve', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = (request as any).user;
    const { spenderAddress, amount } = request.body;

    try {
      // Get user's wallet address
      const userResult = await dbPool.query(
        'SELECT wallet_address FROM users WHERE id = $1',
        [user.id]
      );

      if (userResult.rows.length === 0) {
        reply.code(404).send({ error: 'User not found' });
        return;
      }

      const ownerAddress = userResult.rows[0].wallet_address;
      const txHash = await web3Service.approveTokens(ownerAddress, spenderAddress, amount);

      reply.send({
        transactionHash: txHash,
        message: 'Token approval submitted successfully'
      });
    } catch (error: any) {
      console.error('Approve tokens error:', error);
      reply.code(500).send({ error: error.message || 'Failed to approve tokens' });
    }
  });

  // Get transaction details
  fastify.get<{ Querystring: GetTransactionRequest }>('/transaction', async (request, reply) => {
    const { txHash } = request.query as GetTransactionRequest;

    try {
      const transaction = await web3Service.getTransaction(txHash);
      reply.send({ transaction });
    } catch (error: any) {
      console.error('Get transaction error:', error);
      reply.code(500).send({ error: error.message || 'Failed to get transaction details' });
    }
  });

  // Get current gas prices
  fastify.get<{ Querystring: GetGasPriceRequest }>('/gas/price', async (request, reply) => {
    const { speed = 'standard' } = request.query as GetGasPriceRequest;

    try {
      const gasPrice = await web3Service.getGasPrice(speed as any);
      reply.send({ gasPrice: gasPrice.toString() });
    } catch (error: any) {
      console.error('Get gas price error:', error);
      reply.code(500).send({ error: error.message || 'Failed to get gas price' });
    }
  });

  // Estimate gas for transaction
  fastify.post<{ Body: EstimateGasRequest }>('/gas/estimate', async (request, reply) => {
    const { to, data, value } = request.body;

    try {
      const gasEstimate = await web3Service.estimateGas(to, data, value);
      reply.send({ gasEstimate: gasEstimate.toString() });
    } catch (error: any) {
      console.error('Estimate gas error:', error);
      reply.code(500).send({ error: error.message || 'Failed to estimate gas' });
    }
  });

  // Get contract events
  fastify.get<{ Querystring: GetContractEventsRequest }>('/events', async (request, reply) => {
    const { contractAddress, eventName, fromBlock, toBlock } = request.query as GetContractEventsRequest;

    try {
      const events = await web3Service.getContractEvents(contractAddress, eventName, fromBlock, toBlock);
      reply.send({ events });
    } catch (error: any) {
      console.error('Get contract events error:', error);
      reply.code(500).send({ error: error.message || 'Failed to get contract events' });
    }
  });

  // Get Web3 service health status
  fastify.get('/health', async (request, reply) => {
    try {
      const health = await web3Service.getHealthStatus();
      reply.send(health);
    } catch (error: any) {
      console.error('Get health status error:', error);
      reply.code(500).send({ error: error.message || 'Failed to get health status' });
    }
  });

  // Get supported networks
  fastify.get('/networks', async (request, reply) => {
    try {
      const networks = web3Service.getSupportedNetworks();
      reply.send({ networks });
    } catch (error: any) {
      console.error('Get networks error:', error);
      reply.code(500).send({ error: error.message || 'Failed to get networks' });
    }
  });

  // Get contract addresses
  fastify.get('/contracts', async (request, reply) => {
    try {
      const contracts = web3Service.getContractAddresses();
      reply.send({ contracts });
    } catch (error: any) {
      console.error('Get contracts error:', error);
      reply.code(500).send({ error: error.message || 'Failed to get contract addresses' });
    }
  });
}