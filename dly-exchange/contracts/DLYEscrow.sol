// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/math/SafeMath.sol";

/**
 * @title DLYEscrow
 * @dev Secure escrow contract for DLY token transfers with dispute resolution
 */
contract DLYEscrow is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;
    using SafeMath for uint256;

    // Escrow status
    enum EscrowStatus {
        PENDING,
        FUNDED,
        RELEASED,
        CANCELLED,
        DISPUTED,
        RESOLVED
    }

    // Escrow agreement
    struct EscrowAgreement {
        uint256 agreementId;
        address buyer;
        address seller;
        address token;
        uint256 amount;
        uint256 fee;
        uint256 createdAt;
        uint256 expiresAt;
        EscrowStatus status;
        address arbitrator;
        bool buyerConfirmed;
        bool sellerConfirmed;
        string termsHash; // IPFS hash of agreement terms
    }

    // Dispute
    struct Dispute {
        uint256 disputeId;
        uint256 agreementId;
        address initiator;
        string reason;
        uint256 createdAt;
        bool resolved;
        address resolver;
        DisputeResolution resolution;
    }

    // Dispute resolution
    enum DisputeResolution {
        NONE,
        RELEASE_TO_BUYER,
        RELEASE_TO_SELLER,
        SPLIT_EVENLY,
        REFUND_BUYER
    }

    // Events
    event AgreementCreated(
        uint256 indexed agreementId,
        address indexed buyer,
        address indexed seller,
        address token,
        uint256 amount,
        uint256 expiresAt
    );
    event AgreementFunded(uint256 indexed agreementId, address indexed buyer, uint256 amount);
    event AgreementConfirmed(uint256 indexed agreementId, address indexed party);
    event AgreementReleased(uint256 indexed agreementId, address indexed seller, uint256 amount);
    event AgreementCancelled(uint256 indexed agreementId, address indexed initiator, uint256 refundAmount);
    event DisputeInitiated(
        uint256 indexed disputeId,
        uint256 indexed agreementId,
        address indexed initiator,
        string reason
    );
    event DisputeResolved(
        uint256 indexed disputeId,
        uint256 indexed agreementId,
        DisputeResolution resolution,
        address resolver
    );
    event FeeUpdated(uint256 newFee);
    event ArbitratorUpdated(address indexed arbitrator, bool isActive);
    event FundsWithdrawn(address indexed token, uint256 amount);

    // DLY token interface
    IERC20 public immutable dlyToken;

    // Escrow agreements
    mapping(uint256 => EscrowAgreement) public agreements;
    uint256 public agreementCount;

    // Disputes
    mapping(uint256 => Dispute) public disputes;
    uint256 public disputeCount;

    // Active arbitrators
    mapping(address => bool) public arbitrators;

    // Escrow fee (percentage * 100)
    uint256 public escrowFee = 50; // 0.5%

    // Minimum and maximum escrow duration
    uint256 public constant MIN_DURATION = 1 hours;
    uint256 public constant MAX_DURATION = 30 days;

    // Precision for fee calculations
    uint256 private constant FEE_PRECISION = 10000;

    constructor(address _dlyToken) {
        require(_dlyToken != address(0), "Invalid token address");
        dlyToken = IERC20(_dlyToken);

        // Owner is default arbitrator
        arbitrators[msg.sender] = true;
    }

    /**
     * @dev Create a new escrow agreement
     */
    function createAgreement(
        address _seller,
        address _token,
        uint256 _amount,
        uint256 _duration,
        string memory _termsHash
    ) external returns (uint256) {
        require(_seller != address(0), "Invalid seller address");
        require(_seller != msg.sender, "Cannot create agreement with self");
        require(_token != address(0), "Invalid token address");
        require(_amount > 0, "Amount must be > 0");
        require(_duration >= MIN_DURATION && _duration <= MAX_DURATION, "Invalid duration");
        require(bytes(_termsHash).length > 0, "Terms hash required");

        // Calculate fee
        uint256 fee = _amount.mul(escrowFee).div(FEE_PRECISION);

        agreementCount++;
        agreements[agreementCount] = EscrowAgreement({
            agreementId: agreementCount,
            buyer: msg.sender,
            seller: _seller,
            token: _token,
            amount: _amount,
            fee: fee,
            createdAt: block.timestamp,
            expiresAt: block.timestamp.add(_duration),
            status: EscrowStatus.PENDING,
            arbitrator: address(0), // Will be assigned if dispute arises
            buyerConfirmed: false,
            sellerConfirmed: false,
            termsHash: _termsHash
        });

        emit AgreementCreated(agreementCount, msg.sender, _seller, _token, _amount, block.timestamp.add(_duration));

        return agreementCount;
    }

    /**
     * @dev Fund an escrow agreement
     */
    function fundAgreement(uint256 _agreementId) external nonReentrant {
        require(_agreementId > 0 && _agreementId <= agreementCount, "Invalid agreement ID");

        EscrowAgreement storage agreement = agreements[_agreementId];
        require(agreement.buyer == msg.sender, "Only buyer can fund");
        require(agreement.status == EscrowStatus.PENDING, "Agreement not pending");
        require(block.timestamp < agreement.expiresAt, "Agreement expired");

        IERC20 token = IERC20(agreement.token);
        uint256 totalAmount = agreement.amount.add(agreement.fee);

        require(token.balanceOf(msg.sender) >= totalAmount, "Insufficient balance");
        require(token.allowance(msg.sender, address(this)) >= totalAmount, "Insufficient allowance");

        // Transfer tokens to escrow
        token.safeTransferFrom(msg.sender, address(this), totalAmount);

        // Update agreement status
        agreement.status = EscrowStatus.FUNDED;

        emit AgreementFunded(_agreementId, msg.sender, totalAmount);
    }

    /**
     * @dev Confirm agreement (both parties must confirm)
     */
    function confirmAgreement(uint256 _agreementId) external {
        require(_agreementId > 0 && _agreementId <= agreementCount, "Invalid agreement ID");

        EscrowAgreement storage agreement = agreements[_agreementId];
        require(agreement.status == EscrowStatus.FUNDED, "Agreement not funded");
        require(msg.sender == agreement.buyer || msg.sender == agreement.seller, "Not a party to agreement");

        if (msg.sender == agreement.buyer) {
            require(!agreement.buyerConfirmed, "Buyer already confirmed");
            agreement.buyerConfirmed = true;
        } else {
            require(!agreement.sellerConfirmed, "Seller already confirmed");
            agreement.sellerConfirmed = true;
        }

        emit AgreementConfirmed(_agreementId, msg.sender);

        // If both parties confirmed, auto-release after 24 hours
        if (agreement.buyerConfirmed && agreement.sellerConfirmed) {
            // Agreement is ready for release
        }
    }

    /**
     * @dev Release funds to seller
     */
    function releaseFunds(uint256 _agreementId) external nonReentrant {
        require(_agreementId > 0 && _agreementId <= agreementCount, "Invalid agreement ID");

        EscrowAgreement storage agreement = agreements[_agreementId];
        require(agreement.status == EscrowStatus.FUNDED, "Agreement not funded");
        require(msg.sender == agreement.buyer, "Only buyer can release");
        require(block.timestamp < agreement.expiresAt, "Agreement expired");

        IERC20 token = IERC20(agreement.token);

        // Calculate amounts
        uint256 sellerAmount = agreement.amount;
        uint256 feeAmount = agreement.fee;

        // Update agreement status
        agreement.status = EscrowStatus.RELEASED;

        // Transfer to seller
        token.safeTransfer(agreement.seller, sellerAmount);

        // Keep fee in contract (can be withdrawn by owner)
        emit AgreementReleased(_agreementId, agreement.seller, sellerAmount);
    }

    /**
     * @dev Cancel agreement and refund buyer
     */
    function cancelAgreement(uint256 _agreementId) external nonReentrant {
        require(_agreementId > 0 && _agreementId <= agreementCount, "Invalid agreement ID");

        EscrowAgreement storage agreement = agreements[_agreementId];
        require(agreement.status == EscrowStatus.FUNDED, "Agreement not funded");
        require(msg.sender == agreement.buyer || msg.sender == agreement.seller, "Not a party to agreement");
        require(block.timestamp >= agreement.expiresAt, "Agreement not expired");

        IERC20 token = IERC20(agreement.token);
        uint256 totalAmount = agreement.amount.add(agreement.fee);

        // Update agreement status
        agreement.status = EscrowStatus.CANCELLED;

        // Refund buyer (full amount including fee)
        token.safeTransfer(agreement.buyer, totalAmount);

        emit AgreementCancelled(_agreementId, msg.sender, totalAmount);
    }

    /**
     * @dev Initiate a dispute
     */
    function initiateDispute(uint256 _agreementId, string memory _reason) external {
        require(_agreementId > 0 && _agreementId <= agreementCount, "Invalid agreement ID");

        EscrowAgreement storage agreement = agreements[_agreementId];
        require(agreement.status == EscrowStatus.FUNDED, "Agreement not funded");
        require(msg.sender == agreement.buyer || msg.sender == agreement.seller, "Not a party to agreement");
        require(block.timestamp < agreement.expiresAt, "Agreement expired");
        require(bytes(_reason).length > 0, "Reason required");

        // Assign random arbitrator
        address arbitrator = selectArbitrator(_agreementId);
        require(arbitrator != address(0), "No arbitrator available");

        // Update agreement
        agreement.status = EscrowStatus.DISPUTED;
        agreement.arbitrator = arbitrator;

        // Create dispute
        disputeCount++;
        disputes[disputeCount] = Dispute({
            disputeId: disputeCount,
            agreementId: _agreementId,
            initiator: msg.sender,
            reason: _reason,
            createdAt: block.timestamp,
            resolved: false,
            resolver: address(0),
            resolution: DisputeResolution.NONE
        });

        emit DisputeInitiated(disputeCount, _agreementId, msg.sender, _reason);
    }

    /**
     * @dev Resolve a dispute
     */
    function resolveDispute(
        uint256 _disputeId,
        DisputeResolution _resolution
    ) external nonReentrant {
        require(_disputeId > 0 && _disputeId <= disputeCount, "Invalid dispute ID");

        Dispute storage dispute = disputes[_disputeId];
        require(!dispute.resolved, "Dispute already resolved");

        EscrowAgreement storage agreement = agreements[dispute.agreementId];
        require(agreement.status == EscrowStatus.DISPUTED, "Agreement not disputed");
        require(msg.sender == agreement.arbitrator, "Only arbitrator can resolve");

        IERC20 token = IERC20(agreement.token);
        uint256 sellerAmount = agreement.amount;
        uint256 feeAmount = agreement.fee;

        // Update dispute
        dispute.resolved = true;
        dispute.resolver = msg.sender;
        dispute.resolution = _resolution;

        // Update agreement
        agreement.status = EscrowStatus.RESOLVED;

        // Execute resolution
        if (_resolution == DisputeResolution.RELEASE_TO_SELLER) {
            // Release to seller (full amount)
            token.safeTransfer(agreement.seller, sellerAmount);
        } else if (_resolution == DisputeResolution.RELEASE_TO_BUYER) {
            // Refund buyer (full amount including fee)
            token.safeTransfer(agreement.buyer, sellerAmount.add(feeAmount));
        } else if (_resolution == DisputeResolution.SPLIT_EVENLY) {
            // Split 50/50
            uint256 halfAmount = sellerAmount.div(2);
            token.safeTransfer(agreement.buyer, halfAmount.add(feeAmount));
            token.safeTransfer(agreement.seller, halfAmount);
        } else if (_resolution == DisputeResolution.REFUND_BUYER) {
            // Refund buyer (amount only, keep fee)
            token.safeTransfer(agreement.buyer, sellerAmount);
        }

        emit DisputeResolved(_disputeId, dispute.agreementId, _resolution, msg.sender);
    }

    /**
     * @dev Select an arbitrator for a dispute
     */
    function selectArbitrator(uint256 _agreementId) internal view returns (address) {
        // Simple deterministic selection based on agreement ID
        uint256 arbitratorCount = 0;
        address[] memory availableArbitrators = new address[](10);

        // Count active arbitrators
        for (uint256 i = 0; i < 10; i++) {
            address candidate = address(uint160(uint256(keccak256(abi.encodePacked(_agreementId, i)))));
            if (arbitrators[candidate]) {
                availableArbitrators[arbitratorCount] = candidate;
                arbitratorCount++;
                if (arbitratorCount >= 3) break; // We need at least 3 options
            }
        }

        if (arbitratorCount == 0) {
            return owner(); // Fallback to owner
        }

        // Select random arbitrator from available ones
        uint256 index = uint256(keccak256(abi.encodePacked(_agreementId, block.timestamp))) % arbitratorCount;
        return availableArbitrators[index];
    }

    /**
     * @dev Update escrow fee
     */
    function updateEscrowFee(uint256 _newFee) external onlyOwner {
        require(_newFee <= 500, "Fee too high"); // Max 5%
        escrowFee = _newFee;
        emit FeeUpdated(_newFee);
    }

    /**
     * @dev Add or remove arbitrator
     */
    function updateArbitrator(address _arbitrator, bool _isActive) external onlyOwner {
        require(_arbitrator != address(0), "Invalid arbitrator address");
        arbitrators[_arbitrator] = _isActive;
        emit ArbitratorUpdated(_arbitrator, _isActive);
    }

    /**
     * @dev Withdraw accumulated fees
     */
    function withdrawFees(address _token, uint256 _amount) external onlyOwner nonReentrant {
        require(_amount > 0, "Amount must be > 0");

        IERC20 token = IERC20(_token);
        uint256 contractBalance = token.balanceOf(address(this));

        // Calculate total locked in active agreements
        uint256 totalLocked = calculateTotalLocked(_token);
        uint256 availableBalance = contractBalance.sub(totalLocked);

        require(_amount <= availableBalance, "Insufficient available balance");

        token.safeTransfer(owner(), _amount);
        emit FundsWithdrawn(_token, _amount);
    }

    /**
     * @dev Calculate total tokens locked in active agreements
     */
    function calculateTotalLocked(address _token) public view returns (uint256) {
        uint256 total = 0;

        for (uint256 i = 1; i <= agreementCount; i++) {
            EscrowAgreement memory agreement = agreements[i];
            if (agreement.token == _token &&
                (agreement.status == EscrowStatus.FUNDED || agreement.status == EscrowStatus.DISPUTED)) {
                total = total.add(agreement.amount).add(agreement.fee);
            }
        }

        return total;
    }

    /**
     * @dev Get agreement details
     */
    function getAgreementDetails(uint256 _agreementId) external view returns (
        EscrowAgreement memory agreement,
        uint256 timeRemaining,
        bool canBeCancelled,
        bool canBeDisputed
    ) {
        require(_agreementId > 0 && _agreementId <= agreementCount, "Invalid agreement ID");

        agreement = agreements[_agreementId];

        if (block.timestamp < agreement.expiresAt) {
            timeRemaining = agreement.expiresAt.sub(block.timestamp);
        } else {
            timeRemaining = 0;
        }

        canBeCancelled = (agreement.status == EscrowStatus.FUNDED && block.timestamp >= agreement.expiresAt);
        canBeDisputed = (agreement.status == EscrowStatus.FUNDED &&
                        block.timestamp < agreement.expiresAt &&
                        (agreement.buyerConfirmed || agreement.sellerConfirmed));
    }

    /**
     * @dev Get user's agreements
     */
    function getUserAgreements(address _user) external view returns (uint256[] memory) {
        uint256 count = 0;

        // First pass: count agreements
        for (uint256 i = 1; i <= agreementCount; i++) {
            if (agreements[i].buyer == _user || agreements[i].seller == _user) {
                count++;
            }
        }

        // Second pass: collect agreement IDs
        uint256[] memory userAgreements = new uint256[](count);
        uint256 index = 0;

        for (uint256 i = 1; i <= agreementCount; i++) {
            if (agreements[i].buyer == _user || agreements[i].seller == _user) {
                userAgreements[index] = i;
                index++;
            }
        }

        return userAgreements;
    }

    /**
     * @dev Get active disputes for an arbitrator
     */
    function getArbitratorDisputes(address _arbitrator) external view returns (uint256[] memory) {
        uint256 count = 0;

        // First pass: count active disputes for this arbitrator
        for (uint256 i = 1; i <= disputeCount; i++) {
            Dispute memory dispute = disputes[i];
            if (!dispute.resolved) {
                EscrowAgreement memory agreement = agreements[dispute.agreementId];
                if (agreement.arbitrator == _arbitrator) {
                    count++;
                }
            }
        }

        // Second pass: collect dispute IDs
        uint256[] memory arbitratorDisputes = new uint256[](count);
        uint256 index = 0;

        for (uint256 i = 1; i <= disputeCount; i++) {
            Dispute memory dispute = disputes[i];
            if (!dispute.resolved) {
                EscrowAgreement memory agreement = agreements[dispute.agreementId];
                if (agreement.arbitrator == _arbitrator) {
                    arbitratorDisputes[index] = i;
                    index++;
                }
            }
        }

        return arbitratorDisputes;
    }

    /**
     * @dev Get dispute details
     */
    function getDisputeDetails(uint256 _disputeId) external view returns (
        Dispute memory dispute,
        EscrowAgreement memory agreement,
        uint256 timeSinceCreation
    ) {
        require(_disputeId > 0 && _disputeId <= disputeCount, "Invalid dispute ID");

        dispute = disputes[_disputeId];
        agreement = agreements[dispute.agreementId];
        timeSinceCreation = block.timestamp.sub(dispute.createdAt);
    }

    /**
     * @dev Check if address is a party to agreement
     */
    function isPartyToAgreement(uint256 _agreementId, address _address) external view returns (bool) {
        require(_agreementId > 0 && _agreementId <= agreementCount, "Invalid agreement ID");

        EscrowAgreement memory agreement = agreements[_agreementId];
        return (_address == agreement.buyer || _address == agreement.seller);
    }

    /**
     * @dev Get contract statistics
     */
    function getStatistics() external view returns (
        uint256 totalAgreements,
        uint256 activeAgreements,
        uint256 totalDisputes,
        uint256 activeDisputes,
        uint256 totalFeesCollected
    ) {
        totalAgreements = agreementCount;
        totalDisputes = disputeCount;

        // Count active agreements
        for (uint256 i = 1; i <= agreementCount; i++) {
            if (agreements[i].status == EscrowStatus.FUNDED || agreements[i].status == EscrowStatus.DISPUTED) {
                activeAgreements++;
            }
        }

        // Count active disputes
        for (uint256 i = 1; i <= disputeCount; i++) {
            if (!disputes[i].resolved) {
                activeDisputes++;
            }
        }

        // Calculate total fees collected (simplified - in real contract would track this)
        totalFeesCollected = 0;
        for (uint256 i = 1; i <= agreementCount; i++) {
            if (agreements[i].status == EscrowStatus.RELEASED || agreements[i].status == EscrowStatus.RESOLVED) {
                totalFeesCollected = totalFeesCollected.add(agreements[i].fee);
            }
        }
    }
}