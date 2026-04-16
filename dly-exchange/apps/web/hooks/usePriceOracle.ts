'use client';

import { useState, useEffect } from 'react';

interface PriceData {
  DLY_USDT: number;
  DLY_BTC: number;
  DLY_ETH: number;
  DLY_BNB: number;
  timestamp: number;
}

export function usePriceOracle() {
  const [prices, setPrices] = useState<PriceData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPrices = async () => {
      try {
        // TODO: Replace with actual API call to backend
        // For now, simulate price data
        const mockPrices: PriceData = {
          DLY_USDT: 0.8542,
          DLY_BTC: 0.000021,
          DLY_ETH: 0.00032,
          DLY_BNB: 0.0021,
          timestamp: Date.now(),
        };
        setPrices(mockPrices);
        setError(null);
      } catch (err) {
        setError('Failed to fetch prices');
        console.error('Price fetch error:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchPrices();
    const interval = setInterval(fetchPrices, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, []);

  return { prices, isLoading, error };
}