import { ethers, Wallet, Contract, JsonRpcProvider, BrowserProvider, Signer } from 'ethers';
import { EventEmitter } from 'events';
import { dbPool, redisClient } from '../db';
import { Logger } from '../utils/logger';
import { config } from 'dotenv';

config();

export interface ContractAddresses {
  dlyToken: string;
  dlyStaking: string;
  dlyEscrow: string;
}

export interface TransactionOptions {
  gasLimit?: bigint;
  gasPrice?: bigint;
  maxFeePerGas?: bigint;
  maxPriorityFeePerGas?: bigint;
  nonce?: number;
}

export interface StakingPosition {
  poolId: number;
  amount: string;
  startTime: number;
  unlockTime: number;
  rewardsClaimed: string;
  isActive: boolean;
}

export interface EscrowTransaction {
  id: number;
  buyer: string;
  seller: string;
  amount: string;
  tokenAddress: string;
  status: number; // 0 = Created, 1 = Funded, 2 = Completed, 3 = Disputed, 4 = Cancelled
  createdAt: number;
  completedAt?: number;
  arbitrator?: string;
}

export class Web3Service extends EventEmitter {
  private provider: JsonRpcProvider;
  private signer: Signer | null = null;
  private dlyTokenContract: Contract | null = null;
  private dlyStakingContract: Contract | null = null;
  private dlyEscrowContract: Contract | null = null;
  private logger: Logger;
  private isInitialized = false;
  private eventListeners: Map<string, any> = new Map();

  // Contract ABIs (simplified - in production, these would be imported from compiled artifacts)
  private readonly DLY_TOKEN_ABI = [
    'function name() view returns (string)',
    'function symbol() view returns (string)',
    'function decimals() view returns (uint8)',
    'function totalSupply() view returns (uint256)',
    'function balanceOf(address) view returns (uint256)',
    'function transfer(address to, uint256 amount) returns (bool)',
    'function allowance(address owner, address spender) view returns (uint256)',
    'function approve(address spender, uint256 amount) returns (bool)',
    'function transferFrom(address from, address to, uint256 amount) returns (bool)',
    'function mint(address to, uint256 amount)',
    'function burn(uint256 amount)',
    'function airdrop(address[] recipients, uint256[] amounts)',
    'event Transfer(address indexed from, address indexed to, uint256 value)',
    'event Approval(address indexed owner, address indexed spender, uint256 value)',
  ];

  private readonly DLY_STAKING_ABI = [
    'function stake(uint256 poolId, uint256 amount)',
    'function unstake(uint256 positionId)',
    'function claimRewards(uint256 positionId)',
    'function emergencyWithdraw(uint256 positionId)',
    'function getStakingPosition(uint256 positionId) view returns (uint256 poolId, uint256 amount, uint256 startTime, uint256 unlockTime, uint256 rewardsClaimed, bool isActive)',
    'function getUserPositions(address user) view returns (uint256[])',
    'function getPoolInfo(uint256 poolId) view returns (string name, uint256 duration, uint256 apy, uint256 totalStaked, bool isActive)',
    'function calculateRewards(uint256 positionId) view returns (uint256)',
    'function getTotalStaked() view returns (uint256)',
    'event Staked(address indexed user, uint256 indexed positionId, uint256 poolId, uint256 amount)',
    'event Unstaked(address indexed user, uint256 indexed positionId, uint256 amount, uint256 rewards)',
    'event RewardsClaimed(address indexed user, uint256 indexed positionId, uint256 amount)',
    'event EmergencyWithdrawn(address indexed user, uint256 indexed positionId, uint256 amount)',
  ];

  private readonly DLY_ESCROW_ABI = [
    'function createTransaction(address seller, uint256 amount, address token) returns (uint256)',
    'function fundTransaction(uint256 transactionId) payable',
    'function completeTransaction(uint256 transactionId)',
    'function disputeTransaction(uint256 transactionId, string reason)',
    'function resolveDispute(uint256 transactionId, address winner, uint256 buyerShare, uint256 sellerShare)',
    'function cancelTransaction(uint256 transactionId)',
    'function getTransaction(uint256 transactionId) view returns (address buyer, address seller, uint256 amount, address token, uint8 status, uint256 createdAt, uint256 completedAt, address arbitrator)',
    'function getUserTransactions(address user) view returns (uint256[])',
    'function getArbitratorTransactions(address arbitrator) view returns (uint256[])',
    'function isArbitrator(address user) view returns (bool)',
    'event TransactionCreated(uint256 indexed transactionId, address indexed buyer, address indexed seller, uint256 amount, address token)',
    'event TransactionFunded(uint256 indexed transactionId, address indexed buyer, uint256 amount)',
    'event TransactionCompleted(uint256 indexed transactionId, address indexed seller, uint256 amount)',
    'event TransactionDisputed(uint256 indexed transactionId, address indexed disputer, string reason)',
    'event DisputeResolved(uint256 indexed transactionId, address indexed winner, uint256 buyerShare, uint256 sellerShare)',
    'event TransactionCancelled(uint256 indexed transactionId)',
  ];

  constructor() {
    super(); // Call parent constructor for EventEmitter
    const rpcUrl = process.env.BLOCKCHAIN_RPC_URL || 'http://localhost:8545';
    this.provider = new JsonRpcProvider(rpcUrl);
    this.logger = new Logger('Web3Service');
  }

  async initialize(): Promise<void> {
    try {
      this.logger.info('Initializing Web3 service...');

      // Get contract addresses from environment
      const contractAddresses: ContractAddresses = {
        dlyToken: process.env.DLY_TOKEN_ADDRESS || '',
        dlyStaking: process.env.DLY_STAKING_ADDRESS || '',
        dlyEscrow: process.env.DLY_ESCROW_ADDRESS || '',
      };

      // Validate contract addresses
      for (const [contractName, address] of Object.entries(contractAddresses)) {
        if (!address) {
          throw new Error(`Missing ${contractName} address in environment variables`);
        }
        if (!ethers.isAddress(address)) {
          throw new Error(`Invalid ${contractName} address: ${address}`);
        }
      }

      // Initialize contracts
      this.dlyTokenContract = new Contract(
        contractAddresses.dlyToken,
        this.DLY_TOKEN_ABI,
        this.provider
      );

      this.dlyStakingContract = new Contract(
        contractAddresses.dlyStaking,
        this.DLY_STAKING_ABI,
        this.provider
      );

      this.dlyEscrowContract = new Contract(
        contractAddresses.dlyEscrow,
        this.DLY_ESCROW_ABI,
        this.provider
      );

      // Initialize signer if private key is provided
      const privateKey = process.env.WALLET_PRIVATE_KEY;
      if (privateKey) {
        this.signer = new Wallet(privateKey, this.provider);
        this.logger.info(`Signer initialized: ${await this.signer.getAddress()}`);
      } else {
        this.logger.warn('No private key provided - read-only mode');
      }

      // Verify contracts are deployed
      await this.verifyContracts();

      // Start event listeners
      await this.startEventListeners();

      this.isInitialized = true;
      this.logger.info('Web3 service initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize Web3 service:', error);
      throw error;
    }
  }

  async stop(): Promise<void> {
    this.logger.info('Stopping Web3 service...');

    // Stop event listeners
    await this.stopEventListeners();

    this.isInitialized = false;
    this.logger.info('Web3 service stopped');
  }

  private async verifyContracts(): Promise<void> {
    try {
      // Verify DLY Token contract
      const tokenName = await this.dlyTokenContract!.name();
      this.logger.info(`DLY Token contract verified: ${tokenName}`);

      // Verify Staking contract
      const stakingPools = await this.dlyStakingContract!.getPoolInfo(0);
      this.logger.info(`Staking contract verified, pool 0: ${stakingPools.name}`);

      // Verify Escrow contract
      const isArbitrator = await this.dlyEscrowContract!.isArbitrator(ethers.ZeroAddress);
      this.logger.info(`Escrow contract verified, arbitrator check: ${isArbitrator}`);
    } catch (error) {
      this.logger.error('Contract verification failed:', error);
      throw new Error('One or more contracts are not properly deployed');
    }
  }

  // Wallet Authentication
  async generateNonce(walletAddress: string): Promise<string> {
    try {
      // Generate a random nonce
      const nonce = ethers.hexlify(ethers.randomBytes(32));

      // Store nonce in database with expiration (5 minutes)
      await dbPool.query(
        `INSERT INTO wallet_signatures (wallet_address, nonce, message, expires_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (wallet_address) DO UPDATE
         SET nonce = $2, message = $3, expires_at = $4, used = false`,
        [
          walletAddress,
          nonce,
          `Welcome to DLY Exchange!\n\nSign this message to authenticate.\n\nNonce: ${nonce}\nTimestamp: ${Date.now()}`,
          new Date(Date.now() + 5 * 60 * 1000) // 5 minutes
        ]
      );

      return nonce;
    } catch (error) {
      this.logger.error('Failed to generate nonce:', error);
      throw error;
    }
  }

  async verifySignature(walletAddress: string, signature: string): Promise<boolean> {
    try {
      // Get the stored nonce and message
      const result = await dbPool.query(
        `SELECT nonce, message FROM wallet_signatures
         WHERE wallet_address = $1 AND expires_at > NOW() AND used = false`,
        [walletAddress]
      );

      if (result.rows.length === 0) {
        throw new Error('No valid nonce found for wallet address');
      }

      const { nonce, message } = result.rows[0];

      // Verify the signature
      const recoveredAddress = ethers.verifyMessage(message, signature);
      const isValid = recoveredAddress.toLowerCase() === walletAddress.toLowerCase();

      if (isValid) {
        // Mark nonce as used
        await dbPool.query(
          'UPDATE wallet_signatures SET used = true WHERE wallet_address = $1 AND nonce = $2',
          [walletAddress, nonce]
        );
      }

      return isValid;
    } catch (error) {
      this.logger.error('Signature verification failed:', error);
      return false;
    }
  }

  // DLY Token Functions
  async getTokenBalance(walletAddress: string): Promise<string> {
    try {
      const balance = await this.dlyTokenContract!.balanceOf(walletAddress);
      return balance.toString();
    } catch (error) {
      this.logger.error('Failed to get token balance:', error);
      throw error;
    }
  }

  async getTokenInfo(): Promise<{
    name: string;
    symbol: string;
    decimals: number;
    totalSupply: string;
  }> {
    try {
      const [name, symbol, decimals, totalSupply] = await Promise.all([
        this.dlyTokenContract!.name(),
        this.dlyTokenContract!.symbol(),
        this.dlyTokenContract!.decimals(),
        this.dlyTokenContract!.totalSupply(),
      ]);

      return {
        name,
        symbol,
        decimals,
        totalSupply: totalSupply.toString(),
      };
    } catch (error) {
      this.logger.error('Failed to get token info:', error);
      throw error;
    }
  }

  async transferTokens(
    fromAddress: string,
    toAddress: string,
    amount: string,
    options?: TransactionOptions
  ): Promise<string> {
    try {
      if (!this.signer) {
        throw new Error('No signer available - cannot send transactions');
      }

      // Validate addresses
      if (!ethers.isAddress(fromAddress) || !ethers.isAddress(toAddress)) {
        throw new Error('Invalid address');
      }

      // Create contract with signer
      const tokenWithSigner = this.dlyTokenContract!.connect(this.signer);

      // Send transaction
      const tx = await tokenWithSigner.transfer(toAddress, amount, {
        gasLimit: options?.gasLimit,
        gasPrice: options?.gasPrice,
        maxFeePerGas: options?.maxFeePerGas,
        maxPriorityFeePerGas: options?.maxPriorityFeePerGas,
        nonce: options?.nonce,
      });

      await tx.wait();
      return tx.hash;
    } catch (error) {
      this.logger.error('Token transfer failed:', error);
      throw error;
    }
  }

  // Staking Functions
  async getStakingPools(): Promise<Array<{
    id: number;
    name: string;
    duration: number;
    apy: number;
    totalStaked: string;
    isActive: boolean;
  }>> {
    try {
      const pools = [];
      let poolId = 0;

      // Try to get pools until we get an error (assuming pools are indexed from 0)
      while (true) {
        try {
          const poolInfo = await this.dlyStakingContract!.getPoolInfo(poolId);
          pools.push({
            id: poolId,
            name: poolInfo.name,
            duration: Number(poolInfo.duration),
            apy: Number(poolInfo.apy),
            totalStaked: poolInfo.totalStaked.toString(),
            isActive: poolInfo.isActive,
          });
          poolId++;
        } catch (error) {
          // Reached the end of pools
          break;
        }
      }

      return pools;
    } catch (error) {
      this.logger.error('Failed to get staking pools:', error);
      throw error;
    }
  }

  async stakeTokens(
    userAddress: string,
    poolId: number,
    amount: string,
    options?: TransactionOptions
  ): Promise<{ txHash: string; positionId: number }> {
    try {
      if (!this.signer) {
        throw new Error('No signer available - cannot send transactions');
      }

      // Approve staking contract to spend tokens
      const tokenWithSigner = this.dlyTokenContract!.connect(this.signer);
      const stakingAddress = await this.dlyStakingContract!.getAddress();

      const approveTx = await tokenWithSigner.approve(stakingAddress, amount, {
        gasLimit: options?.gasLimit,
      });
      await approveTx.wait();

      // Stake tokens
      const stakingWithSigner = this.dlyStakingContract!.connect(this.signer);
      const stakeTx = await stakingWithSigner.stake(poolId, amount, {
        gasLimit: options?.gasLimit,
        gasPrice: options?.gasPrice,
        maxFeePerGas: options?.maxFeePerGas,
        maxPriorityFeePerGas: options?.maxPriorityFeePerGas,
        nonce: options?.nonce ? options.nonce + 1 : undefined,
      });

      const receipt = await stakeTx.wait();

      // Extract position ID from event
      let positionId = -1;
      for (const log of receipt.logs) {
        try {
          const parsedLog = this.dlyStakingContract!.interface.parseLog(log);
          if (parsedLog && parsedLog.name === 'Staked') {
            positionId = Number(parsedLog.args.positionId);
            break;
          }
        } catch {
          // Not our event
        }
      }

      if (positionId === -1) {
        throw new Error('Failed to extract position ID from transaction');
      }

      return { txHash: stakeTx.hash, positionId };
    } catch (error) {
      this.logger.error('Staking failed:', error);
      throw error;
    }
  }

  async getStakingPosition(positionId: number): Promise<StakingPosition> {
    try {
      const position = await this.dlyStakingContract!.getStakingPosition(positionId);
      return {
        poolId: Number(position.poolId),
        amount: position.amount.toString(),
        startTime: Number(position.startTime),
        unlockTime: Number(position.unlockTime),
        rewardsClaimed: position.rewardsClaimed.toString(),
        isActive: position.isActive,
      };
    } catch (error) {
      this.logger.error('Failed to get staking position:', error);
      throw error;
    }
  }

  async getUserStakingPositions(userAddress: string): Promise<number[]> {
    try {
      const positionIds = await this.dlyStakingContract!.getUserPositions(userAddress);
      return positionIds.map((id: bigint) => Number(id));
    } catch (error) {
      this.logger.error('Failed to get user staking positions:', error);
      throw error;
    }
  }

  async calculateRewards(positionId: number): Promise<string> {
    try {
      const rewards = await this.dlyStakingContract!.calculateRewards(positionId);
      return rewards.toString();
    } catch (error) {
      this.logger.error('Failed to calculate rewards:', error);
      throw error;
    }
  }

  async claimRewards(positionId: number, options?: TransactionOptions): Promise<string> {
    try {
      if (!this.signer) {
        throw new Error('No signer available - cannot send transactions');
      }

      const stakingWithSigner = this.dlyStakingContract!.connect(this.signer);
      const tx = await stakingWithSigner.claimRewards(positionId, {
        gasLimit: options?.gasLimit,
        gasPrice: options?.gasPrice,
        maxFeePerGas: options?.maxFeePerGas,
        maxPriorityFeePerGas: options?.maxPriorityFeePerGas,
        nonce: options?.nonce,
      });

      await tx.wait();
      return tx.hash;
    } catch (error) {
      this.logger.error('Claim rewards failed:', error);
      throw error;
    }
  }

  async unstakeTokens(positionId: number, options?: TransactionOptions): Promise<string> {
    try {
      if (!this.signer) {
        throw new Error('No signer available - cannot send transactions');
      }

      const stakingWithSigner = this.dlyStakingContract!.connect(this.signer);
      const tx = await stakingWithSigner.unstake(positionId, {
        gasLimit: options?.gasLimit,
        gasPrice: options?.gasPrice,
        maxFeePerGas: options?.maxFeePerGas,
        maxPriorityFeePerGas: options?.maxPriorityFeePerGas,
        nonce: options?.nonce,
      });

      await tx.wait();
      return tx.hash;
    } catch (error) {
      this.logger.error('Unstaking failed:', error);
      throw error;
    }
  }

  async emergencyWithdraw(positionId: number, options?: TransactionOptions): Promise<string> {
    try {
      if (!this.signer) {
        throw new Error('No signer available - cannot send transactions');
      }

      const stakingWithSigner = this.dlyStakingContract!.connect(this.signer);
      const tx = await stakingWithSigner.emergencyWithdraw(positionId, {
        gasLimit: options?.gasLimit,
        gasPrice: options?.gasPrice,
        maxFeePerGas: options?.maxFeePerGas,
        maxPriorityFeePerGas: options?.maxPriorityFeePerGas,
        nonce: options?.nonce,
      });

      await tx.wait();
      return tx.hash;
    } catch (error) {
      this.logger.error('Emergency withdraw failed:', error);
      throw error;
    }
  }

  // Escrow Functions
  async createEscrowTransaction(
    buyerAddress: string,
    sellerAddress: string,
    amount: string,
    tokenAddress: string,
    options?: TransactionOptions
  ): Promise<{ txHash: string; transactionId: number }> {
    try {
      if (!this.signer) {
        throw new Error('No signer available - cannot send transactions');
      }

      const escrowWithSigner = this.dlyEscrowContract!.connect(this.signer);
      const tx = await escrowWithSigner.createTransaction(sellerAddress, amount, tokenAddress, {
        gasLimit: options?.gasLimit,
        gasPrice: options?.gasPrice,
        maxFeePerGas: options?.maxFeePerGas,
        maxPriorityFeePerGas: options?.maxPriorityFeePerGas,
        nonce: options?.nonce,
      });

      const receipt = await tx.wait();

      // Extract transaction ID from event
      let transactionId = -1;
      for (const log of receipt.logs) {
        try {
          const parsedLog = this.dlyEscrowContract!.interface.parseLog(log);
          if (parsedLog && parsedLog.name === 'TransactionCreated') {
            transactionId = Number(parsedLog.args.transactionId);
            break;
          }
        } catch {
          // Not our event
        }
      }

      if (transactionId === -1) {
        throw new Error('Failed to extract transaction ID from transaction');
      }

      return { txHash: tx.hash, transactionId };
    } catch (error) {
      this.logger.error('Create escrow transaction failed:', error);
      throw error;
    }
  }

  async fundEscrowTransaction(transactionId: number, amount: string, options?: TransactionOptions): Promise<string> {
    try {
      if (!this.signer) {
        throw new Error('No signer available - cannot send transactions');
      }

      // Approve escrow contract to spend tokens
      const tokenWithSigner = this.dlyTokenContract!.connect(this.signer);
      const escrowAddress = await this.dlyEscrowContract!.getAddress();

      const approveTx = await tokenWithSigner.approve(escrowAddress, amount, {
        gasLimit: options?.gasLimit,
      });
      await approveTx.wait();

      // Fund transaction
      const escrowWithSigner = this.dlyEscrowContract!.connect(this.signer);
      const fundTx = await escrowWithSigner.fundTransaction(transactionId, {
        gasLimit: options?.gasLimit,
        gasPrice: options?.gasPrice,
        maxFeePerGas: options?.maxFeePerGas,
        maxPriorityFeePerGas: options?.maxPriorityFeePerGas,
        nonce: options?.nonce ? options.nonce + 1 : undefined,
      });

      await fundTx.wait();
      return fundTx.hash;
    } catch (error) {
      this.logger.error('Fund escrow transaction failed:', error);
      throw error;
    }
  }

  async getEscrowTransaction(transactionId: number): Promise<EscrowTransaction> {
    try {
      const transaction = await this.dlyEscrowContract!.getTransaction(transactionId);
      return {
        id: transactionId,
        buyer: transaction.buyer,
        seller: transaction.seller,
        amount: transaction.amount.toString(),
        tokenAddress: transaction.token,
        status: Number(transaction.status),
        createdAt: Number(transaction.createdAt),
        completedAt: transaction.completedAt ? Number(transaction.completedAt) : undefined,
        arbitrator: transaction.arbitrator !== ethers.ZeroAddress ? transaction.arbitrator : undefined,
      };
    } catch (error) {
      this.logger.error('Failed to get escrow transaction:', error);
      throw error;
    }
  }

  async getUserEscrowTransactions(userAddress: string): Promise<number[]> {
    try {
      const transactionIds = await this.dlyEscrowContract!.getUserTransactions(userAddress);
      return transactionIds.map((id: bigint) => Number(id));
    } catch (error) {
      this.logger.error('Failed to get user escrow transactions:', error);
      throw error;
    }
  }

  async completeEscrowTransaction(transactionId: number, options?: TransactionOptions): Promise<string> {
    try {
      if (!this.signer) {
        throw new Error('No signer available - cannot send transactions');
      }

      const escrowWithSigner = this.dlyEscrowContract!.connect(this.signer);
      const tx = await escrowWithSigner.completeTransaction(transactionId, {
        gasLimit: options?.gasLimit,
        gasPrice: options?.gasPrice,
        maxFeePerGas: options?.maxFeePerGas,
        maxPriorityFeePerGas: options?.maxPriorityFeePerGas,
        nonce: options?.nonce,
      });

      await tx.wait();
      return tx.hash;
    } catch (error) {
      this.logger.error('Complete escrow transaction failed:', error);
      throw error;
    }
  }

  async disputeEscrowTransaction(
    transactionId: number,
    reason: string,
    options?: TransactionOptions
  ): Promise<string> {
    try {
      if (!this.signer) {
        throw new Error('No signer available - cannot send transactions');
      }

      const escrowWithSigner = this.dlyEscrowContract!.connect(this.signer);
      const tx = await escrowWithSigner.disputeTransaction(transactionId, reason, {
        gasLimit: options?.gasLimit,
        gasPrice: options?.gasPrice,
        maxFeePerGas: options?.maxFeePerGas,
        maxPriorityFeePerGas: options?.maxPriorityFeePerGas,
        nonce: options?.nonce,
      });

      await tx.wait();
      return tx.hash;
    } catch (error) {
      this.logger.error('Dispute escrow transaction failed:', error);
      throw error;
    }
  }

  async resolveEscrowDispute(
    transactionId: number,
    winnerAddress: string,
    buyerShare: number,
    sellerShare: number,
    options?: TransactionOptions
  ): Promise<string> {
    try {
      if (!this.signer) {
        throw new Error('No signer available - cannot send transactions');
      }

      const escrowWithSigner = this.dlyEscrowContract!.connect(this.signer);
      const tx = await escrowWithSigner.resolveDispute(
        transactionId,
        winnerAddress,
        buyerShare,
        sellerShare,
        {
          gasLimit: options?.gasLimit,
          gasPrice: options?.gasPrice,
          maxFeePerGas: options?.maxFeePerGas,
          maxPriorityFeePerGas: options?.maxPriorityFeePerGas,
          nonce: options?.nonce,
        }
      );

      await tx.wait();
      return tx.hash;
    } catch (error) {
      this.logger.error('Resolve escrow dispute failed:', error);
      throw error;
    }
  }

  async cancelEscrowTransaction(transactionId: number, options?: TransactionOptions): Promise<string> {
    try {
      if (!this.signer) {
        throw new Error('No signer available - cannot send transactions');
      }

      const escrowWithSigner = this.dlyEscrowContract!.connect(this.signer);
      const tx = await escrowWithSigner.cancelTransaction(transactionId, {
        gasLimit: options?.gasLimit,
        gasPrice: options?.gasPrice,
        maxFeePerGas: options?.maxFeePerGas,
        maxPriorityFeePerGas: options?.maxPriorityFeePerGas,
        nonce: options?.nonce,
      });

      await tx.wait();
      return tx.hash;
    } catch (error) {
      this.logger.error('Cancel escrow transaction failed:', error);
      throw error;
    }
  }

  // Utility Functions
  async getGasPrice(): Promise<bigint> {
    try {
      const feeData = await this.provider.getFeeData();
      return feeData.gasPrice || BigInt(0);
    } catch (error) {
      this.logger.error('Failed to get gas price:', error);
      throw error;
    }
  }

  async getTransactionReceipt(txHash: string): Promise<any> {
    try {
      return await this.provider.getTransactionReceipt(txHash);
    } catch (error) {
      this.logger.error('Failed to get transaction receipt:', error);
      throw error;
    }
  }

  async getBlockNumber(): Promise<number> {
    try {
      return await this.provider.getBlockNumber();
    } catch (error) {
      this.logger.error('Failed to get block number:', error);
      throw error;
    }
  }

  async getNetworkInfo(): Promise<{
    chainId: number;
    name: string;
    ensAddress?: string;
  }> {
    try {
      const network = await this.provider.getNetwork();
      return {
        chainId: Number(network.chainId),
        name: network.name,
        ensAddress: network.ensAddress,
      };
    } catch (error) {
      this.logger.error('Failed to get network info:', error);
      throw error;
    }
  }

  // Event Listeners
  startEventListeners(): void {
    if (!this.isInitialized) {
      throw new Error('Web3 service not initialized');
    }

    // Token transfer events
    this.dlyTokenContract!.on('Transfer', (from, to, value, event) => {
      this.logger.info(`Token Transfer: ${from} -> ${to} ${value.toString()}`);

      // Emit blockchain event
      this.emit('blockchainEvent', {
        type: 'token_transfer',
        data: {
          from,
          to,
          value: value.toString(),
          transactionHash: event.log.transactionHash,
          blockNumber: event.log.blockNumber,
          timestamp: Date.now()
        }
      });
    });

    // Staking events
    this.dlyStakingContract!.on('Staked', (user, positionId, poolId, amount, event) => {
      this.logger.info(`Staked: User ${user} staked ${amount.toString()} in pool ${poolId}`);

      this.emit('blockchainEvent', {
        type: 'staked',
        data: {
          user,
          positionId: positionId.toString(),
          poolId: poolId.toString(),
          amount: amount.toString(),
          transactionHash: event.log.transactionHash,
          blockNumber: event.log.blockNumber,
          timestamp: Date.now()
        }
      });
    });

    this.dlyStakingContract!.on('Unstaked', (user, positionId, amount, rewards, event) => {
      this.logger.info(`Unstaked: User ${user} unstaked ${amount.toString()} with rewards ${rewards.toString()}`);

      this.emit('blockchainEvent', {
        type: 'unstaked',
        data: {
          user,
          positionId: positionId.toString(),
          amount: amount.toString(),
          rewards: rewards.toString(),
          transactionHash: event.log.transactionHash,
          blockNumber: event.log.blockNumber,
          timestamp: Date.now()
        }
      });
    });

    this.dlyStakingContract!.on('RewardsClaimed', (user, positionId, amount, event) => {
      this.logger.info(`Rewards Claimed: User ${user} claimed ${amount.toString()} from position ${positionId}`);

      this.emit('blockchainEvent', {
        type: 'rewards_claimed',
        data: {
          user,
          positionId: positionId.toString(),
          amount: amount.toString(),
          transactionHash: event.log.transactionHash,
          blockNumber: event.log.blockNumber,
          timestamp: Date.now()
        }
      });
    });

    // Escrow events
    this.dlyEscrowContract!.on('TransactionCreated', (transactionId, buyer, seller, amount, token, event) => {
      this.logger.info(`Escrow Created: Transaction ${transactionId} between ${buyer} and ${seller}`);

      this.emit('blockchainEvent', {
        type: 'escrow_created',
        data: {
          transactionId: transactionId.toString(),
          buyer,
          seller,
          amount: amount.toString(),
          token,
          transactionHash: event.log.transactionHash,
          blockNumber: event.log.blockNumber,
          timestamp: Date.now()
        }
      });
    });

    this.dlyEscrowContract!.on('TransactionCompleted', (transactionId, seller, amount, event) => {
      this.logger.info(`Escrow Completed: Transaction ${transactionId} completed by ${seller}`);

      this.emit('blockchainEvent', {
        type: 'escrow_completed',
        data: {
          transactionId: transactionId.toString(),
          seller,
          amount: amount.toString(),
          transactionHash: event.log.transactionHash,
          blockNumber: event.log.blockNumber,
          timestamp: Date.now()
        }
      });
    });

    this.dlyEscrowContract!.on('TransactionDisputed', (transactionId, disputer, reason, event) => {
      this.logger.info(`Escrow Disputed: Transaction ${transactionId} disputed by ${disputer}`);

      this.emit('blockchainEvent', {
        type: 'escrow_disputed',
        data: {
          transactionId: transactionId.toString(),
          disputer,
          reason,
          transactionHash: event.log.transactionHash,
          blockNumber: event.log.blockNumber,
          timestamp: Date.now()
        }
      });
    });

    this.logger.info('Event listeners started');
  }

  stopEventListeners(): void {
    // Remove all listeners
    this.dlyTokenContract!.removeAllListeners();
    this.dlyStakingContract!.removeAllListeners();
    this.dlyEscrowContract!.removeAllListeners();
    this.logger.info('Event listeners stopped');
  }

  // Health check
  async healthCheck(): Promise<{
    initialized: boolean;
    network: string;
    blockNumber: number;
    contracts: {
      dlyToken: boolean;
      dlyStaking: boolean;
      dlyEscrow: boolean;
    };
  }> {
    try {
      const network = await this.getNetworkInfo();
      const blockNumber = await this.getBlockNumber();

      // Check contract connectivity
      const contracts = {
        dlyToken: false,
        dlyStaking: false,
        dlyEscrow: false,
      };

      if (this.dlyTokenContract) {
        try {
          await this.dlyTokenContract.name();
          contracts.dlyToken = true;
        } catch {
          contracts.dlyToken = false;
        }
      }

      if (this.dlyStakingContract) {
        try {
          await this.dlyStakingContract.getPoolInfo(0);
          contracts.dlyStaking = true;
        } catch {
          contracts.dlyStaking = false;
        }
      }

      if (this.dlyEscrowContract) {
        try {
          await this.dlyEscrowContract.isArbitrator(ethers.ZeroAddress);
          contracts.dlyEscrow = true;
        } catch {
          contracts.dlyEscrow = false;
        }
      }

      return {
        initialized: this.isInitialized,
        network: network.name,
        blockNumber,
        contracts,
      };
    } catch (error) {
      this.logger.error('Health check failed:', error);
      throw error;
    }
  }
}
