import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

// Circle Sepolia USDC
const SEPOLIA_USDC = "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238";

const AgroShieldModule = buildModule("AgroShieldModule", (m) => {
  const usdcAddress = m.getParameter("usdcAddress", SEPOLIA_USDC);

  // 1. RiskPool (ERC-4626 vault backed by USDC)
  const riskPool = m.contract("RiskPool", [usdcAddress]);

  // 2. Oracle (trusted reporter for testnet; swap for Chainlink Functions on mainnet)
  const oracle = m.contract("TrustedReporterOracle", []);

  // 3. PolicyManager (issues ERC-721 policies, routes premiums to RiskPool)
  const policyManager = m.contract("PolicyManager", [usdcAddress, riskPool]);

  // 4. PayoutEngine (reads oracle, triggers payouts from RiskPool)
  const payoutEngine = m.contract("PayoutEngine", [policyManager, riskPool, oracle]);

  // Wire up authorizations
  m.call(riskPool, "setAuthorised", [policyManager, true], { id: "AuthorisePolicyManager" });
  m.call(riskPool, "setAuthorised", [payoutEngine, true], { id: "AuthorisePayoutEngine" });
  m.call(policyManager, "setPayoutEngine", [payoutEngine]);

  return { riskPool, oracle, policyManager, payoutEngine };
});

export default AgroShieldModule;
