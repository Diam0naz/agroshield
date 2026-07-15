// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title RiskPool
 * @notice ERC-4626 vault where underwriters deposit USDC to back crop insurance policies.
 *         Core invariant: totalReserved <= totalAssets() at all times.
 *         Underwriters earn a pro-rata share of premiums; payouts draw from the pool.
 */
contract RiskPool is ERC4626, Ownable, Pausable {
    // ─── State ────────────────────────────────────────────────────────────────

    /// @notice Total USDC reserved against active policy max payouts
    uint256 public totalReserved;

    /// @notice Addresses authorised to reserve/release/payout (PolicyManager, PayoutEngine)
    mapping(address => bool) public authorised;

    // ─── Events ───────────────────────────────────────────────────────────────

    event CapitalReserved(address indexed by, uint256 amount);
    event CapitalReleased(address indexed by, uint256 amount);
    event PayoutExecuted(address indexed to, uint256 amount);
    event AuthorisedSet(address indexed account, bool status);

    // ─── Errors ───────────────────────────────────────────────────────────────

    error NotAuthorised();
    error InsufficientFreeCapital(uint256 required, uint256 available);
    error InsufficientReserves(uint256 requested, uint256 reserved);
    error WithdrawExceedsFreeCapital();

    // ─── Constructor ──────────────────────────────────────────────────────────

    constructor(IERC20 usdc)
        ERC4626(usdc)
        ERC20("AgroShield Risk Pool", "asUSDC")
        Ownable(msg.sender)
    {}

    // ─── Authorisation ────────────────────────────────────────────────────────

    modifier onlyAuthorised() {
        if (!authorised[msg.sender]) revert NotAuthorised();
        _;
    }

    function setAuthorised(address account, bool status) external onlyOwner {
        authorised[account] = status;
        emit AuthorisedSet(account, status);
    }

    // ─── Capital reservation (called by PolicyManager on policy purchase) ─────

    /**
     * @notice Lock `amount` USDC against a policy's maximum payout.
     *         Reverts if free capital is insufficient.
     */
    function reserve(uint256 amount) external onlyAuthorised whenNotPaused {
        uint256 free = freeCapital();
        if (amount > free) revert InsufficientFreeCapital(amount, free);
        totalReserved += amount;
        emit CapitalReserved(msg.sender, amount);

        _assertInvariant();
    }

    /**
     * @notice Release `amount` from reserves (policy expired without full payout).
     */
    function release(uint256 amount) external onlyAuthorised {
        if (amount > totalReserved) revert InsufficientReserves(amount, totalReserved);
        totalReserved -= amount;
        emit CapitalReleased(msg.sender, amount);
    }

    /**
     * @notice Pay `amount` USDC to `recipient` from reserved capital.
     *         Called by PayoutEngine on a triggered policy.
     */
    function payout(address recipient, uint256 amount) external onlyAuthorised whenNotPaused {
        if (amount > totalReserved) revert InsufficientReserves(amount, totalReserved);
        totalReserved -= amount;
        IERC20(asset()).transfer(recipient, amount);
        emit PayoutExecuted(recipient, amount);

        _assertInvariant();
    }

    // ─── ERC-4626 overrides ───────────────────────────────────────────────────

    /**
     * @notice Underwriters can only withdraw free capital (not reserved amounts).
     */
    function maxWithdraw(address owner) public view override returns (uint256) {
        uint256 ownerAssets = convertToAssets(balanceOf(owner));
        uint256 free = freeCapital();
        return ownerAssets < free ? ownerAssets : free;
    }

    function maxRedeem(address owner) public view override returns (uint256) {
        uint256 free = freeCapital();
        uint256 freeShares = convertToShares(free);
        uint256 ownerShares = balanceOf(owner);
        return ownerShares < freeShares ? ownerShares : freeShares;
    }

    function _withdraw(
        address caller,
        address receiver,
        address owner,
        uint256 assets,
        uint256 shares
    ) internal override {
        if (assets > freeCapital()) revert WithdrawExceedsFreeCapital();
        super._withdraw(caller, receiver, owner, assets, shares);
    }

    // ─── Views ────────────────────────────────────────────────────────────────

    /// @notice USDC in the pool not committed to any policy max payout
    function freeCapital() public view returns (uint256) {
        uint256 total = totalAssets();
        return total > totalReserved ? total - totalReserved : 0;
    }

    // ─── Invariant ────────────────────────────────────────────────────────────

    function _assertInvariant() internal view {
        assert(totalReserved <= totalAssets());
    }

    // ─── Admin ────────────────────────────────────────────────────────────────

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }
}
