import { toast } from 'react-hot-toast';

export type WebSocketEventType =
  | 'connected'
  | 'price_update'
  | 'trade_update'
  | 'orderbook_update'
  | 'blockchain_event'
  | 'subscription_confirmed';

export interface WebSocketEvent {
  type: WebSocketEventType;
  data?: any;
  clientId?: string;
  message?: string;
  timestamp: number;
  channel?: string;
  pair?: string;
}

export interface BlockchainEvent {
  type: 'token_transfer' | 'staked' | 'unstaked' | 'rewards_claimed' | 'escrow_created' | 'escrow_completed' | 'escrow_disputed';
  data: {
    from: string;
    to: string;
    value: string;
    transactionHash: string;
    blockNumber: number;
    timestamp: number;
    poolId?: string;
    positionId?: string;
    escrowId?: string;
    description?: string;
  };
}

export class WebSocketClient {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private eventHandlers: Map<WebSocketEventType, ((event: WebSocketEvent) => void)[]> = new Map();
  private isConnected = false;
  private url: string;

  constructor(url: string = 'ws://localhost:3001/ws') {
    this.url = url;
  }

  connect(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      console.log('WebSocket already connected');
      return;
    }

    try {
      this.ws = new WebSocket(this.url);
      this.setupEventListeners();
    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      this.scheduleReconnect();
    }
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
    this.reconnectAttempts = 0;
  }

  private setupEventListeners(): void {
    if (!this.ws) return;

    this.ws.onopen = () => {
      console.log('WebSocket connected');
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.emit('connected', { type: 'connected', timestamp: Date.now() });
    };

    this.ws.onmessage = (event) => {
      try {
        const data: WebSocketEvent = JSON.parse(event.data);
        this.handleMessage(data);
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error, event.data);
      }
    };

    this.ws.onclose = () => {
      console.log('WebSocket disconnected');
      this.isConnected = false;
      this.scheduleReconnect();
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  }

  private handleMessage(event: WebSocketEvent): void {
    console.log('WebSocket message received:', event.type, event);

    // Handle specific event types
    switch (event.type) {
      case 'connected':
        toast.success('Connected to real-time updates');
        break;

      case 'price_update':
        // Price updates are handled by price context
        break;

      case 'trade_update':
        // Trade updates are handled by trading context
        break;

      case 'orderbook_update':
        // Orderbook updates are handled by trading context
        break;

      case 'blockchain_event':
        this.handleBlockchainEvent(event.data);
        break;

      case 'subscription_confirmed':
        console.log('Subscription confirmed:', event.channel, event.pair);
        break;
    }

    // Emit to registered handlers
    this.emit(event.type, event);
  }

  private handleBlockchainEvent(event: BlockchainEvent): void {
    const { type, data } = event;

    switch (type) {
      case 'token_transfer':
        toast.success(
          `Token transfer: ${data.value} DLY from ${data.from.slice(0, 6)}... to ${data.to.slice(0, 6)}...`,
          { duration: 5000 }
        );
        break;

      case 'staked':
        toast.success(
          `Tokens staked: ${data.value} DLY in pool ${data.poolId}`,
          { duration: 5000 }
        );
        break;

      case 'unstaked':
        toast.success(
          `Tokens unstaked: ${data.value} DLY from position ${data.positionId}`,
          { duration: 5000 }
        );
        break;

      case 'rewards_claimed':
        toast.success(
          `Rewards claimed: ${data.value} DLY from position ${data.positionId}`,
          { duration: 5000 }
        );
        break;

      case 'escrow_created':
        toast.success(
          `Escrow created: ${data.value} DLY for ${data.to.slice(0, 6)}...`,
          { duration: 5000 }
        );
        break;

      case 'escrow_completed':
        toast.success(
          `Escrow completed: ${data.value} DLY released`,
          { duration: 5000 }
        );
        break;

      case 'escrow_disputed':
        toast.warning(
          `Escrow disputed: ${data.value} DLY`,
          { duration: 5000 }
        );
        break;
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached');
      toast.error('Lost connection to real-time updates');
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);

    console.log(`Scheduling reconnection attempt ${this.reconnectAttempts} in ${delay}ms`);

    setTimeout(() => {
      if (!this.isConnected) {
        console.log('Attempting to reconnect...');
        this.connect();
      }
    }, delay);
  }

  subscribe(channel: string, pair?: string): void {
    if (!this.isConnected || !this.ws) {
      console.warn('Cannot subscribe: WebSocket not connected');
      return;
    }

    const subscription = {
      type: 'subscribe',
      channel,
      pair,
      timestamp: Date.now(),
    };

    this.ws.send(JSON.stringify(subscription));
  }

  unsubscribe(channel: string, pair?: string): void {
    if (!this.isConnected || !this.ws) {
      console.warn('Cannot unsubscribe: WebSocket not connected');
      return;
    }

    const unsubscription = {
      type: 'unsubscribe',
      channel,
      pair,
      timestamp: Date.now(),
    };

    this.ws.send(JSON.stringify(unsubscription));
  }

  on(eventType: WebSocketEventType, handler: (event: WebSocketEvent) => void): void {
    if (!this.eventHandlers.has(eventType)) {
      this.eventHandlers.set(eventType, []);
    }
    this.eventHandlers.get(eventType)!.push(handler);
  }

  off(eventType: WebSocketEventType, handler: (event: WebSocketEvent) => void): void {
    const handlers = this.eventHandlers.get(eventType);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  private emit(eventType: WebSocketEventType, event: WebSocketEvent): void {
    const handlers = this.eventHandlers.get(eventType);
    if (handlers) {
      handlers.forEach(handler => handler(event));
    }
  }

  get connected(): boolean {
    return this.isConnected;
  }
}

// Singleton instance
let wsClient: WebSocketClient | null = null;

export function getWebSocketClient(): WebSocketClient {
  if (!wsClient) {
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3001/ws';
    wsClient = new WebSocketClient(wsUrl);
  }
  return wsClient;
}