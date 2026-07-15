// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./RiskPool.sol";

/**
 * @title PolicyManager
 * @notice Issues ERC-721 crop insurance policies.
 *         Each policy covers a geohash region for a growing season.
 *         Premiums flow to the RiskPool; max payout is reserved at purchase.
 *
 * @dev Coverage tiers and premium rates are set by the owner and reflect
 *      actuarial estimates based on historical rainfall distributions for
 *      Nigerian growing regions (see docs/actuarial.md).
 */
contract PolicyManager is ERC721, Ownable, Pausable, ReentrancyGuard {
    // ─── Types ────────────────────────────────────────────────────────────────

    enum CoverageTier {
        BASIC,    // Max payout: 1,000 USDC
        STANDARD, // Max payout: 2,500 USDC
        PREMIUM   // Max payout: 5,000 USDC
    }

    struct Policy {
        bytes32       geohash;       // 6-char geohash of insured region
        uint32        seasonStart;   // Unix timestamp: coverage start
        uint32        seasonEnd;     // Unix timestamp: coverage end
        CoverageTier  tier;
        uint256       maxPayout;     // USDC (6 decimals) locked in pool
        uint256       premium;       // USDC paid by farmer
        address       farmer;        // Original purchaser
        bool          claimed;       // True once payout has been processed
        bool          expired;       // True once season ended without full payout
    }

    // ─── Constants (USDC has 6 decimals) ─────────────────────────────────────

    uint256 public constant BASIC_MAX_PAYOUT    = 1_000e6;
    uint256 public constant STANDARD_MAX_PAYOUT = 2_500e6;
    uint256 public constant PREMIUM_MAX_PAYOUT  = 5_000e6;

    /// @notice Premium as basis points of max payout (e.g. 500 = 5%)
    uint256 public basicPremiumBps    = 500;   // 5%
    uint256 public standardPremiumBps = 450;   // 4.5%
    uint256 public premiumPremiumBps  = 400;   // 4%

    uint32 public constant MIN_SEASON_DURATION = 60 days;
    uint32 public constant MAX_SEASON_DURATION = 180 days;

    // ─── State ────────────────────────────────────────────────────────────────

    IERC20   public immutable usdc;
    RiskPool public immutable riskPool;

    uint256 private _nextTokenId;
    mapping(uint256 => Policy) public policies;

    // ─── Events ───────────────────────────────────────────────────────────────

    event PolicyPurchased(
        uint256 indexed tokenId,
        address indexed farmer,
        bytes32 geohash,
        CoverageTier tier,
        uint256 premium,
        uint256 maxPayout,
        uint32 seasonStart,
        uint32 seasonEnd
    );
    event PolicyExpired(uint256 indexed tokenId);

    // ─── Errors ───────────────────────────────────────────────────────────────

    error InvalidSeasonDuration();
    error SeasonAlreadyStarted();
    error PolicyAlreadySettled(uint256 tokenId);
    error PolicyNotExpired(uint256 tokenId);
    error CallerNotPayoutEngine();

    // ─── Auth ─────────────────────────────────────────────────────────────────

    address public payoutEngine;

    modifier onlyPayoutEngine() {
        if (msg.sender != payoutEngine) revert CallerNotPayoutEngine();
        _;
    }

    // ─── Constructor ──────────────────────────────────────────────────────────

    constructor(IERC20 _usdc, RiskPool _riskPool)
        ERC721("AgroShield Policy", "AGRO")
        Ownable(msg.sender)
    {
        usdc = _usdc;
        riskPool = _riskPool;
    }

    function setPayoutEngine(address _payoutEngine) external onlyOwner {
        payoutEngine = _payoutEngine;
    }

    // ─── Core: buy a policy ───────────────────────────────────────────────────

    /**
     * @notice Purchase a crop insurance policy.
     * @param geohash     6-char geohash of your farm region (e.g. "s1e2g3" → bytes32)
     * @param seasonStart Unix timestamp when coverage begins
     * @param seasonEnd   Unix timestamp when coverage ends
     * @param tier        Coverage tier (BASIC / STANDARD / PREMIUM)
     */
    function buyPolicy(
        bytes32 geohash,
        uint32 seasonStart,
        uint32 seasonEnd,
        CoverageTier tier
    ) external nonReentrant whenNotPaused returns (uint256 tokenId) {
        // Validate season window
        uint32 duration = seasonEnd - seasonStart;
        if (duration < MIN_SEASON_DURATION || duration > MAX_SEASON_DURATION)
            revert InvalidSeasonDuration();
        if (seasonStart < block.timestamp)
            revert SeasonAlreadyStarted();

        uint256 maxPayout = _maxPayoutForTier(tier);
        uint256 premium   = _premiumForTier(tier);

        // Pull premium from farmer → RiskPool
        usdc.transferFrom(msg.sender, address(riskPool), premium);

        // Reserve max payout capital in pool
        riskPool.reserve(maxPayout);

        // Mint NFT
        tokenId = _nextTokenId++;
        _safeMint(msg.sender, tokenId);

        policies[tokenId] = Policy({
            geohash:    geohash,
            seasonStart: seasonStart,
            seasonEnd:  seasonEnd,
            tier:       tier,
            maxPayout:  maxPayout,
            premium:    premium,
            farmer:     msg.sender,
            claimed:    false,
            expired:    false
        });

        emit PolicyPurchased(tokenId, msg.sender, geohash, tier, premium, maxPayout, seasonStart, seasonEnd);
    }

    // ─── Called by PayoutEngine ───────────────────────────────────────────────

    /**
     * @notice Mark policy as claimed (called by PayoutEngine after payout).
     */
    function markClaimed(uint256 tokenId) external onlyPayoutEngine {
        Policy storage p = policies[tokenId];
        if (p.claimed || p.expired) revert PolicyAlreadySettled(tokenId);
        p.claimed = true;
    }

    /**
     * @notice Expire a policy after season end with no trigger.
     *         Releases reserved capital back to free pool.
     */
    function expirePolicy(uint256 tokenId) external {
        Policy storage p = policies[tokenId];
        if (p.claimed || p.expired) revert PolicyAlreadySettled(tokenId);
        if (block.timestamp < p.seasonEnd) revert PolicyNotExpired(tokenId);

        p.expired = true;
        riskPool.release(p.maxPayout);

        emit PolicyExpired(tokenId);
    }

    // ─── Views ────────────────────────────────────────────────────────────────

    function getPolicy(uint256 tokenId) external view returns (Policy memory) {
        return policies[tokenId];
    }

    function totalPolicies() external view returns (uint256) {
        return _nextTokenId;
    }

    // ─── Premium / payout helpers ─────────────────────────────────────────────

    function _maxPayoutForTier(CoverageTier tier) internal pure returns (uint256) {
        if (tier == CoverageTier.BASIC)    return BASIC_MAX_PAYOUT;
        if (tier == CoverageTier.STANDARD) return STANDARD_MAX_PAYOUT;
        return PREMIUM_MAX_PAYOUT;
    }

    function _premiumForTier(CoverageTier tier) internal view returns (uint256) {
        uint256 bps;
        if (tier == CoverageTier.BASIC)    bps = basicPremiumBps;
        else if (tier == CoverageTier.STANDARD) bps = standardPremiumBps;
        else bps = premiumPremiumBps;
        return (_maxPayoutForTier(tier) * bps) / 10_000;
    }

    function quotePremium(CoverageTier tier) external view returns (uint256) {
        return _premiumForTier(tier);
    }

    // ─── Admin ────────────────────────────────────────────────────────────────

    function setPremiumBps(uint256 basic, uint256 standard, uint256 prem) external onlyOwner {
        basicPremiumBps    = basic;
        standardPremiumBps = standard;
        premiumPremiumBps  = prem;
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }
}
