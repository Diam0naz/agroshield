"use client";

import { useEffect } from "react";
import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";

/**
 * Thin wrapper around wagmi's write + receipt flow that exposes a single
 * `status` and calls `onConfirmed` once the tx is mined.
 */
export function useTx(onConfirmed?: () => void) {
  const { writeContract, data: hash, isPending, error, reset } = useWriteContract();
  const {
    isLoading: isConfirming,
    isSuccess: isConfirmed,
    error: receiptError,
  } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    if (isConfirmed) onConfirmed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConfirmed]);

  const status: "idle" | "signing" | "confirming" | "confirmed" | "error" = error || receiptError
    ? "error"
    : isConfirmed
      ? "confirmed"
      : isConfirming
        ? "confirming"
        : isPending
          ? "signing"
          : "idle";

  return {
    write: writeContract,
    hash,
    status,
    isBusy: isPending || isConfirming,
    error: (error || receiptError) as Error | null,
    reset,
  };
}

/** Extract a short, human message from a wagmi/viem error. */
export function txErrorMessage(error: Error | null): string {
  if (!error) return "";
  const msg = (error as { shortMessage?: string }).shortMessage ?? error.message;
  return msg.length > 160 ? msg.slice(0, 157) + "…" : msg;
}
