# DLY Exchange Smart Contracts

Production-grade Solidity smart contracts for the DLY Exchange platform.

## Contracts

### 1. DLYStaking.sol
**Features:**
- Multiple staking pools with different lock periods and reward rates
- Flexible APR configuration (12-25%+)
- Emergency withdrawal with penalty (10%)
- Daily reward claims
- Reward reserve management
- Position tracking and history

**Key Functions:**
- `createPool()` - Create new staking pool
- `stake()` - Stake DLY tokens
- `unstake()` - Unstake after lock period
- `claimRewards()` - Claim accumulated rewards
- `emergencyWithdraw()` - Early withdrawal with penalty
- `addRewards()` - Fund reward reserve

### 2. DLYEscrow.sol
**Features:**
- Secure token escrow with multi-signature confirmation
- Dispute resolution system with arbitrators
- Configurable escrow fees (0.5% default)
- Time-based expiration and cancellation
- IPFS integration for agreement terms
- Fee withdrawal mechanism

**Key Functions:**
- `createAgreement()` - Create escrow agreement
- `fundAgreement()` - Fund escrow with tokens
- `confirmAgreement()` - Both parties confirm
- `releaseFunds()` - Release funds to seller
- `initiateDispute()` - Start dispute resolution
- `resolveDispute()` - Arbitrator resolves dispute

### 3. MockDLYToken.sol
**Features:**
- ERC20 mock token for testing
- Minting and burning capabilities
- Airdrop functionality
- Ownable with admin controls

## Development Setup

### Prerequisites
- Node.js 18+
- npm or yarn
- Truffle
- Ganache CLI (for local development)

### Installation
```bash
cd contracts
npm install
cp .env.example .env
# Edit .env with your configuration
```

### Compile Contracts
```bash
npm run compile
```

### Run Tests
```bash
npm test
```

### Local Development
1. Start local Ganache node:
```bash
npm run node
```

2. Deploy contracts to local network:
```bash
npm run deploy:local
```

### Testnet Deployment
```bash
# Deploy to Sepolia testnet
npm run deploy:sepolia

# Deploy to Goerli testnet
npm run deploy:goerli

# Deploy to Polygon Mumbai testnet
npm run deploy:polygonMumbai
```

### Mainnet Deployment
```bash
# Deploy to Ethereum mainnet
npm run deploy:mainnet

# Deploy to Polygon mainnet
npm run deploy:polygon
```

## Contract Architecture

### DLYStaking
```
┌─────────────────────────────────────────┐
│            DLYStaking Contract          │
├─────────────────────────────────────────┤
│ - StakingPool[] pools                   │
│ - StakingPosition[] positions           │
│ - uint256 totalRewardsReserve          │
│ - uint256 totalStaked                  │
├─────────────────────────────────────────┤
│ + createPool()                          │
│ + stake() → positionId                  │
│ + unstake()                             │
│ + claimRewards()                        │
│ + emergencyWithdraw()                   │
│ + addRewards()                          │
└─────────────────────────────────────────┘
```

### DLYEscrow
```
┌─────────────────────────────────────────┐
│            DLYEscrow Contract           │
├─────────────────────────────────────────┤
│ - EscrowAgreement[] agreements          │
│ - Dispute[] disputes                    │
│ - mapping arbitrators                   │
│ - uint256 escrowFee                     │
├─────────────────────────────────────────┤
│ + createAgreement() → agreementId       │
│ + fundAgreement()                       │
│ + confirmAgreement()                    │
│ + releaseFunds()                        │
│ + initiateDispute() → disputeId         │
│ + resolveDispute()                      │
└─────────────────────────────────────────┘
```

## Security Considerations

### DLYStaking
1. **Reentrancy Protection**: Uses OpenZeppelin's ReentrancyGuard
2. **Math Safety**: Uses SafeMath for all calculations
3. **Access Control**: Only owner can create/update pools
4. **Emergency Withdrawal**: 10% penalty prevents abuse
5. **Reward Reserve**: Ensures sufficient funds for rewards

### DLYEscrow
1. **Multi-Signature**: Both parties must confirm
2. **Time Locks**: Agreements expire automatically
3. **Dispute Resolution**: Neutral arbitrators
4. **Fee Management**: Configurable escrow fees
5. **Fund Safety**: Cannot withdraw locked funds

## Testing

### Test Coverage
```bash
# Run all tests
npm test

# Run integration tests
npm run test:integration

# Run with gas reporting
REPORT_GAS=true npm test

# Run linting
npm run lint:sol
npm run lint:js

# Check formatting
npm run format:check
```

### Test Scenarios
1. **Staking Tests**
   - Pool creation and configuration
   - Token staking and unstaking
   - Reward calculation and claiming
   - Emergency withdrawal penalties
   - Reward reserve management

2. **Escrow Tests**
   - Agreement creation and funding
   - Multi-party confirmation
   - Fund release and cancellation
   - Dispute initiation and resolution
   - Fee calculation and withdrawal

## Deployment

### Environment Variables
Required `.env` variables (copy from `.env.example`):
```bash
# Network Configuration
MNEMONIC="your twelve word mnemonic phrase here"
INFURA_API_KEY="your_infura_api_key_here"

# API Keys for Verification
ETHERSCAN_API_KEY="your_etherscan_api_key_here"
POLYGONSCAN_API_KEY="your_polygonscan_api_key_here"

# Security Scanning
MYTHX_API_KEY="your_mythx_api_key_here"

# Contract Addresses (will be populated after deployment)
DLY_TOKEN_ADDRESS=""
DLY_STAKING_ADDRESS=""
DLY_ESCROW_ADDRESS=""
```

### Verification
```bash
# Verify on Etherscan
truffle run verify DLYStaking@<CONTRACT_ADDRESS> --network sepolia

# Example for DLYStaking
truffle run verify DLYStaking@0x... --network sepolia
```

## Integration with Backend

### API Integration Points
1. **Staking Events**: Listen for `Staked`, `Unstaked`, `RewardsClaimed` events
2. **Escrow Events**: Listen for `AgreementCreated`, `AgreementReleased`, `DisputeInitiated` events
3. **Contract Calls**: Use ethers.js to interact with contracts

### Example Integration
```javascript
const Web3 = require('web3');
const DLYStakingABI = require('./build/contracts/DLYStaking.json').abi;

const web3 = new Web3(process.env.RPC_URL);
const stakingContract = new web3.eth.Contract(
  DLYStakingABI,
  process.env.STAKING_ADDRESS
);

// Get user positions
const positions = await stakingContract.methods.getUserPositions(userAddress).call();
```

## Gas Optimization

### Optimizations Implemented
1. **Batch Operations**: Process multiple items in single transactions
2. **Storage Packing**: Efficient struct packing
3. **Event Usage**: Minimize storage writes, use events for logging
4. **View Functions**: Gas-free read operations
5. **Optimizer**: Truffle optimizer with 200 runs

### Gas Costs (Estimated)
- `stake()`: ~120,000 gas
- `unstake()`: ~90,000 gas
- `claimRewards()`: ~70,000 gas
- `createAgreement()`: ~85,000 gas
- `releaseFunds()`: ~65,000 gas

## Audit Considerations

### Recommended Audits
1. **Smart Contract Security Audit**
2. **Economic Model Review**
3. **Gas Optimization Review**
4. **Integration Security Assessment**

### Known Limitations
1. **Oracle Dependency**: Staking rewards depend on accurate timekeeping
2. **Arbitrator Trust**: Escrow requires trusted arbitrators
3. **Token Standard**: Requires ERC20 compliant tokens
4. **Network Congestion**: Gas prices may affect usability

## CI/CD Pipeline

The project includes a comprehensive GitHub Actions workflow for automated testing, security scanning, and deployment.

### Workflow Overview

1. **Test**: Runs unit and integration tests with Ganache
2. **Security Scan**: Runs Slither and MythX security analysis
3. **Lint**: Checks Solidity and JavaScript code quality
4. **Build**: Compiles contracts and generates artifacts
5. **Deploy Testnet**: Deploys to Sepolia, Goerli, and Polygon Mumbai
6. **Deploy Mainnet**: Manual deployment to Ethereum and Polygon mainnets
7. **Notify**: Sends notifications on failure

### GitHub Secrets Required

Set up the following secrets in your GitHub repository:

```bash
MNEMONIC: Your wallet mnemonic phrase
INFURA_API_KEY: Infura API key for RPC access
ETHERSCAN_API_KEY: Etherscan API key for verification
POLYGONSCAN_API_KEY: Polygonscan API key for verification
MYTHX_API_KEY: MythX API key for security scanning (optional)
SLACK_WEBHOOK_URL: Slack webhook for notifications (optional)
DISCORD_WEBHOOK_URL: Discord webhook for notifications (optional)
```

### Manual Deployment

For production deployments, use the "Run workflow" button in GitHub Actions with the `workflow_dispatch` trigger.

## Docker Development

The project includes Docker Compose for local development:

```bash
# Start all services
docker-compose up

# Start specific services
docker-compose up ganache truffle

# Run tests in Docker
docker-compose up test

# Run security scanner
docker-compose up security-scanner

# Access monitoring dashboard
docker-compose up monitor
# Dashboard available at http://localhost:3000
```

### Services
- **ganache**: Local Ethereum blockchain
- **truffle**: Contract deployment service
- **test**: Automated test runner
- **security-scanner**: Security analysis tools
- **monitor**: Grafana dashboard for monitoring

## Security Middleware

The project includes a comprehensive security middleware module (`security/middleware.js`) with:

1. **Rate Limiting**: Prevents DDoS attacks
2. **Security Headers**: HTTP security headers with Helmet
3. **Input Validation**: Schema-based contract input validation
4. **Reentrancy Detection**: Monitors for reentrancy attack patterns
5. **Gas Price Validation**: Prevents excessive gas price submissions
6. **Bytecode Verification**: Ensures contract integrity
7. **Transaction Simulation**: Previews transaction outcomes
8. **IP Filtering**: Whitelist/blacklist IP management
9. **Request Logging**: Comprehensive request monitoring

## Monitoring

Grafana dashboards are provided for monitoring contract activity:
- Blockchain health metrics
- Gas usage trends
- Active account tracking

## License

MIT License - See LICENSE file for details.