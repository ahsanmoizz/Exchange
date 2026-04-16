const MockDLYToken = artifacts.require("MockDLYToken");
const DLYStaking = artifacts.require("DLYStaking");
const truffleAssert = require('truffle-assertions');
const { time } = require('./helpers');

contract("DLYStaking", function (accounts) {
  let mockDLYToken;
  let dlyStaking;
  const [owner, user1, user2] = accounts;

  beforeEach(async function () {
    // Deploy mock DLY token
    mockDLYToken = await MockDLYToken.new();

    // Deploy DLYStaking contract
    dlyStaking = await DLYStaking.new(mockDLYToken.address);

    // Create a staking pool
    await dlyStaking.createPool(
      "30-Day Staking",
      30 * 24 * 60 * 60, // 30 days
      1200, // 12% APR
      web3.utils.toWei("100", "ether"), // Min 100 DLY
      web3.utils.toWei("1000000", "ether") // Max 1,000,000 DLY
    );

    // Mint tokens to users
    await mockDLYToken.mint(user1, web3.utils.toWei("10000", "ether"));
    await mockDLYToken.mint(user2, web3.utils.toWei("10000", "ether"));

    // Approve staking contract to spend tokens
    await mockDLYToken.approve(dlyStaking.address, web3.utils.toWei("10000", "ether"), { from: user1 });
    await mockDLYToken.approve(dlyStaking.address, web3.utils.toWei("10000", "ether"), { from: user2 });
  });

  describe("Deployment", function () {
    it("Should set the right token address", async function () {
      const tokenAddress = await dlyStaking.dlyToken();
      assert.equal(tokenAddress, mockDLYToken.address, "Token address mismatch");
    });

    it("Should set the right owner", async function () {
      const contractOwner = await dlyStaking.owner();
      assert.equal(contractOwner, owner, "Owner mismatch");
    });
  });

  describe("Pool Management", function () {
    it("Should create a new staking pool", async function () {
      const pool = await dlyStaking.pools(1);

      assert.equal(pool.poolId.toString(), "1", "Pool ID mismatch");
      assert.equal(pool.name, "30-Day Staking", "Pool name mismatch");
      assert.equal(pool.rewardRate.toString(), "1200", "Reward rate mismatch");
      assert.equal(pool.isActive, true, "Pool should be active");
    });

    it("Should update pool parameters", async function () {
      await dlyStaking.updatePool(1, 1500, false, { from: owner });

      const pool = await dlyStaking.pools(1);
      assert.equal(pool.rewardRate.toString(), "1500", "Reward rate not updated");
      assert.equal(pool.isActive, false, "Pool should be inactive");
    });

    it("Should not allow non-owner to create pool", async function () {
      await truffleAssert.reverts(
        dlyStaking.createPool(
          "Test Pool",
          86400,
          1000,
          web3.utils.toWei("10", "ether"),
          web3.utils.toWei("1000", "ether"),
          { from: user1 }
        ),
        "Ownable: caller is not the owner"
      );
    });
  });

  describe("Staking", function () {
    it("Should allow users to stake tokens", async function () {
      const stakeAmount = web3.utils.toWei("500", "ether");

      const tx = await dlyStaking.stake(1, stakeAmount, { from: user1 });
      truffleAssert.eventEmitted(tx, 'Staked', (ev) => {
        return ev.staker === user1 && ev.amount.toString() === stakeAmount;
      });

      const position = await dlyStaking.positions(1);
      assert.equal(position.staker, user1, "Staker mismatch");
      assert.equal(position.amount.toString(), stakeAmount, "Amount mismatch");
      assert.equal(position.isActive, true, "Position should be active");

      const pool = await dlyStaking.pools(1);
      assert.equal(pool.totalStaked.toString(), stakeAmount, "Total staked mismatch");

      const totalStaked = await dlyStaking.totalStaked();
      assert.equal(totalStaked.toString(), stakeAmount, "Global total staked mismatch");
    });

    it("Should enforce minimum stake amount", async function () {
      const smallAmount = web3.utils.toWei("50", "ether"); // Below minimum of 100

      await truffleAssert.reverts(
        dlyStaking.stake(1, smallAmount, { from: user1 }),
        "Amount below minimum"
      );
    });

    it("Should enforce maximum stake amount", async function () {
      const largeAmount = web3.utils.toWei("2000000", "ether"); // Above maximum of 1,000,000

      await truffleAssert.reverts(
        dlyStaking.stake(1, largeAmount, { from: user1 }),
        "Amount exceeds maximum"
      );
    });

    it("Should not allow staking in inactive pool", async function () {
      await dlyStaking.updatePool(1, 1200, false, { from: owner });

      await truffleAssert.reverts(
        dlyStaking.stake(1, web3.utils.toWei("500", "ether"), { from: user1 }),
        "Pool is not active"
      );
    });
  });

  describe("Reward Calculation", function () {
    beforeEach(async function () {
      // Stake tokens
      await dlyStaking.stake(1, web3.utils.toWei("1000", "ether"), { from: user1 });

      // Add rewards to reserve
      await mockDLYToken.mint(owner, web3.utils.toWei("1000", "ether"));
      await mockDLYToken.approve(dlyStaking.address, web3.utils.toWei("1000", "ether"), { from: owner });
      await dlyStaking.addRewards(web3.utils.toWei("1000", "ether"), { from: owner });
    });

    it("Should calculate pending rewards", async function () {
      // Fast forward time by 15 days
      await time.increase(15 * 24 * 60 * 60);

      const pendingRewards = await dlyStaking.calculatePendingRewards(1);
      assert.isTrue(pendingRewards.gt(web3.utils.toBN(0)), "Should have pending rewards");
    });

    it("Should allow claiming rewards", async function () {
      // Fast forward time by 30 days
      await time.increase(30 * 24 * 60 * 60);

      const initialBalance = await mockDLYToken.balanceOf(user1);

      const tx = await dlyStaking.claimRewards(1, { from: user1 });
      truffleAssert.eventEmitted(tx, 'RewardsClaimed', (ev) => {
        return ev.staker === user1;
      });

      const finalBalance = await mockDLYToken.balanceOf(user1);
      assert.isTrue(finalBalance.gt(initialBalance), "Balance should increase after claiming");
    });

    it("Should not allow claiming more than once per day", async function () {
      // Fast forward time by 30 days
      await time.increase(30 * 24 * 60 * 60);

      // First claim should succeed
      await dlyStaking.claimRewards(1, { from: user1 });

      // Second claim should fail
      await truffleAssert.reverts(
        dlyStaking.claimRewards(1, { from: user1 }),
        "Can only claim once per day"
      );
    });
  });

  describe("Unstaking", function () {
    beforeEach(async function () {
      // Stake tokens
      await dlyStaking.stake(1, web3.utils.toWei("1000", "ether"), { from: user1 });

      // Add rewards
      await mockDLYToken.mint(owner, web3.utils.toWei("1000", "ether"));
      await mockDLYToken.approve(dlyStaking.address, web3.utils.toWei("1000", "ether"), { from: owner });
      await dlyStaking.addRewards(web3.utils.toWei("1000", "ether"), { from: owner });
    });

    it("Should allow unstaking after lock period", async function () {
      // Fast forward past lock period (30 days)
      await time.increase(31 * 24 * 60 * 60);

      const initialBalance = await mockDLYToken.balanceOf(user1);

      const tx = await dlyStaking.unstake(1, { from: user1 });
      truffleAssert.eventEmitted(tx, 'Unstaked', (ev) => {
        return ev.staker === user1 && ev.amount.toString() === web3.utils.toWei("1000", "ether");
      });

      const finalBalance = await mockDLYToken.balanceOf(user1);
      assert.isTrue(finalBalance.gt(initialBalance), "Balance should increase after unstaking");

      const position = await dlyStaking.positions(1);
      assert.equal(position.isActive, false, "Position should be inactive");
    });

    it("Should not allow unstaking before lock period", async function () {
      // Try to unstake after only 15 days
      await time.increase(15 * 24 * 60 * 60);

      await truffleAssert.reverts(
        dlyStaking.unstake(1, { from: user1 }),
        "Lock period not ended"
      );
    });
  });

  describe("Emergency Withdrawal", function () {
    beforeEach(async function () {
      // Stake tokens
      await dlyStaking.stake(1, web3.utils.toWei("1000", "ether"), { from: user1 });
    });

    it("Should allow emergency withdrawal with penalty", async function () {
      const initialBalance = await mockDLYToken.balanceOf(user1);

      const tx = await dlyStaking.emergencyWithdraw(1, { from: user1 });
      truffleAssert.eventEmitted(tx, 'EmergencyWithdraw', (ev) => {
        return ev.staker === user1;
      });

      const finalBalance = await mockDLYToken.balanceOf(user1);

      // Should receive back 90% (10% penalty)
      const expectedReturn = web3.utils.toWei("900", "ether");
      const difference = finalBalance.sub(initialBalance);
      const tolerance = web3.utils.toWei("1", "ether");

      assert.isTrue(
        difference.gte(expectedReturn.sub(tolerance)) &&
        difference.lte(expectedReturn.add(tolerance)),
        "Should receive approximately 90% back"
      );

      const position = await dlyStaking.positions(1);
      assert.equal(position.isActive, false, "Position should be inactive");
      assert.equal(position.emergencyWithdrawn, true, "Should be marked as emergency withdrawn");
    });
  });

  describe("Reward Management", function () {
    it("Should allow owner to add rewards", async function () {
      const rewardAmount = web3.utils.toWei("1000", "ether");

      await mockDLYToken.mint(owner, rewardAmount);
      await mockDLYToken.approve(dlyStaking.address, rewardAmount, { from: owner });

      const tx = await dlyStaking.addRewards(rewardAmount, { from: owner });
      truffleAssert.eventEmitted(tx, 'RewardsAdded', (ev) => {
        return ev.amount.toString() === rewardAmount;
      });

      const totalRewardsReserve = await dlyStaking.totalRewardsReserve();
      assert.equal(totalRewardsReserve.toString(), rewardAmount, "Reward reserve mismatch");
    });

    it("Should calculate required reserve", async function () {
      // Stake some tokens
      await dlyStaking.stake(1, web3.utils.toWei("1000", "ether"), { from: user1 });
      await dlyStaking.stake(1, web3.utils.toWei("2000", "ether"), { from: user2 });

      const requiredReserve = await dlyStaking.calculateRequiredReserve();
      assert.isTrue(requiredReserve.gt(web3.utils.toBN(0)), "Should require positive reserve");
    });
  });
});