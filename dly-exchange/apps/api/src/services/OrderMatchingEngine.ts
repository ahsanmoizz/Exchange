import { Pool } from 'pg';
import Redis from 'ioredis';
import { EventEmitter } from 'events';
import { config } from 'dotenv';

config();

export interface Order {
  id: string;
  userId: string;
  pair: string;
  side: 'buy' | 'sell';
  type: 'limit' | 'market';
  price: number;
  amount: number;
  filled: number;
  status: 'pending' | 'open' | 'filled' | 'cancelled' | 'rejected';
  timeInForce: 'GTC' | 'IOC' | 'FOK';
  postOnly: boolean;
  reduceOnly: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Trade {
  id: string;
  buyOrderId: string;
  sellOrderId: string;
  pair: string;
  price: number;
  amount: number;
  fee: number;
  feeToken: string;
  executedAt: Date;
}

export interface OrderBook {
  bids: Array<{ price: number; amount: number }>;
  asks: Array<{ price: number; amount: number }>;
}

export class OrderMatchingEngine extends EventEmitter {
  private dbPool: Pool;
  private redisClient: Redis;
  private isRunning = false;
  private orderBooks: Map<string, OrderBook> = new Map();
  private processingOrders: Set<string> = new Set();

  // Supported trading pairs - DLY token only
  private readonly supportedPairs = ['DLY/USDT', 'DLY/BTC', 'DLY/ETH', 'DLY/BNB', 'DLY/USDC', 'DLY/PKR', 'DLY/AED', 'DLY/EUR'];

  // Fee configuration
  private readonly makerFee = Number(process.env.DEFAULT_MAKER_FEE) || 0.00075;
  private readonly takerFee = Number(process.env.DEFAULT_TAKER_FEE) || 0.001;

  constructor(dbPool: Pool, redisClient: Redis) {
    super();
    this.dbPool = dbPool;
    this.redisClient = redisClient;
  }

  /**
   * Start the order matching engine
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.warn('OrderMatchingEngine is already running');
      return;
    }

    console.log('🚀 Starting OrderMatchingEngine...');
    this.isRunning = true;

    // Initialize order books for all pairs
    await this.initializeOrderBooks();

    // Start processing pending orders
    await this.processPendingOrders();

    console.log('✅ OrderMatchingEngine started successfully');
  }

  /**
   * Stop the order matching engine
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    console.log('🛑 Stopping OrderMatchingEngine...');
    this.isRunning = false;

    await this.redisClient.quit();
    console.log('✅ OrderMatchingEngine stopped');
  }

  /**
   * Initialize order books from database
   */
  private async initializeOrderBooks(): Promise<void> {
    console.log('📊 Initializing order books...');

    for (const pair of this.supportedPairs) {
      const orderBook: OrderBook = {
        bids: [],
        asks: []
      };

      // Load open orders from database
      const openOrders = await this.getOpenOrders(pair);

      for (const order of openOrders) {
        if (order.side === 'buy') {
          orderBook.bids.push({ price: order.price, amount: order.amount - order.filled });
        } else {
          orderBook.asks.push({ price: order.price, amount: order.amount - order.filled });
        }
      }

      // Sort bids descending (highest price first) and asks ascending (lowest price first)
      orderBook.bids.sort((a, b) => b.price - a.price);
      orderBook.asks.sort((a, b) => a.price - b.price);

      this.orderBooks.set(pair, orderBook);
      console.log(`✅ Initialized order book for ${pair}: ${orderBook.bids.length} bids, ${orderBook.asks.length} asks`);
    }
  }

  /**
   * Process pending orders from database
   */
  private async processPendingOrders(): Promise<void> {
    try {
      const pendingOrders = await this.getPendingOrders();

      for (const order of pendingOrders) {
        await this.processOrder(order);
      }

      console.log(`✅ Processed ${pendingOrders.length} pending orders`);
    } catch (error) {
      console.error('Error processing pending orders:', error);
    }
  }

  /**
   * Submit a new order
   */
  async submitOrder(orderData: Omit<Order, 'id' | 'createdAt' | 'updatedAt' | 'filled' | 'status'>): Promise<Order> {
    // Validate order
    await this.validateOrder(orderData);

    // Create order in database
    const order = await this.createOrderInDatabase(orderData);

    // Process the order
    await this.processOrder(order);

    return order;
  }

  /**
   * Validate order before submission
   */
  private async validateOrder(orderData: any): Promise<void> {
    // Check if pair is supported
    if (!this.supportedPairs.includes(orderData.pair)) {
      throw new Error(`Unsupported trading pair: ${orderData.pair}`);
    }

    // Check if user has sufficient balance
    const hasBalance = await this.checkUserBalance(orderData.userId, orderData.pair, orderData.side, orderData.amount, orderData.price);
    if (!hasBalance) {
      throw new Error('Insufficient balance');
    }

    // Validate price and amount
    if (orderData.price <= 0) {
      throw new Error('Price must be greater than 0');
    }

    if (orderData.amount <= 0) {
      throw new Error('Amount must be greater than 0');
    }

    // Validate order type
    if (orderData.type === 'market' && orderData.postOnly) {
      throw new Error('Market orders cannot be post-only');
    }

    // Validate time in force
    if (!['GTC', 'IOC', 'FOK'].includes(orderData.timeInForce)) {
      throw new Error('Invalid time in force');
    }
  }

  /**
   * Check if user has sufficient balance
   */
  private async checkUserBalance(
    userId: string,
    pair: string,
    side: 'buy' | 'sell',
    amount: number,
    price: number
  ): Promise<boolean> {
    try {
      const [baseToken, quoteToken] = pair.split('/');

      if (side === 'buy') {
        // For buy orders, need quote token (USDT) balance
        const requiredQuote = amount * price;
        const balance = await this.getUserBalance(userId, quoteToken);
        return balance.available >= requiredQuote;
      } else {
        // For sell orders, need base token balance
        const balance = await this.getUserBalance(userId, baseToken);
        return balance.available >= amount;
      }
    } catch (error) {
      console.error('Error checking user balance:', error);
      return false;
    }
  }

  /**
   * Get user balance for a token
   */
  private async getUserBalance(userId: string, tokenSymbol: string): Promise<{ available: number; locked: number }> {
    const result = await this.dbPool.query(
      `SELECT available, locked FROM user_balances
       WHERE user_id = $1 AND token_symbol = $2`,
      [userId, tokenSymbol]
    );

    if (result.rows.length === 0) {
      return { available: 0, locked: 0 };
    }

    return {
      available: Number(result.rows[0].available),
      locked: Number(result.rows[0].locked)
    };
  }

  /**
   * Create order in database
   */
  private async createOrderInDatabase(orderData: any): Promise<Order> {
    const client = await this.dbPool.connect();

    try {
      await client.query('BEGIN');

      const result = await client.query(
        `INSERT INTO orders (
          user_id, pair, side, type, price, amount, filled, status,
          time_in_force, post_only, reduce_only, client_order_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *`,
        [
          orderData.userId,
          orderData.pair,
          orderData.side,
          orderData.type,
          orderData.price,
          orderData.amount,
          0, // filled
          'open', // status
          orderData.timeInForce,
          orderData.postOnly,
          orderData.reduceOnly,
          orderData.clientOrderId
        ]
      );

      const order = result.rows[0];

      // Lock user balance
      await this.lockUserBalance(order);

      await client.query('COMMIT');

      return {
        id: order.id,
        userId: order.user_id,
        pair: order.pair,
        side: order.side,
        type: order.type,
        price: Number(order.price),
        amount: Number(order.amount),
        filled: Number(order.filled),
        status: order.status,
        timeInForce: order.time_in_force,
        postOnly: order.post_only,
        reduceOnly: order.reduce_only,
        createdAt: order.created_at,
        updatedAt: order.updated_at
      };
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error creating order in database:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Lock user balance for an order
   */
  private async lockUserBalance(order: any): Promise<void> {
    const [baseToken, quoteToken] = order.pair.split('/');

    if (order.side === 'buy') {
      // Lock quote token (USDT)
      const amountToLock = order.amount * order.price;
      await this.updateUserBalance(order.user_id, quoteToken, -amountToLock, amountToLock);
    } else {
      // Lock base token
      await this.updateUserBalance(order.user_id, baseToken, -order.amount, order.amount);
    }
  }

  /**
   * Update user balance
   */
  private async updateUserBalance(
    userId: string,
    tokenSymbol: string,
    availableDelta: number,
    lockedDelta: number
  ): Promise<void> {
    await this.dbPool.query(
      `INSERT INTO user_balances (user_id, token_symbol, available, locked)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, token_symbol)
       DO UPDATE SET
         available = user_balances.available + $3,
         locked = user_balances.locked + $4,
         updated_at = CURRENT_TIMESTAMP`,
      [userId, tokenSymbol, availableDelta, lockedDelta]
    );
  }

  /**
   * Process an order (match with existing orders)
   */
  private async processOrder(order: Order): Promise<void> {
    if (this.processingOrders.has(order.id)) {
      return; // Already processing
    }

    this.processingOrders.add(order.id);

    try {
      const orderBook = this.orderBooks.get(order.pair);
      if (!orderBook) {
        throw new Error(`Order book not found for pair: ${order.pair}`);
      }

      let remainingAmount = order.amount - order.filled;

      if (order.type === 'market') {
        // Market order: match immediately at best available price
        remainingAmount = await this.matchMarketOrder(order, orderBook, remainingAmount);
      } else {
        // Limit order: match if price conditions are met
        remainingAmount = await this.matchLimitOrder(order, orderBook, remainingAmount);
      }

      // Update order status
      await this.updateOrderStatus(order, remainingAmount);

      // Update order book in memory
      await this.updateOrderBook(order.pair);

      // Broadcast order book updates
      await this.broadcastOrderBookUpdate(order.pair);
    } finally {
      this.processingOrders.delete(order.id);
    }
  }

  /**
   * Match market order
   */
  private async matchMarketOrder(
    order: Order,
    orderBook: OrderBook,
    remainingAmount: number
  ): Promise<number> {
    const oppositeSide = order.side === 'buy' ? 'asks' : 'bids';
    const orders = orderBook[oppositeSide];

    for (let i = 0; i < orders.length && remainingAmount > 0; i++) {
      const matchingOrder = orders[i];
      const matchAmount = Math.min(remainingAmount, matchingOrder.amount);
      const matchPrice = matchingOrder.price;

      // Execute trade
      await this.executeTrade(order, matchPrice, matchAmount, true);

      // Update matching order
      matchingOrder.amount -= matchAmount;
      remainingAmount -= matchAmount;

      // Remove fully filled orders
      if (matchingOrder.amount <= 0) {
        orders.splice(i, 1);
        i--;
      }
    }

    return remainingAmount;
  }

  /**
   * Match limit order
   */
  private async matchLimitOrder(
    order: Order,
    orderBook: OrderBook,
    remainingAmount: number
  ): Promise<number> {
    const oppositeSide = order.side === 'buy' ? 'asks' : 'bids';
    const orders = orderBook[oppositeSide];

    for (let i = 0; i < orders.length && remainingAmount > 0; i++) {
      const matchingOrder = orders[i];

      // Check if prices match (buy order price >= ask price, or sell order price <= bid price)
      const priceMatches = order.side === 'buy'
        ? order.price >= matchingOrder.price
        : order.price <= matchingOrder.price;

      if (!priceMatches) {
        break; // No more matches at this price level
      }

      const matchAmount = Math.min(remainingAmount, matchingOrder.amount);
      const matchPrice = matchingOrder.price;

      // Execute trade
      await this.executeTrade(order, matchPrice, matchAmount, false);

      // Update matching order
      matchingOrder.amount -= matchAmount;
      remainingAmount -= matchAmount;

      // Remove fully filled orders
      if (matchingOrder.amount <= 0) {
        orders.splice(i, 1);
        i--;
      }
    }

    // If order is not fully filled and is a limit order, add to order book
    if (remainingAmount > 0 && order.type === 'limit') {
      const sameSide = order.side === 'buy' ? 'bids' : 'asks';
      orderBook[sameSide].push({ price: order.price, amount: remainingAmount });

      // Re-sort order book
      if (order.side === 'buy') {
        orderBook.bids.sort((a, b) => b.price - a.price);
      } else {
        orderBook.asks.sort((a, b) => a.price - b.price);
      }
    }

    return remainingAmount;
  }

  /**
   * Execute a trade between two orders
   */
  private async executeTrade(
    order: Order,
    price: number,
    amount: number,
    isTaker: boolean
  ): Promise<void> {
    const client = await this.dbPool.connect();

    try {
      await client.query('BEGIN');

      // Find matching order from database
      const matchingOrder = await this.findMatchingOrder(order, price);

      if (!matchingOrder) {
        throw new Error('No matching order found');
      }

      // Create trade record
      const tradeResult = await client.query(
        `INSERT INTO trades (
          buy_order_id, sell_order_id, pair, price, amount, fee, fee_token, executed_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *`,
        [
          order.side === 'buy' ? order.id : matchingOrder.id,
          order.side === 'sell' ? order.id : matchingOrder.id,
          order.pair,
          price,
          amount,
          amount * price * (isTaker ? this.takerFee : this.makerFee),
          order.pair.split('/')[1], // Fee in quote token
          new Date()
        ]
      );

      const trade = tradeResult.rows[0];

      // Record trade fee
      await client.query(
        `INSERT INTO trade_fees (trade_id, user_id, fee_type, fee_amount, fee_token)
         VALUES ($1, $2, $3, $4, $5), ($6, $7, $8, $9, $10)`,
        [
          trade.id,
          order.userId,
          isTaker ? 'taker' : 'maker',
          amount * price * (isTaker ? this.takerFee : this.makerFee) / 2,
          order.pair.split('/')[1],
          trade.id,
          matchingOrder.user_id,
          isTaker ? 'taker' : 'maker',
          amount * price * (isTaker ? this.takerFee : this.makerFee) / 2,
          order.pair.split('/')[1]
        ]
      );

      // Update order fills
      await this.updateOrderFill(order.id, amount, client);
      await this.updateOrderFill(matchingOrder.id, amount, client);

      // Update user balances
      await this.settleTrade(order, matchingOrder, price, amount, client);

      await client.query('COMMIT');

      // Emit trade event
      this.emit('trade', {
        id: trade.id,
        buyOrderId: trade.buy_order_id,
        sellOrderId: trade.sell_order_id,
        pair: trade.pair,
        price: Number(trade.price),
        amount: Number(trade.amount),
        fee: Number(trade.fee),
        feeToken: trade.fee_token,
        executedAt: trade.executed_at
      });

      console.log(`✅ Executed trade: ${amount} ${order.pair} @ $${price}`);
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error executing trade:', error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Find matching order from database
   */
  private async findMatchingOrder(order: Order, price: number): Promise<any> {
    const oppositeSide = order.side === 'buy' ? 'sell' : 'buy';

    const result = await this.dbPool.query(
      `SELECT * FROM orders
       WHERE pair = $1 AND side = $2 AND status = 'open'
         AND ((side = 'buy' AND price >= $3) OR (side = 'sell' AND price <= $3))
       ORDER BY
         CASE WHEN side = 'buy' THEN price END DESC,
         CASE WHEN side = 'sell' THEN price END ASC,
         created_at ASC
       LIMIT 1`,
      [order.pair, oppositeSide, price]
    );

    return result.rows[0] || null;
  }

  /**
   * Update order fill amount
   */
  private async updateOrderFill(orderId: string, amount: number, client: any): Promise<void> {
    await client.query(
      `UPDATE orders
       SET filled = filled + $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [amount, orderId]
    );
  }

  /**
   * Settle trade between users
   */
  private async settleTrade(
    order: Order,
    matchingOrder: any,
    price: number,
    amount: number,
    client: any
  ): Promise<void> {
    const [baseToken, quoteToken] = order.pair.split('/');
    const fee = amount * price * this.takerFee / 2; // Each party pays half

    if (order.side === 'buy') {
      // Buyer receives base token, pays quote token
      await this.updateUserBalance(order.userId, baseToken, amount, -amount, client);
      await this.updateUserBalance(order.userId, quoteToken, 0, -(amount * price + fee), client);

      // Seller receives quote token, pays base token
      await this.updateUserBalance(matchingOrder.user_id, quoteToken, amount * price - fee, 0, client);
      await this.updateUserBalance(matchingOrder.user_id, baseToken, -amount, amount, client);
    } else {
      // Seller receives quote token, pays base token
      await this.updateUserBalance(order.userId, quoteToken, amount * price - fee, 0, client);
      await this.updateUserBalance(order.userId, baseToken, -amount, amount, client);

      // Buyer receives base token, pays quote token
      await this.updateUserBalance(matchingOrder.user_id, baseToken, amount, -amount, client);
      await this.updateUserBalance(matchingOrder.user_id, quoteToken, 0, -(amount * price + fee), client);
    }
  }

  /**
   * Update user balance within transaction
   */
  private async updateUserBalance(
    userId: string,
    tokenSymbol: string,
    availableDelta: number,
    lockedDelta: number,
    client: any
  ): Promise<void> {
    await client.query(
      `INSERT INTO user_balances (user_id, token_symbol, available, locked)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, token_symbol)
       DO UPDATE SET
         available = user_balances.available + $3,
         locked = user_balances.locked + $4,
         updated_at = CURRENT_TIMESTAMP`,
      [userId, tokenSymbol, availableDelta, lockedDelta]
    );
  }

  /**
   * Update order status based on fill amount
   */
  private async updateOrderStatus(order: Order, remainingAmount: number): Promise<void> {
    let status = order.status;

    if (remainingAmount <= 0) {
      status = 'filled';
    } else if (order.timeInForce === 'IOC' || order.timeInForce === 'FOK') {
      status = 'cancelled';
      // Unlock remaining balance
      await this.unlockUserBalance(order, remainingAmount);
    }

    if (status !== order.status) {
      await this.dbPool.query(
        `UPDATE orders SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [status, order.id]
      );
    }
  }

  /**
   * Unlock user balance for unfilled portion
   */
  private async unlockUserBalance(order: Order, remainingAmount: number): Promise<void> {
    const [baseToken, quoteToken] = order.pair.split('/');

    if (order.side === 'buy') {
      const amountToUnlock = remainingAmount * order.price;
      await this.updateUserBalance(order.userId, quoteToken, amountToUnlock, -amountToUnlock);
    } else {
      await this.updateUserBalance(order.userId, baseToken, remainingAmount, -remainingAmount);
    }
  }

  /**
   * Update order book in memory
   */
  private async updateOrderBook(pair: string): Promise<void> {
    const orderBook: OrderBook = {
      bids: [],
      asks: []
    };

    // Reload open orders from database
    const openOrders = await this.getOpenOrders(pair);

    for (const order of openOrders) {
      const remainingAmount = order.amount - order.filled;
      if (remainingAmount > 0) {
        if (order.side === 'buy') {
          orderBook.bids.push({ price: order.price, amount: remainingAmount });
        } else {
          orderBook.asks.push({ price: order.price, amount: remainingAmount });
        }
      }
    }

    // Sort bids descending and asks ascending
    orderBook.bids.sort((a, b) => b.price - a.price);
    orderBook.asks.sort((a, b) => a.price - b.price);

    this.orderBooks.set(pair, orderBook);
  }

  /**
   * Broadcast order book updates
   */
  private async broadcastOrderBookUpdate(pair: string): Promise<void> {
    const orderBook = this.orderBooks.get(pair);
    if (!orderBook) return;

    // Store in Redis for fast access
    await this.redisClient.set(`orderbook:${pair}`, JSON.stringify(orderBook));
    await this.redisClient.expire(`orderbook:${pair}`, 5); // Expire after 5 seconds

    // Emit event for WebSocket broadcasting
    this.emit('orderbook', { pair, orderBook });
  }

  /**
   * Get open orders for a pair
   */
  private async getOpenOrders(pair: string): Promise<any[]> {
    const result = await this.dbPool.query(
      `SELECT * FROM orders
       WHERE pair = $1 AND status = 'open'
       ORDER BY created_at ASC`,
      [pair]
    );

    return result.rows.map(row => ({
      id: row.id,
      user_id: row.user_id,
      pair: row.pair,
      side: row.side,
      type: row.type,
      price: Number(row.price),
      amount: Number(row.amount),
      filled: Number(row.filled),
      status: row.status,
      time_in_force: row.time_in_force,
      post_only: row.post_only,
      reduce_only: row.reduce_only,
      created_at: row.created_at
    }));
  }

  /**
   * Get pending orders
   */
  private async getPendingOrders(): Promise<any[]> {
    const result = await this.dbPool.query(
      `SELECT * FROM orders WHERE status = 'pending' ORDER BY created_at ASC`
    );

    console.log(`📋 getPendingOrders: Found ${result.rows.length} pending orders`);
    result.rows.forEach((row, i) => {
      console.log(`  Order ${i}:`, JSON.stringify(row));
    });

    return result.rows.map(row => ({
      id: row.id,
      user_id: row.user_id,
      pair: row.pair,
      side: row.side,
      type: row.type,
      price: Number(row.price),
      amount: Number(row.amount),
      filled: Number(row.filled),
      status: row.status,
      time_in_force: row.time_in_force,
      post_only: row.post_only,
      reduce_only: row.reduce_only,
      created_at: row.created_at
    }));
  }

  /**
   * Cancel an order
   */
  async cancelOrder(orderId: string, userId: string): Promise<boolean> {
    const client = await this.dbPool.connect();

    try {
      await client.query('BEGIN');

      // Check if order exists and belongs to user
      const orderResult = await client.query(
        `SELECT * FROM orders WHERE id = $1 AND user_id = $2 AND status = 'open' FOR UPDATE`,
        [orderId, userId]
      );

      if (orderResult.rows.length === 0) {
        throw new Error('Order not found or cannot be cancelled');
      }

      const order = orderResult.rows[0];

      // Update order status
      await client.query(
        `UPDATE orders SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [orderId]
      );

      // Unlock user balance
      const remainingAmount = order.amount - order.filled;
      const [baseToken, quoteToken] = order.pair.split('/');

      if (order.side === 'buy') {
        const amountToUnlock = remainingAmount * order.price;
        await this.updateUserBalance(userId, quoteToken, amountToUnlock, -amountToUnlock, client);
      } else {
        await this.updateUserBalance(userId, baseToken, remainingAmount, -remainingAmount, client);
      }

      await client.query('COMMIT');

      // Update order book
      await this.updateOrderBook(order.pair);
      await this.broadcastOrderBookUpdate(order.pair);

      console.log(`✅ Cancelled order ${orderId} for user ${userId}`);
      return true;
    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Error cancelling order:', error);
      return false;
    } finally {
      client.release();
    }
  }

  /**
   * Get order book for a pair
   */
  async getOrderBook(pair: string, depth: number = 20): Promise<OrderBook> {
    // Try Redis first
    const cached = await this.redisClient.get(`orderbook:${pair}`);
    if (cached) {
      const orderBook = JSON.parse(cached);
      return {
        bids: orderBook.bids.slice(0, depth),
        asks: orderBook.asks.slice(0, depth)
      };
    }

    // Fallback to database
    const orderBook = this.orderBooks.get(pair);
    if (orderBook) {
      return {
        bids: orderBook.bids.slice(0, depth),
        asks: orderBook.asks.slice(0, depth)
      };
    }

    return { bids: [], asks: [] };
  }

  /**
   * Get user's open orders
   */
  async getUserOrders(userId: string): Promise<Order[]> {
    const result = await this.dbPool.query(
      `SELECT * FROM orders
       WHERE user_id = $1 AND status IN ('open', 'pending')
       ORDER BY created_at DESC`,
      [userId]
    );

    return result.rows.map(row => ({
      id: row.id,
      userId: row.user_id,
      pair: row.pair,
      side: row.side,
      type: row.type,
      price: Number(row.price),
      amount: Number(row.amount),
      filled: Number(row.filled),
      status: row.status,
      timeInForce: row.time_in_force,
      postOnly: row.post_only,
      reduceOnly: row.reduce_only,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));
  }

  /**
   * Get user's trade history
   */
  async getUserTrades(userId: string, limit: number = 50): Promise<Trade[]> {
    const result = await this.dbPool.query(
      `SELECT t.* FROM trades t
       JOIN orders o ON (t.buy_order_id = o.id OR t.sell_order_id = o.id)
       WHERE o.user_id = $1
       ORDER BY t.executed_at DESC
       LIMIT $2`,
      [userId, limit]
    );

    return result.rows.map(row => ({
      id: row.id,
      buyOrderId: row.buy_order_id,
      sellOrderId: row.sell_order_id,
      pair: row.pair,
      price: Number(row.price),
      amount: Number(row.amount),
      fee: Number(row.fee),
      feeToken: row.fee_token,
      executedAt: row.executed_at
    }));
  }

  /**
   * Get recent trades for a pair (public endpoint)
   */
  async getRecentTradesFromDatabase(pair: string, limit: number = 50): Promise<any[]> {
    const result = await this.dbPool.query(
      `SELECT * FROM trades
       WHERE pair = $1
       ORDER BY executed_at DESC
       LIMIT $2`,
      [pair, limit]
    );

    return result.rows.map(row => ({
      id: row.id,
      buyOrderId: row.buy_order_id,
      sellOrderId: row.sell_order_id,
      pair: row.pair,
      price: Number(row.price),
      amount: Number(row.amount),
      fee: Number(row.fee),
      feeToken: row.fee_token,
      executedAt: row.executed_at
    }));
  }

  /**
   * Get all balances for a user
   */
  async getUserBalances(userId: string): Promise<Record<string, { available: number; locked: number }>> {
    const result = await this.dbPool.query(
      `SELECT token_symbol, available, locked FROM user_balances
       WHERE user_id = $1
       ORDER BY token_symbol`,
      [userId]
    );

    const balances: Record<string, { available: number; locked: number }> = {};

    for (const row of result.rows) {
      balances[row.token_symbol] = {
        available: Number(row.available),
        locked: Number(row.locked)
      };
    }

    return balances;
  }

  /**
   * Get trading statistics for a pair
   */
  async getTradingStatistics(pair: string): Promise<any> {
    const result = await this.dbPool.query(
      `SELECT
         COUNT(*) as trade_count,
         SUM(amount) as total_volume,
         AVG(price) as avg_price,
         MIN(price) as min_price,
         MAX(price) as max_price,
         SUM(fee) as total_fees
       FROM trades
       WHERE pair = $1
         AND executed_at >= NOW() - INTERVAL '24 hours'`,
      [pair]
    );

    if (result.rows.length === 0) {
      return {
        tradeCount: 0,
        totalVolume: 0,
        avgPrice: 0,
        minPrice: 0,
        maxPrice: 0,
        totalFees: 0
      };
    }

    const row = result.rows[0];
    return {
      tradeCount: Number(row.trade_count),
      totalVolume: Number(row.total_volume),
      avgPrice: Number(row.avg_price),
      minPrice: Number(row.min_price),
      maxPrice: Number(row.max_price),
      totalFees: Number(row.total_fees)
    };
  }
}