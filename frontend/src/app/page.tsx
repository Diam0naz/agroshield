"use client";

import Link from "next/link";
import { usePoolStats } from "@/lib/hooks";
import { formatUsdc, BANDS, mm100ToMm } from "@/lib/format";
import { StatCard, StatGrid, STAT_ACCENTS } from "@/components/ui";

const STEPS = [
  {
    n: "1",
    t: "Buy a policy",
    d: "Choose a coverage tier and your farm's geohash + growing season. Pay a premium; an ERC-721 policy is minted to your wallet.",
  },
  {
    n: "2",
    t: "Season plays out",
    d: "A trusted rainfall oracle records cumulative rainfall for your region once the season ends and finalizes the report.",
  },
  {
    n: "3",
    t: "Automatic payout",
    d: "Anyone can settle your policy. If rainfall fell into a drought band, USDC is paid to you pro-rata to severity.",
  },
];

export default function OverviewPage() {
  const pool = usePoolStats();

  return (
    <div className="flex flex-col gap-11">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-hero border border-white/[0.08] bg-[linear-gradient(135deg,oklch(0.28_0.07_300_/_0.5),oklch(0.24_0.06_255_/_0.4))] p-8 sm:p-12">
        <span className="pill bg-ok/15 px-3.5 py-1.5 text-xs tracking-[0.02em] text-ok">
          SEPOLIA TESTNET · PARAMETRIC INSURANCE
        </span>
        <h1 className="mt-5 max-w-[640px] font-display text-[32px] font-bold leading-[1.12] tracking-[-0.01em] sm:text-hero">
          Drought insurance that pays out automatically.
        </h1>
        <p className="mt-4 max-w-[600px] text-base leading-[1.6] text-ink-soft">
          Farmers buy a policy as an NFT. When a rainfall oracle confirms drought after the growing
          season, payouts settle on-chain — no claims adjuster, no paperwork. Underwriters supply
          capital to the risk pool and earn premiums.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/farmer" className="btn-primary">
            I&apos;m a farmer — get covered
          </Link>
          <Link href="/underwriter" className="btn-ghost">
            Provide capital &amp; earn
          </Link>
        </div>
      </section>

      {/* Live pool metrics */}
      <section>
        <h2 className="h-section mb-4">Risk pool — live</h2>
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
      </section>

      {/* How it works */}
      <section>
        <h2 className="h-section mb-4">How it works</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="card p-[22px]">
              <div className="grid h-8 w-8 place-items-center rounded-[9px] bg-accent/[0.18] text-sm font-bold text-accent">
                {s.n}
              </div>
              <h3 className="mb-1.5 mt-3.5 text-[15px] font-semibold">{s.t}</h3>
              <p className="text-[13.5px] leading-[1.55] text-ink-muted">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Payout bands */}
      <section className="card p-7">
        <h2 className="h-section">Payout bands</h2>
        <p className="mt-1.5 max-w-[560px] text-[13.5px] text-ink-muted">
          Payout is a fixed percentage of your tier&apos;s max payout, based on cumulative seasonal
          rainfall — calibrated for Northern Nigeria maize.
        </p>

        <div className="mt-5 flex flex-col">
          <div className="grid grid-cols-[1.4fr_1fr_0.6fr] border-b border-white/[0.07] pb-2.5 text-[11px] uppercase tracking-[0.05em] text-ink-ghost">
            <div>Band</div>
            <div>Rainfall</div>
            <div className="text-right">Payout</div>
          </div>
          {BANDS.map((b) => (
            <div
              key={b.label}
              className="grid grid-cols-[1.4fr_1fr_0.6fr] items-center border-b border-white/[0.05] py-3.5 text-sm"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="inline-block h-[9px] w-[9px] shrink-0 rounded-full"
                  style={{ background: b.color }}
                />
                {b.label}
              </div>
              <div className="text-ink-muted">
                {b.ltMm100 === Infinity ? "≥ 350 mm" : `< ${mm100ToMm(b.ltMm100)} mm`}
              </div>
              <div className="text-right font-bold">{b.pct}%</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
