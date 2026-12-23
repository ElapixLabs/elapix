# Protocol Quotas & Fee Separation (`Elapix` on Solana)

## 1. Access & Quota Architecture

- **Network:** Solana Mainnet-Beta (`SPL` Standard, `6` decimals, `1,000,000,000` reference supply)
- **Official Channels:** `https://elapix.fun/token` and `https://x.com/elapixlabs` (`@elapixlabs`)
- **Zero-Cost Sandbox:** Free Sandbox evaluations run offchain with `0 SOL` cost and require no wallet connection.

## 2. Four-Way Fee Separation

Elapix strictly separates four distinct cost categories:

1. **Solana AMM Liquidity Pool Fees:** Governed strictly by external Solana AMM venues (such as Raydium or Meteora). Elapix embeds zero custom Token-2022 transfer hooks.
2. **Solana Validator Network Fees:** Paid in native SOL (`~0.000005 SOL` base signature fee plus optional priority microlamports) only when submitting an onchain transaction.
3. **Elapix Arena Attestation Fee:** `0 SOL` for all offchain sandbox evaluations and SVG/PNG certificates; optional `0.0025 SOL` protocol fee in `elapix_arena` (hard ceiling `<= 0.01 SOL`, and **waived to `0 SOL`** for Red-Cell tier wallets holding `>= 1,000,000 Elapix`).
4. **Metered Campaign & CI Compute:** Free Sandbox requires no wallet; extended 5-round campaigns and Sentinel CI API pipelines enforce server-side compute quotas.

## 3. Access & Quota Tiers

<table>
  <tr>
    <th>Tier</th>
    <th>Threshold / Quota</th>
    <th>Capabilities</th>
  </tr>
  <tr>
    <td><b>Free Sandbox</b></td>
    <td><code>0 Elapix</code> (no wallet required)</td>
    <td>3 adaptive rounds, clean SPL check, Ed25519 SVG/PNG certificates</td>
  </tr>
  <tr>
    <td><b>Operator</b></td>
    <td><code>250,000 Elapix</code> (0.025% of 1B)</td>
    <td>5-round adaptive campaigns, encrypted regression history, policy diffs</td>
  </tr>
  <tr>
    <td><b>Red-Cell</b></td>
    <td><code>1,000,000 Elapix</code> (0.10% of 1B)</td>
    <td><code>0 SOL</code> onchain attestation fee waiver + priority matrices</td>
  </tr>
  <tr>
    <td><b>Sentinel CI / API</b></td>
    <td><code>5,000,000 Elapix</code> (0.50% of 1B)</td>
    <td>Automated GitHub Actions CI gates + dedicated <code>elapix-agent-v1</code> throughput</td>
  </tr>
</table>
