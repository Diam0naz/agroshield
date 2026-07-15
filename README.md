# 🌾 AgroShield

**Parametric crop insurance on Ethereum.** Farmers insure against drought; payouts
trigger automatically from on-chain rainfall data — no claims adjuster, no paperwork.
Underwriters supply capital to a shared risk pool and earn the premiums.

> Cohort final project. Contracts deployed and verified-flow on **Sepolia**, with a
> full **Next.js + wagmi** frontend covering every user role.

---

## How it works

```
                 premium (USDC)              reserve max payout
   Farmer  ───────────────────────►  RiskPool  ◄──────────────  PolicyManager
     │                                  ▲  │                          │
     │ buyPolicy() → ERC-721 policy     │  │ payout()                 │ mint NFT
     │                                  │  ▼                          │
     │                             PayoutEngine ──── reads ────► RainfallOracle
     └──────────── settlePolicy() ─────────┘                    (trusted reporter)
```

1. **Buy** — a farmer picks a coverage tier, region (geohash) and growing season, pays a
   premium, and receives an **ERC-721 policy**. The premium flows to the pool; the max
   payout is reserved.
2. **Season** — after the season ends, a rainfall **oracle** records cumulative rainfall
   for that region and finalizes the report.
3. **Settle** — anyone can settle the policy. Rainfall is matched to a payout band and the
   farmer is paid pro-rata to drought severity (pull-over-push, no callbacks).

### Payout bands (calibrated for Northern Nigeria maize)

| Band | Cumulative rainfall | Payout |
|------|---------------------|--------|
| Catastrophic drought | < 125 mm | 100% |
| Severe drought | < 200 mm | 75% |
| Moderate drought | < 275 mm | 50% |
| Mild deficit | < 350 mm | 25% |
| No trigger | ≥ 350 mm | 0% (policy expires) |

### Coverage tiers

| Tier | Max payout | Default premium |
|------|-----------|-----------------|
| Basic | 1,000 USDC | 5.0% |
| Standard | 2,500 USDC | 4.5% |
| Premium | 5,000 USDC | 4.0% |

---

## Contracts

| Contract | Standard | Responsibility |
|----------|----------|----------------|
| [`RiskPool`](contracts/RiskPool.sol) | ERC-4626 | Underwriter vault. Holds USDC, tracks reserved vs free capital, executes payouts. Invariant: `totalReserved ≤ totalAssets`. |
| [`PolicyManager`](contracts/PolicyManager.sol) | ERC-721 | Issues policies as NFTs, routes premiums, reserves capital, handles expiry. |
| [`PayoutEngine`](contracts/PayoutEngine.sol) | — | Reads the oracle, computes the payout band, settles policies. |
| [`TrustedReporterOracle`](contracts/TrustedReporterOracle.sol) | [`IRainfallOracle`](contracts/IRainfallOracle.sol) | Whitelisted reporter posts + finalizes rainfall. Swap for Chainlink Functions in prod — same interface. |

### Deployed on Sepolia

| Contract | Address |
|----------|---------|
| RiskPool | [`0xAD66b201B8AE9E4034b796fe35BfeE31015a6536`](https://sepolia.etherscan.io/address/0xAD66b201B8AE9E4034b796fe35BfeE31015a6536) |
| TrustedReporterOracle | [`0x2ef4B150Fa253e02bE81ac9F4e85Cd41d2B8311D`](https://sepolia.etherscan.io/address/0x2ef4B150Fa253e02bE81ac9F4e85Cd41d2B8311D) |
| PolicyManager | [`0xc3882203e2a56B3f94F2fdF62e94682De0D80941`](https://sepolia.etherscan.io/address/0xc3882203e2a56B3f94F2fdF62e94682De0D80941) |
| PayoutEngine | [`0xe9F92715289F04354CA56aEEe69A0520faE9665c`](https://sepolia.etherscan.io/address/0xe9F92715289F04354CA56aEEe69A0520faE9665c) |
| USDC (Circle Sepolia) | [`0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238`](https://sepolia.etherscan.io/address/0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238) |

---

## Repo layout

```
agroshield/
├── contracts/            Solidity sources
├── ignition/modules/     Hardhat Ignition deployment
├── scripts/demo.ts       Full-lifecycle demo script
├── test/                 Contract tests
├── hardhat.config.ts     Solidity 0.8.24, evmVersion: cancun
└── frontend/             Next.js 15 + wagmi + RainbowKit dApp
```

## Getting started

### Contracts

```bash
npm install
cp .env.example .env      # set SEPOLIA_RPC_URL, PRIVATE_KEY, ETHERSCAN_API_KEY
npx hardhat compile
npx hardhat ignition deploy ignition/modules/AgroShield.ts --network sepolia
```

> Requires the Cancun EVM (OpenZeppelin 5.6 uses the `mcopy` opcode) — already set in
> `hardhat.config.ts`.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local   # public Sepolia addresses are pre-filled
npm run dev                  # http://localhost:3000
```

Full frontend docs: [frontend/README.md](frontend/README.md).

| Route | Actor | Actions |
|-------|-------|---------|
| `/` | Everyone | Live pool metrics, how-it-works, payout bands |
| `/farmer` | Farmer | Quote → approve → buy policy → view NFTs → settle |
| `/underwriter` | Underwriter | Deposit / withdraw in the ERC-4626 pool, track shares |
| `/admin` | Reporter | Post rainfall → finalize → settle payouts |

---

## Security notes

- **Never commit `.env`** — it holds the deployer private key (already in `.gitignore`).
- Pull-over-push payouts, `ReentrancyGuard`, and `Pausable` on the core contracts.
- The pool enforces `totalReserved ≤ totalAssets` and blocks withdrawals of reserved capital.

## License

MIT
