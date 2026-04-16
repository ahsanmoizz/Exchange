// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MockDLYToken
 * @dev Mock DLY token for testing and development
 */
contract MockDLYToken is ERC20, Ownable {
    constructor() ERC20("Mock DLY Token", "mDLY") {
        // Mint 100 million tokens to deployer
        _mint(msg.sender, 100_000_000 * 10 ** decimals());
    }

    /**
     * @dev Mint tokens (for testing only)
     */
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    /**
     * @dev Burn tokens
     */
    function burn(address from, uint256 amount) external onlyOwner {
        _burn(from, amount);
    }

    /**
     * @dev Airdrop tokens to multiple addresses
     */
    function airdrop(address[] calldata recipients, uint256 amount) external onlyOwner {
        require(recipients.length > 0, "No recipients");
        require(amount > 0, "Amount must be > 0");

        for (uint256 i = 0; i < recipients.length; i++) {
            _mint(recipients[i], amount);
        }
    }
}