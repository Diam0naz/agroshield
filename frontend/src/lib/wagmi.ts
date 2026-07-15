"use client";

import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { sepolia } from "wagmi/chains";
import { http } from "wagmi";

const projectId =
  process.env.NEXT_PUBLIC_WC_PROJECT_ID && process.env.NEXT_PUBLIC_WC_PROJECT_ID.length > 0
    ? process.env.NEXT_PUBLIC_WC_PROJECT_ID
    : "agroshield_demo"; // injected wallets (MetaMask) work without a real WC id

export const wagmiConfig = getDefaultConfig({
  appName: "AgroShield",
  projectId,
  chains: [sepolia],
  transports: {
    [sepolia.id]: http(),
  },
  ssr: true,
});
