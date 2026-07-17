"use client";

import { useReadContract } from "wagmi";
import { contracts } from "@/lib/contracts";
import { PayoutEngineAbi, TrustedReporterOracleAbi } from "@/lib/abis";
import type { Policy } from "@/lib/usePolicies";
import {
  tierName,
  formatUsdc,
  fmtDate,
  bytes32ToGeohash,
  policyStatus,
  mm100ToMm,
  bandForRainfall,
} from "@/lib/format";
import { useTx, txErrorMessage } from "@/lib/useTx";
import { TxButton } from "./TxButton";
import { StatusPill, TxLink, Banner } from "./ui";

export function PolicyCard({ policy, onSettled }: { policy: Policy; onSettled: () => void }) {
  const status = policyStatus(policy);
  const matured = status === "matured";

  const { data: finalized } = useReadContract({
    address: contracts.oracle,
    abi: TrustedReporterOracleAbi,
    functionName: "isFinalized",
    args: [policy.geohash, policy.seasonStart],
    query: { enabled: matured, refetchInterval: 15_000 },
  });

  const { data: report } = useReadContract({
    address: contracts.oracle,
    abi: TrustedReporterOracleAbi,
    functionName: "getReport",
    args: [policy.geohash, policy.seasonStart],
    query: { enabled: matured && !!finalized },
  });

  const rainfallMm100 =
    report && typeof report === "object"
      ? Number((report as { rainfallMm100: bigint }).rainfallMm100)
      : undefined;
  const band = rainfallMm100 !== undefined ? bandForRainfall(rainfallMm100) : undefined;
  const expectedPayout = band !== undefined ? (policy.maxPayout * BigInt(band.pct)) / 100n : undefined;

  const settle = useTx(onSettled);

  function handleSettle() {
    settle.write({
      address: contracts.payoutEngine,
      abi: PayoutEngineAbi,
      functionName: "settlePolicy",
      args: [policy.tokenId],
    });
  }

  return (
    <div className="card flex flex-col gap-3.5 p-[22px]">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[14.5px] font-semibold">Policy #{policy.tokenId.toString()}</span>
            <StatusPill status={status} />
          </div>
          <div className="mt-[3px] text-xs text-ink-faint">
            {tierName(policy.tier)} · {bytes32ToGeohash(policy.geohash)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[11px] text-ink-faint">Max payout</div>
          <div className="text-sm font-semibold">{formatUsdc(policy.maxPayout)}</div>
        </div>
      </div>

      {/* Fields */}
      <div className="grid grid-cols-2 gap-2.5 text-[13px]">
        <div>
          <div className="text-[11px] text-ink-ghost">Season</div>
          <div className="mt-0.5">
            {fmtDate(policy.seasonStart)} – {fmtDate(policy.seasonEnd)}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-ink-ghost">Premium paid</div>
          <div className="mt-0.5">{formatUsdc(policy.premium)}</div>
        </div>
      </div>

      {/* Terminal states */}
      {policy.claimed ? (
        <Banner kind="success">
          ✓ Payout claimed — drought was confirmed and USDC was transferred to you.
        </Banner>
      ) : policy.expired ? (
        <Banner kind="neutral">
          Season ended with sufficient rainfall — no payout. Coverage closed.
        </Banner>
      ) : null}

      {/* Matured: awaiting oracle, or ready to settle */}
      {matured ? (
        finalized ? (
          <>
            <div className="inset p-3">
              <div className="flex justify-between text-[12.5px]">
                <span className="text-ink-dim">Oracle rainfall</span>
                <span className="font-semibold">
                  {rainfallMm100 !== undefined ? `${mm100ToMm(rainfallMm100)} mm` : "—"}
                </span>
              </div>
              {band ? (
                <div className="mt-1.5 flex justify-between text-[12.5px]">
                  <span className="text-ink-dim">Expected payout</span>
                  <span className="font-bold" style={{ color: band.color }}>
                    {band.pct}% · {formatUsdc(expectedPayout)}
                  </span>
                </div>
              ) : null}
            </div>

            {settle.error ? <Banner kind="error">{txErrorMessage(settle.error)}</Banner> : null}

            <TxButton status={settle.status} onClick={handleSettle}>
              Settle policy
            </TxButton>

            {settle.status === "confirmed" && settle.hash ? (
              <Banner kind="success">
                Settled! <TxLink hash={settle.hash} />
              </Banner>
            ) : null}
          </>
        ) : (
          <Banner kind="warn">
            Waiting for the oracle to finalize the rainfall report for this region &amp; season. You
            can settle once it&apos;s finalized.
          </Banner>
        )
      ) : null}
    </div>
  );
}
