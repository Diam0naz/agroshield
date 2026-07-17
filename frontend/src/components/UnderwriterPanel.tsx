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

  const error =
    parsed <= 0n
      ? "amount"
      : tab === "deposit"
        ? usdc.balance !== undefined && parsed > usdc.balance
          ? "Insufficient USDC balance."
          : null
        : position.maxWithdraw !== undefined && parsed > position.maxWithdraw
          ? "Exceeds your withdrawable free capital."
          : null;

  const blocked = error !== null;
  const showError = error !== null && error !== "amount";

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

  const balanceLabel = tab === "deposit" ? "Wallet balance" : "Withdrawable";
  const balanceValue = tab === "deposit" ? usdc.balance : position.maxWithdraw;

  const setMax = () => {
    if (balanceValue !== undefined) setAmount(fmtRaw(balanceValue));
  };

  const actionLabel = `${tab === "deposit" ? "Deposit" : "Withdraw"}${
    parsed > 0n ? ` ${formatUsdc(parsed)}` : ""
  }`;

  return (
    <div className="card p-[26px]">
      {/* Mode toggle */}
      <div className="tabs mb-5 w-fit">
        {(["deposit", "withdraw"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => {
              setTab(t);
              setAmount("");
            }}
            className={`tab px-3.5 py-[7px] text-[13px] capitalize ${
              tab === t ? "tab-active" : "hover:text-ink"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <label className="label">Amount (USDC)</label>
      <input
        className="mt-1.5 w-full rounded-[10px] border border-white/10 bg-black/20 p-3.5 font-display text-xl font-semibold text-ink outline-none transition-colors placeholder:text-ink-ghost focus:border-violet"
        inputMode="decimal"
        value={amount}
        onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
        placeholder="0.00"
      />

      <div className="mt-4 flex justify-between text-[13px] text-ink-dim">
        <span>{balanceLabel}</span>
        <button className="font-semibold text-ink transition-colors hover:text-violet" onClick={setMax}>
          {formatUsdc(balanceValue)}
        </button>
      </div>

      {tab === "deposit" && parsed > 0n ? (
        <div className="mt-3 flex justify-between text-[13px] text-ink-dim">
          <span>You receive</span>
          <span className="font-semibold text-ink">
            {previewShares !== undefined ? `${fmtRaw(previewShares as bigint)} asUSDC` : "—"}
          </span>
        </div>
      ) : null}

      <div className="mt-5 flex flex-col gap-3">
        {tab === "withdraw" ? (
          <Banner kind="info">
            Only <strong>free capital</strong> is withdrawable — funds reserved against active
            policies stay locked until those policies settle or expire.
          </Banner>
        ) : null}

        {showError ? <Banner kind="warn">{error}</Banner> : null}
        {approve.error ? <Banner kind="error">{txErrorMessage(approve.error)}</Banner> : null}
        {deposit.error ? <Banner kind="error">{txErrorMessage(deposit.error)}</Banner> : null}
        {withdraw.error ? <Banner kind="error">{txErrorMessage(withdraw.error)}</Banner> : null}

        {!isConnected ? (
          <Banner kind="info">Connect your wallet to underwrite.</Banner>
        ) : tab === "deposit" ? (
          needsApproval ? (
            <TxButton status={approve.status} onClick={handleApprove} disabled={blocked} variant="violet">
              Approve {formatUsdc(parsed)}
            </TxButton>
          ) : (
            <TxButton status={deposit.status} onClick={handleDeposit} disabled={blocked} variant="violet">
              {actionLabel}
            </TxButton>
          )
        ) : (
          <TxButton status={withdraw.status} onClick={handleWithdraw} disabled={blocked} variant="violet">
            {actionLabel}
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
