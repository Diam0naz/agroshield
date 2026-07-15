import type { Address } from "viem";

function env(name: string, fallback = ""): string {
  const v = process.env[name];
  return v && v.length > 0 ? v : fallback;
}

export const CHAIN_ID = Number(env("NEXT_PUBLIC_CHAIN_ID", "11155111"));

export const contracts = {
  usdc: env("NEXT_PUBLIC_USDC_ADDRESS") as Address,
  riskPool: env("NEXT_PUBLIC_RISK_POOL_ADDRESS") as Address,
  oracle: env("NEXT_PUBLIC_ORACLE_ADDRESS") as Address,
  policyManager: env("NEXT_PUBLIC_POLICY_MANAGER_ADDRESS") as Address,
  payoutEngine: env("NEXT_PUBLIC_PAYOUT_ENGINE_ADDRESS") as Address,
} as const;

export const EXPLORER = "https://sepolia.etherscan.io";
