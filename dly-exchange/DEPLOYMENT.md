# Daily Exchange - Deployment Guide

## Prerequisites

### System Requirements
- Node.js 18+ and npm 9+
- Docker 20.10+ and Docker Compose 2.0+
- PostgreSQL 15+
- Redis 7+
- Git

### API Keys & External Services
You'll need accounts and API keys for the following services:

1. **CoinGecko API** - Free tier available
2. **CoinMarketCap API** - Free tier available  
3. **Transak API** - For on/off ramp (requires business account)
4. **Sumsub API** - For KYC/AML verification (requires business account)
5. **Email Service** (SMTP) - SendGrid, Mailgun, or AWS SES
6. **Blockchain RPC URLs** - Infura, Alchemy, or QuickNode

## Quick Start

### 1. Clone and Setup
```bash
git clone <repository-url>
cd dly-exchange
npm install
```

### 2. Environment Configuration

#### Backend (API) - `.env` in `apps/api/`
```env
# Database
DATABASE_URL=postgresql://dly_user:dly_password@localhost:5432/dly_exchange
REDIS_URL=redis://localhost:6379

# JWT Authentication
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=7d

# External APIs
COINGECKO_API_KEY=your-coingecko-api-key
COINMARKETCAP_API_KEY=your-coinmarketcap-api-key
TRANSAK_API_KEY=your-transak-api-key
TRANSAK_SECRET_KEY=your-transak-secret-key
SUMSUB_API_KEY=your-sumsub-api-key
SUMSUB_SECRET_KEY=your-sumsub-secret-key

# Email Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=noreply@dailyexchange.com

# Blockchain RPC URLs
ETHEREUM_RPC_URL=https://mainnet.infura.io/v3/YOUR_INFURA_KEY
POLYGON_RPC_URL=https://polygon-mainnet.infura.io/v3/YOUR_INFURA_KEY
BSC_RPC_URL=https://bsc-dataseed.binance.org/

# Server
PORT=3001
NODE_ENV=production
RATE_LIMIT_MAX_REQUESTS=1000
RATE_LIMIT_WINDOW_MS=60000
```

#### Frontend (Web) - `.env.local` in `apps/web/`
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_WS_URL=ws://localhost:3001
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your-walletconnect-project-id
NEXT_PUBLIC_INFURA_KEY=your-infura-key
```

### 3. Database Setup
```bash
# Start database services
npm run docker:up

# Run migrations
cd apps/api
npm run migrate

# Seed initial data (optional)
npm run seed
```

### 4. Start Development
```bash
# Start both frontend and backend
npm run dev

# Or start separately
npm run dev:web    # Frontend on http://localhost:3000
npm run dev:api    # Backend on http://localhost:3001
```

## Production Deployment

### Option 1: Docker Compose (Recommended)

1. **Build and deploy:**
```bash
docker-compose up -d --build
```

2. **View logs:**
```bash
docker-compose logs -f
```

3. **Stop services:**
```bash
docker-compose down
```

### Option 2: Manual Deployment

#### Backend Deployment
```bash
cd apps/api
npm ci --only=production
npm run build
npm run migrate
npm start
```

#### Frontend Deployment
```bash
cd apps/web
npm ci --only=production
npm run build
npm start
```

### Option 3: Cloud Platforms

#### Vercel (Frontend)
1. Connect your GitHub repository
2. Set environment variables in Vercel dashboard
3. Deploy automatically on push

#### Railway/Render (Backend)
1. Connect your repository
2. Set environment variables
3. Configure database and Redis add-ons
4. Deploy

## Testing

### Run All Tests
```bash
# Unit tests
npm run test:unit

# End-to-end tests
npm run test:e2e

# Test coverage
npm run test:coverage

# Docker-based testing
npm run test:docker
```

### Test Environment
Create `.env.test` files with test configurations:
- Use separate test databases
- Mock external API calls
- Use test API keys

## Monitoring & Maintenance

### Health Checks
- API: `GET http://localhost:3001/health`
- Database connectivity
- Redis connectivity
- External API status

### Logging
- Application logs in `logs/` directory
- Database query logs (when `NODE_ENV=development`)
- Error tracking with Sentry (optional)

### Backup Strategy
1. **Database:** Daily automated backups
2. **Redis:** RDB/AOF persistence enabled
3. **Files:** Regular backups of configuration and logs

## Security Checklist

### Before Production
- [ ] Change all default passwords
- [ ] Generate strong JWT secret
- [ ] Enable HTTPS with SSL certificates
- [ ] Configure CORS for production domains
- [ ] Set up firewall rules
- [ ] Enable rate limiting
- [ ] Configure secure headers
- [ ] Set up monitoring and alerts
- [ ] Test backup and restore procedures

### Regular Maintenance
- [ ] Update dependencies monthly
- [ ] Review security advisories
- [ ] Rotate API keys quarterly
- [ ] Audit logs weekly
- [ ] Test disaster recovery quarterly

## Troubleshooting

### Common Issues

1. **Database connection failed**
   - Check PostgreSQL is running
   - Verify connection string in `.env`
   - Check firewall settings

2. **Redis connection failed**
   - Check Redis is running
   - Verify Redis URL in `.env`
   - Check memory limits

3. **API keys not working**
   - Verify API keys are valid
   - Check rate limits
   - Confirm IP whitelisting

4. **WebSocket connection issues**
   - Check WebSocket server is running
   - Verify CORS settings
   - Check firewall/load balancer WebSocket support

### Log Locations
- **API logs:** `apps/api/logs/` or Docker container logs
- **Web logs:** `apps/web/.next/` or Docker container logs
- **Database logs:** Docker container logs
- **Redis logs:** Docker container logs

## Support

For issues and questions:
1. Check the logs for error messages
2. Review this deployment guide
3. Check GitHub issues
4. Contact support@dailyexchange.com

---

**Version:** 1.0.0  
**Last Updated:** 2026-04-15  
**Maintainer:** Daily Exchange Team