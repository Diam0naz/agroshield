"use client";

import { useAccount } from "wagmi";
import { UnderwriterPanel } from "@/components/UnderwriterPanel";
import { usePoolStats, useUnderwriterPosition, useUsdc } from "@/lib/hooks";
import { contracts } from "@/lib/contracts";
import { formatUsdc } from "@/lib/format";
import { SectionTitle, StatCard } from "@/components/ui";

export default function UnderwriterPage() {
  const { isConnected } = useAccount();
  const pool = usePoolStats();
  const position = useUnderwriterPosition();
  const usdc = useUsdc(contracts.riskPool);

  const poolSharePct =
    position.shares !== undefined && pool.totalShares && pool.totalShares > 0n
      ? Number((position.shares * 10_000n) / pool.totalShares) / 100
      : 0;

  return (
    <div className="space-y-10">
      <SectionTitle
        title="Underwriter"
        desc="Supply USDC to the AgroShield risk pool (an ERC-4626 vault). Your capital backs farmers' policies and earns their premiums. Withdraw any capital not currently reserved."
      />

      {/* Your position */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Your position"
          value={formatUsdc(isConnected ? position.maxRedeem : undefined, { symbol: false })}
          sub="Redeemable value (USDC)"
        />
        <StatCard
          label="Your shares"
          value={isConnected && position.shares !== undefined ? fmtShares(position.shares) : "—"}
          sub="asUSDC"
          accent="rain"
        />
        <StatCard label="Pool share" value={isConnected ? `${poolSharePct.toFixed(2)}%` : "—"} sub="Of total vault" accent="rain" />
        <StatCard label="Wallet USDC" value={formatUsdc(isConnected ? usdc.balance : undefined, { symbol: false })} sub="Available to deposit" />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        <UnderwriterPanel />

        {/* Pool health */}
        <div className="space-y-4">
          <div className="card">
            <h2 className="text-lg font-semibold">Pool health</h2>
            <div className="mt-4 space-y-3">
              <Bar label="Reserved" value={pool.totalReserved} total={pool.totalAssets} color="#d97706" />
              <Bar label="Free capital" value={pool.freeCapital} total={pool.totalAssets} color="#2e9e5b" />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <Metric label="Total capital" value={formatUsdc(pool.totalAssets)} />
              <Metric label="Utilization" value={`${pool.utilization.toFixed(1)}%`} />
              <Metric label="Reserved" value={formatUsdc(pool.totalReserved)} />
              <Metric label="Free" value={formatUsdc(pool.freeCapital)} />
            </div>
          </div>

          <div className="card text-sm text-white/50">
            <h3 className="mb-2 font-semibold text-white">How you earn</h3>
            Every policy premium is transferred straight into this vault, raising the value of each
            share. When policies expire without a drought, their reserved capital is released back to
            free capital — increasing what underwriters can withdraw. Payouts draw down the pool when
            droughts are confirmed.
          </div>
        </div>
      </div>
    </div>
  );
}

function Bar({
  label,
  value,
  total,
  color,
}: {
  label: string;
  value?: bigint;
  total?: bigint;
  color: string;
}) {
  const pct =
    value !== undefined && total !== undefined && total > 0n
      ? Number((value * 10_000n) / total) / 100
      : 0;
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className="text-white/50">{label}</span>
        <span className="text-white/70">{formatUsdc(value)}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full" style={{ width: `${Math.min(pct, 100)}%`, background: color }} />
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-black/20 p-3">
      <div className="text-xs text-white/40">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  );
}

function fmtShares(v: bigint): string {
  return Number(v / 1_000_000n).toLocaleString("en-US");
}
