const MockDLYToken = artifacts.require("MockDLYToken");
const DLYStaking = artifacts.require("DLYStaking");
const DLYEscrow = artifacts.require("DLYEscrow");

module.exports = async function (deployer, network, accounts) {
  console.log("🚀 Deploying DLY Exchange Smart Contracts...\n");
  console.log(`📝 Deployer address: ${accounts[0]}`);
  console.log(`💰 Network: ${network}\n`);

  // Check if DLY token address is provided
  const dlyTokenAddress = process.env.DLY_TOKEN_ADDRESS;

  let tokenAddress;

  if (!dlyTokenAddress || dlyTokenAddress === "0x0000000000000000000000000000000000000000") {
    console.log("⚠️  DLY_TOKEN_ADDRESS not set in .env, deploying mock DLY token...");

    // Deploy mock DLY token
    console.log("📦 Deploying MockDLYToken...");
    await deployer.deploy(MockDLYToken);
    const mockDLYToken = await MockDLYToken.deployed();

    console.log(`✅ MockDLYToken deployed to: ${mockDLYToken.address}`);
    console.log(`   Name: ${await mockDLYToken.name()}`);
    console.log(`   Symbol: ${await mockDLYToken.symbol()}`);
    console.log(`   Total Supply: ${(await mockDLYToken.totalSupply()).toString()} DLY\n`);

    tokenAddress = mockDLYToken.address;
  } else {
    console.log(`✅ Using existing DLY token at: ${dlyTokenAddress}`);
    tokenAddress = dlyTokenAddress;
  }

  // Deploy DLYStaking contract
  console.log("📦 Deploying DLYStaking...");
  await deployer.deploy(DLYStaking, tokenAddress);
  const dlyStaking = await DLYStaking.deployed();

  console.log(`✅ DLYStaking deployed to: ${dlyStaking.address}`);

  // Create sample staking pools
  console.log("\n🏊 Creating sample staking pools...");

  // Pool 1: 30-day lock, 12% APR
  await dlyStaking.createPool(
    "30-Day Staking",
    30 * 24 * 60 * 60, // 30 days in seconds
    1200, // 12% APR
    web3.utils.toWei("100", "ether"), // Min 100 DLY
    web3.utils.toWei("1000000", "ether") // Max 1,000,000 DLY
  );

  // Pool 2: 90-day lock, 18% APR
  await dlyStaking.createPool(
    "90-Day Staking",
    90 * 24 * 60 * 60, // 90 days in seconds
    1800, // 18% APR
    web3.utils.toWei("500", "ether"), // Min 500 DLY
    web3.utils.toWei("5000000", "ether") // Max 5,000,000 DLY
  );

  // Pool 3: 180-day lock, 25% APR
  await dlyStaking.createPool(
    "180-Day Staking",
    180 * 24 * 60 * 60, // 180 days in seconds
    2500, // 25% APR
    web3.utils.toWei("1000", "ether"), // Min 1000 DLY
    web3.utils.toWei("10000000", "ether") // Max 10,000,000 DLY
  );

  console.log("✅ Created 3 staking pools with different lock periods and APRs");

  // Deploy DLYEscrow contract
  console.log("\n📦 Deploying DLYEscrow...");
  await deployer.deploy(DLYEscrow, tokenAddress);
  const dlyEscrow = await DLYEscrow.deployed();

  console.log(`✅ DLYEscrow deployed to: ${dlyEscrow.address}`);

  // Add sample arbitrators
  console.log("\n⚖️  Setting up arbitrators...");
  const arbitrators = [
    accounts[1], // Second account
    accounts[2], // Third account
  ];

  for (const arbitrator of arbitrators) {
    await dlyEscrow.updateArbitrator(arbitrator, true);
    console.log(`   Added arbitrator: ${arbitrator}`);
  }

  console.log("✅ Added 2 arbitrators for dispute resolution");

  // Summary
  console.log("\n🎯 Deployment Summary:");
  console.log("=====================");
  console.log(`DLY Token: ${tokenAddress}`);
  console.log(`DLYStaking: ${dlyStaking.address}`);
  console.log(`DLYEscrow: ${dlyEscrow.address}`);
  console.log(`Owner: ${accounts[0]}`);
  console.log("\n📋 Next steps:");
  console.log("1. Fund the staking contract with rewards: await dlyStaking.addRewards(amount)");
  console.log("2. Set up frontend to interact with contracts");
  console.log("3. Verify contracts on block explorer: truffle run verify DLYStaking@${dlyStaking.address} --network ${network}");

  // Export addresses for frontend
  const deploymentInfo = {
    network: network,
    timestamp: new Date().toISOString(),
    contracts: {
      dlyToken: tokenAddress,
      dlyStaking: dlyStaking.address,
      dlyEscrow: dlyEscrow.address
    },
    deployer: accounts[0]
  };

  console.log("\n📄 Deployment info saved to deployment-info.json");

  const fs = require('fs');
  fs.writeFileSync(
    'deployment-info.json',
    JSON.stringify(deploymentInfo, null, 2)
  );
};