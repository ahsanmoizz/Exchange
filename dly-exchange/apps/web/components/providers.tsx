'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider } from 'wagmi';
import { config } from '@/lib/wagmi';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { useState } from 'react';
import { Web3Provider } from '@/contexts/Web3Context';
import { WebSocketProvider } from '@/components/websocket/WebSocketProvider';

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <Web3Provider>
          <WebSocketProvider>
            {children}
            <ReactQueryDevtools initialIsOpen={false} />
          </WebSocketProvider>
        </Web3Provider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}