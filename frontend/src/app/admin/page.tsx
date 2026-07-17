"use client";

import { useAccount, useReadContract } from "wagmi";
import { contracts } from "@/lib/contracts";
import { TrustedReporterOracleAbi } from "@/lib/abis";
import { useAllPolicies } from "@/lib/usePolicies";
import { PostReportPanel } from "@/components/PostReportPanel";
import { AdminPolicyRow } from "@/components/AdminPolicyRow";
import { PageHeader, Empty } from "@/components/ui";

const ZERO = "0x0000000000000000000000000000000000000000" as const;

export default function AdminPage() {
  const { address, isConnected } = useAccount();
  const { policies, isLoading, refetch } = useAllPolicies();

  const { data: isReporter } = useReadContract({
    address: contracts.oracle,
    abi: TrustedReporterOracleAbi,
    functionName: "reporters",
    args: [address ?? ZERO],
    query: { enabled: isConnected },
  });

  const pending = policies.filter((p) => !p.claimed && !p.expired);

  return (
    <div>
      <PageHeader
        title="Oracle / Admin"
        desc="Post and finalize rainfall reports, then settle matured policies."
      />

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.2fr]">
        <PostReportPanel policies={policies} canReport={!!isReporter} onChange={refetch} />

        <div className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold">Policies pending settlement</h2>
            <button
              className="text-[13px] text-ink-muted transition-colors hover:text-ink"
              onClick={refetch}
            >
              Refresh
            </button>
          </div>

          {isLoading ? (
            <Empty>Loading policies…</Empty>
          ) : pending.length === 0 ? (
            <Empty>No policies pending settlement.</Empty>
          ) : (
            pending
              .slice()
              .sort((a, b) => Number(b.tokenId - a.tokenId))
              .map((p) => (
                <AdminPolicyRow key={p.tokenId.toString()} policy={p} onChange={refetch} />
              ))
          )}
        </div>
      </div>
    </div>
  );
}
