# API Keys & External Services Setup

This document provides step-by-step instructions for obtaining and configuring all required API keys and external services for the Daily Exchange platform.

## Table of Contents
1. [CoinGecko API](#coingecko-api)
2. [CoinMarketCap API](#coinmarketcap-api)
3. [Transak API](#transak-api)
4. [Sumsub API](#sumsub-api)
5. [Email Service](#email-service)
6. [Blockchain RPC](#blockchain-rpc)
7. [WalletConnect](#walletconnect)
8. [Testing Configuration](#testing-configuration)

---

## CoinGecko API

### Purpose
- Real-time cryptocurrency prices
- Historical price data
- Market statistics

### Setup Steps
1. **Register:** Go to [CoinGecko Developer Portal](https://www.coingecko.com/en/developers)
2. **Create API Key:** 
   - Sign up for free account
   - Navigate to Dashboard → API Keys
   - Click "Create New API Key"
   - Name it "Daily Exchange Production"
3. **Rate Limits:**
   - Free tier: 50 calls/minute
   - Pro tier: 1,000 calls/minute (recommended for production)

### Configuration
```env
COINGECKO_API_KEY=your-coingecko-api-key-here
```

---

## CoinMarketCap API

### Purpose
- Alternative price data source
- Market cap rankings
- Volume data

### Setup Steps
1. **Register:** Go to [CoinMarketCap API Portal](https://pro.coinmarketcap.com/signup)
2. **Choose Plan:**
   - Basic: Free, 10,000 credits/month
   - Hobbyist: $29/month, 100,000 credits/month
   - Startup: $79/month, 500,000 credits/month
3. **Get API Key:**
   - After registration, go to Dashboard
   - Copy your API key from "API Keys" section

### Configuration
```env
COINMARKETCAP_API_KEY=your-coinmarketcap-api-key-here
```

---

## Transak API

### Purpose
- Fiat on-ramp (credit card → crypto)
- Fiat off-ramp (crypto → bank transfer)
- KYC integration

### Setup Steps
1. **Apply:** Go to [Transak Business](https://transak.com/business)
2. **Business Verification:**
   - Submit company details
   - Provide legal documentation
   - Wait for approval (1-3 business days)
3. **Get Credentials:**
   - Once approved, access Dashboard
   - Navigate to API Settings
   - Generate API Key and Secret

### Configuration
```env
TRANSAK_API_KEY=your-transak-api-key
TRANSAK_SECRET_KEY=your-transak-secret-key
TRANSAK_ENVIRONMENT=PRODUCTION  # or STAGING for testing
```

---

## Sumsub API

### Purpose
- KYC/AML verification
- Identity document verification
- Liveness checks
- PEP and sanctions screening

### Setup Steps
1. **Sign Up:** Go to [Sumsub](https://sumsub.com/)
2. **Business Account:**
   - Request demo/trial
   - Complete business verification
   - Choose pricing plan
3. **API Access:**
   - Go to Dashboard → Integration
   - Create new application
   - Generate API Key and Secret

### Configuration
```env
SUMSUB_API_KEY=your-sumsub-api-key
SUMSUB_SECRET_KEY=your-sumsub-secret-key
SUMSUB_BASE_URL=https://api.sumsub.com
```

---

## Email Service

### Option A: SendGrid (Recommended)

#### Setup Steps
1. **Sign Up:** [SendGrid](https://sendgrid.com/)
2. **Verify Domain:**
   - Add your domain (dailyexchange.com)
   - Add DNS records as instructed
   - Wait for verification
3. **Create API Key:**
   - Settings → API Keys
   - Create "Daily Exchange" key with "Full Access"

#### Configuration
```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=your-sendgrid-api-key
SMTP_FROM=noreply@dailyexchange.com
```

### Option B: Mailgun

#### Setup Steps
1. **Sign Up:** [Mailgun](https://www.mailgun.com/)
2. **Verify Domain:**
   - Add sending domain
   - Configure DNS records
3. **Get Credentials:**
   - Domain → SMTP Credentials
   - Copy username and password

#### Configuration
```env
SMTP_HOST=smtp.mailgun.org
SMTP_PORT=587
SMTP_USER=postmaster@your-domain.mailgun.org
SMTP_PASS=your-mailgun-password
```

### Option C: AWS SES

#### Setup Steps
1. **AWS Account:** Create or use existing
2. **Verify Domain:** In SES console
3. **Request Production Access:**
   - Submit use case details
   - Wait for approval
4. **Create SMTP Credentials:**
   - SMTP Settings → Create SMTP Credentials

---

## Blockchain RPC

### Ethereum Mainnet

#### Option 1: Infura (Recommended)
1. **Sign Up:** [Infura](https://infura.io/)
2. **Create Project:**
   - Dashboard → Create New Project
   - Name: "Daily Exchange"
   - Select Ethereum network
3. **Get Endpoint:**
   - Project Settings → Endpoints
   - Copy HTTPS URL

#### Option 2: Alchemy
1. **Sign Up:** [Alchemy](https://www.alchemy.com/)
2. **Create App:** Dashboard → Create App
3. **Get API Key:** App Details → View Key

#### Configuration
```env
ETHEREUM_RPC_URL=https://mainnet.infura.io/v3/YOUR_INFURA_KEY
# or
ETHEREUM_RPC_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_ALCHEMY_KEY
```

### Polygon Mainnet
```env
POLYGON_RPC_URL=https://polygon-mainnet.infura.io/v3/YOUR_INFURA_KEY
```

### BSC Mainnet
```env
BSC_RPC_URL=https://bsc-dataseed.binance.org/
```

---

## WalletConnect

### Purpose
- Wallet connection for Web3
- MetaMask, WalletConnect, Coinbase Wallet support

### Setup Steps
1. **Register:** [WalletConnect Cloud](https://cloud.walletconnect.com/)
2. **Create Project:**
   - Sign in with GitHub
   - Click "New Project"
   - Name: "Daily Exchange"
   - Description: "Cryptocurrency exchange platform"
3. **Get Project ID:**
   - Project Settings
   - Copy Project ID

### Configuration
```env
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your-walletconnect-project-id
```

---

## Testing Configuration

### Test API Keys
For development and testing, use these free/test keys:

```env
# Development .env
COINGECKO_API_KEY=CG-test-key-free-tier
COINMARKETCAP_API_KEY=test-key-basic-plan
TRANSAK_API_KEY=test-transak-key-staging
TRANSAK_ENVIRONMENT=STAGING
SUMSUB_API_KEY=test-sumsub-key-sandbox
SUMSUB_BASE_URL=https://test-api.sumsub.com
```

### Mock Services for Testing
```bash
# Use these for CI/CD testing
COINGECKO_API_KEY=mock-coingecko-key
COINMARKETCAP_API_KEY=mock-coinmarketcap-key
TRANSAK_API_KEY=mock-transak-key
SUMSUB_API_KEY=mock-sumsub-key
```

---

## Security Best Practices

### Key Management
1. **Never commit API keys to version control**
2. **Use environment variables**
3. **Rotate keys every 90 days**
4. **Use different keys for staging/production**
5. **Monitor API usage and set alerts**

### Environment Files Structure
```
dly-exchange/
├── apps/
│   ├── api/
│   │   ├── .env              # Production
│   │   ├── .env.development  # Development
│   │   └── .env.test         # Testing
│   └── web/
│       ├── .env.local        # Production
│       ├── .env.development  # Development
│       └── .env.test         # Testing
```

### Emergency Procedures
1. **Key compromised:**
   - Immediately revoke in provider dashboard
   - Generate new key
   - Update environment variables
   - Deploy updated configuration

2. **Rate limit exceeded:**
   - Check monitoring alerts
   - Implement circuit breaker
   - Contact provider for limit increase
   - Optimize API calls

---

## Support Contacts

### Service Providers
- **CoinGecko:** support@coingecko.com
- **CoinMarketCap:** https://coinmarketcap.com/contact/
- **Transak:** support@transak.com
- **Sumsub:** support@sumsub.com
- **SendGrid:** support@sendgrid.com
- **Infura:** support@infura.io
- **WalletConnect:** support@walletconnect.com

### Daily Exchange Support
- **Technical Issues:** tech@dailyexchange.com
- **Business Inquiries:** business@dailyexchange.com
- **Security Reports:** security@dailyexchange.com

---

**Last Updated:** 2026-04-15  
**Version:** 1.0.0  
**Confidentiality:** This document contains sensitive API key information. Store securely.