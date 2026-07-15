"use client";

import type { ReactNode } from "react";

const LABELS: Record<string, string> = {
  signing: "Confirm in wallet…",
  confirming: "Confirming…",
};

export function TxButton({
  status,
  onClick,
  disabled,
  children,
  variant = "primary",
}: {
  status: "idle" | "signing" | "confirming" | "confirmed" | "error";
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  variant?: "primary" | "ghost";
}) {
  const busy = status === "signing" || status === "confirming";
  const cls = variant === "primary" ? "btn-primary" : "btn-ghost";
  return (
    <button className={`${cls} w-full`} onClick={onClick} disabled={disabled || busy}>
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
