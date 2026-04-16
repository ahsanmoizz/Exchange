const DLYStaking = artifacts.require('DLYStaking');
const DLYEscrow = artifacts.require('DLYEscrow');
const MockDLYToken = artifacts.require('MockDLYToken');

contract('Full Workflow Integration', (accounts) => {
  const [owner, staker1, staker2, buyer, seller, arbitrator] = accounts;
  let token, staking, escrow;

  before(async () => {
    // Deploy all contracts
    token = await MockDLYToken.new({ from: owner });
    staking = await DLYStaking.new(token.address, { from: owner });
    escrow = await DLYEscrow.new(token.address, { from: owner });

    // Mint tokens for testing
    await token.mint(staker1, web3.utils.toWei('1000', 'ether'), { from: owner });
    await token.mint(staker2, web3.utils.toWei('1000', 'ether'), { from: owner });
    await token.mint(buyer, web3.utils.toWei('1000', 'ether'), { from: owner });
    await token.mint(seller, web3.utils.toWei('1000', 'ether'), { from: owner });

    // Approve contracts to spend tokens
    await token.approve(staking.address, web3.utils.toWei('1000', 'ether'), { from: staker1 });
    await token.approve(staking.address, web3.utils.toWei('1000', 'ether'), { from: staker2 });
    await token.approve(escrow.address, web3.utils.toWei('500', 'ether'), { from: buyer });
    await token.approve(escrow.address, web3.utils.toWei('500', 'ether'), { from: seller });
  });

  describe('Staking Workflow', () => {
    it('should create staking pool and allow multiple users to stake', async () => {
      // Create staking pool
      await staking.createPool(
        30, // lockPeriodDays
        1500, // aprBps (15%)
        web3.utils.toWei('10000', 'ether'), // maxPoolSize
        { from: owner }
      );

      // First user stakes
      await staking.stake(
        0, // poolId
        web3.utils.toWei('100', 'ether'), // amount
        { from: staker1 }
      );

      // Second user stakes
      await staking.stake(
        0, // poolId
        web3.utils.toWei('200', 'ether'), // amount
        { from: staker2 }
      );

      // Verify staking positions
      const position1 = await staking.getUserPosition(staker1, 0);
      const position2 = await staking.getUserPosition(staker2, 0);

      assert.equal(position1.amount.toString(), web3.utils.toWei('100', 'ether'));
      assert.equal(position2.amount.toString(), web3.utils.toWei('200', 'ether'));

      // Verify pool totals
      const pool = await staking.pools(0);
      assert.equal(pool.totalStaked.toString(), web3.utils.toWei('300', 'ether'));
    });

    it('should allow claiming rewards after time passes', async () => {
      // Fast forward time by 15 days
      await time.increase(15 * 24 * 60 * 60); // 15 days in seconds

      // Add rewards to reserve
      await token.mint(staking.address, web3.utils.toWei('1000', 'ether'), { from: owner });
      await staking.addRewards(web3.utils.toWei('1000', 'ether'), { from: owner });

      // Claim rewards
      const balanceBefore = await token.balanceOf(staker1);
      await staking.claimRewards(0, { from: staker1 });
      const balanceAfter = await token.balanceOf(staker1);

      // Calculate expected rewards (100 * 0.15 * 15/365 ≈ 0.616)
      const expectedRewards = web3.utils.toWei('0.616', 'ether');
      const rewardReceived = balanceAfter.sub(balanceBefore);

      assert.isTrue(rewardReceived.gt(web3.utils.toWei('0.6', 'ether')));
      assert.isTrue(rewardReceived.lt(web3.utils.toWei('0.62', 'ether')));
    });
  });

  describe('Escrow Workflow', () => {
    it('should complete full escrow transaction', async () => {
      // Create escrow agreement
      const tx = await escrow.createAgreement(
        buyer,
        seller,
        web3.utils.toWei('100', 'ether'), // amount
        'QmHash123', // ipfsHash
        7 * 24 * 60 * 60, // expirationSeconds (7 days)
        { from: buyer }
      );

      const agreementId = tx.logs[0].args.agreementId.toNumber();

      // Fund agreement
      await escrow.fundAgreement(agreementId, { from: buyer });

      // Both parties confirm
      await escrow.confirmAgreement(agreementId, { from: buyer });
      await escrow.confirmAgreement(agreementId, { from: seller });

      // Release funds to seller
      const sellerBalanceBefore = await token.balanceOf(seller);
      await escrow.releaseFunds(agreementId, { from: buyer });
      const sellerBalanceAfter = await token.balanceOf(seller);

      // Verify funds transferred (minus 0.5% fee)
      const amountMinusFee = web3.utils.toWei('99.5', 'ether');
      const amountReceived = sellerBalanceAfter.sub(sellerBalanceBefore);

      assert.equal(amountReceived.toString(), amountMinusFee.toString());

      // Verify agreement status is completed
      const agreement = await escrow.agreements(agreementId);
      assert.equal(agreement.status, 3); // 3 = COMPLETED
    });

    it('should handle dispute resolution', async () => {
      // Add arbitrator
      await escrow.addArbitrator(arbitrator, { from: owner });

      // Create new agreement
      const tx = await escrow.createAgreement(
        buyer,
        seller,
        web3.utils.toWei('50', 'ether'),
        'QmHash456',
        3 * 24 * 60 * 60, // 3 days
        { from: buyer }
      );

      const agreementId = tx.logs[0].args.agreementId.toNumber();

      // Fund agreement
      await escrow.fundAgreement(agreementId, { from: buyer });

      // Buyer confirms but seller doesn't - initiate dispute
      await escrow.confirmAgreement(agreementId, { from: buyer });

      // Fast forward to after expiration
      await time.increase(4 * 24 * 60 * 60); // 4 days

      // Initiate dispute
      const disputeTx = await escrow.initiateDispute(
        agreementId,
        'Seller not delivering',
        { from: buyer }
      );

      const disputeId = disputeTx.logs[0].args.disputeId.toNumber();

      // Arbitrator resolves dispute in favor of buyer (refund)
      await escrow.resolveDispute(
        disputeId,
        0, // 0 = refund to buyer
        'Seller failed to deliver',
        { from: arbitrator }
      );

      // Verify buyer got refund
      const agreement = await escrow.agreements(agreementId);
      assert.equal(agreement.status, 4); // 4 = DISPUTE_RESOLVED
    });
  });

  describe('Cross-Contract Integration', () => {
    it('should allow using staking rewards for escrow transactions', async () => {
      // Stake tokens
      await staking.stake(
        0,
        web3.utils.toWei('50', 'ether'),
        { from: staker1 }
      );

      // Fast forward for rewards
      await time.increase(30 * 24 * 60 * 60); // 30 days

      // Claim rewards
      await staking.claimRewards(0, { from: staker1 });

      // Use some rewards for escrow
      const rewardBalance = await token.balanceOf(staker1);
      const escrowAmount = web3.utils.toWei('10', 'ether');

      // Approve escrow contract
      await token.approve(escrow.address, escrowAmount, { from: staker1 });

      // Create escrow agreement with rewards
      const tx = await escrow.createAgreement(
        staker1,
        seller,
        escrowAmount,
        'QmHash789',
        5 * 24 * 60 * 60,
        { from: staker1 }
      );

      const agreementId = tx.logs[0].args.agreementId.toNumber();

      // Fund from staking rewards
      await escrow.fundAgreement(agreementId, { from: staker1 });

      // Verify agreement is funded
      const agreement = await escrow.agreements(agreementId);
      assert.equal(agreement.amount.toString(), escrowAmount.toString());
      assert.equal(agreement.status, 1); // 1 = FUNDED
    });
  });
});