"use client";

import { useAccount, useReadContract } from "wagmi";
import { contracts, EXPLORER } from "@/lib/contracts";
import { TrustedReporterOracleAbi } from "@/lib/abis";
import { useAllPolicies } from "@/lib/usePolicies";
import { usePoolStats } from "@/lib/hooks";
import { formatUsdc, shortAddr } from "@/lib/format";
import { AdminPolicyRow } from "@/components/AdminPolicyRow";
import { SectionTitle, StatCard, Empty, Banner } from "@/components/ui";

export default function AdminPage() {
  const { address, isConnected } = useAccount();
  const { policies, isLoading, refetch } = useAllPolicies();
  const pool = usePoolStats();

  const { data: isReporter } = useReadContract({
    address: contracts.oracle,
    abi: TrustedReporterOracleAbi,
    functionName: "reporters",
    args: [address ?? "0x0000000000000000000000000000000000000000"],
    query: { enabled: isConnected },
  });

  const canReport = !!isReporter;

  const actionable = policies.filter((p) => !p.claimed && !p.expired);
  const settled = policies.filter((p) => p.claimed || p.expired);

  return (
    <div className="space-y-10">
      <SectionTitle
        title="Oracle / Admin"
        desc="Reporters post cumulative rainfall for each region + season, finalize it, then anyone can settle the matching policies. This mirrors the TrustedReporterOracle → PayoutEngine flow."
      />

      {/* Role + protocol status */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total policies" value={policies.length} sub="Issued to date" />
        <StatCard label="Awaiting settlement" value={actionable.length} sub="Active or matured" accent="amber" />
        <StatCard label="Pool reserved" value={formatUsdc(pool.totalReserved, { symbol: false })} sub="USDC locked" accent="amber" />
        <StatCard
          label="Your role"
          value={!isConnected ? "—" : canReport ? "Reporter" : "Viewer"}
          sub={canReport ? "Can post & finalize" : "Can settle only"}
          accent="rain"
        />
      </div>

      {isConnected && !canReport ? (
        <Banner kind="info">
          Your wallet isn&apos;t a whitelisted reporter. The oracle owner can add you via{" "}
          <code className="rounded bg-black/30 px-1">setReporter(you, true)</code> on the{" "}
          <a
            className="underline"
            href={`${EXPLORER}/address/${contracts.oracle}`}
            target="_blank"
            rel="noreferrer"
          >
            oracle contract
          </a>
          . You can still settle any finalized policy.
        </Banner>
      ) : null}

      {/* Contract directory */}
      <section className="card">
        <h2 className="mb-3 text-lg font-semibold">Deployed contracts (Sepolia)</h2>
        <div className="grid gap-2 text-sm sm:grid-cols-2">
          {[
            ["Risk Pool (ERC-4626)", contracts.riskPool],
            ["Policy Manager (ERC-721)", contracts.policyManager],
            ["Payout Engine", contracts.payoutEngine],
            ["Rainfall Oracle", contracts.oracle],
            ["USDC", contracts.usdc],
          ].map(([name, addr]) => (
            <a
              key={addr}
              href={`${EXPLORER}/address/${addr}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-lg bg-black/20 px-3 py-2 hover:bg-black/40"
            >
              <span className="text-white/60">{name}</span>
              <span className="font-mono text-xs text-leaf-400">{shortAddr(addr)} ↗</span>
            </a>
          ))}
        </div>
      </section>

      {/* Policies needing action */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Manage policies</h2>
          <button className="btn-ghost" onClick={refetch}>
            ↻ Refresh
          </button>
        </div>
        {isLoading ? (
          <Empty>Loading policies…</Empty>
        ) : actionable.length === 0 ? (
          <Empty>No open policies to manage.</Empty>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {actionable
              .slice()
              .sort((a, b) => Number(b.tokenId - a.tokenId))
              .map((p) => (
                <AdminPolicyRow
                  key={p.tokenId.toString()}
                  policy={p}
                  canReport={canReport}
                  onChange={refetch}
                />
              ))}
          </div>
        )}
      </section>

      {/* Settled history */}
      {settled.length > 0 ? (
        <section>
          <h2 className="mb-4 text-lg font-semibold">Settled history</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {settled
              .slice()
              .sort((a, b) => Number(b.tokenId - a.tokenId))
              .map((p) => (
                <AdminPolicyRow
                  key={p.tokenId.toString()}
                  policy={p}
                  canReport={canReport}
                  onChange={refetch}
                />
              ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
