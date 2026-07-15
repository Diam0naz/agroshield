// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./IRainfallOracle.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title TrustedReporterOracle
 * @notice Testnet oracle: a whitelisted reporter posts cumulative rainfall data.
 *         Production upgrade: replace with Chainlink Functions adapter behind the
 *         same IRainfallOracle interface — no core protocol changes needed.
 *
 * @dev Rainfall in mm*100 fixed point. Staleness guard: reports expire after
 *      REPORT_VALIDITY_WINDOW seconds if not finalized.
 */
contract TrustedReporterOracle is IRainfallOracle, Ownable {
    uint32 public constant REPORT_VALIDITY_WINDOW = 7 days;

    mapping(bytes32 => mapping(uint32 => RainfallReport)) private _reports;
    mapping(address => bool) public reporters;

    event ReportPosted(bytes32 indexed geohash, uint32 indexed seasonStart, uint256 rainfallMm100);
    event ReportFinalized(bytes32 indexed geohash, uint32 indexed seasonStart);
    event ReporterSet(address indexed reporter, bool status);

    error NotReporter();
    error AlreadyFinalized();
    error ReportStale();
    error SeasonNotEnded();

    modifier onlyReporter() {
        if (!reporters[msg.sender]) revert NotReporter();
        _;
    }

    constructor() Ownable(msg.sender) {
        reporters[msg.sender] = true;
    }

    function setReporter(address reporter, bool status) external onlyOwner {
        reporters[reporter] = status;
        emit ReporterSet(reporter, status);
    }

    /**
     * @notice Post or update a rainfall report for a geohash + season.
     *         Can only be updated before finalization.
     * @param geohash     6-char geohash as bytes32
     * @param seasonStart Unix timestamp of season start
     * @param seasonEnd   Unix timestamp of season end
     * @param rainfallMm100 Cumulative rainfall in mm*100
     */
    function postReport(
        bytes32 geohash,
        uint32 seasonStart,
        uint32 seasonEnd,
        uint256 rainfallMm100
    ) external onlyReporter {
        RainfallReport storage r = _reports[geohash][seasonStart];
        if (r.finalized) revert AlreadyFinalized();
        if (block.timestamp < seasonEnd) revert SeasonNotEnded();

        r.geohash = geohash;
        r.seasonStart = seasonStart;
        r.seasonEnd = seasonEnd;
        r.rainfallMm100 = rainfallMm100;
        r.reportedAt = uint32(block.timestamp);
        r.finalized = false;

        emit ReportPosted(geohash, seasonStart, rainfallMm100);
    }

    /**
     * @notice Finalize a report — no further updates possible after this.
     */
    function finalizeReport(bytes32 geohash, uint32 seasonStart) external onlyReporter {
        RainfallReport storage r = _reports[geohash][seasonStart];
        if (r.finalized) revert AlreadyFinalized();
        r.finalized = true;
        emit ReportFinalized(geohash, seasonStart);
    }

    function getReport(bytes32 geohash, uint32 seasonStart)
        external view override
        returns (RainfallReport memory)
    {
        RainfallReport memory r = _reports[geohash][seasonStart];
        if (!r.finalized && r.reportedAt > 0) {
            if (block.timestamp > r.reportedAt + REPORT_VALIDITY_WINDOW) revert ReportStale();
        }
        return r;
    }

    function isFinalized(bytes32 geohash, uint32 seasonStart)
        external view override
        returns (bool)
    {
        return _reports[geohash][seasonStart].finalized;
    }
}
