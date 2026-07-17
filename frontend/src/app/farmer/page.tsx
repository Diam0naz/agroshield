"use client";

import { useAccount } from "wagmi";
import { BuyPolicy } from "@/components/BuyPolicy";
import { PolicyCard } from "@/components/PolicyCard";
import { useMyPolicies } from "@/lib/usePolicies";
import { PageHeader, Empty } from "@/components/ui";

export default function FarmerPage() {
  const { address, isConnected } = useAccount();
  const { policies, isLoading, refetch } = useMyPolicies(address);

  return (
    <div>
      <PageHeader
        title="Farmer"
        desc="Quote a policy, pay the premium, and track your coverage through settlement."
      />

      <div className="grid items-start gap-6 lg:grid-cols-[1.1fr_1fr]">
        <BuyPolicy onBought={refetch} />

        <div className="flex flex-col gap-4">
          {!isConnected ? (
            <Empty>Connect your wallet to see your policies.</Empty>
          ) : isLoading ? (
            <Empty>Loading your policies…</Empty>
          ) : policies.length === 0 ? (
            <Empty>No policies yet — buy your first one on the left.</Empty>
          ) : (
            policies
              .slice()
              .sort((a, b) => Number(b.tokenId - a.tokenId))
              .map((p) => <PolicyCard key={p.tokenId.toString()} policy={p} onSettled={refetch} />)
          )}
        </div>
      </div>
    </div>
  );
}
