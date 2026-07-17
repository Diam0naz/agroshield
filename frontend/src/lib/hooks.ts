"use client";

import { useReadContract, useReadContracts, useAccount } from "wagmi";
import { contracts } from "./contracts";
import { RiskPoolAbi, ERC20Abi, PolicyManagerAbi } from "./abis";
import { CoverageTier } from "./format";

const riskPool = { address: contracts.riskPool, abi: RiskPoolAbi } as const;
const policyManager = { address: contracts.policyManager, abi: PolicyManagerAbi } as const;

/** Aggregate RiskPool vault metrics. */
export function usePoolStats() {
  const { data, refetch, isLoading } = useReadContracts({
    contracts: [
      { ...riskPool, functionName: "totalAssets" },
      { ...riskPool, functionName: "totalReserved" },
      { ...riskPool, functionName: "freeCapital" },
      { ...riskPool, functionName: "totalSupply" },
    ],
    query: { refetchInterval: 15_000 },
  });

  const totalAssets = data?.[0]?.result as bigint | undefined;
  const totalReserved = data?.[1]?.result as bigint | undefined;
  const freeCapital = data?.[2]?.result as bigint | undefined;
  const totalShares = data?.[3]?.result as bigint | undefined;

  const utilization =
    totalAssets && totalAssets > 0n && totalReserved !== undefined
      ? Number((totalReserved * 10_000n) / totalAssets) / 100
      : 0;

  return { totalAssets, totalReserved, freeCapital, totalShares, utilization, refetch, isLoading };
}

/** USDC balance + allowance for the connected user against a given spender. */
export function useUsdc(spender?: `0x${string}`) {
  const { address } = useAccount();
  const { data, refetch } = useReadContracts({
    query: { enabled: !!address, refetchInterval: 15_000 },
    contracts: [
      { address: contracts.usdc, abi: ERC20Abi, functionName: "balanceOf", args: [address!] },
      {
        address: contracts.usdc,
        abi: ERC20Abi,
        functionName: "allowance",
        args: [address!, spender ?? contracts.policyManager],
      },
    ],
  });
  return {
    balance: data?.[0]?.result as bigint | undefined,
    allowance: data?.[1]?.result as bigint | undefined,
    refetch,
  };
}

/** Premium quotes for all three tiers. */
export function usePremiumQuotes() {
  const { data } = useReadContracts({
    contracts: [CoverageTier.BASIC, CoverageTier.STANDARD, CoverageTier.PREMIUM].map((tier) => ({
      ...policyManager,
      functionName: "quotePremium" as const,
      args: [tier] as const,
    })),
    query: { refetchInterval: 30_000 },
  });
  return {
    [CoverageTier.BASIC]: data?.[0]?.result as bigint | undefined,
    [CoverageTier.STANDARD]: data?.[1]?.result as bigint | undefined,
    [CoverageTier.PREMIUM]: data?.[2]?.result as bigint | undefined,
  };
}

/** Total policies issued (used to enumerate NFTs). */
export function useTotalPolicies() {
  return useReadContract({ ...policyManager, functionName: "totalPolicies" });
}

/** Underwriter's vault position (shares, full underlying value, and withdrawable amount). */
export function useUnderwriterPosition() {
  const { address } = useAccount();
  const { data, refetch } = useReadContracts({
    query: { enabled: !!address, refetchInterval: 15_000 },
    contracts: [
      { ...riskPool, functionName: "balanceOf", args: [address!] },
      { ...riskPool, functionName: "maxWithdraw", args: [address!] },
      { ...riskPool, functionName: "maxRedeem", args: [address!] },
    ],
  });

  const shares = data?.[0]?.result as bigint | undefined;

  // Full value of the position, ignoring the free-capital withdrawal cap.
  const { data: underlying } = useReadContract({
    ...riskPool,
    functionName: "convertToAssets",
    args: [shares ?? 0n],
    query: { enabled: shares !== undefined, refetchInterval: 15_000 },
  });

  const underlyingValue = underlying as bigint | undefined;

  // Shares are minted 1:1 with USDC (same decimals, no offset), so value above the
  // share count is accrued premium income.
  const earned =
    underlyingValue !== undefined && shares !== undefined && underlyingValue > shares
      ? underlyingValue - shares
      : 0n;

  return {
    shares,
    maxWithdraw: data?.[1]?.result as bigint | undefined,
    maxRedeem: data?.[2]?.result as bigint | undefined,
    underlyingValue,
    earned,
    refetch,
  };
}
