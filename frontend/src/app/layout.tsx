import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { Nav } from "@/components/Nav";

export const metadata: Metadata = {
  title: "AgroShield — Parametric Crop Insurance",
  description:
    "On-chain drought insurance for farmers, backed by an ERC-4626 underwriting pool and rainfall oracles.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 pb-16">
            <Nav />
            <main className="flex-1">{children}</main>
            <footer className="mt-16 border-t border-white/10 pt-6 text-center text-xs text-white/40">
              AgroShield · Parametric crop insurance on Sepolia · Built for cohort final project
            </footer>
          </div>
        </Providers>
      </body>
    </html>
  );
}
