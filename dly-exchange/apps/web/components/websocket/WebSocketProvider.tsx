'use client';

import { createContext, useContext, useEffect, ReactNode } from 'react';
import { getWebSocketClient, WebSocketEvent, WebSocketEventType } from '@/lib/websocket-client';

interface WebSocketContextType {
  subscribe: (channel: string, pair?: string) => void;
  unsubscribe: (channel: string, pair?: string) => void;
  on: (eventType: WebSocketEventType, handler: (event: WebSocketEvent) => void) => void;
  off: (eventType: WebSocketEventType, handler: (event: WebSocketEvent) => void) => void;
  connected: boolean;
}

const WebSocketContext = createContext<WebSocketContextType | undefined>(undefined);

export function useWebSocket() {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocket must be used within WebSocketProvider');
  }
  return context;
}

interface WebSocketProviderProps {
  children: ReactNode;
}

export function WebSocketProvider({ children }: WebSocketProviderProps) {
  const wsClient = getWebSocketClient();

  useEffect(() => {
    // Connect WebSocket on mount
    wsClient.connect();

    // Subscribe to default channels
    wsClient.subscribe('price_updates');
    wsClient.subscribe('trade_updates');
    wsClient.subscribe('orderbook_updates');
    wsClient.subscribe('blockchain_events');

    // Cleanup on unmount
    return () => {
      wsClient.unsubscribe('price_updates');
      wsClient.unsubscribe('trade_updates');
      wsClient.unsubscribe('orderbook_updates');
      wsClient.unsubscribe('blockchain_events');
      wsClient.disconnect();
    };
  }, []);

  const value: WebSocketContextType = {
    subscribe: (channel: string, pair?: string) => wsClient.subscribe(channel, pair),
    unsubscribe: (channel: string, pair?: string) => wsClient.unsubscribe(channel, pair),
    on: (eventType: WebSocketEventType, handler: (event: WebSocketEvent) => void) =>
      wsClient.on(eventType, handler),
    off: (eventType: WebSocketEventType, handler: (event: WebSocketEvent) => void) =>
      wsClient.off(eventType, handler),
    connected: wsClient.connected,
  };

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}