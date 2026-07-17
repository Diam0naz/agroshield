"use client";

import { useReadContract } from "wagmi";
import { contracts } from "@/lib/contracts";
import { TrustedReporterOracleAbi, PayoutEngineAbi } from "@/lib/abis";
import type { Policy } from "@/lib/usePolicies";
import { bytes32ToGeohash, fmtDate, bandForRainfall, policyStatus } from "@/lib/format";
import { useTx, txErrorMessage } from "@/lib/useTx";

/**
 * One row of the settlement queue: policy identity, season, resolved payout band,
 * and a settle action that unlocks once the oracle report is finalized.
 */
export function AdminPolicyRow({ policy, onChange }: { policy: Policy; onChange: () => void }) {
  const status = policyStatus(policy);
  const seasonOver = status === "matured";

  const { data: finalized } = useReadContract({
    address: contracts.oracle,
    abi: TrustedReporterOracleAbi,
    functionName: "isFinalized",
    args: [policy.geohash, policy.seasonStart],
    query: { enabled: seasonOver, refetchInterval: 15_000 },
  });

  const { data: report } = useReadContract({
    address: contracts.oracle,
    abi: TrustedReporterOracleAbi,
    functionName: "getReport",
    args: [policy.geohash, policy.seasonStart],
    query: { enabled: seasonOver && !!finalized },
  });

  const rainfallMm100 = report
    ? Number((report as { rainfallMm100: bigint }).rainfallMm100)
    : undefined;
  const band = finalized && rainfallMm100 !== undefined ? bandForRainfall(rainfallMm100) : undefined;

  const settle = useTx(onChange);
  const busy = settle.status === "signing" || settle.status === "confirming";
  const canSettle = !!finalized && !busy;

  function handleSettle() {
    settle.write({
      address: contracts.payoutEngine,
      abi: PayoutEngineAbi,
      functionName: "settlePolicy",
      args: [policy.tokenId],
    });
  }

  // Band column: resolved band, or an amber "Pending" until the oracle finalizes.
  const bandLabel = band ? `${band.short} · ${band.pct}%` : seasonOver ? "Pending" : "Active";
  const bandColor = band ? band.color : "oklch(0.78 0.15 70)";

  return (
    <div className="card flex flex-col gap-3 rounded-[14px] p-[18px] sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <div className="text-sm font-semibold">
          Policy #{policy.tokenId.toString()} · {bytes32ToGeohash(policy.geohash)}
        </div>
        <div className="mt-[3px] text-xs text-ink-faint">
          {fmtDate(policy.seasonStart)} – {fmtDate(policy.seasonEnd)}
        </div>
        {settle.error ? (
          <div className="mt-1.5 text-xs text-band-catastrophic">{txErrorMessage(settle.error)}</div>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-4 sm:justify-end">
        <div className="text-right">
          <div className="text-xs text-ink-faint">Band</div>
          <div className="text-[13.5px] font-bold" style={{ color: bandColor }}>
            {bandLabel}
          </div>
        </div>

        <button
          onClick={handleSettle}
          disabled={!canSettle}
          className={`whitespace-nowrap rounded-[9px] border px-4 py-2.5 text-[13px] font-semibold transition-colors ${
            canSettle
              ? "cursor-pointer border-white/[0.12] bg-white/[0.07] text-ink hover:bg-white/[0.11]"
              : "cursor-not-allowed border-white/[0.08] bg-white/[0.04] text-ink-ghost"
          }`}
        >
          {busy ? "Settling…" : finalized ? "Settle" : "Awaiting oracle"}
        </button>
      </div>
    </div>
  );
}
