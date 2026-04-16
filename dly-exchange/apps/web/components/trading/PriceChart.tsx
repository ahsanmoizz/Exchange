'use client';

import { useEffect, useRef } from 'react';
import { createChart, ColorType } from '@tradingview/lightweight-charts';

export function PriceChart() {
  const chartContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { color: '#000000' },
        textColor: '#FFFFFF',
      },
      grid: {
        vertLines: { color: '#1F2937' },
        horzLines: { color: '#1F2937' },
      },
      width: chartContainerRef.current.clientWidth,
      height: 400,
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#10B981',
      downColor: '#EF4444',
      borderVisible: false,
      wickUpColor: '#10B981',
      wickDownColor: '#EF4444',
    });

    // Mock data - TODO: Replace with real data
    const mockData = [
      { time: '2024-01-01', open: 0.8, high: 0.85, low: 0.78, close: 0.82 },
      { time: '2024-01-02', open: 0.82, high: 0.88, low: 0.81, close: 0.86 },
      { time: '2024-01-03', open: 0.86, high: 0.89, low: 0.84, close: 0.87 },
      { time: '2024-01-04', open: 0.87, high: 0.91, low: 0.86, close: 0.89 },
      { time: '2024-01-05', open: 0.89, high: 0.92, low: 0.87, close: 0.90 },
      { time: '2024-01-06', open: 0.90, high: 0.93, low: 0.88, close: 0.91 },
      { time: '2024-01-07', open: 0.91, high: 0.95, low: 0.90, close: 0.94 },
      { time: '2024-01-08', open: 0.94, high: 0.96, low: 0.92, close: 0.95 },
      { time: '2024-01-09', open: 0.95, high: 0.97, low: 0.93, close: 0.96 },
      { time: '2024-01-10', open: 0.96, high: 0.98, low: 0.94, close: 0.97 },
    ];

    candleSeries.setData(mockData);

    // Volume series
    const volumeSeries = chart.addHistogramSeries({
      color: '#D4AF37',
      priceFormat: {
        type: 'volume',
      },
      priceScaleId: '',
      scaleMargins: {
        top: 0.8,
        bottom: 0,
      },
    });

    const volumeData = mockData.map((candle, i) => ({
      time: candle.time,
      value: Math.random() * 1000000 + 500000,
      color: candle.close >= candle.open ? '#10B981' : '#EF4444',
    }));

    volumeSeries.setData(volumeData);

    const handleResize = () => {
      if (chartContainerRef.current) {
        chart.applyOptions({ width: chartContainerRef.current.clientWidth });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, []);

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <div>
          <div className="text-2xl font-bold text-gold">$0.8542</div>
          <div className="text-sm text-green-400">+2.45% (24h)</div>
        </div>
        <div className="flex space-x-2">
          {['1D', '1W', '1M', '3M', '1Y', 'All'].map((interval) => (
            <button
              key={interval}
              className="px-3 py-1 text-sm bg-gray-800 rounded hover:bg-gray-700"
            >
              {interval}
            </button>
          ))}
        </div>
      </div>
      <div ref={chartContainerRef} />
      <div className="flex justify-between text-sm text-gray-400 mt-2">
        <div>Volume: 2.4M DLY</div>
        <div>High: $0.8567</div>
        <div>Low: $0.8421</div>
      </div>
    </div>
  );
}