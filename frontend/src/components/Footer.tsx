import { EXPLORER, contracts } from "@/lib/contracts";

const LINKS = [
  { label: "Docs", href: "https://github.com/Diam0naz/agroshield#readme" },
  { label: "Contracts", href: `${EXPLORER}/address/${contracts.policyManager}` },
  { label: "GitHub", href: "https://github.com/Diam0naz/agroshield" },
];

export function Footer() {
  return (
    <footer className="mt-auto border-t border-white/[0.07]">
      <div className="mx-auto flex w-full max-w-[1180px] flex-wrap items-center justify-between gap-3 px-6 py-6 text-[12.5px] text-ink-ghost sm:px-8">
        <div>© 2026 AgroShield · Parametric crop insurance on Sepolia testnet</div>
        <div className="flex gap-5">
          {LINKS.map((l) => (
            <a
              key={l.label}
              href={l.href}
              target="_blank"
              rel="noreferrer"
              className="text-ink-faint transition-colors hover:text-ink"
            >
              {l.label}
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
