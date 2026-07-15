"use client";

import { useState } from "react";
import { useAccount, useReadContract } from "wagmi";
import { contracts } from "@/lib/contracts";
import { ERC20Abi, RiskPoolAbi } from "@/lib/abis";
import { useUsdc, useUnderwriterPosition, usePoolStats } from "@/lib/hooks";
import { formatUsdc, parseUsdc } from "@/lib/format";
import { useTx, txErrorMessage } from "@/lib/useTx";
import { TxButton } from "./TxButton";
import { Banner, TxLink } from "./ui";

type Tab = "deposit" | "withdraw";

export function UnderwriterPanel() {
  const { address, isConnected } = useAccount();
  const usdc = useUsdc(contracts.riskPool);
  const position = useUnderwriterPosition();
  const pool = usePoolStats();

  const [tab, setTab] = useState<Tab>("deposit");
  const [amount, setAmount] = useState("");
  const parsed = parseUsdc(amount || "0");

  // Preview shares for a deposit / assets for the position
  const { data: previewShares } = useReadContract({
    address: contracts.riskPool,
    abi: RiskPoolAbi,
    functionName: "previewDeposit",
    args: [parsed],
    query: { enabled: tab === "deposit" && parsed > 0n },
  });

  const refetchAll = () => {
    usdc.refetch();
    position.refetch();
    pool.refetch();
  };

  const approve = useTx(() => usdc.refetch());
  const deposit = useTx(() => {
    setAmount("");
    refetchAll();
  });
  const withdraw = useTx(() => {
    setAmount("");
    refetchAll();
  });

  const needsApproval = tab === "deposit" && (usdc.allowance ?? 0n) < parsed && parsed > 0n;

  const depositError =
    parsed <= 0n
      ? "Enter an amount."
      : usdc.balance !== undefined && parsed > usdc.balance
        ? "Insufficient USDC balance."
        : null;

  const withdrawError =
    parsed <= 0n
      ? "Enter an amount."
      : position.maxWithdraw !== undefined && parsed > position.maxWithdraw
        ? "Exceeds your redeemable free capital."
        : null;

  function handleApprove() {
    approve.write({
      address: contracts.usdc,
      abi: ERC20Abi,
      functionName: "approve",
      args: [contracts.riskPool, parsed],
    });
  }
  function handleDeposit() {
    if (!address) return;
    deposit.write({
      address: contracts.riskPool,
      abi: RiskPoolAbi,
      functionName: "deposit",
      args: [parsed, address],
    });
  }
  function handleWithdraw() {
    if (!address) return;
    withdraw.write({
      address: contracts.riskPool,
      abi: RiskPoolAbi,
      functionName: "withdraw",
      args: [parsed, address, address],
    });
  }

  const setMax = () => {
    if (tab === "deposit" && usdc.balance !== undefined) setAmount(fmtRaw(usdc.balance));
    if (tab === "withdraw" && position.maxWithdraw !== undefined)
      setAmount(fmtRaw(position.maxWithdraw));
  };

  return (
    <div className="card space-y-5">
      {/* Tabs */}
      <div className="flex gap-1 rounded-xl bg-black/30 p-1">
        {(["deposit", "withdraw"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => {
              setTab(t);
              setAmount("");
            }}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold capitalize transition ${
              tab === t ? "bg-white/10 text-white" : "text-white/50 hover:text-white"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div>
        <div className="flex items-center justify-between">
          <label className="label mb-0">Amount (USDC)</label>
          <button className="text-xs text-leaf-400 hover:underline" onClick={setMax}>
            Max:{" "}
            {tab === "deposit" ? formatUsdc(usdc.balance, { symbol: false }) : formatUsdc(position.maxWithdraw, { symbol: false })}
          </button>
        </div>
        <input
          className="input mt-1.5"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
          placeholder="0.00"
        />
      </div>

      {tab === "deposit" && parsed > 0n ? (
        <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-white/50">You receive</span>
            <span className="font-medium">
              {previewShares !== undefined ? `${fmtRaw(previewShares as bigint)} asUSDC shares` : "…"}
            </span>
          </div>
        </div>
      ) : null}

      {tab === "withdraw" ? (
        <Banner kind="info">
          You can only withdraw <strong>free capital</strong> — funds reserved against active
          policies stay locked until those policies settle or expire.
        </Banner>
      ) : null}

      {(tab === "deposit" ? deposit.error : withdraw.error) ? (
        <Banner kind="error">
          {txErrorMessage(tab === "deposit" ? deposit.error : withdraw.error)}
        </Banner>
      ) : null}
      {approve.error ? <Banner kind="error">{txErrorMessage(approve.error)}</Banner> : null}

      {!isConnected ? (
        <Banner kind="info">Connect your wallet to underwrite.</Banner>
      ) : tab === "deposit" ? (
        needsApproval ? (
          <TxButton status={approve.status} onClick={handleApprove} disabled={!!depositError}>
            Approve {formatUsdc(parsed)}
          </TxButton>
        ) : (
          <TxButton status={deposit.status} onClick={handleDeposit} disabled={!!depositError}>
            Deposit
          </TxButton>
        )
      ) : (
        <TxButton status={withdraw.status} onClick={handleWithdraw} disabled={!!withdrawError}>
          Withdraw
        </TxButton>
      )}

      {deposit.status === "confirmed" && deposit.hash ? (
        <Banner kind="success">
          Deposited! <TxLink hash={deposit.hash} />
        </Banner>
      ) : null}
      {withdraw.status === "confirmed" && withdraw.hash ? (
        <Banner kind="success">
          Withdrawn! <TxLink hash={withdraw.hash} />
        </Banner>
      ) : null}
    </div>
  );
}

// raw 6-decimals bigint → plain decimal string (no symbol/commas) for inputs
function fmtRaw(v: bigint): string {
  const s = v.toString().padStart(7, "0");
  const whole = s.slice(0, -6);
  const frac = s.slice(-6).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole;
}
