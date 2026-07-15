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
import { StatusPill, TxLink } from "./ui";

export function PolicyCard({ policy, onSettled }: { policy: Policy; onSettled: () => void }) {
  const status = policyStatus(policy);
  const matured = status === "matured";

  // Oracle report for this region+season (only relevant once matured)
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
    report && typeof report === "object" ? Number((report as { rainfallMm100: bigint }).rainfallMm100) : undefined;
  const band = rainfallMm100 !== undefined ? bandForRainfall(rainfallMm100) : undefined;
  const expectedPayout =
    band !== undefined ? (policy.maxPayout * BigInt(band.pct)) / 100n : undefined;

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
    <div className="card space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-semibold">Policy #{policy.tokenId.toString()}</span>
            <StatusPill status={status} />
          </div>
          <div className="mt-0.5 text-xs text-white/40">
            {tierName(policy.tier)} · {bytes32ToGeohash(policy.geohash)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-white/40">Max payout</div>
          <div className="font-semibold">{formatUsdc(policy.maxPayout)}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-y-2 text-sm">
        <Field label="Season start" value={fmtDate(policy.seasonStart)} />
        <Field label="Season end" value={fmtDate(policy.seasonEnd)} />
        <Field label="Premium paid" value={formatUsdc(policy.premium)} />
        <Field label="Region" value={bytes32ToGeohash(policy.geohash)} />
      </div>

      {/* Settled outcomes */}
      {policy.claimed ? (
        <div className="rounded-lg border border-leaf-500/30 bg-leaf-500/10 p-3 text-sm text-leaf-400">
          ✓ Payout claimed — drought was confirmed and USDC was transferred to you.
        </div>
      ) : policy.expired ? (
        <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-white/50">
          Season ended with sufficient rainfall — no payout. Coverage closed.
        </div>
      ) : null}

      {/* Matured → settle */}
      {matured ? (
        <div className="space-y-3">
          {finalized ? (
            <div className="rounded-lg border border-white/10 bg-black/20 p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-white/50">Oracle rainfall</span>
                <span className="font-medium">
                  {rainfallMm100 !== undefined ? `${mm100ToMm(rainfallMm100)} mm` : "…"}
                </span>
              </div>
              {band ? (
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-white/50">Expected payout</span>
                  <span className="font-semibold" style={{ color: band.color }}>
                    {band.pct}% · {formatUsdc(expectedPayout)}
                  </span>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-400">
              Waiting for the oracle to finalize the rainfall report for this region &amp; season.
              You can settle once it&apos;s finalized.
            </div>
          )}

          {settle.error ? (
            <div className="text-sm text-red-400">{txErrorMessage(settle.error)}</div>
          ) : null}

          <TxButton status={settle.status} onClick={handleSettle} disabled={!finalized}>
            Settle policy
          </TxButton>

          {settle.status === "confirmed" && settle.hash ? (
            <div className="text-sm text-leaf-400">
              Settled! <TxLink hash={settle.hash} />
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-white/40">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
