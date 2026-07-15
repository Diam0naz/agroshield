"use client";

import { useMemo, useState } from "react";
import { useAccount } from "wagmi";
import { contracts } from "@/lib/contracts";
import { ERC20Abi, PolicyManagerAbi } from "@/lib/abis";
import { usePremiumQuotes, useUsdc, usePoolStats } from "@/lib/hooks";
import {
  TIERS,
  CoverageTier,
  formatUsdc,
  geohashToBytes32,
  parseUsdc,
  daysBetween,
} from "@/lib/format";
import { useTx, txErrorMessage } from "@/lib/useTx";
import { TxButton } from "./TxButton";
import { Banner, TxLink } from "./ui";

const DAY = 86_400;

function toDateInput(ts: number): string {
  return new Date(ts * 1000).toISOString().slice(0, 10);
}

export function BuyPolicy({ onBought }: { onBought: () => void }) {
  const { address, isConnected } = useAccount();
  const quotes = usePremiumQuotes();
  const usdc = useUsdc(contracts.policyManager);
  const pool = usePoolStats();

  const [tier, setTier] = useState<CoverageTier>(CoverageTier.STANDARD);
  const now = Math.floor(Date.now() / 1000);
  const [start, setStart] = useState(toDateInput(now + DAY));
  const [end, setEnd] = useState(toDateInput(now + 91 * DAY));
  const [geohash, setGeohash] = useState("s1e2g3");

  const premium = quotes[tier];
  const maxPayout = parseUsdc(TIERS[tier].maxPayout.replace(/,/g, ""));

  const seasonStart = Math.floor(new Date(start).getTime() / 1000);
  const seasonEnd = Math.floor(new Date(end).getTime() / 1000);
  const durationDays = daysBetween(seasonStart, seasonEnd);

  const approve = useTx(() => usdc.refetch());
  const buy = useTx(() => {
    onBought();
    usdc.refetch();
    pool.refetch();
  });

  const needsApproval = premium !== undefined && (usdc.allowance ?? 0n) < premium;

  const validation = useMemo(() => {
    if (!geohash.trim()) return "Enter your farm's geohash.";
    if (geohash.length > 12) return "Geohash too long (max 12 chars).";
    if (seasonStart <= now) return "Season must start in the future.";
    if (durationDays < 60) return "Season must be at least 60 days.";
    if (durationDays > 180) return "Season must be at most 180 days.";
    if (premium !== undefined && usdc.balance !== undefined && usdc.balance < premium)
      return "Insufficient USDC balance for the premium.";
    if (pool.freeCapital !== undefined && pool.freeCapital < maxPayout)
      return "Pool has insufficient free capital to back this tier right now.";
    return null;
  }, [geohash, seasonStart, durationDays, premium, usdc.balance, pool.freeCapital, maxPayout, now]);

  function handleApprove() {
    if (premium === undefined) return;
    approve.write({
      address: contracts.usdc,
      abi: ERC20Abi,
      functionName: "approve",
      args: [contracts.policyManager, premium],
    });
  }

  function handleBuy() {
    buy.write({
      address: contracts.policyManager,
      abi: PolicyManagerAbi,
      functionName: "buyPolicy",
      args: [geohashToBytes32(geohash), seasonStart, seasonEnd, tier],
    });
  }

  return (
    <div className="card space-y-5">
      <div>
        <h2 className="text-lg font-semibold">Buy a policy</h2>
        <p className="text-sm text-white/50">Pick a coverage tier, region, and growing season.</p>
      </div>

      {/* Tier selector */}
      <div className="grid gap-3 sm:grid-cols-3">
        {TIERS.map((t) => {
          const selected = t.id === tier;
          return (
            <button
              key={t.id}
              onClick={() => setTier(t.id)}
              className={`rounded-xl border p-4 text-left transition ${
                selected
                  ? "border-leaf-500 bg-leaf-500/10"
                  : "border-white/10 bg-black/20 hover:border-white/25"
              }`}
            >
              <div className="text-sm font-semibold">{t.name}</div>
              <div className="mt-1 text-2xl font-bold">${t.maxPayout}</div>
              <div className="text-xs text-white/40">max payout</div>
              <div className="mt-2 text-xs text-white/60">
                Premium: {quotes[t.id] !== undefined ? formatUsdc(quotes[t.id]) : "…"}
              </div>
            </button>
          );
        })}
      </div>

      {/* Inputs */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Farm geohash</label>
          <input
            className="input"
            value={geohash}
            onChange={(e) => setGeohash(e.target.value.trim())}
            placeholder="e.g. s1e2g3"
          />
          <p className="mt-1 text-[11px] text-white/30">6-char geohash (~1.2 km²) of your farm.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Season start</label>
            <input type="date" className="input" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div>
            <label className="label">Season end</label>
            <input type="date" className="input" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="rounded-xl border border-white/10 bg-black/20 p-4 text-sm">
        <Row label="Coverage" value={`${TIERS[tier].name} — $${TIERS[tier].maxPayout} max payout`} />
        <Row label="Premium" value={premium !== undefined ? formatUsdc(premium) : "…"} />
        <Row label="Duration" value={`${durationDays} days`} />
        <Row label="Your USDC" value={formatUsdc(usdc.balance)} />
      </div>

      {validation ? <Banner kind="info">{validation}</Banner> : null}
      {approve.error ? <Banner kind="error">{txErrorMessage(approve.error)}</Banner> : null}
      {buy.error ? <Banner kind="error">{txErrorMessage(buy.error)}</Banner> : null}

      {/* Actions */}
      {!isConnected ? (
        <Banner kind="info">Connect your wallet to buy a policy.</Banner>
      ) : needsApproval ? (
        <TxButton status={approve.status} onClick={handleApprove} disabled={!!validation}>
          Approve {premium !== undefined ? formatUsdc(premium) : ""}
        </TxButton>
      ) : (
        <TxButton status={buy.status} onClick={handleBuy} disabled={!!validation || !address}>
          Buy {TIERS[tier].name} policy
        </TxButton>
      )}

      {buy.status === "confirmed" && buy.hash ? (
        <Banner kind="success">
          Policy minted! <TxLink hash={buy.hash} />
        </Banner>
      ) : null}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between border-b border-white/5 py-1.5 last:border-0">
      <span className="text-white/50">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}
