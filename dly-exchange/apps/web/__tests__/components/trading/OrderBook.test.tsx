import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import OrderBook from '@/components/trading/OrderBook';

const mockOrderBook = {
  bids: [
    { price: 50000, amount: 1.5, total: 75000 },
    { price: 49950, amount: 2.0, total: 99900 },
    { price: 49900, amount: 0.8, total: 39920 },
  ],
  asks: [
    { price: 50050, amount: 1.2, total: 60060 },
    { price: 50100, amount: 1.8, total: 90180 },
    { price: 50150, amount: 0.5, total: 25075 },
  ],
  spread: 100,
  spreadPercentage: 0.2,
};

describe('OrderBook Component', () => {
  it('renders order book with bids and asks', () => {
    render(<OrderBook orderBook={mockOrderBook} />);

    // Check for headers
    expect(screen.getByText('Order Book')).toBeInTheDocument();
    expect(screen.getByText('Price (USDT)')).toBeInTheDocument();
    expect(screen.getByText('Amount (BTC)')).toBeInTheDocument();
    expect(screen.getByText('Total (USDT)')).toBeInTheDocument();

    // Check for spread display
    expect(screen.getByText('Spread:')).toBeInTheDocument();
    expect(screen.getByText('100.00')).toBeInTheDocument();
    expect(screen.getByText('(0.20%)')).toBeInTheDocument();

    // Check for bid orders
    expect(screen.getByText('50,000.00')).toBeInTheDocument();
    expect(screen.getByText('1.5000')).toBeInTheDocument();
    expect(screen.getByText('75,000.00')).toBeInTheDocument();

    // Check for ask orders
    expect(screen.getByText('50,050.00')).toBeInTheDocument();
    expect(screen.getByText('1.2000')).toBeInTheDocument();
    expect(screen.getByText('60,060.00')).toBeInTheDocument();
  });

  it('handles empty order book', () => {
    const emptyOrderBook = {
      bids: [],
      asks: [],
      spread: 0,
      spreadPercentage: 0,
    };

    render(<OrderBook orderBook={emptyOrderBook} />);

    expect(screen.getByText('Order Book')).toBeInTheDocument();
    expect(screen.getByText('No orders available')).toBeInTheDocument();
  });

  it('formats numbers correctly', () => {
    render(<OrderBook orderBook={mockOrderBook} />);

    // Check number formatting
    expect(screen.getByText('50,000.00')).toBeInTheDocument(); // Price formatting
    expect(screen.getByText('1.5000')).toBeInTheDocument(); // Amount formatting
    expect(screen.getByText('75,000.00')).toBeInTheDocument(); // Total formatting
  });

  it('applies correct styling for bids and asks', () => {
    const { container } = render(<OrderBook orderBook={mockOrderBook} />);

    // Check for bid row styling
    const bidRows = container.querySelectorAll('.bg-green-50');
    expect(bidRows.length).toBeGreaterThan(0);

    // Check for ask row styling
    const askRows = container.querySelectorAll('.bg-red-50');
    expect(askRows.length).toBeGreaterThan(0);
  });

  it('displays depth indicators', () => {
    render(<OrderBook orderBook={mockOrderBook} />);

    // Check for depth indicator elements
    const depthIndicators = document.querySelectorAll('.absolute');
    expect(depthIndicators.length).toBeGreaterThan(0);
  });
});