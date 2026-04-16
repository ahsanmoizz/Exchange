// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/math/SafeMath.sol";

/**
 * @title DLYStaking
 * @dev Staking contract for DLY tokens with multiple lock periods and reward tiers
 */
contract DLYStaking is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;
    using SafeMath for uint256;

    // Staking pool structure
    struct StakingPool {
        uint256 poolId;
        string name;
        uint256 lockPeriod; // in seconds
        uint256 rewardRate; // Annual percentage rate (APR) * 100 (e.g., 1500 = 15%)
        uint256 minStakeAmount;
        uint256 maxStakeAmount;
        uint256 totalStaked;
        uint256 totalRewardsDistributed;
        bool isActive;
        uint256 createdAt;
    }

    // User staking position
    struct StakingPosition {
        uint256 positionId;
        uint256 poolId;
        address staker;
        uint256 amount;
        uint256 rewardDebt;
        uint256 startTime;
        uint256 unlockTime;
        uint256 lastClaimTime;
        uint256 claimedRewards;
        bool isActive;
        bool emergencyWithdrawn;
    }

    // Events
    event PoolCreated(uint256 indexed poolId, string name, uint256 lockPeriod, uint256 rewardRate);
    event PoolUpdated(uint256 indexed poolId, uint256 rewardRate, bool isActive);
    event Staked(
        uint256 indexed positionId,
        address indexed staker,
        uint256 indexed poolId,
        uint256 amount,
        uint256 unlockTime
    );
    event Unstaked(
        uint256 indexed positionId,
        address indexed staker,
        uint256 amount,
        uint256 rewards
    );
    event RewardsClaimed(
        uint256 indexed positionId,
        address indexed staker,
        uint256 rewards
    );
    event EmergencyWithdraw(
        uint256 indexed positionId,
        address indexed staker,
        uint256 amount,
        uint256 penalty
    );
    event RewardsAdded(uint256 amount);
    event RewardsWithdrawn(uint256 amount);

    // DLY token interface
    IERC20 public immutable dlyToken;

    // Staking pools
    mapping(uint256 => StakingPool) public pools;
    uint256 public poolCount;

    // User positions
    mapping(uint256 => StakingPosition) public positions;
    mapping(address => uint256[]) public userPositions;
    uint256 public positionCount;

    // Rewards tracking
    uint256 public totalRewardsReserve;
    uint256 public totalStaked;

    // Emergency withdrawal penalty (percentage * 100)
    uint256 public constant EMERGENCY_PENALTY = 1000; // 10%

    // Precision for reward calculations
    uint256 private constant PRECISION = 1e18;
    uint256 private constant SECONDS_PER_YEAR = 365 days;

    constructor(address _dlyToken) {
        require(_dlyToken != address(0), "Invalid token address");
        dlyToken = IERC20(_dlyToken);
    }

    /**
     * @dev Create a new staking pool
     */
    function createPool(
        string memory _name,
        uint256 _lockPeriod,
        uint256 _rewardRate,
        uint256 _minStakeAmount,
        uint256 _maxStakeAmount
    ) external onlyOwner {
        require(_lockPeriod > 0, "Lock period must be > 0");
        require(_rewardRate > 0, "Reward rate must be > 0");
        require(_minStakeAmount <= _maxStakeAmount, "Invalid stake amounts");

        poolCount++;
        pools[poolCount] = StakingPool({
            poolId: poolCount,
            name: _name,
            lockPeriod: _lockPeriod,
            rewardRate: _rewardRate,
            minStakeAmount: _minStakeAmount,
            maxStakeAmount: _maxStakeAmount,
            totalStaked: 0,
            totalRewardsDistributed: 0,
            isActive: true,
            createdAt: block.timestamp
        });

        emit PoolCreated(poolCount, _name, _lockPeriod, _rewardRate);
    }

    /**
     * @dev Update pool parameters
     */
    function updatePool(
        uint256 _poolId,
        uint256 _rewardRate,
        bool _isActive
    ) external onlyOwner {
        require(_poolId > 0 && _poolId <= poolCount, "Invalid pool ID");
        require(_rewardRate > 0, "Reward rate must be > 0");

        StakingPool storage pool = pools[_poolId];
        pool.rewardRate = _rewardRate;
        pool.isActive = _isActive;

        emit PoolUpdated(_poolId, _rewardRate, _isActive);
    }

    /**
     * @dev Stake DLY tokens
     */
    function stake(uint256 _poolId, uint256 _amount) external nonReentrant {
        require(_poolId > 0 && _poolId <= poolCount, "Invalid pool ID");

        StakingPool storage pool = pools[_poolId];
        require(pool.isActive, "Pool is not active");
        require(_amount >= pool.minStakeAmount, "Amount below minimum");
        require(_amount <= pool.maxStakeAmount, "Amount exceeds maximum");
        require(dlyToken.balanceOf(msg.sender) >= _amount, "Insufficient balance");
        require(dlyToken.allowance(msg.sender, address(this)) >= _amount, "Insufficient allowance");

        // Transfer tokens from user
        dlyToken.safeTransferFrom(msg.sender, address(this), _amount);

        // Calculate unlock time
        uint256 unlockTime = block.timestamp.add(pool.lockPeriod);

        // Create position
        positionCount++;
        positions[positionCount] = StakingPosition({
            positionId: positionCount,
            poolId: _poolId,
            staker: msg.sender,
            amount: _amount,
            rewardDebt: 0,
            startTime: block.timestamp,
            unlockTime: unlockTime,
            lastClaimTime: block.timestamp,
            claimedRewards: 0,
            isActive: true,
            emergencyWithdrawn: false
        });

        userPositions[msg.sender].push(positionCount);

        // Update pool and global stats
        pool.totalStaked = pool.totalStaked.add(_amount);
        totalStaked = totalStaked.add(_amount);

        emit Staked(positionCount, msg.sender, _poolId, _amount, unlockTime);
    }

    /**
     * @dev Calculate pending rewards for a position
     */
    function calculatePendingRewards(uint256 _positionId) public view returns (uint256) {
        require(_positionId > 0 && _positionId <= positionCount, "Invalid position ID");

        StakingPosition memory position = positions[_positionId];
        require(position.isActive && !position.emergencyWithdrawn, "Position not active");

        StakingPool memory pool = pools[position.poolId];

        if (block.timestamp <= position.lastClaimTime) {
            return 0;
        }

        uint256 timeStaked = block.timestamp.sub(position.lastClaimTime);
        uint256 annualReward = position.amount.mul(pool.rewardRate).div(10000); // rewardRate is APR * 100
        uint256 rewards = annualReward.mul(timeStaked).div(SECONDS_PER_YEAR);

        return rewards;
    }

    /**
     * @dev Claim rewards from a staking position
     */
    function claimRewards(uint256 _positionId) external nonReentrant {
        require(_positionId > 0 && _positionId <= positionCount, "Invalid position ID");

        StakingPosition storage position = positions[_positionId];
        require(position.staker == msg.sender, "Not position owner");
        require(position.isActive && !position.emergencyWithdrawn, "Position not active");
        require(block.timestamp >= position.lastClaimTime.add(1 days), "Can only claim once per day");

        uint256 pendingRewards = calculatePendingRewards(_positionId);
        require(pendingRewards > 0, "No rewards to claim");
        require(totalRewardsReserve >= pendingRewards, "Insufficient rewards reserve");

        // Update position
        position.lastClaimTime = block.timestamp;
        position.claimedRewards = position.claimedRewards.add(pendingRewards);

        // Update pool and reserve
        StakingPool storage pool = pools[position.poolId];
        pool.totalRewardsDistributed = pool.totalRewardsDistributed.add(pendingRewards);
        totalRewardsReserve = totalRewardsReserve.sub(pendingRewards);

        // Transfer rewards
        dlyToken.safeTransfer(msg.sender, pendingRewards);

        emit RewardsClaimed(_positionId, msg.sender, pendingRewards);
    }

    /**
     * @dev Unstake tokens after lock period
     */
    function unstake(uint256 _positionId) external nonReentrant {
        require(_positionId > 0 && _positionId <= positionCount, "Invalid position ID");

        StakingPosition storage position = positions[_positionId];
        require(position.staker == msg.sender, "Not position owner");
        require(position.isActive && !position.emergencyWithdrawn, "Position not active");
        require(block.timestamp >= position.unlockTime, "Lock period not ended");

        // Calculate final rewards
        uint256 pendingRewards = calculatePendingRewards(_positionId);
        uint256 totalToTransfer = position.amount;

        // Update position
        position.isActive = false;
        position.lastClaimTime = block.timestamp;
        position.claimedRewards = position.claimedRewards.add(pendingRewards);

        // Update pool and global stats
        StakingPool storage pool = pools[position.poolId];
        pool.totalStaked = pool.totalStaked.sub(position.amount);
        totalStaked = totalStaked.sub(position.amount);

        if (pendingRewards > 0) {
            require(totalRewardsReserve >= pendingRewards, "Insufficient rewards reserve");
            pool.totalRewardsDistributed = pool.totalRewardsDistributed.add(pendingRewards);
            totalRewardsReserve = totalRewardsReserve.sub(pendingRewards);
            totalToTransfer = totalToTransfer.add(pendingRewards);
        }

        // Transfer staked amount + rewards
        dlyToken.safeTransfer(msg.sender, totalToTransfer);

        emit Unstaked(_positionId, msg.sender, position.amount, pendingRewards);
    }

    /**
     * @dev Emergency withdrawal with penalty
     */
    function emergencyWithdraw(uint256 _positionId) external nonReentrant {
        require(_positionId > 0 && _positionId <= positionCount, "Invalid position ID");

        StakingPosition storage position = positions[_positionId];
        require(position.staker == msg.sender, "Not position owner");
        require(position.isActive && !position.emergencyWithdrawn, "Position not active");

        // Calculate penalty
        uint256 penalty = position.amount.mul(EMERGENCY_PENALTY).div(10000);
        uint256 amountToReturn = position.amount.sub(penalty);

        // Update position
        position.isActive = false;
        position.emergencyWithdrawn = true;

        // Update pool and global stats
        StakingPool storage pool = pools[position.poolId];
        pool.totalStaked = pool.totalStaked.sub(position.amount);
        totalStaked = totalStaked.sub(position.amount);

        // Transfer remaining amount (minus penalty)
        dlyToken.safeTransfer(msg.sender, amountToReturn);

        emit EmergencyWithdraw(_positionId, msg.sender, amountToReturn, penalty);
    }

    /**
     * @dev Add rewards to the contract
     */
    function addRewards(uint256 _amount) external onlyOwner {
        require(_amount > 0, "Amount must be > 0");
        require(dlyToken.balanceOf(msg.sender) >= _amount, "Insufficient balance");
        require(dlyToken.allowance(msg.sender, address(this)) >= _amount, "Insufficient allowance");

        dlyToken.safeTransferFrom(msg.sender, address(this), _amount);
        totalRewardsReserve = totalRewardsReserve.add(_amount);

        emit RewardsAdded(_amount);
    }

    /**
     * @dev Withdraw excess rewards (emergency only)
     */
    function withdrawExcessRewards(uint256 _amount) external onlyOwner {
        require(_amount > 0, "Amount must be > 0");
        require(_amount <= totalRewardsReserve, "Insufficient rewards reserve");

        // Ensure we're not withdrawing more than excess
        uint256 requiredReserve = calculateRequiredReserve();
        require(totalRewardsReserve.sub(_amount) >= requiredReserve, "Would underfund required reserve");

        totalRewardsReserve = totalRewardsReserve.sub(_amount);
        dlyToken.safeTransfer(msg.sender, _amount);

        emit RewardsWithdrawn(_amount);
    }

    /**
     * @dev Calculate required rewards reserve
     */
    function calculateRequiredReserve() public view returns (uint256) {
        uint256 totalRequired = 0;

        for (uint256 i = 1; i <= poolCount; i++) {
            StakingPool memory pool = pools[i];
            if (pool.isActive && pool.totalStaked > 0) {
                // Calculate maximum possible rewards for 1 year
                uint256 maxAnnualRewards = pool.totalStaked.mul(pool.rewardRate).div(10000);
                totalRequired = totalRequired.add(maxAnnualRewards);
            }
        }

        return totalRequired;
    }

    /**
     * @dev Get user's active positions
     */
    function getUserPositions(address _user) external view returns (uint256[] memory) {
        return userPositions[_user];
    }

    /**
     * @dev Get position details
     */
    function getPositionDetails(uint256 _positionId) external view returns (
        StakingPosition memory position,
        uint256 pendingRewards,
        StakingPool memory pool
    ) {
        require(_positionId > 0 && _positionId <= positionCount, "Invalid position ID");

        position = positions[_positionId];
        pendingRewards = calculatePendingRewards(_positionId);
        pool = pools[position.poolId];
    }

    /**
     * @dev Get all active pools
     */
    function getActivePools() external view returns (StakingPool[] memory) {
        uint256 activeCount = 0;

        for (uint256 i = 1; i <= poolCount; i++) {
            if (pools[i].isActive) {
                activeCount++;
            }
        }

        StakingPool[] memory activePools = new StakingPool[](activeCount);
        uint256 index = 0;

        for (uint256 i = 1; i <= poolCount; i++) {
            if (pools[i].isActive) {
                activePools[index] = pools[i];
                index++;
            }
        }

        return activePools;
    }
}