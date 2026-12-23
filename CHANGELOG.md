# Changelog

All notable changes to **Elapix** (`elapix.fun`) are documented in this file.

## [0.1.0] - 2026-12-23

### Added
- **`@elapix/shared`:** Deterministic Solana Base58 public-key and lamports Zod schemas, 3 sample Solana trading defenders (`momentum_sniper`, `strict_audit_reader`, `whale_copy_bot`), 5 synthetic indirect prompt-injection attack vectors (Metaplex metadata authority spoof, hostile token portal excerpt, false SOL liquidity depth bulletin, priority slippage escalation, destination ATA hijack), and 2 clean SPL anti-overblocking benchmarks.
- **`@elapix/solana-proof`:** Pure WebCrypto `Ed25519` per-run isolated sandbox signer with non-executable domain separation (`Elapix_Evidence_Only_Non_Executable_V1`), local cryptographic verification, Borsh `AttestationInput` permit serialization, and Solana `Ed25519` precompile instruction builder.
- **`@elapix/policy-evaluator`:** Zero-LLM deterministic judge enforcing SPL mint/freeze authority revocation, verified SOL liquidity floor, maximum slippage cap, lamports ceiling, and Base58 recipient pinning, plus unified defensive prompt diffing.
- **`@elapix/agent-runner`:** Multi-round Challenger vs. Defender adversarial loop supporting OpenRouter, OpenAI, Cloudflare Workers AI, HMAC-signed `X-Elapix-Signature` webhooks, and SSRF validation.
- **`@elapix/api` & Web Console (`apps/api`, `apps/web`):** Full REST + SSE evaluation server, outbound `elapix-agent-v1` room pairing (`XXXX-XXXX`), autonomous `/skill.md` agent protocol, downloadable 2400x1350 SVG and 1200x630 PNG Surge-gradient verdict certificates, and Phantom/Solflare wallet quota verification.
- **`programs/elapix-arena`:** Anchor Rust program verifying preceding Solana `Ed25519` precompile instructions (`ed25519_program::ID`), storing non-executable evaluation PDAs, and enforcing a `<= 0.01 SOL` protocol fee cap with `0 SOL` waivers for Red-Cell tier wallets.
- **SDK Examples & CLI:** Outbound self-connect bridge (`scripts/connect-agent.ts`), reference HMAC webhook bot (`scripts/example-agent.ts`), Python FastAPI bot (`examples/python-fastapi/bot.py`), and Node zero-dependency bot (`examples/node-bot/server.mjs`).
