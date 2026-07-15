// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title IRainfallOracle
 * @notice Interface for rainfall data feeds.
 *         Implementations can be a trusted reporter (dev/testnet) or
 *         Chainlink Functions (production upgrade path).
 *
 * @dev Rainfall is reported in mm * 100 (2 decimal fixed point).
 *      e.g. 45.75mm => 4575
 */
interface IRainfallOracle {
    struct RainfallReport {
        bytes32 geohash;       // 6-char geohash (~1.2km² precision)
        uint32  seasonStart;   // Unix timestamp: start of coverage window
        uint32  seasonEnd;     // Unix timestamp: end of coverage window
        uint256 rainfallMm100; // Cumulative rainfall in mm*100
        uint32  reportedAt;    // Timestamp when data was posted
        bool    finalized;     // Once finalized, cannot be updated
    }

    function getReport(bytes32 geohash, uint32 seasonStart) external view returns (RainfallReport memory);
    function isFinalized(bytes32 geohash, uint32 seasonStart) external view returns (bool);
}
