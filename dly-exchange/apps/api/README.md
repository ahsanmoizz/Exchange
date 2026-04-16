# DLY Exchange API

Production-grade cryptocurrency exchange API built with Fastify, TypeScript, PostgreSQL, and Redis.

## Features

- **User Authentication**: JWT-based authentication with refresh tokens
- **Trading Engine**: Order matching engine with market/limit orders
- **Staking System**: Token staking with rewards and lock periods
- **KYC Verification**: Multi-tier KYC system with document verification
- **Real-time Updates**: WebSocket support for price updates and trades
- **Security**: Rate limiting, CORS, helmet, and role-based authorization

## Architecture

```
src/
├── server.ts              # Main server entry point
├── db/                    # Database connections (PostgreSQL + Redis)
├── middleware/           # Authentication & authorization middleware
├── routes/               # API route handlers
│   ├── auth.ts          # Authentication routes
│   ├── trading.ts       # Trading routes
│   ├── staking.ts       # Staking routes
│   └── kyc.ts           # KYC routes
└── services/            # Core business logic services
    ├── PriceOracleService.ts    # External price feeds
    ├── OrderMatchingEngine.ts   # Order matching engine
    ├── StakingService.ts        # Staking logic
    └── KYCService.ts           # KYC verification
```

## Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Redis 7+
- npm or yarn

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd dly-exchange/apps/api
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. Set up the database:
```bash
# Create PostgreSQL database
createdb dly_exchange

# Run migrations
npm run migrate

# Seed initial data (optional)
npm run seed
```

5. Start the development server:
```bash
npm run dev
```

The API will be available at `http://localhost:3001`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - Logout user
- `GET /api/auth/me` - Get current user profile

### Trading
- `POST /api/trading/orders` - Submit new order
- `POST /api/trading/orders/cancel` - Cancel order
- `GET /api/trading/orderbook` - Get order book
- `GET /api/trading/orders/open` - Get user's open orders
- `GET /api/trading/orders/history` - Get order history
- `GET /api/trading/trades/history` - Get trade history
- `GET /api/trading/markets` - Get available markets
- `GET /api/trading/tickers` - Get market tickers
- `GET /api/trading/trades/recent` - Get recent trades
- `GET /api/trading/balance` - Get user trading balance

### Staking
- `GET /api/staking/pools` - Get all staking pools
- `GET /api/staking/pools/:poolId` - Get pool details
- `POST /api/staking/stake` - Stake tokens
- `POST /api/staking/unstake` - Unstake tokens
- `POST /api/staking/claim` - Claim rewards
- `GET /api/staking/positions` - Get user's staking positions
- `GET /api/staking/positions/:positionId` - Get position details
- `GET /api/staking/positions/:positionId/rewards` - Get position rewards
- `GET /api/staking/stats` - Get staking statistics

### KYC
- `GET /api/kyc/status` - Get KYC status
- `POST /api/kyc/submit` - Submit KYC application
- `GET /api/kyc/submissions/:submissionId` - Get submission details
- `GET /api/kyc/admin/submissions` - Get all submissions (admin)
- `POST /api/kyc/admin/review` - Manual review (admin)
- `GET /api/kyc/admin/stats` - Get KYC statistics (admin)
- `GET /api/kyc/requirements` - Get KYC requirements
- `GET /api/kyc/enabled` - Check if KYC is enabled

### WebSocket
- `ws://localhost:3001/ws` - WebSocket endpoint for real-time data

## WebSocket Events

### Subscribed Events
- `price_update` - Real-time price updates
- `trade` - Trade execution notifications
- `orderbook_update` - Order book updates

### Client Messages
```json
{
  "type": "subscribe",
  "channel": "price_updates",
  "pair": "DLY/USDT"
}
```

## Environment Variables

See `.env.example` for all available environment variables.

Key variables:
- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_URL` - Redis connection string
- `JWT_SECRET` - JWT signing secret
- `COINGECKO_API_KEY` - CoinGecko API key for price feeds
- `NODE_ENV` - Environment (development/production)

## Database Schema

Key tables:
- `users` - User accounts and profiles
- `refresh_tokens` - JWT refresh tokens
- `orders` - Trading orders
- `trades` - Executed trades
- `staking_pools` - Staking pool configurations
- `staking_positions` - User staking positions
- `kyc_submissions` - KYC application submissions
- `kyc_documents` - KYC document uploads

## Development

### Running Tests
```bash
npm test
```

### Building for Production
```bash
npm run build
npm start
```

### Database Migrations
```bash
# Create new migration
npm run migrate:create <migration-name>

# Run migrations
npm run migrate

# Rollback last migration
npm run migrate:rollback
```

## Deployment

### Docker
```bash
docker build -t dly-exchange-api .
docker run -p 3001:3001 --env-file .env dly-exchange-api
```

### PM2 (Production)
```bash
npm run build
pm2 start dist/server.js --name dly-exchange-api
```

## Security Considerations

1. **Always use HTTPS in production**
2. **Rotate JWT secrets regularly**
3. **Implement IP whitelisting for admin endpoints**
4. **Use database connection pooling**
5. **Enable Redis authentication**
6. **Regular security audits**
7. **Monitor rate limits and suspicious activity**

## Monitoring

- Health check: `GET /health`
- Metrics endpoint: `GET /metrics` (if enabled)
- Logs: Structured JSON logging

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

Proprietary - All rights reserved.