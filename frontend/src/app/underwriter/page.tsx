"use client";

import { useAccount } from "wagmi";
import { UnderwriterPanel } from "@/components/UnderwriterPanel";
import { usePoolStats, useUnderwriterPosition } from "@/lib/hooks";
import { formatUsdc } from "@/lib/format";
import { PageHeader, StatCard, StatGrid, DataRow, STAT_ACCENTS } from "@/components/ui";

export default function UnderwriterPage() {
  const { isConnected } = useAccount();
  const pool = usePoolStats();
  const position = useUnderwriterPosition();

  const poolSharePct =
    position.shares !== undefined && pool.totalShares && pool.totalShares > 0n
      ? Number((position.shares * 10_000n) / pool.totalShares) / 100
      : 0;

  const dash = "—";

  return (
    <div>
      <PageHeader
        title="Underwriter"
        desc="Deposit USDC into the risk pool vault, earn premiums, and track your position."
      />

      <div className="mb-6">
        <StatGrid>
          <StatCard
            label="Total capital"
            value={formatUsdc(pool.totalAssets, { symbol: false })}
            sub="USDC in vault"
            accent={STAT_ACCENTS[0]}
          />
          <StatCard
            label="Reserved"
            value={formatUsdc(pool.totalReserved, { symbol: false })}
            sub="Backing active policies"
            accent={STAT_ACCENTS[1]}
          />
          <StatCard
            label="Free capital"
            value={formatUsdc(pool.freeCapital, { symbol: false })}
            sub="Available to underwrite"
            accent={STAT_ACCENTS[2]}
          />
          <StatCard
            label="Utilization"
            value={`${pool.utilization.toFixed(1)}%`}
            sub="Reserved / total"
            accent={STAT_ACCENTS[3]}
          />
        </StatGrid>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <UnderwriterPanel />

        <div className="card p-[26px]">
          <h2 className="mb-4 text-[15px] font-semibold">Your position</h2>
          <div className="flex flex-col">
            <DataRow
              label="Vault shares"
              value={
                isConnected && position.shares !== undefined
                  ? `${formatUsdc(position.shares, { symbol: false })} asUSDC`
                  : dash
              }
            />
            <DataRow
              label="Underlying value"
              value={isConnected ? formatUsdc(position.underlyingValue) : dash}
            />
            <DataRow
              label="Premiums earned"
              value={isConnected ? `+${formatUsdc(position.earned)}` : dash}
              valueClass="text-ok"
            />
            <DataRow
              label="Share of pool"
              value={isConnected ? `${poolSharePct.toFixed(2)}%` : dash}
              last
            />
          </div>

          <p className="mt-6 text-[13px] leading-[1.55] text-ink-muted">
            Every policy premium is transferred straight into this vault, raising the value of each
            share. When policies expire without a drought, their reserved capital is released back to
            free capital. Payouts draw the pool down when droughts are confirmed.
          </p>
        </div>
      </div>
    </div>
  );
}
