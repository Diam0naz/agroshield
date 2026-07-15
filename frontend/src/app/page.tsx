"use client";

import Link from "next/link";
import { usePoolStats } from "@/lib/hooks";
import { formatUsdc, BANDS, mm100ToMm } from "@/lib/format";
import { StatCard } from "@/components/ui";

export default function OverviewPage() {
  const pool = usePoolStats();

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section className="card bg-gradient-to-br from-leaf-700/30 to-rain-600/20">
        <div className="max-w-2xl">
          <span className="pill bg-leaf-500/20 text-leaf-400">Sepolia testnet · parametric insurance</span>
          <h1 className="mt-3 text-3xl font-bold sm:text-4xl">
            Drought insurance that pays out automatically.
          </h1>
          <p className="mt-3 text-white/60">
            Farmers buy a policy as an NFT. When a rainfall oracle confirms a drought after the
            growing season, payouts trigger on-chain — no claims adjuster, no paperwork.
            Underwriters supply capital to the risk pool and earn premiums.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/farmer" className="btn-primary">
              🌾 I'm a farmer — get covered
            </Link>
            <Link href="/underwriter" className="btn-ghost">
              💧 Provide capital &amp; earn
            </Link>
          </div>
        </div>
      </section>

      {/* Live pool metrics */}
      <section>
        <h2 className="mb-4 text-lg font-semibold">Risk pool — live</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total capital" value={formatUsdc(pool.totalAssets, { symbol: false })} sub="USDC in vault" />
          <StatCard label="Reserved" value={formatUsdc(pool.totalReserved, { symbol: false })} sub="Backing active policies" accent="amber" />
          <StatCard label="Free capital" value={formatUsdc(pool.freeCapital, { symbol: false })} sub="Available to underwrite" accent="rain" />
          <StatCard label="Utilization" value={`${pool.utilization.toFixed(1)}%`} sub="Reserved / total" accent="amber" />
        </div>
      </section>

      {/* How it works */}
      <section className="grid gap-4 md:grid-cols-3">
        {[
          { n: "1", t: "Buy a policy", d: "Choose a coverage tier and your farm's geohash + growing season. Pay a premium; an ERC-721 policy is minted to your wallet." },
          { n: "2", t: "Season plays out", d: "A trusted rainfall oracle records cumulative rainfall for your region once the season ends and finalizes the report." },
          { n: "3", t: "Automatic payout", d: "Anyone can settle your policy. If rainfall fell into a drought band, USDC is paid to you pro-rata to severity." },
        ].map((s) => (
          <div key={s.n} className="card">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-leaf-500/20 text-sm font-bold text-leaf-400">
              {s.n}
            </div>
            <h3 className="mt-3 font-semibold">{s.t}</h3>
            <p className="mt-1 text-sm text-white/50">{s.d}</p>
          </div>
        ))}
      </section>

      {/* Payout bands */}
      <section className="card">
        <h2 className="text-lg font-semibold">Payout bands</h2>
        <p className="mt-1 text-sm text-white/50">
          Payout is a fixed percentage of your tier's max payout, based on cumulative seasonal
          rainfall (calibrated for Northern Nigeria maize).
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-white/40">
              <tr>
                <th className="pb-2 font-medium">Band</th>
                <th className="pb-2 font-medium">Rainfall</th>
                <th className="pb-2 text-right font-medium">Payout</th>
              </tr>
            </thead>
            <tbody>
              {BANDS.map((b) => (
                <tr key={b.label} className="border-t border-white/5">
                  <td className="py-2.5">
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: b.color }} />
                    {b.label}
                  </td>
                  <td className="py-2.5 text-white/60">
                    {b.ltMm100 === Infinity ? "≥ 350 mm" : `< ${mm100ToMm(b.ltMm100)} mm`}
                  </td>
                  <td className="py-2.5 text-right font-semibold">{b.pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
