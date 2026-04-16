const MockDLYToken = artifacts.require("MockDLYToken");
const DLYEscrow = artifacts.require("DLYEscrow");
const truffleAssert = require('truffle-assertions');
const { time } = require('./helpers');

contract("DLYEscrow", function (accounts) {
  let mockDLYToken;
  let dlyEscrow;
  const [owner, buyer, seller, arbitrator1, arbitrator2, unauthorized] = accounts;

  beforeEach(async function () {
    // Deploy mock DLY token
    mockDLYToken = await MockDLYToken.new();

    // Deploy DLYEscrow contract
    dlyEscrow = await DLYEscrow.new(mockDLYToken.address);

    // Set up arbitrators
    await dlyEscrow.updateArbitrator(arbitrator1, true, { from: owner });
    await dlyEscrow.updateArbitrator(arbitrator2, true, { from: owner });

    // Mint tokens to buyer and seller
    await mockDLYToken.mint(buyer, web3.utils.toWei("10000", "ether"));
    await mockDLYToken.mint(seller, web3.utils.toWei("10000", "ether"));

    // Approve escrow contract to spend tokens
    await mockDLYToken.approve(dlyEscrow.address, web3.utils.toWei("10000", "ether"), { from: buyer });
    await mockDLYToken.approve(dlyEscrow.address, web3.utils.toWei("10000", "ether"), { from: seller });
  });

  describe("Deployment", function () {
    it("Should set the right token address", async function () {
      const tokenAddress = await dlyEscrow.dlyToken();
      assert.equal(tokenAddress, mockDLYToken.address, "Token address mismatch");
    });

    it("Should set the right owner", async function () {
      const contractOwner = await dlyEscrow.owner();
      assert.equal(contractOwner, owner, "Owner mismatch");
    });

    it("Should have default escrow fee", async function () {
      const escrowFee = await dlyEscrow.escrowFee();
      assert.equal(escrowFee.toString(), "50", "Default escrow fee should be 0.5% (50 basis points)");
    });
  });

  describe("Arbitrator Management", function () {
    it("Should allow owner to add arbitrator", async function () {
      const newArbitrator = accounts[7];
      await dlyEscrow.updateArbitrator(newArbitrator, true, { from: owner });

      const isArbitrator = await dlyEscrow.arbitrators(newArbitrator);
      assert.equal(isArbitrator, true, "Should be added as arbitrator");
    });

    it("Should allow owner to remove arbitrator", async function () {
      await dlyEscrow.updateArbitrator(arbitrator1, false, { from: owner });

      const isArbitrator = await dlyEscrow.arbitrators(arbitrator1);
      assert.equal(isArbitrator, false, "Should be removed as arbitrator");
    });

    it("Should not allow non-owner to manage arbitrators", async function () {
      await truffleAssert.reverts(
        dlyEscrow.updateArbitrator(unauthorized, true, { from: unauthorized }),
        "Ownable: caller is not the owner"
      );
    });
  });

  describe("Agreement Creation", function () {
    it("Should create a new escrow agreement", async function () {
      const amount = web3.utils.toWei("1000", "ether");
      const termsHash = "QmTestHash1234567890";

      const tx = await dlyEscrow.createAgreement(
        seller,
        amount,
        7 * 24 * 60 * 60, // 7 days
        termsHash,
        { from: buyer }
      );

      truffleAssert.eventEmitted(tx, 'AgreementCreated', (ev) => {
        return ev.agreementId.toString() === "1" &&
               ev.buyer === buyer &&
               ev.seller === seller &&
               ev.amount.toString() === amount;
      });

      const agreement = await dlyEscrow.agreements(1);
      assert.equal(agreement.buyer, buyer, "Buyer mismatch");
      assert.equal(agreement.seller, seller, "Seller mismatch");
      assert.equal(agreement.amount.toString(), amount, "Amount mismatch");
      assert.equal(agreement.status, 0, "Should be in PENDING status"); // 0 = PENDING
    });

    it("Should not allow creating agreement with zero amount", async function () {
      await truffleAssert.reverts(
        dlyEscrow.createAgreement(
          seller,
          web3.utils.toWei("0", "ether"),
          7 * 24 * 60 * 60,
          "QmTestHash",
          { from: buyer }
        ),
        "Amount must be > 0"
      );
    });

    it("Should not allow creating agreement with self", async function () {
      await truffleAssert.reverts(
        dlyEscrow.createAgreement(
          buyer,
          web3.utils.toWei("1000", "ether"),
          7 * 24 * 60 * 60,
          "QmTestHash",
          { from: buyer }
        ),
        "Cannot create agreement with yourself"
      );
    });
  });

  describe("Agreement Funding", function () {
    beforeEach(async function () {
      // Create agreement first
      await dlyEscrow.createAgreement(
        seller,
        web3.utils.toWei("1000", "ether"),
        7 * 24 * 60 * 60,
        "QmTestHash",
        { from: buyer }
      );
    });

    it("Should allow buyer to fund agreement", async function () {
      const amount = web3.utils.toWei("1000", "ether");

      const tx = await dlyEscrow.fundAgreement(1, { from: buyer });

      truffleAssert.eventEmitted(tx, 'AgreementFunded', (ev) => {
        return ev.agreementId.toString() === "1" && ev.amount.toString() === amount;
      });

      const agreement = await dlyEscrow.agreements(1);
      assert.equal(agreement.status, 1, "Should be in FUNDED status"); // 1 = FUNDED

      const contractBalance = await mockDLYToken.balanceOf(dlyEscrow.address);
      assert.equal(contractBalance.toString(), amount, "Contract should hold the funds");
    });

    it("Should not allow funding with wrong amount", async function () {
      // Try to fund with different amount
      await mockDLYToken.mint(buyer, web3.utils.toWei("500", "ether"));
      await mockDLYToken.approve(dlyEscrow.address, web3.utils.toWei("500", "ether"), { from: buyer });

      await truffleAssert.reverts(
        dlyEscrow.fundAgreement(1, { from: buyer }),
        "Incorrect amount"
      );
    });

    it("Should not allow non-buyer to fund", async function () {
      await truffleAssert.reverts(
        dlyEscrow.fundAgreement(1, { from: unauthorized }),
        "Only buyer can fund"
      );
    });
  });

  describe("Agreement Confirmation", function () {
    beforeEach(async function () {
      // Create and fund agreement
      await dlyEscrow.createAgreement(
        seller,
        web3.utils.toWei("1000", "ether"),
        7 * 24 * 60 * 60,
        "QmTestHash",
        { from: buyer }
      );
      await dlyEscrow.fundAgreement(1, { from: buyer });
    });

    it("Should allow buyer to confirm", async function () {
      const tx = await dlyEscrow.confirmAgreement(1, { from: buyer });

      truffleAssert.eventEmitted(tx, 'AgreementConfirmed', (ev) => {
        return ev.agreementId.toString() === "1" && ev.party === buyer;
      });

      const agreement = await dlyEscrow.agreements(1);
      assert.equal(agreement.buyerConfirmed, true, "Buyer should be confirmed");
    });

    it("Should allow seller to confirm", async function () {
      const tx = await dlyEscrow.confirmAgreement(1, { from: seller });

      truffleAssert.eventEmitted(tx, 'AgreementConfirmed', (ev) => {
        return ev.agreementId.toString() === "1" && ev.party === seller;
      });

      const agreement = await dlyEscrow.agreements(1);
      assert.equal(agreement.sellerConfirmed, true, "Seller should be confirmed");
    });

    it("Should not allow unauthorized party to confirm", async function () {
      await truffleAssert.reverts(
        dlyEscrow.confirmAgreement(1, { from: unauthorized }),
        "Not a party to this agreement"
      );
    });
  });

  describe("Fund Release", function () {
    beforeEach(async function () {
      // Create, fund, and confirm agreement
      await dlyEscrow.createAgreement(
        seller,
        web3.utils.toWei("1000", "ether"),
        7 * 24 * 60 * 60,
        "QmTestHash",
        { from: buyer }
      );
      await dlyEscrow.fundAgreement(1, { from: buyer });
      await dlyEscrow.confirmAgreement(1, { from: buyer });
      await dlyEscrow.confirmAgreement(1, { from: seller });
    });

    it("Should allow buyer to release funds to seller", async function () {
      const sellerInitialBalance = await mockDLYToken.balanceOf(seller);

      const tx = await dlyEscrow.releaseFunds(1, { from: buyer });

      truffleAssert.eventEmitted(tx, 'FundsReleased', (ev) => {
        return ev.agreementId.toString() === "1" && ev.to === seller;
      });

      const sellerFinalBalance = await mockDLYToken.balanceOf(seller);
      const agreement = await dlyEscrow.agreements(1);

      // Seller should receive amount minus fee (0.5%)
      const expectedAmount = web3.utils.toWei("995", "ether"); // 1000 - 0.5%
      const tolerance = web3.utils.toWei("1", "ether");

      assert.isTrue(
        sellerFinalBalance.sub(sellerInitialBalance).gte(expectedAmount.sub(tolerance)),
        "Seller should receive correct amount minus fee"
      );

      assert.equal(agreement.status, 2, "Should be in COMPLETED status"); // 2 = COMPLETED
    });

    it("Should not allow release before both parties confirm", async function () {
      // Create new agreement without seller confirmation
      await dlyEscrow.createAgreement(
        seller,
        web3.utils.toWei("500", "ether"),
        7 * 24 * 60 * 60,
        "QmTestHash2",
        { from: buyer }
      );
      await dlyEscrow.fundAgreement(2, { from: buyer });
      await dlyEscrow.confirmAgreement(2, { from: buyer });
      // Seller does NOT confirm

      await truffleAssert.reverts(
        dlyEscrow.releaseFunds(2, { from: buyer }),
        "Both parties must confirm"
      );
    });
  });

  describe("Dispute Resolution", function () {
    beforeEach(async function () {
      // Create, fund, and confirm agreement
      await dlyEscrow.createAgreement(
        seller,
        web3.utils.toWei("1000", "ether"),
        7 * 24 * 60 * 60,
        "QmTestHash",
        { from: buyer }
      );
      await dlyEscrow.fundAgreement(1, { from: buyer });
      await dlyEscrow.confirmAgreement(1, { from: buyer });
      await dlyEscrow.confirmAgreement(1, { from: seller });
    });

    it("Should allow buyer to initiate dispute", async function () {
      const tx = await dlyEscrow.initiateDispute(1, "Test dispute reason", { from: buyer });

      truffleAssert.eventEmitted(tx, 'DisputeInitiated', (ev) => {
        return ev.disputeId.toString() === "1" && ev.agreementId.toString() === "1";
      });

      const dispute = await dlyEscrow.disputes(1);
      assert.equal(dispute.agreementId.toString(), "1", "Agreement ID mismatch");
      assert.equal(dispute.initiator, buyer, "Initiator mismatch");
      assert.equal(dispute.reason, "Test dispute reason", "Reason mismatch");

      const agreement = await dlyEscrow.agreements(1);
      assert.equal(agreement.status, 3, "Should be in DISPUTED status"); // 3 = DISPUTED
    });

    it("Should allow arbitrator to resolve dispute", async function () {
      // First initiate dispute
      await dlyEscrow.initiateDispute(1, "Test dispute", { from: buyer });

      // Arbitrator resolves in favor of buyer
      const tx = await dlyEscrow.resolveDispute(1, 0, { from: arbitrator1 }); // 0 = BUYER_WINS

      truffleAssert.eventEmitted(tx, 'DisputeResolved', (ev) => {
        return ev.disputeId.toString() === "1" && ev.resolution === 0;
      });

      const dispute = await dlyEscrow.disputes(1);
      assert.equal(dispute.resolution, 0, "Resolution mismatch");
      assert.equal(dispute.resolved, true, "Should be resolved");

      const agreement = await dlyEscrow.agreements(1);
      assert.equal(agreement.status, 4, "Should be in RESOLVED status"); // 4 = RESOLVED
    });

    it("Should not allow non-arbitrator to resolve dispute", async function () {
      await dlyEscrow.initiateDispute(1, "Test dispute", { from: buyer });

      await truffleAssert.reverts(
        dlyEscrow.resolveDispute(1, 0, { from: unauthorized }),
        "Not an arbitrator"
      );
    });
  });

  describe("Agreement Cancellation", function () {
    beforeEach(async function () {
      // Create and fund agreement (but don't confirm)
      await dlyEscrow.createAgreement(
        seller,
        web3.utils.toWei("1000", "ether"),
        7 * 24 * 60 * 60,
        "QmTestHash",
        { from: buyer }
      );
      await dlyEscrow.fundAgreement(1, { from: buyer });
    });

    it("Should allow buyer to cancel before confirmation", async function () {
      const buyerInitialBalance = await mockDLYToken.balanceOf(buyer);

      const tx = await dlyEscrow.cancelAgreement(1, { from: buyer });

      truffleAssert.eventEmitted(tx, 'AgreementCancelled', (ev) => {
        return ev.agreementId.toString() === "1" && ev.by === buyer;
      });

      const buyerFinalBalance = await mockDLYToken.balanceOf(buyer);
      const agreement = await dlyEscrow.agreements(1);

      // Buyer should get full refund (no fee charged for cancellation)
      const expectedRefund = web3.utils.toWei("1000", "ether");
      const tolerance = web3.utils.toWei("1", "ether");

      assert.isTrue(
        buyerFinalBalance.sub(buyerInitialBalance).gte(expectedRefund.sub(tolerance)),
        "Buyer should receive full refund"
      );

      assert.equal(agreement.status, 5, "Should be in CANCELLED status"); // 5 = CANCELLED
    });

    it("Should auto-cancel after expiration", async function () {
      // Fast forward past expiration (7 days)
      await time.increase(8 * 24 * 60 * 60);

      const buyerInitialBalance = await mockDLYToken.balanceOf(buyer);

      // Anyone can trigger the cancellation after expiration
      const tx = await dlyEscrow.cancelAgreement(1, { from: unauthorized });

      truffleAssert.eventEmitted(tx, 'AgreementCancelled', (ev) => {
        return ev.agreementId.toString() === "1";
      });

      const buyerFinalBalance = await mockDLYToken.balanceOf(buyer);
      assert.isTrue(buyerFinalBalance.gt(buyerInitialBalance), "Buyer should receive refund");

      const agreement = await dlyEscrow.agreements(1);
      assert.equal(agreement.status, 5, "Should be in CANCELLED status");
    });
  });

  describe("Fee Management", function () {
    it("Should allow owner to update escrow fee", async function () {
      await dlyEscrow.updateEscrowFee(100, { from: owner }); // 1%

      const escrowFee = await dlyEscrow.escrowFee();
      assert.equal(escrowFee.toString(), "100", "Escrow fee should be updated to 1%");
    });

    it("Should not allow non-owner to update fee", async function () {
      await truffleAssert.reverts(
        dlyEscrow.updateEscrowFee(100, { from: unauthorized }),
        "Ownable: caller is not the owner"
      );
    });

    it("Should allow owner to withdraw fees", async function () {
      // Create, fund, confirm, and release agreement to generate fees
      await dlyEscrow.createAgreement(
        seller,
        web3.utils.toWei("1000", "ether"),
        7 * 24 * 60 * 60,
        "QmTestHash",
        { from: buyer }
      );
      await dlyEscrow.fundAgreement(1, { from: buyer });
      await dlyEscrow.confirmAgreement(1, { from: buyer });
      await dlyEscrow.confirmAgreement(1, { from: seller });
      await dlyEscrow.releaseFunds(1, { from: buyer });

      const ownerInitialBalance = await mockDLYToken.balanceOf(owner);
      const totalFees = await dlyEscrow.totalFeesCollected();

      const tx = await dlyEscrow.withdrawFees({ from: owner });
      truffleAssert.eventEmitted(tx, 'FeesWithdrawn', (ev) => {
        return ev.amount.toString() === totalFees.toString();
      });

      const ownerFinalBalance = await mockDLYToken.balanceOf(owner);
      assert.isTrue(ownerFinalBalance.gt(ownerInitialBalance), "Owner should receive fees");

      const feesAfterWithdrawal = await dlyEscrow.totalFeesCollected();
      assert.equal(feesAfterWithdrawal.toString(), "0", "Fees should be reset after withdrawal");
    });

    it("Should not allow non-owner to withdraw fees", async function () {
      await truffleAssert.reverts(
        dlyEscrow.withdrawFees({ from: unauthorized }),
        "Ownable: caller is not the owner"
      );
    });
  });
});