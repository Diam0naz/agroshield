"use client";

import { useMemo, useState } from "react";
import { useReadContract } from "wagmi";
import { contracts } from "@/lib/contracts";
import { TrustedReporterOracleAbi } from "@/lib/abis";
import type { Policy } from "@/lib/usePolicies";
import { bytes32ToGeohash, fmtDate, mmToMm100, mm100ToMm, bandForRainfall } from "@/lib/format";
import { useTx, txErrorMessage } from "@/lib/useTx";
import { TxButton } from "./TxButton";
import { Banner, TxLink } from "./ui";

/**
 * Reporter panel: post a cumulative rainfall figure for a (geohash, seasonStart)
 * pair, then finalize it. Reports are keyed by the policy's exact seasonStart
 * timestamp, so region/season are chosen from live policies rather than typed.
 */
export function PostReportPanel({
  policies,
  canReport,
  onChange,
}: {
  policies: Policy[];
  canReport: boolean;
  onChange: () => void;
}) {
  // Only seasons that have actually ended can receive a report.
  const now = Math.floor(Date.now() / 1000);
  const candidates = useMemo(
    () => policies.filter((p) => now >= p.seasonEnd && !p.claimed && !p.expired),
    [policies, now],
  );

  const regions = useMemo(
    () => Array.from(new Set(candidates.map((p) => bytes32ToGeohash(p.geohash)))),
    [candidates],
  );

  const [region, setRegion] = useState("");
  const activeRegion = region || regions[0] || "";

  const seasons = useMemo(
    () => candidates.filter((p) => bytes32ToGeohash(p.geohash) === activeRegion),
    [candidates, activeRegion],
  );

  const [seasonStart, setSeasonStart] = useState<number | null>(null);
  const activeSeason =
    seasons.find((s) => s.seasonStart === seasonStart) ?? seasons[0] ?? undefined;

  const [rain, setRain] = useState("175");

  const { data: finalized, refetch: refetchFinal } = useReadContract({
    address: contracts.oracle,
    abi: TrustedReporterOracleAbi,
    functionName: "isFinalized",
    args: [activeSeason?.geohash ?? "0x", activeSeason?.seasonStart ?? 0],
    query: { enabled: !!activeSeason, refetchInterval: 15_000 },
  });

  const { data: report, refetch: refetchReport } = useReadContract({
    address: contracts.oracle,
    abi: TrustedReporterOracleAbi,
    functionName: "getReport",
    args: [activeSeason?.geohash ?? "0x", activeSeason?.seasonStart ?? 0],
    query: { enabled: !!activeSeason, refetchInterval: 15_000 },
  });

  const reportedAt = report ? Number((report as { reportedAt: number }).reportedAt) : 0;
  const hasReport = reportedAt > 0;
  const postedMm100 = report ? Number((report as { rainfallMm100: bigint }).rainfallMm100) : 0;

  const refetchAll = () => {
    refetchFinal();
    refetchReport();
    onChange();
  };

  const post = useTx(refetchAll);
  const finalize = useTx(refetchAll);

  const band = rain ? bandForRainfall(Number(mmToMm100(rain))) : undefined;

  function handlePost() {
    if (!activeSeason) return;
    post.write({
      address: contracts.oracle,
      abi: TrustedReporterOracleAbi,
      functionName: "postReport",
      args: [activeSeason.geohash, activeSeason.seasonStart, activeSeason.seasonEnd, mmToMm100(rain)],
    });
  }

  function handleFinalize() {
    if (!activeSeason) return;
    finalize.write({
      address: contracts.oracle,
      abi: TrustedReporterOracleAbi,
      functionName: "finalizeReport",
      args: [activeSeason.geohash, activeSeason.seasonStart],
    });
  }

  return (
    <div className="card flex flex-col gap-4 p-[26px]">
      <h2 className="text-[15px] font-semibold">Post rainfall report</h2>

      {candidates.length === 0 ? (
        <Banner kind="neutral">
          No ended seasons awaiting a report. Reports can be posted once a policy&apos;s season ends.
        </Banner>
      ) : (
        <>
          <div>
            <label className="label">Region geohash</label>
            <select
              className="input mt-1.5"
              value={activeRegion}
              onChange={(e) => {
                setRegion(e.target.value);
                setSeasonStart(null);
              }}
            >
              {regions.map((r) => (
                <option key={r} value={r} className="bg-surface">
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Season start</label>
            <select
              className="input mt-1.5"
              value={activeSeason?.seasonStart ?? ""}
              onChange={(e) => setSeasonStart(Number(e.target.value))}
            >
              {seasons.map((s) => (
                <option key={s.seasonStart} value={s.seasonStart} className="bg-surface">
                  {fmtDate(s.seasonStart)} → {fmtDate(s.seasonEnd)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Cumulative rainfall (mm)</label>
            <input
              className="input mt-1.5"
              inputMode="decimal"
              value={rain}
              onChange={(e) => setRain(e.target.value.replace(/[^0-9.]/g, ""))}
              placeholder="175.00"
              disabled={!!finalized}
            />
            {band ? (
              <p className="mt-2 text-xs text-ink-muted">
                Triggers{" "}
                <span className="font-semibold" style={{ color: band.color }}>
                  {band.label} · {band.pct}%
                </span>
              </p>
            ) : null}
          </div>

          {hasReport ? (
            <Banner kind={finalized ? "success" : "warn"}>
              {finalized
                ? `Finalized at ${mm100ToMm(postedMm100)} mm — this report can no longer be changed.`
                : `Posted at ${mm100ToMm(postedMm100)} mm — not yet finalized. Finalize to allow settlement.`}
            </Banner>
          ) : null}

          {!canReport ? (
            <Banner kind="info">
              Your wallet isn&apos;t a whitelisted reporter, so posting and finalizing are disabled.
              You can still settle finalized policies.
            </Banner>
          ) : null}

          {post.error ? <Banner kind="error">{txErrorMessage(post.error)}</Banner> : null}
          {finalize.error ? <Banner kind="error">{txErrorMessage(finalize.error)}</Banner> : null}

          <div className="flex gap-2.5">
            <TxButton
              status={post.status}
              onClick={handlePost}
              variant="ghost"
              disabled={!canReport || !!finalized || !activeSeason}
            >
              {hasReport ? "Update report" : "Post report"}
            </TxButton>
            <TxButton
              status={finalize.status}
              onClick={handleFinalize}
              variant="info"
              disabled={!canReport || !hasReport || !!finalized}
            >
              {finalized ? "Finalized" : "Finalize"}
            </TxButton>
          </div>

          {post.status === "confirmed" && post.hash ? (
            <Banner kind="success">
              Report posted! <TxLink hash={post.hash} />
            </Banner>
          ) : null}
          {finalize.status === "confirmed" && finalize.hash ? (
            <Banner kind="success">
              Report finalized! <TxLink hash={finalize.hash} />
            </Banner>
          ) : null}
        </>
      )}
    </div>
  );
}
