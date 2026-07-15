/**
 * AgroShield full lifecycle demo script
 * ──────────────────────────────────────
 * 1. Underwriter deposits 10,000 USDC into RiskPool
 * 2. Farmer buys a STANDARD policy (2,500 USDC max payout)
 * 3. Oracle reporter posts a drought-level rainfall report
 * 4. Anyone settles the policy → farmer receives 75% payout (severe drought band)
 * 5. Underwriter withdraws remaining free capital
 *
 * Run: npx hardhat run scripts/demo.ts --network sepolia
 */

import { ethers } from "hardhat";

const SEPOLIA_USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";

// Paste deployed addresses after `npx hardhat ignition deploy`
const ADDRESSES = {
  riskPool:       "0x...",
  oracle:         "0x...",
  policyManager:  "0x...",
  payoutEngine:   "0x...",
};

async function main() {
  const [deployer, underwriter, farmer] = await ethers.getSigners();

  const usdc          = await ethers.getContractAt("IERC20", SEPOLIA_USDC);
  const riskPool      = await ethers.getContractAt("RiskPool",           ADDRESSES.riskPool);
  const oracle        = await ethers.getContractAt("TrustedReporterOracle", ADDRESSES.oracle);
  const policyManager = await ethers.getContractAt("PolicyManager",      ADDRESSES.policyManager);
  const payoutEngine  = await ethers.getContractAt("PayoutEngine",       ADDRESSES.payoutEngine);

  console.log("\n── AgroShield Demo ──────────────────────────────");

  // ── Step 1: Underwriter deposits ──────────────────────────────────────────
  const depositAmount = ethers.parseUnits("10000", 6); // 10,000 USDC
  await usdc.connect(underwriter).approve(ADDRESSES.riskPool, depositAmount);
  await riskPool.connect(underwriter).deposit(depositAmount, underwriter.address);
  console.log(`✓ Underwriter deposited ${ethers.formatUnits(depositAmount, 6)} USDC`);
  console.log(`  Free capital: ${ethers.formatUnits(await riskPool.freeCapital(), 6)} USDC`);

  // ── Step 2: Farmer buys a STANDARD policy ─────────────────────────────────
  const STANDARD_TIER = 1; // enum CoverageTier.STANDARD
  const premium       = await policyManager.quotePremium(STANDARD_TIER);
  await usdc.connect(farmer).approve(ADDRESSES.policyManager, premium);

  // Jos, Plateau State geohash ~"s1e2g3" (example — use a real one in prod)
  const geohash    = ethers.encodeBytes32String("s1e2g3");
  const now        = Math.floor(Date.now() / 1000);
  const seasonStart = now + 60;                  // starts in 1 minute
  const seasonEnd   = now + 60 * 60 * 24 * 90;  // 90-day maize season

  const tx       = await policyManager.connect(farmer).buyPolicy(geohash, seasonStart, seasonEnd, STANDARD_TIER);
  const receipt  = await tx.wait();
  const tokenId  = 0n; // first policy
  console.log(`\n✓ Farmer bought STANDARD policy (token #${tokenId})`);
  console.log(`  Premium paid:   ${ethers.formatUnits(premium, 6)} USDC`);
  console.log(`  Max payout:     2500 USDC`);
  console.log(`  Free capital:   ${ethers.formatUnits(await riskPool.freeCapital(), 6)} USDC`);

  // ── Step 3: Fast-forward (local only) / wait for season end ───────────────
  console.log("\n⏳  (On testnet: wait for season to end, then reporter posts data)");

  // Reporter posts a severe drought: 175mm cumulative = 17500 mm*100 (< bandSevere 20000)
  const rainfallMm100 = 17_500; // 175.00mm — severe drought band
  await oracle.connect(deployer).postReport(geohash, seasonStart, seasonEnd, rainfallMm100);
  await oracle.connect(deployer).finalizeReport(geohash, seasonStart);
  console.log(`✓ Oracle: 175.00mm reported and finalized (severe drought)`);

  // ── Step 4: Settle policy ─────────────────────────────────────────────────
  await payoutEngine.settlePolicy(tokenId);
  console.log(`\n✓ Policy settled`);

  const [pct, amount] = await payoutEngine.previewPayout(rainfallMm100, ethers.parseUnits("2500", 6));
  console.log(`  Trigger band:  ${pct}% payout`);
  console.log(`  Farmer received: ${ethers.formatUnits(amount, 6)} USDC`);

  // ── Step 5: Underwriter withdraws ─────────────────────────────────────────
  const freeCapital = await riskPool.freeCapital();
  await riskPool.connect(underwriter).withdraw(freeCapital, underwriter.address, underwriter.address);
  console.log(`\n✓ Underwriter withdrew ${ethers.formatUnits(freeCapital, 6)} USDC`);
  console.log("── Demo complete ────────────────────────────────\n");
}

main().catch((e) => { console.error(e); process.exit(1); });
