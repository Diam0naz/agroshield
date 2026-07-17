"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ConnectButton } from "@rainbow-me/rainbowkit";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/farmer", label: "Farmer" },
  { href: "/underwriter", label: "Underwriter" },
  { href: "/admin", label: "Oracle / Admin" },
];

export function Nav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-20 border-b border-white/[0.08] bg-base/85 backdrop-blur-[14px]">
      <div className="mx-auto flex w-full max-w-[1180px] flex-wrap items-center justify-between gap-4 px-6 py-3.5 sm:px-8">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-3">
          <div className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[11px] bg-gradient-to-br from-[oklch(0.62_0.19_300)] to-[oklch(0.62_0.16_255)] font-display text-[17px] font-bold text-white">
            A
          </div>
          <div className="leading-[1.2]">
            <div className="font-display text-base font-bold">AgroShield</div>
            <div className="text-[11px] text-ink-muted">Parametric crop insurance</div>
          </div>
        </Link>

        {/* Tabs */}
        <nav className="tabs order-3 w-full overflow-x-auto sm:order-2 sm:w-auto">
          {LINKS.map((l) => {
            const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`tab whitespace-nowrap ${active ? "tab-active" : "hover:text-ink"}`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        {/* Wallet */}
        <div className="order-2 sm:order-3">
          <WalletPill />
        </div>
      </div>
    </header>
  );
}

/** Wallet control styled to the handoff: green-dot pill when connected, solid indigo CTA when not. */
function WalletPill() {
  return (
    <ConnectButton.Custom>
      {({ account, chain, openAccountModal, openConnectModal, openChainModal, mounted }) => {
        const ready = mounted;
        const connected = ready && account && chain;

        if (!ready) {
          return <div className="h-[34px] w-[130px] rounded-full bg-white/[0.05]" aria-hidden />;
        }

        if (!connected) {
          return (
            <button
              onClick={openConnectModal}
              className="flex cursor-pointer items-center gap-2 rounded-full border border-accent bg-accent px-3.5 py-2 text-[13px] font-medium text-white transition-colors hover:bg-accent/90"
            >
              Connect wallet
            </button>
          );
        }

        if (chain.unsupported) {
          return (
            <button
              onClick={openChainModal}
              className="flex cursor-pointer items-center gap-2 rounded-full border border-warn/40 bg-warn/[0.12] px-3.5 py-2 text-[13px] font-medium text-warn"
            >
              Wrong network
            </button>
          );
        }

        return (
          <button
            onClick={openAccountModal}
            className="flex cursor-pointer items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.05] px-3.5 py-2 text-[13px] font-medium text-ink transition-colors hover:bg-white/[0.09]"
          >
            <span className="h-2 w-2 rounded-full bg-ok shadow-[0_0_0_3px_oklch(0.72_0.17_145_/_0.2)]" />
            {account.displayName}
          </button>
        );
      }}
    </ConnectButton.Custom>
  );
}
