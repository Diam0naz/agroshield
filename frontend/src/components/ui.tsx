"use client";

import type { ReactNode } from "react";
import { EXPLORER } from "@/lib/contracts";

export function StatCard({
  label,
  value,
  sub,
  accent = "leaf",
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  accent?: "leaf" | "rain" | "amber";
}) {
  const ring = {
    leaf: "before:bg-leaf-500",
    rain: "before:bg-rain-500",
    amber: "before:bg-amber-500",
  }[accent];
  return (
    <div
      className={`card relative overflow-hidden before:absolute before:left-0 before:top-0 before:h-full before:w-1 ${ring}`}
    >
      <div className="text-xs uppercase tracking-wide text-white/50">{label}</div>
      <div className="stat mt-1">{value}</div>
      {sub ? <div className="mt-1 text-xs text-white/40">{sub}</div> : null}
    </div>
  );
}

export function SectionTitle({ title, desc }: { title: string; desc?: string }) {
  return (
    <div className="mb-5">
      <h1 className="text-2xl font-bold">{title}</h1>
      {desc ? <p className="mt-1 max-w-2xl text-sm text-white/50">{desc}</p> : null}
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-white/10 text-white/70",
  active: "bg-rain-500/20 text-rain-400",
  matured: "bg-amber-500/20 text-amber-400",
  claimed: "bg-leaf-500/20 text-leaf-400",
  expired: "bg-white/10 text-white/40",
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span className={`pill ${STATUS_STYLES[status] ?? "bg-white/10 text-white/60"}`}>
      {status[0]?.toUpperCase()}
      {status.slice(1)}
    </span>
  );
}

export function TxLink({ hash, children }: { hash: string; children?: ReactNode }) {
  return (
    <a
      className="text-leaf-400 underline decoration-dotted hover:text-leaf-500"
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
    <div className="card grid place-items-center py-12 text-center text-sm text-white/40">
      {children}
    </div>
  );
}

export function Banner({
  kind,
  children,
}: {
  kind: "info" | "success" | "error";
  children: ReactNode;
}) {
  const styles = {
    info: "border-rain-500/30 bg-rain-500/10 text-rain-400",
    success: "border-leaf-500/30 bg-leaf-500/10 text-leaf-400",
    error: "border-red-500/30 bg-red-500/10 text-red-400",
  }[kind];
  return <div className={`rounded-xl border px-4 py-3 text-sm ${styles}`}>{children}</div>;
}
