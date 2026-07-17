import { formatUnits, parseUnits, stringToHex, hexToString } from "viem";

// ─── USDC (6 decimals) ──────────────────────────────────────────────────────

export const USDC_DECIMALS = 6;

export function formatUsdc(amount: bigint | undefined, opts?: { symbol?: boolean }): string {
  if (amount === undefined) return "—";
  const n = Number(formatUnits(amount, USDC_DECIMALS));
  const s = n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return opts?.symbol === false ? s : `${s} USDC`;
}

export function parseUsdc(value: string): bigint {
  return parseUnits(value || "0", USDC_DECIMALS);
}

// ─── Coverage tiers ─────────────────────────────────────────────────────────

export enum CoverageTier {
  BASIC = 0,
  STANDARD = 1,
  PREMIUM = 2,
}

export const TIERS = [
  { id: CoverageTier.BASIC, name: "Basic", maxPayout: "1,000", defaultBps: 500 },
  { id: CoverageTier.STANDARD, name: "Standard", maxPayout: "2,500", defaultBps: 450 },
  { id: CoverageTier.PREMIUM, name: "Premium", maxPayout: "5,000", defaultBps: 400 },
] as const;

export function tierName(tier: number): string {
  return TIERS[tier]?.name ?? "Unknown";
}

// ─── Rainfall (mm * 100 fixed point) ────────────────────────────────────────

export function mmToMm100(mm: string | number): bigint {
  const n = typeof mm === "string" ? Number(mm) : mm;
  return BigInt(Math.round(n * 100));
}

export function mm100ToMm(mm100: bigint | number): string {
  const n = typeof mm100 === "bigint" ? Number(mm100) : mm100;
  return (n / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
}

// Payout bands (mm*100). Mirrors PayoutEngine defaults.
// Colors follow the severity gradient token (high risk → safe).
export const BANDS = [
  { label: "Catastrophic drought", short: "Catastrophic", pct: 100, ltMm100: 12_500, color: "oklch(0.60 0.20 322)" },
  { label: "Severe drought", short: "Severe", pct: 75, ltMm100: 20_000, color: "oklch(0.62 0.19 298)" },
  { label: "Moderate drought", short: "Moderate", pct: 50, ltMm100: 27_500, color: "oklch(0.63 0.18 272)" },
  { label: "Mild deficit", short: "Mild", pct: 25, ltMm100: 35_000, color: "oklch(0.68 0.14 238)" },
  { label: "No trigger", short: "No trigger", pct: 0, ltMm100: Infinity, color: "oklch(0.72 0.17 145)" },
] as const;

export function bandForRainfall(mm100: number): (typeof BANDS)[number] {
  for (const b of BANDS) {
    if (mm100 < b.ltMm100) return b;
  }
  return BANDS[BANDS.length - 1]!;
}

// ─── Geohash <-> bytes32 ────────────────────────────────────────────────────

export function geohashToBytes32(geohash: string): `0x${string}` {
  return stringToHex(geohash, { size: 32 });
}

export function bytes32ToGeohash(hex: string): string {
  try {
    return hexToString(hex as `0x${string}`, { size: 32 }).replace(/\0+$/, "");
  } catch {
    return hex.slice(0, 10) + "…";
  }
}

// ─── Misc ───────────────────────────────────────────────────────────────────

export function shortAddr(addr?: string): string {
  if (!addr) return "";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function fmtDate(ts: number | bigint): string {
  const n = typeof ts === "bigint" ? Number(ts) : ts;
  if (!n) return "—";
  return new Date(n * 1000).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function daysBetween(a: number, b: number): number {
  return Math.round((b - a) / 86_400);
}

export type PolicyStatus = "pending" | "active" | "matured" | "claimed" | "expired";

export function policyStatus(p: {
  seasonStart: number;
  seasonEnd: number;
  claimed: boolean;
  expired: boolean;
}): PolicyStatus {
  const now = Math.floor(Date.now() / 1000);
  if (p.claimed) return "claimed";
  if (p.expired) return "expired";
  if (now < p.seasonStart) return "pending";
  if (now < p.seasonEnd) return "active";
  return "matured";
}
