// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./PolicyManager.sol";
import "./RiskPool.sol";
import "./IRainfallOracle.sol";

/**
 * @title PayoutEngine
 * @notice Evaluates rainfall reports against policies and executes tiered payouts.
 *
 * @dev  Payout bands are based on cumulative rainfall deficit for Nigerian
 *       maize growing seasons (see docs/actuarial.md for derivation).
 *       Rainfall thresholds are in mm*100 fixed point.
 *
 *       Band thresholds (configurable, defaults reflect Northern Nigeria maize):
 *       ─────────────────────────────────────────────────────────────────────
 *       Catastrophic drought  < BAND_CATASTROPHIC_MM100  → 100% payout
 *       Severe drought        < BAND_SEVERE_MM100        →  75% payout
 *       Moderate drought      < BAND_MODERATE_MM100      →  50% payout
 *       Mild deficit          < BAND_MILD_MM100          →  25% payout
 *       No trigger            >= BAND_MILD_MM100         →   0% (policy expires)
 *       ─────────────────────────────────────────────────────────────────────
 *
 *       Reference: FAO crop water requirements for maize in semi-arid West Africa.
 *       Seasonal ET₀ ≈ 450–600mm. Thresholds set at 25/40/55/70% of 500mm baseline.
 */
contract PayoutEngine is Ownable, Pausable, ReentrancyGuard {
    // ─── Payout bands (mm * 100) ──────────────────────────────────────────────

    /// Catastrophic: < 12500 (125.00mm) → 100% of max payout
    uint256 public bandCatastrophic = 12_500;
    /// Severe:       < 20000 (200.00mm) →  75%
    uint256 public bandSevere       = 20_000;
    /// Moderate:     < 27500 (275.00mm) →  50%
    uint256 public bandModerate     = 27_500;
    /// Mild:         < 35000 (350.00mm) →  25%
    uint256 public bandMild         = 35_000;

    // ─── Dependencies ─────────────────────────────────────────────────────────

    PolicyManager      public immutable policyManager;
    RiskPool           public immutable riskPool;
    IRainfallOracle    public           oracle;

    // ─── Events ───────────────────────────────────────────────────────────────

    event PayoutTriggered(
        uint256 indexed tokenId,
        address indexed farmer,
        uint256 rainfallMm100,
        uint8   payoutBandPct,
        uint256 payoutAmount
    );
    event NoTrigger(uint256 indexed tokenId, uint256 rainfallMm100);
    event OracleUpdated(address newOracle);

    // ─── Errors ───────────────────────────────────────────────────────────────

    error PolicyAlreadySettled(uint256 tokenId);
    error SeasonNotOver(uint256 tokenId);
    error OracleReportNotFinalized(bytes32 geohash, uint32 seasonStart);
    error OracleReportMismatch();

    // ─── Constructor ──────────────────────────────────────────────────────────

    constructor(
        PolicyManager   _policyManager,
        RiskPool        _riskPool,
        IRainfallOracle _oracle
    ) Ownable(msg.sender) {
        policyManager = _policyManager;
        riskPool      = _riskPool;
        oracle        = _oracle;
    }

    // ─── Core: settle a policy ────────────────────────────────────────────────

    /**
     * @notice Settle policy `tokenId` against the oracle rainfall report.
     *         Anyone can call this once the season has ended and oracle is finalized.
     *         Pull-over-push: farmer receives USDC transfer; no callbacks.
     */
    function settlePolicy(uint256 tokenId) external nonReentrant whenNotPaused {
        PolicyManager.Policy memory p = policyManager.getPolicy(tokenId);

        // Guards
        if (p.claimed || p.expired) revert PolicyAlreadySettled(tokenId);
        if (block.timestamp < p.seasonEnd) revert SeasonNotOver(tokenId);
        if (!oracle.isFinalized(p.geohash, p.seasonStart))
            revert OracleReportNotFinalized(p.geohash, p.seasonStart);

        IRainfallOracle.RainfallReport memory report = oracle.getReport(p.geohash, p.seasonStart);

        // Verify report aligns with policy season
        if (report.seasonEnd != p.seasonEnd) revert OracleReportMismatch();

        uint256 rainfall = report.rainfallMm100;
        (uint8 pct, uint256 payoutAmt) = _computePayout(rainfall, p.maxPayout);

        if (payoutAmt > 0) {
            policyManager.markClaimed(tokenId);
            riskPool.payout(p.farmer, payoutAmt);

            // Release any unreserved portion back to free capital
            uint256 unreserved = p.maxPayout - payoutAmt;
            if (unreserved > 0) riskPool.release(unreserved);

            emit PayoutTriggered(tokenId, p.farmer, rainfall, pct, payoutAmt);
        } else {
            // No trigger — expire policy, release full reservation
            policyManager.expirePolicy(tokenId);
            emit NoTrigger(tokenId, rainfall);
        }
    }

    // ─── Payout calculation ───────────────────────────────────────────────────

    /**
     * @notice Compute payout percentage and amount based on rainfall bands.
     * @param rainfallMm100 Cumulative seasonal rainfall in mm*100
     * @param maxPayout     Policy's maximum payout in USDC (6 dec)
     * @return pct          Payout percentage (0, 25, 50, 75, or 100)
     * @return amount       USDC payout amount
     */
    function _computePayout(uint256 rainfallMm100, uint256 maxPayout)
        internal view
        returns (uint8 pct, uint256 amount)
    {
        if (rainfallMm100 < bandCatastrophic) {
            pct = 100;
        } else if (rainfallMm100 < bandSevere) {
            pct = 75;
        } else if (rainfallMm100 < bandModerate) {
            pct = 50;
        } else if (rainfallMm100 < bandMild) {
            pct = 25;
        } else {
            pct = 0;
        }
        amount = (maxPayout * pct) / 100;
    }

    /// @notice Preview payout for a given rainfall level (off-chain quoting)
    function previewPayout(uint256 rainfallMm100, uint256 maxPayout)
        external view
        returns (uint8 pct, uint256 amount)
    {
        return _computePayout(rainfallMm100, maxPayout);
    }

    // ─── Admin ────────────────────────────────────────────────────────────────

    function setOracle(IRainfallOracle _oracle) external onlyOwner {
        oracle = _oracle;
        emit OracleUpdated(address(_oracle));
    }

    function setBands(
        uint256 catastrophic,
        uint256 severe,
        uint256 moderate,
        uint256 mild
    ) external onlyOwner {
        require(catastrophic < severe && severe < moderate && moderate < mild, "Bands must be ordered");
        bandCatastrophic = catastrophic;
        bandSevere       = severe;
        bandModerate     = moderate;
        bandMild         = mild;
    }

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }
}
