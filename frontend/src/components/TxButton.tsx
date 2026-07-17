"use client";

import type { ReactNode } from "react";

const LABELS: Record<string, string> = {
  signing: "Confirm in wallet…",
  confirming: "Confirming…",
};

/** Variants map to the handoff's action colors: indigo (primary), purple (underwriter), blue (oracle). */
const VARIANTS = {
  primary: "btn-primary",
  violet: "btn-violet",
  info: "btn-info",
  ghost: "btn-ghost",
} as const;

export function TxButton({
  status,
  onClick,
  disabled,
  children,
  variant = "primary",
  className = "",
}: {
  status: "idle" | "signing" | "confirming" | "confirmed" | "error";
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  variant?: keyof typeof VARIANTS;
  className?: string;
}) {
  const busy = status === "signing" || status === "confirming";
  return (
    <button
      className={`${VARIANTS[variant]} w-full ${className}`}
      onClick={onClick}
      disabled={disabled || busy}
    >
      {busy ? (
        <>
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          {LABELS[status]}
        </>
      ) : (
        children
      )}
    </button>
  );
}
