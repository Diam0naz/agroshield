"use client";

import { useState } from "react";
import { useReadContract } from "wagmi";
import { contracts } from "@/lib/contracts";
import { TrustedReporterOracleAbi, PayoutEngineAbi } from "@/lib/abis";
import type { Policy } from "@/lib/usePolicies";
import {
  tierName,
  formatUsdc,
  fmtDate,
  bytes32ToGeohash,
  policyStatus,
  mmToMm100,
  mm100ToMm,
  bandForRainfall,
  shortAddr,
} from "@/lib/format";
import { useTx, txErrorMessage } from "@/lib/useTx";
import { TxButton } from "./TxButton";
import { StatusPill } from "./ui";

/**
 * Admin/reporter control for a single policy: post rainfall, finalize, settle.
 * The oracle keys reports by (geohash, seasonStart) — pre-filled from the policy.
 */
export function AdminPolicyRow({
  policy,
  canReport,
  onChange,
}: {
  policy: Policy;
  canReport: boolean;
  onChange: () => void;
}) {
  const status = policyStatus(policy);
  const settled = policy.claimed || policy.expired;

  const { data: finalized, refetch: refetchFinal } = useReadContract({
    address: contracts.oracle,
    abi: TrustedReporterOracleAbi,
    functionName: "isFinalized",
    args: [policy.geohash, policy.seasonStart],
    query: { refetchInterval: 15_000 },
  });

  const { data: report, refetch: refetchReport } = useReadContract({
    address: contracts.oracle,
    abi: TrustedReporterOracleAbi,
    functionName: "getReport",
    args: [policy.geohash, policy.seasonStart],
    query: { refetchInterval: 15_000 },
  });

  const reportedAt = report ? Number((report as { reportedAt: number }).reportedAt) : 0;
  const hasReport = reportedAt > 0;
  const rainfallMm100 = report ? Number((report as { rainfallMm100: bigint }).rainfallMm100) : undefined;
  const band = rainfallMm100 !== undefined && hasReport ? bandForRainfall(rainfallMm100) : undefined;

  const [rain, setRain] = useState("175");

  const refetchAll = () => {
    refetchFinal();
    refetchReport();
    onChange();
  };

  const post = useTx(refetchAll);
  const finalize = useTx(refetchAll);
  const settle = useTx(refetchAll);

  const seasonOver = Math.floor(Date.now() / 1000) >= policy.seasonEnd;

  function handlePost() {
    post.write({
      address: contracts.oracle,
      abi: TrustedReporterOracleAbi,
      functionName: "postReport",
      args: [policy.geohash, policy.seasonStart, policy.seasonEnd, mmToMm100(rain)],
    });
  }
  function handleFinalize() {
    finalize.write({
      address: contracts.oracle,
      abi: TrustedReporterOracleAbi,
      functionName: "finalizeReport",
      args: [policy.geohash, policy.seasonStart],
    });
  }
  function handleSettle() {
    settle.write({
      address: contracts.payoutEngine,
      abi: PayoutEngineAbi,
      functionName: "settlePolicy",
      args: [policy.tokenId],
    });
  }

  const anyError = post.error || finalize.error || settle.error;

  return (
    <div className="card space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-semibold">Policy #{policy.tokenId.toString()}</span>
            <StatusPill status={status} />
          </div>
          <div className="mt-0.5 text-xs text-white/40">
            {tierName(policy.tier)} · {bytes32ToGeohash(policy.geohash)} · owner {shortAddr(policy.owner)}
          </div>
          <div className="mt-0.5 text-xs text-white/40">
            {fmtDate(policy.seasonStart)} → {fmtDate(policy.seasonEnd)} · max {formatUsdc(policy.maxPayout)}
          </div>
        </div>
        <div className="text-right text-xs">
          <div className="text-white/40">Oracle report</div>
          <div className="font-medium">
            {finalized ? (
              <span className="text-leaf-400">Finalized · {mm100ToMm(rainfallMm100 ?? 0)} mm</span>
            ) : hasReport ? (
              <span className="text-amber-400">Posted · {mm100ToMm(rainfallMm100 ?? 0)} mm</span>
            ) : (
              <span className="text-white/40">None</span>
            )}
          </div>
        </div>
      </div>

      {settled ? (
        <div className="rounded-lg border border-white/10 bg-white/5 p-2.5 text-sm text-white/50">
          {policy.claimed ? "✓ Settled with payout." : "Settled — no payout (sufficient rainfall)."}
        </div>
      ) : !seasonOver ? (
        <div className="rounded-lg border border-white/10 bg-black/20 p-2.5 text-sm text-white/40">
          Season still active — reports can be posted once it ends.
        </div>
      ) : (
        <div className="space-y-3">
          {/* Post rainfall */}
          {canReport && !finalized ? (
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="label">Cumulative rainfall (mm)</label>
                <input
                  className="input"
                  inputMode="decimal"
                  value={rain}
                  onChange={(e) => setRain(e.target.value.replace(/[^0-9.]/g, ""))}
                  placeholder="e.g. 175"
                />
              </div>
              <div className="w-40">
                <TxButton status={post.status} onClick={handlePost} variant="ghost">
                  {hasReport ? "Update" : "Post report"}
                </TxButton>
              </div>
            </div>
          ) : null}

          {band ? (
            <div className="text-xs text-white/50">
              → Would trigger{" "}
              <span className="font-semibold" style={{ color: band.color }}>
                {band.label} · {band.pct}% payout
              </span>{" "}
              ({formatUsdc((policy.maxPayout * BigInt(band.pct)) / 100n)})
            </div>
          ) : null}

          {/* Finalize + Settle */}
          <div className="grid grid-cols-2 gap-2">
            {canReport ? (
              <TxButton
                status={finalize.status}
                onClick={handleFinalize}
                variant="ghost"
                disabled={!hasReport || !!finalized}
              >
                {finalized ? "Finalized ✓" : "Finalize"}
              </TxButton>
            ) : (
              <div />
            )}
            <TxButton status={settle.status} onClick={handleSettle} disabled={!finalized}>
              Settle payout
            </TxButton>
          </div>

          {!canReport ? (
            <p className="text-[11px] text-white/30">
              You are not a whitelisted reporter — you can still settle finalized policies.
            </p>
          ) : null}
        </div>
      )}

      {anyError ? <div className="text-sm text-red-400">{txErrorMessage(anyError)}</div> : null}
    </div>
  );
}
