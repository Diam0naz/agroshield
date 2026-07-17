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
import { Banner, TxLink, DataRow } from "./ui";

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

  const insufficientBalance =
    premium !== undefined && usdc.balance !== undefined && usdc.balance < premium;

  // Blocking issues other than balance (balance gets its own amber banner per the design)
  const validation = useMemo(() => {
    if (!geohash.trim()) return "Enter your farm's geohash.";
    if (geohash.length > 12) return "Geohash too long (max 12 chars).";
    if (seasonStart <= now) return "Season must start in the future.";
    if (durationDays < 60) return "Season must be at least 60 days.";
    if (durationDays > 180) return "Season must be at most 180 days.";
    if (pool.freeCapital !== undefined && pool.freeCapital < maxPayout)
      return "Pool has insufficient free capital to back this tier right now.";
    return null;
  }, [geohash, seasonStart, durationDays, pool.freeCapital, maxPayout, now]);

  const blocked = !!validation || insufficientBalance;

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
    <div className="card flex flex-col gap-5 p-[26px]">
      <div>
        <h2 className="h-card">Buy a policy</h2>
        <p className="mt-1 text-[13px] text-ink-dim">Pick a coverage tier, region, and growing season.</p>
      </div>

      {/* Tier selector */}
      <div className="grid grid-cols-3 gap-2.5">
        {TIERS.map((t) => {
          const selected = t.id === tier;
          return (
            <button
              key={t.id}
              onClick={() => setTier(t.id)}
              className={`cursor-pointer rounded-xl p-3.5 text-left transition-colors ${
                selected
                  ? "border border-accent bg-accent/[0.14]"
                  : "border border-white/[0.09] bg-black/[0.18] hover:border-white/20"
              }`}
            >
              <div className="text-[13px] font-semibold">{t.name}</div>
              <div className="mt-1.5 font-display text-[22px] font-bold">${t.maxPayout}</div>
              <div className="text-[11px] text-ink-faint">max payout</div>
              <div className="mt-2 text-xs text-ink-soft">
                Premium: {quotes[t.id] !== undefined ? formatUsdc(quotes[t.id]) : "—"}
              </div>
            </button>
          );
        })}
      </div>

      {/* Inputs */}
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <label className="label">Farm geohash</label>
          <input
            className="input mt-1.5"
            value={geohash}
            onChange={(e) => setGeohash(e.target.value.trim())}
            placeholder="s1e2g3"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label">Start</label>
            <input
              type="date"
              className="input mt-1.5"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </div>
          <div>
            <label className="label">End</label>
            <input
              type="date"
              className="input mt-1.5"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="inset p-4">
        <DataRow label="Coverage" value={`${TIERS[tier].name} — $${TIERS[tier].maxPayout} max payout`} />
        <DataRow label="Premium" value={premium !== undefined ? formatUsdc(premium) : "—"} />
        <DataRow label="Duration" value={`${durationDays} days`} />
        <DataRow label="Your USDC" value={formatUsdc(usdc.balance)} last />
      </div>

      {/* State-dependent action area */}
      {validation ? <Banner kind="info">{validation}</Banner> : null}
      {approve.error ? <Banner kind="error">{txErrorMessage(approve.error)}</Banner> : null}
      {buy.error ? <Banner kind="error">{txErrorMessage(buy.error)}</Banner> : null}

      {!isConnected ? (
        <Banner kind="info">Connect your wallet to buy a policy.</Banner>
      ) : (
        <>
          {insufficientBalance ? (
            <Banner kind="warn">Insufficient USDC balance for the premium.</Banner>
          ) : null}

          {needsApproval && !insufficientBalance ? (
            <TxButton status={approve.status} onClick={handleApprove} disabled={blocked}>
              Approve {premium !== undefined ? formatUsdc(premium) : ""}
            </TxButton>
          ) : (
            <TxButton status={buy.status} onClick={handleBuy} disabled={blocked || !address}>
              Buy {TIERS[tier].name} policy
            </TxButton>
          )}
        </>
      )}

      {buy.status === "confirmed" && buy.hash ? (
        <Banner kind="success">
          Policy minted! <TxLink hash={buy.hash} />
        </Banner>
      ) : null}
    </div>
  );
}
