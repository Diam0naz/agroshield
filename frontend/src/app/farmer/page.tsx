"use client";

import { useAccount } from "wagmi";
import { BuyPolicy } from "@/components/BuyPolicy";
import { PolicyCard } from "@/components/PolicyCard";
import { useMyPolicies } from "@/lib/usePolicies";
import { SectionTitle, Empty } from "@/components/ui";

export default function FarmerPage() {
  const { address, isConnected } = useAccount();
  const { policies, isLoading, refetch } = useMyPolicies(address);

  return (
    <div className="space-y-10">
      <SectionTitle
        title="Farmer"
        desc="Insure your crop against drought. Buy a policy before your growing season starts, then settle it after the season ends to receive any payout."
      />

      <BuyPolicy onBought={refetch} />

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">My policies</h2>
          <button className="btn-ghost" onClick={refetch}>
            ↻ Refresh
          </button>
        </div>

        {!isConnected ? (
          <Empty>Connect your wallet to see your policies.</Empty>
        ) : isLoading ? (
          <Empty>Loading your policies…</Empty>
        ) : policies.length === 0 ? (
          <Empty>No policies yet — buy your first one above.</Empty>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {policies
              .slice()
              .sort((a, b) => Number(b.tokenId - a.tokenId))
              .map((p) => (
                <PolicyCard key={p.tokenId.toString()} policy={p} onSettled={refetch} />
              ))}
          </div>
        )}
      </section>
    </div>
  );
}
