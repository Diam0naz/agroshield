"use client";

import { useMemo } from "react";
import { useReadContracts } from "wagmi";
import { contracts } from "./contracts";
import { PolicyManagerAbi } from "./abis";
import { useTotalPolicies } from "./hooks";

export type Policy = {
  tokenId: bigint;
  geohash: `0x${string}`;
  seasonStart: number;
  seasonEnd: number;
  tier: number;
  maxPayout: bigint;
  premium: bigint;
  farmer: `0x${string}`;
  claimed: boolean;
  expired: boolean;
  owner: `0x${string}`;
};

const pm = { address: contracts.policyManager, abi: PolicyManagerAbi } as const;

/**
 * Enumerate every issued policy, reading owner + struct for each.
 * Fine at demo scale; a production app would index events instead.
 */
export function useAllPolicies() {
  const { data: total, refetch: refetchTotal } = useTotalPolicies();
  const count = total ? Number(total) : 0;
  const ids = useMemo(() => Array.from({ length: count }, (_, i) => BigInt(i)), [count]);

  const { data, refetch, isLoading } = useReadContracts({
    query: { enabled: count > 0, refetchInterval: 15_000 },
    contracts: ids.flatMap((id) => [
      { ...pm, functionName: "getPolicy" as const, args: [id] as const },
      { ...pm, functionName: "ownerOf" as const, args: [id] as const },
    ]),
  });

  const policies = useMemo<Policy[]>(() => {
    if (!data) return [];
    const out: Policy[] = [];
    for (let i = 0; i < ids.length; i++) {
      const raw = data[i * 2]?.result as
        | {
            geohash: `0x${string}`;
            seasonStart: number;
            seasonEnd: number;
            tier: number;
            maxPayout: bigint;
            premium: bigint;
            farmer: `0x${string}`;
            claimed: boolean;
            expired: boolean;
          }
        | undefined;
      const owner = data[i * 2 + 1]?.result as `0x${string}` | undefined;
      if (!raw || !owner) continue;
      out.push({
        tokenId: ids[i]!,
        geohash: raw.geohash,
        seasonStart: Number(raw.seasonStart),
        seasonEnd: Number(raw.seasonEnd),
        tier: Number(raw.tier),
        maxPayout: raw.maxPayout,
        premium: raw.premium,
        farmer: raw.farmer,
        claimed: raw.claimed,
        expired: raw.expired,
        owner,
      });
    }
    return out;
  }, [data, ids]);

  const refetchAll = () => {
    refetchTotal();
    refetch();
  };

  return { policies, isLoading, refetch: refetchAll };
}

export function useMyPolicies(address?: `0x${string}`) {
  const { policies, isLoading, refetch } = useAllPolicies();
  const mine = useMemo(
    () => (address ? policies.filter((p) => p.owner.toLowerCase() === address.toLowerCase()) : []),
    [policies, address],
  );
  return { policies: mine, isLoading, refetch };
}
