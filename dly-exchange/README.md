# Daily Exchange - Cryptocurrency Trading Platform

![Daily Exchange Banner](https://img.shields.io/badge/Daily%20Exchange-Production%20Ready-brightgreen)
![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)
![TypeScript](https://img.shields.io/badge/TypeScript-5%2B-blue)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15%2B-blue)
![Docker](https://img.shields.io/badge/Docker-20.10%2B-blue)

A full-featured, production-ready cryptocurrency exchange platform with trading, staking, portfolio management, KYC/AML, and fiat on/off-ramp capabilities.

## 🚀 Features

### Core Trading
- **Real-time Order Book** with depth visualization
- **Trading Charts** with multiple timeframes
- **Limit/Market Orders** with advanced order types
- **WebSocket Updates** for real-time price changes
- **Multiple Trading Pairs** (BTC/USDT, ETH/USDT, SOL/USDT, etc.)

### User Management
- **JWT Authentication** with session management
- **Two-Factor Authentication** (2FA) support
- **KYC/AML Verification** with Sumsub integration
- **Three-Tier KYC Levels** with automated/manual verification
- **User Portfolio Tracking** with performance analytics

### Financial Services
- **Fiat On-Ramp** via Transak (credit card → crypto)
- **Fiat Off-Ramp** via Transak (crypto → bank transfer)
- **Staking Pools** with variable APY and lock periods
- **Tier-Based Fee System** with DLY token discounts
- **Portfolio Analytics** with risk metrics and performance charts

### Admin & Monitoring
- **Admin Dashboard** with real-time metrics
- **User Management** with role-based permissions
- **KYC Application Review** system
- **System Health Monitoring** with alerts
- **Audit Logging** for compliance

### Security & Compliance
- **Bank-grade Security** with encryption at rest and in transit
- **Rate Limiting** and DDoS protection
- **Circuit Breaker Pattern** for external API calls
- **PEP & Sanctions Screening**
- **Audit Trail** for all financial transactions

## 📋 Prerequisites

- **Node.js 18+** and **npm 9+**
- **Docker 20.10+** and **Docker Compose 2.0+**
- **PostgreSQL 15+** (included in Docker)
- **Redis 7+** (included in Docker)
- **API Keys** for external services (see [API_KEYS_SETUP.md](API_KEYS_SETUP.md))

## 🛠️ Quick Start

### 1. Clone and Install
```bash
git clone <repository-url>
cd dly-exchange
npm install
```

### 2. Configure Environment
```bash
# Copy example environment files
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# Edit with your API keys (see API_KEYS_SETUP.md)
nano apps/api/.env
nano apps/web/.env.local
```

### 3. Start Services
```bash
# Start database and Redis
npm run docker:up

# Run database migrations
cd apps/api && npm run migrate

# Start development servers
npm run dev
```

### 4. Access the Platform
- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:3001
- **API Documentation:** http://localhost:3001/api-docs (when implemented)
- **Health Check:** http://localhost:3001/health

## 📁 Project Structure

```
dly-exchange/
├── apps/
│   ├── api/                 # Fastify backend API
│   │   ├── src/
│   │   │   ├── db/         # Database models, migrations, pool
│   │   │   ├── routes/     # API route handlers
│   │   │   ├── services/   # Business logic services
│   │   │   ├── middleware/ # Authentication & authorization
│   │   │   └── server.ts   # Fastify server setup
│   │   └── package.json
│   └── web/                # Next.js frontend
│       ├── app/            # App Router pages
│       ├── components/     # React components
│       ├── lib/           # Utilities and hooks
│       ├── store/         # Zustand state management
│       └── package.json
├── packages/               # Shared packages (optional)
├── docker-compose.yml      # Production services
├── docker-compose.test.yml # Test environment
├── DEPLOYMENT.md          # Deployment instructions
├── API_KEYS_SETUP.md      # API key configuration guide
└── package.json           # Monorepo root
```

## 🧪 Testing

### Run Tests
```bash
# Unit tests
npm run test:unit

# End-to-end tests
npm run test:e2e

# Test coverage report
npm run test:coverage

# Docker-based testing
npm run test:docker
```

### Test Structure
- **Unit Tests:** `*.test.ts` and `*.spec.ts` files
- **Integration Tests:** `__tests__/integration/` directory
- **E2E Tests:** `e2e/` directory with Playwright
- **API Tests:** Supertest for HTTP endpoints

## 🐳 Docker Deployment

### Development
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Production
```bash
# Build and deploy
docker-compose -f docker-compose.prod.yml up -d --build

# Monitor
docker-compose -f docker-compose.prod.yml logs -f
```

### Database Management
```bash
# Run migrations
docker-compose exec api npm run migrate

# Seed data
docker-compose exec api npm run seed

# Backup database
docker-compose exec postgres pg_dump -U dly_user dly_exchange > backup.sql
```

## 🔧 Configuration

### Environment Variables

#### Backend (`apps/api/.env`)
```env
# Database
DATABASE_URL=postgresql://dly_user:dly_password@localhost:5432/dly_exchange
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRES_IN=7d

# External APIs (see API_KEYS_SETUP.md for setup)
COINGECKO_API_KEY=your-key
COINMARKETCAP_API_KEY=your-key
TRANSAK_API_KEY=your-key
SUMSUB_API_KEY=your-key

# Email
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=your-sendgrid-key

# Server
PORT=3001
NODE_ENV=production
```

#### Frontend (`apps/web/.env.local`)
```env
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_WS_URL=ws://localhost:3001
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your-project-id
```

## 📊 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `POST /api/auth/verify-2fa` - 2FA verification
- `GET /api/auth/me` - Get current user

### Trading
- `GET /api/trading/pairs` - Get available trading pairs
- `GET /api/trading/orderbook/:pair` - Get order book
- `POST /api/trading/order` - Place new order
- `DELETE /api/trading/order/:id` - Cancel order
- `GET /api/trading/orders` - Get user orders
- `GET /api/trading/trades/:pair` - Get recent trades

### Portfolio
- `GET /api/portfolio/overview` - Portfolio summary
- `GET /api/portfolio/holdings` - Current holdings
- `GET /api/portfolio/performance` - Performance metrics
- `GET /api/portfolio/transactions` - Transaction history

### Staking
- `GET /api/staking/pools` - Available staking pools
- `POST /api/staking/stake` - Stake tokens
- `POST /api/staking/unstake` - Unstake tokens
- `POST /api/staking/claim` - Claim rewards
- `GET /api/staking/positions` - User staking positions

### KYC/AML
- `POST /api/kyc/submit` - Submit KYC application
- `GET /api/kyc/status` - Check KYC status
- `POST /api/kyc/webhook` - Sumsub webhook handler

### Admin (Admin role required)
- `GET /api/admin/users` - List all users
- `PUT /api/admin/users/:id` - Update user
- `GET /api/admin/kyc/pending` - Pending KYC applications
- `PUT /api/admin/kyc/:id/review` - Review KYC application
- `GET /api/admin/metrics` - System metrics
- `GET /api/admin/logs` - System logs

## 🔒 Security Features

### Implemented
- **JWT-based authentication** with refresh tokens
- **Password hashing** with bcrypt
- **Rate limiting** per IP and user
- **CORS** with whitelisted origins
- **Helmet.js** for security headers
- **SQL injection prevention** with parameterized queries
- **XSS protection** with input sanitization
- **CSRF protection** for state-changing operations

### Recommended for Production
- **WAF** (Web Application Firewall)
- **DDoS protection** service
- **SSL/TLS termination** at load balancer
- **HSTS** headers
- **Security scanning** in CI/CD pipeline
- **Regular penetration testing**

## 📈 Monitoring & Observability

### Built-in
- **Health checks** for all services
- **Request logging** with correlation IDs
- **Error tracking** with stack traces
- **Performance metrics** for API endpoints
- **Database query logging** in development

### Recommended Add-ons
- **Prometheus** for metrics collection
- **Grafana** for dashboards
- **Sentry** for error tracking
- **Logstash** for log aggregation
- **New Relic** for APM

## 🚨 Troubleshooting

### Common Issues

1. **Database connection failed**
   ```bash
   # Check if PostgreSQL is running
   docker-compose ps postgres
   
   # Check logs
   docker-compose logs postgres
   
   # Test connection
   docker-compose exec postgres psql -U dly_user -d dly_exchange
   ```

2. **Redis connection failed**
   ```bash
   # Check if Redis is running
   docker-compose ps redis
   
   # Test connection
   docker-compose exec redis redis-cli ping
   ```

3. **API keys not working**
   - Verify keys in `.env` files
   - Check provider dashboards for active status
   - Test with curl: `curl -H "X-API-Key: YOUR_KEY" https://api.coingecko.com/api/v3/ping`

4. **WebSocket connection issues**
   - Check WebSocket server is running
   - Verify CORS settings allow WebSocket connections
   - Check firewall/load balancer WebSocket support

### Logs Location
- **Application logs:** Docker container logs
- **Database logs:** `docker-compose logs postgres`
- **Redis logs:** `docker-compose logs redis`
- **Nginx logs:** `docker-compose logs nginx` (if using)

## 🤝 Contributing

1. **Fork** the repository
2. **Create feature branch:** `git checkout -b feature/amazing-feature`
3. **Commit changes:** `git commit -m 'Add amazing feature'`
4. **Push to branch:** `git push origin feature/amazing-feature`
5. **Open Pull Request**

### Development Guidelines
- Follow TypeScript strict mode
- Write tests for new features
- Update documentation
- Follow existing code style
- Use meaningful commit messages

## 📄 License

This project is proprietary software. All rights reserved.

## 📞 Support

- **Documentation:** [DEPLOYMENT.md](DEPLOYMENT.md)
- **API Keys Setup:** [API_KEYS_SETUP.md](API_KEYS_SETUP.md)
- **Issues:** GitHub Issues
- **Email:** support@dailyexchange.com

---

**Built with ❤️ by the Daily Exchange Team**  
**Version:** 1.0.0  
**Last Updated:** 2026-04-15