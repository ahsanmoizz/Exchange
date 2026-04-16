import { PriceOracleService } from '../services/priceOracle';
import axios from 'axios';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('PriceOracleService', () => {
  let priceOracleService: PriceOracleService;

  beforeEach(() => {
    priceOracleService = new PriceOracleService();
    jest.clearAllMocks();
  });

  describe('getPrice', () => {
    it('should return price from cache if available', async () => {
      const mockPrice = { BTCUSDT: 50000 };
      priceOracleService['cache'].set('BTCUSDT', mockPrice);

      const result = await priceOracleService.getPrice('BTCUSDT');

      expect(result).toEqual(mockPrice);
      expect(mockedAxios.get).not.toHaveBeenCalled();
    });

    it('should fetch price from API if not in cache', async () => {
      const mockResponse = {
        data: {
          BTCUSDT: { price: 50000, timestamp: Date.now() },
        },
      };

      mockedAxios.get.mockResolvedValue(mockResponse);

      const result = await priceOracleService.getPrice('BTCUSDT');

      expect(result).toEqual(mockResponse.data.BTCUSDT);
      expect(mockedAxios.get).toHaveBeenCalled();
    });

    it('should handle circuit breaker open state', async () => {
      // Simulate circuit breaker open
      priceOracleService['circuitBreaker'].state = 'OPEN';

      await expect(priceOracleService.getPrice('BTCUSDT')).rejects.toThrow(
        'Circuit breaker is open'
      );
    });
  });

  describe('getMultiplePrices', () => {
    it('should return prices for multiple pairs', async () => {
      const mockPrices = {
        BTCUSDT: { price: 50000, timestamp: Date.now() },
        ETHUSDT: { price: 3000, timestamp: Date.now() },
      };

      mockedAxios.get.mockResolvedValue({
        data: mockPrices,
      });

      const result = await priceOracleService.getMultiplePrices(['BTCUSDT', 'ETHUSDT']);

      expect(result).toEqual(mockPrices);
    });
  });

  describe('getHistoricalPrices', () => {
    it('should return historical price data', async () => {
      const mockHistoricalData = [
        { timestamp: Date.now() - 3600000, price: 49000 },
        { timestamp: Date.now(), price: 50000 },
      ];

      mockedAxios.get.mockResolvedValue({
        data: mockHistoricalData,
      });

      const result = await priceOracleService.getHistoricalPrices('BTCUSDT', '1h');

      expect(result).toEqual(mockHistoricalData);
    });
  });

  describe('calculateWeightedPrice', () => {
    it('should calculate weighted average correctly', () => {
      const prices = [
        { source: 'coingecko', price: 50000, weight: 0.4, timestamp: Date.now() },
        { source: 'coinmarketcap', price: 51000, weight: 0.6, timestamp: Date.now() },
      ];

      const result = priceOracleService.calculateWeightedPrice(prices);

      // Expected: (50000 * 0.4 + 51000 * 0.6) / (0.4 + 0.6) = 50600
      expect(result).toBe(50600);
    });

    it('should handle empty prices array', () => {
      const result = priceOracleService.calculateWeightedPrice([]);
      expect(result).toBe(0);
    });
  });
});