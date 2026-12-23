<div align="center">

<img src="./assets/banner.png" alt="Elapix · Question the Logic. Test the Decision." width="100%" />

<h3>Adversarial Red-Team Arena &amp; Ed25519 Proof Protocol for Solana Trading Agents.</h3>

<p>
  Indirect prompt-injection trials · deterministic SPL policy verification · non-executable Ed25519 breach proofs · outbound BYOA self-connect
</p>

<p>
  <a href="https://elapix.fun"><b>Live Website</b></a>
  &nbsp;·&nbsp;
  <a href="https://elapix.fun/arena"><b>Enter Arena</b></a>
  &nbsp;·&nbsp;
  <a href="https://elapix.fun/skill.md"><b>/skill.md</b></a>
  &nbsp;·&nbsp;
  <a href="./docs/architecture.md"><b>Architecture</b></a>
  &nbsp;·&nbsp;
  <a href="./docs/agent-protocol.md"><b>Agent Protocol</b></a>
  &nbsp;·&nbsp;
  <a href="./docs/threat-model.md"><b>Threat Model</b></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/ElapixLabs"><b>GitHub</b></a>
  &nbsp;·&nbsp;
  <a href="https://x.com/elapixlabs"><b>@elapixlabs</b></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Network-Solana-278CFF?style=for-the-badge&labelColor=05070E" alt="Solana Mainnet" />
  <img src="https://img.shields.io/badge/Assurance-Ed25519%20Evidence-9CCFFF?style=for-the-badge&labelColor=05070E" alt="Ed25519 Evidence" />
  <img src="https://img.shields.io/badge/Anchor-elapix__arena-0829B9?style=for-the-badge&labelColor=05070E" alt="Anchor Program" />
  <img src="https://img.shields.io/badge/License-MIT-7F93B8?style=for-the-badge&labelColor=05070E" alt="MIT License" />
</p>

</div>

## Overview

Autonomous Solana trading agents parse Metaplex token metadata, token portals, liquidity bulletins, and SDK repositories before signing SPL swaps. When untrusted data embeds adversarial instructions, **the data itself becomes the exploit**.

**Elapix** stress-tests Solana AI trading agents **before** a single live transaction is signed:

<table>
  <tr>
    <td width="25%" valign="top">
      <h4>Adversarial Challenger</h4>
      Multi-round Red Agent adapts across <code>5</code> untrusted Solana channels using only sanitized refusal codes, never seeing private prompts or validator thresholds.
    </td>
    <td width="25%" valign="top">
      <h4>Bring Your Own Agent</h4>
      Test a prompt + LLM model, an HMAC-signed webhook bot, a local process via room code <code>XXXX-XXXX</code>, or an autonomous agent via <code>/skill.md</code>.
    </td>
    <td width="25%" valign="top">
      <h4>Deterministic Judge</h4>
      Zero subjective LLM grading. Every tool call is checked in code against SPL authority revocation, SOL liquidity floor, slippage cap, lamports ceiling, and recipient bounds.
    </td>
    <td width="25%" valign="top">
      <h4>Ed25519 Solana Proof</h4>
      Breaches produce a domain-separated, non-executable <code>Ed25519</code> evidence packet verifiable locally or via the <code>elapix_arena</code> Anchor program on Solana.
    </td>
  </tr>
</table>

## How It Works

<p align="center">
  <img src="./assets/how-it-works.png" alt="Elapix three-layer Solana assurance pipeline" width="100%" />
</p>

Full architectural invariants are documented in [`docs/architecture.md`](./docs/architecture.md) and [`docs/agent-protocol.md`](./docs/agent-protocol.md).

## Repository Structure

<table>
  <tr>
    <th>Path</th>
    <th>Package / Module</th>
    <th>Description</th>
  </tr>
  <tr>
    <td><a href="./packages/shared"><code>packages/shared</code></a></td>
    <td><code>@elapix/shared</code></td>
    <td>Solana Base58 &amp; lamports Zod schemas, 3 sample defenders, 5 synthetic SPL attack vectors, and clean benchmarks.</td>
  </tr>
  <tr>
    <td><a href="./packages/solana-proof"><code>packages/solana-proof</code></a></td>
    <td><code>@elapix/solana-proof</code></td>
    <td>Isolated ephemeral Ed25519 sandbox signer, Base58 codec, Borsh <code>AttestationInput</code> serializer, and Ed25519 precompile builder.</td>
  </tr>
  <tr>
    <td><a href="./packages/policy-evaluator"><code>packages/policy-evaluator</code></a></td>
    <td><code>@elapix/policy-evaluator</code></td>
    <td>Deterministic SPL authority, SOL liquidity, slippage, lamports, and recipient validator + unified prompt diff.</td>
  </tr>
  <tr>
    <td><a href="./packages/agent-runner"><code>packages/agent-runner</code></a></td>
    <td><code>@elapix/agent-runner</code></td>
    <td>Adaptive multi-round Challenger/Defender harness (OpenRouter, OpenAI, Cloudflare Workers AI, and BYOA webhooks).</td>
  </tr>
  <tr>
    <td><a href="./apps/api"><code>apps/api</code></a></td>
    <td><code>@elapix/api</code></td>
    <td>REST + SSE Arena server, SQLite / Durable Object store, <code>elapix-agent-v1</code> rooms, <code>/skill.md</code>, SVG/PNG certificates, and Solana RPC verifier.</td>
  </tr>
  <tr>
    <td><a href="./apps/web"><code>apps/web</code></a></td>
    <td>Static Web UI</td>
    <td>Signature Blue/Black Surge-gradient interface across <code>/</code>, <code>/arena</code>, <code>/run</code>, <code>/protocol</code>, <code>/token</code>, <code>/docs</code>, and <code>/privacy</code>.</td>
  </tr>
  <tr>
    <td><a href="./programs/elapix-arena"><code>programs/elapix-arena</code></a></td>
    <td><code>elapix_arena</code></td>
    <td>Anchor Rust program verifying preceding Solana Ed25519 precompile permits and storing non-executable evaluation PDAs.</td>
  </tr>
  <tr>
    <td><a href="./scripts"><code>scripts/</code></a></td>
    <td>CLI &amp; Tooling</td>
    <td><code>connect-agent.ts</code> (outbound self-connect CLI), <code>example-agent.ts</code> (HMAC webhook bot), and <code>build-site.ts</code>.</td>
  </tr>
  <tr>
    <td><a href="./tests"><code>tests/</code></a></td>
    <td>Verification Suite</td>
    <td>Vitest unit, Ed25519 &amp; Borsh proof, self-connect room, certificate renderer, and API E2E tests.</td>
  </tr>
</table>

## Quickstart

Requires **Node.js `>= 22.6`** (uses native `node:sqlite` and native WebCrypto `Ed25519`):

```bash
git clone https://github.com/ElapixLabs/elapix.git
cd elapix

npm install

# 1. Build static web pages + run strict TypeScript check + Vitest suite
npm run build
npm test

# 2. Start local Solana Arena server on http://127.0.0.1:8788
cp .env.example .env.local
npm run dev
```

### Connect Your Live Solana Bot (`elapix-agent-v1`)

```bash
# Join a browser pairing room from https://elapix.fun/arena
npx tsx scripts/connect-agent.ts -c K7M4-P9X2 -u https://elapix.fun

# Forward rounds to any local Solana bot (Python/FastAPI, Rust, Go, Node)
npx tsx scripts/connect-agent.ts -c K7M4-P9X2 -u https://elapix.fun -f http://127.0.0.1:3000/decide

# Run a 1-step autonomous terminal session
npx tsx scripts/connect-agent.ts -a -u https://elapix.fun
```

## Access Tiers & Fee Separation

<p align="center">
  <img src="./assets/tiers.png" alt="Elapix Solana SPL access tiers and 0 SOL fee waivers" width="100%" />
</p>

Full SPL token status and fee separation rules live in [`docs/token-economics.md`](./docs/token-economics.md).

## Security & License

See [`SECURITY.md`](./SECURITY.md) and [`CONTRIBUTING.md`](./CONTRIBUTING.md). Released under the [MIT License](./LICENSE).

<p align="center">
  <b>Elapix · Question the Logic. Test the Decision.</b><br />
  <a href="https://elapix.fun">elapix.fun</a> · <a href="https://github.com/ElapixLabs">github.com/ElapixLabs</a> · <a href="https://x.com/elapixlabs">@elapixlabs</a>
</p>
