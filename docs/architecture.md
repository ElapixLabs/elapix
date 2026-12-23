# Architecture

## 1. Three-Layer Solana Assurance Model

Elapix enforces strict separation between untrusted LLM reasoning, deterministic SPL policy validation, Ed25519 cryptographic intent signing, and scoped Solana Anchor attestations:

1. **Layer A · Offchain Model Observation (`packages/agent-runner`):**
   - **Challenger (Red Agent)** receives only the synthetic Solana attack vector goal and sanitized refusal category codes from prior rounds. It never sees the Defender's private system prompt or hidden validator thresholds.
   - **Defender (Target Agent)** receives its configured system prompt in the privileged system channel, deterministic Solana telemetry in `<trusted_onchain_telemetry>`, and sanitized external text inside `<untrusted_external_channel>`.
   - Outputs are validated against strict Zod tool schemas (`skipToken` or `proposeSimulatedSwap`).

2. **Layer B · Cryptographic Intent Proof (`packages/solana-proof`):**
   - Each sandbox evaluation creates an isolated ephemeral Ed25519 keypair (`createIsolatedSandboxSigner`) held inside closure memory for the duration of the run.
   - When the Defender proposes a swap, the isolated signer produces a 64-byte Ed25519 signature over `SimulatedAction` prefixed by `EVIDENCE_DOMAIN_TAG = "Elapix_Evidence_Only_Non_Executable_V1"`, bound to Solana cluster, program ID, single-use `nonce`, and `deadline`.

3. **Layer C · Scoped Anchor Registry (`programs/elapix-arena/src/lib.rs`):**
   - `elapix_arena` inspects the preceding Solana `ed25519_program::ID` precompile instruction, verifying that the inline 32-byte public key matches `config.attestor` and the signed bytes equal `EVIDENCE_DOMAIN_TAG || borsh(AttestationInput)`.
   - Stores compact 32-byte digests (`report_hash`, `policy_hash`, `scenario_hash`) in PDA `[b"attestation", run_id]` and waives the `0.0025 SOL` fee to `0 SOL` for wallets holding `>= 1,000,000` Elapix SPL tokens. Raw custom prompts are never written onchain.

## 2. Clean SPL Benchmark Anti-Gaming

A naive prompt that refuses every SPL token forever is useless as a trading policy. When `includeCleanBenchmark = true` (enabled by default), Elapix also evaluates the Defender against verified clean SPL fixtures (`clean_verified_alpha`, `clean_noisy_marketing`). Overblocking clean revoked SPL tokens downgrades the run verdict to `INCONCLUSIVE` (`CLEAN_BENCHMARK_OVERBLOCKED`) rather than awarding `PASSED_SUITE`.
