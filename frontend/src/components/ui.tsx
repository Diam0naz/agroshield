"use client";

import type { ReactNode } from "react";
import { EXPLORER } from "@/lib/contracts";

/** Accent colors for the stat-card left border, cycling indigo → purple → blue → green. */
export const STAT_ACCENTS = [
  "oklch(0.68 0.17 275)",
  "oklch(0.63 0.18 298)",
  "oklch(0.68 0.14 238)",
  "oklch(0.72 0.17 145)",
] as const;

export function StatCard({
  label,
  value,
  sub,
  accent = STAT_ACCENTS[0],
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  accent?: string;
}) {
  return (
    <div className="card relative overflow-hidden p-5">
      <div className="absolute bottom-0 left-0 top-0 w-[3px]" style={{ background: accent }} />
      <div className="text-[11px] uppercase tracking-[0.06em] text-ink-muted">{label}</div>
      <div className="stat-value mt-1.5">{value}</div>
      {sub ? <div className="mt-1 text-xs text-ink-faint">{sub}</div> : null}
    </div>
  );
}

/** 4-up stat grid used on Overview and Underwriter. */
export function StatGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{children}</div>;
}

export function PageHeader({ title, desc }: { title: string; desc?: string }) {
  return (
    <div className="mb-7">
      <h1 className="h-page">{title}</h1>
      {desc ? <p className="mt-1.5 max-w-[560px] text-sm text-ink-muted">{desc}</p> : null}
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-white/[0.08] text-ink-faint",
  active: "bg-info/[0.18] text-info",
  matured: "bg-warn/[0.18] text-warn",
  claimed: "bg-ok/[0.18] text-ok",
  expired: "bg-white/[0.08] text-ink-faint",
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span className={`pill ${STATUS_STYLES[status] ?? "bg-white/[0.08] text-ink-faint"}`}>
      {status[0]?.toUpperCase()}
      {status.slice(1)}
    </span>
  );
}

export function TxLink({ hash, children }: { hash: string; children?: ReactNode }) {
  return (
    <a
      className="underline decoration-dotted underline-offset-2 hover:opacity-80"
      href={`${EXPLORER}/tx/${hash}`}
      target="_blank"
      rel="noreferrer"
    >
      {children ?? "View on Etherscan ↗"}
    </a>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="card grid place-items-center px-6 py-12 text-center text-sm text-ink-faint">
      {children}
    </div>
  );
}

export function Banner({
  kind,
  children,
}: {
  kind: "info" | "warn" | "success" | "error" | "neutral";
  children: ReactNode;
}) {
  const cls = {
    info: "banner-info",
    warn: "banner-warn",
    success: "banner-ok",
    error: "banner-error",
    neutral: "banner-neutral",
  }[kind];
  return <div className={cls}>{children}</div>;
}

/** Divided key/value rows used in summary + position panels. */
export function DataRow({
  label,
  value,
  valueClass = "",
  last = false,
}: {
  label: string;
  value: ReactNode;
  valueClass?: string;
  last?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between py-1.5 text-[13.5px] ${
        last ? "" : "border-b border-white/[0.05]"
      }`}
    >
      <span className="text-ink-dim">{label}</span>
      <span className={`font-semibold ${valueClass}`}>{value}</span>
    </div>
  );
}
