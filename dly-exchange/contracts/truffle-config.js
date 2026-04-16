require('dotenv').config();
const HDWalletProvider = require('@truffle/hdwallet-provider');

module.exports = {
  networks: {
    // Local development network
    development: {
      host: "127.0.0.1",
      port: 8545,
      network_id: "*", // Match any network id
      gas: 6721975,
      gasPrice: 20000000000
    },

    // Test networks
    sepolia: {
      provider: () => new HDWalletProvider({
        mnemonic: process.env.MNEMONIC || "",
        providerOrUrl: `https://sepolia.infura.io/v3/${process.env.INFURA_API_KEY}`,
        numberOfAddresses: 1
      }),
      network_id: 11155111,
      gas: 5500000,
      gasPrice: 10000000000, // 10 gwei
      confirmations: 2,
      timeoutBlocks: 200,
      skipDryRun: true
    },

    goerli: {
      provider: () => new HDWalletProvider({
        mnemonic: process.env.MNEMONIC || "",
        providerOrUrl: `https://goerli.infura.io/v3/${process.env.INFURA_API_KEY}`,
        numberOfAddresses: 1
      }),
      network_id: 5,
      gas: 5500000,
      gasPrice: 10000000000,
      confirmations: 2,
      timeoutBlocks: 200,
      skipDryRun: true
    },

    // Mainnet
    mainnet: {
      provider: () => new HDWalletProvider({
        mnemonic: process.env.MNEMONIC || "",
        providerOrUrl: `https://mainnet.infura.io/v3/${process.env.INFURA_API_KEY}`,
        numberOfAddresses: 1
      }),
      network_id: 1,
      gas: 5500000,
      gasPrice: 50000000000, // 50 gwei
      confirmations: 2,
      timeoutBlocks: 200,
      skipDryRun: false
    },

    // Polygon
    polygon: {
      provider: () => new HDWalletProvider({
        mnemonic: process.env.MNEMONIC || "",
        providerOrUrl: `https://polygon-mainnet.infura.io/v3/${process.env.INFURA_API_KEY}`,
        numberOfAddresses: 1
      }),
      network_id: 137,
      gas: 5500000,
      gasPrice: 30000000000, // 30 gwei
      confirmations: 2,
      timeoutBlocks: 200,
      skipDryRun: true
    },

    polygonMumbai: {
      provider: () => new HDWalletProvider({
        mnemonic: process.env.MNEMONIC || "",
        providerOrUrl: `https://polygon-mumbai.infura.io/v3/${process.env.INFURA_API_KEY}`,
        numberOfAddresses: 1
      }),
      network_id: 80001,
      gas: 5500000,
      gasPrice: 10000000000,
      confirmations: 2,
      timeoutBlocks: 200,
      skipDryRun: true
    }
  },

  // Configure your compilers
  compilers: {
    solc: {
      version: "0.8.19",
      settings: {
        optimizer: {
          enabled: true,
          runs: 200
        },
        evmVersion: "istanbul"
      }
    }
  },

  // Truffle DB is currently disabled by default
  db: {
    enabled: false
  },

  // Plugins
  plugins: [
    'truffle-plugin-verify'
  ],

  // API keys for verification
  api_keys: {
    etherscan: process.env.ETHERSCAN_API_KEY || "",
    polygonscan: process.env.POLYGONSCAN_API_KEY || ""
  }
};