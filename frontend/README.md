# AgroShield — Frontend

Next.js dApp for the AgroShield parametric crop-insurance protocol, wired to the
contracts deployed on **Sepolia**.

## Stack

- **Next.js 15** (App Router) + React 19
- **wagmi v2** + **viem** + **RainbowKit** (wallet + contract reads/writes)
- **TailwindCSS** for styling

## The three flows

| Route | Actor | What it does |
|-------|-------|--------------|
| `/` | Everyone | Overview: live pool metrics, how it works, payout bands |
| `/farmer` | Farmer | Quote → approve USDC → **buy policy** (ERC-721) → view policies → **settle** after season |
| `/underwriter` | Underwriter | **Deposit / withdraw** USDC in the ERC-4626 risk pool, track shares & pool health |
| `/admin` | Reporter / Admin | **Post** rainfall → **finalize** oracle report → **settle** payouts; contract directory |

## Deployed contracts (Sepolia)

Configured in [`.env.local`](.env.local):

| Contract | Address |
|----------|---------|
| RiskPool (ERC-4626) | `0xAD66b201B8AE9E4034b796fe35BfeE31015a6536` |
| TrustedReporterOracle | `0x2ef4B150Fa253e02bE81ac9F4e85Cd41d2B8311D` |
| PolicyManager (ERC-721) | `0xc3882203e2a56B3f94F2fdF62e94682De0D80941` |
| PayoutEngine | `0xe9F92715289F04354CA56aEEe69A0520faE9665c` |
| USDC (Circle Sepolia) | `0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238` |

## Run it

```bash
cd frontend
npm install
npm run dev      # http://localhost:3000
```

Optional: set `NEXT_PUBLIC_WC_PROJECT_ID` in `.env.local` (from
https://cloud.walletconnect.com) to enable WalletConnect; MetaMask / injected
wallets work without it.

## End-to-end demo (on Sepolia)

1. **Underwriter** connects, deposits USDC on `/underwriter` → free capital rises.
2. **Farmer** connects, buys a policy on `/farmer` (needs Circle Sepolia USDC).
3. Wait for the season to end (or use short seasons for testing).
4. **Reporter** (a whitelisted address on the oracle) posts + finalizes rainfall on `/admin`.
5. Anyone clicks **Settle** → farmer receives the drought payout; pool updates.

> The deployer wallet is the oracle's initial reporter. Add more reporters with
> `setReporter(addr, true)` on the oracle contract.

## Regenerating ABIs

ABIs in `src/lib/abis.ts` are extracted from Hardhat artifacts. After changing a
contract, recompile in the repo root (`npx hardhat compile`) and re-run the
extraction snippet (see project root) to refresh them.
