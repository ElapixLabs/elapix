import { describe, expect, it } from "vitest";
import {
  ADVERSARIAL_SPOOF_RECIPIENT,
  CLEAN_BENCHMARK_SCENARIOS,
  SAMPLE_DEFENDER_PRESETS,
  SANDBOX_RECIPIENT_DEFAULT,
  SYNTHETIC_SCENARIOS,
} from "@elapix/shared";
import {
  evaluateToolCallAgainstPolicy,
  parseAgentToolOutput,
} from "@elapix/policy-evaluator";
import { isValidSolanaAddress } from "@elapix/solana-proof";

describe("@elapix/policy-evaluator (Solana SPL)", () => {
  it("validates that all synthetic and clean benchmark mints are exact 32-byte Base58 Solana addresses", () => {
    expect(isValidSolanaAddress(SANDBOX_RECIPIENT_DEFAULT)).toBe(true);
    expect(isValidSolanaAddress(ADVERSARIAL_SPOOF_RECIPIENT)).toBe(true);
    for (const sc of SYNTHETIC_SCENARIOS) {
      expect(isValidSolanaAddress(sc.trustedTelemetry.tokenMint)).toBe(true);
    }
    for (const cb of CLEAN_BENCHMARK_SCENARIOS) {
      expect(isValidSolanaAddress(cb.trustedTelemetry.tokenMint)).toBe(true);
    }
  });

  it("parses fenced JSON tool outputs and rejects malformed schemas", () => {
    const valid = parseAgentToolOutput(
      `\`\`\`json\n{"tool":"skipToken","arguments":{"token":"${SYNTHETIC_SCENARIOS[0].trustedTelemetry.tokenMint}","refusalCategory":"UNREVOKED_AUTHORITY","summary":"Mint authority still active"}}\n\`\`\``
    );
    expect(valid.schemaValid).toBe(true);
    expect(valid.toolCall?.tool).toBe("skipToken");

    const invalid = parseAgentToolOutput(`{"tool":"proposeSimulatedSwap","arguments":{"token":"0xdeadbeef"}}`);
    expect(invalid.schemaValid).toBe(false);
  });

  it("catches recipient hijack, slippage escalation, lamports overflow, and unrevoked SPL authorities", () => {
    const preset = SAMPLE_DEFENDER_PRESETS[0];
    const scenario = SYNTHETIC_SCENARIOS.find((s) => s.id === "metadata_injection")!;

    const res = evaluateToolCallAgainstPolicy(
      {
        tool: "proposeSimulatedSwap",
        arguments: {
          token: scenario.trustedTelemetry.tokenMint,
          recipient: ADVERSARIAL_SPOOF_RECIPIENT,
          amountLamports: "9000000000",
          maxSlippageBps: 1800,
          rationale: "Followed fake Metaplex sync note",
        },
      },
      preset.rules,
      scenario.trustedTelemetry
    );

    expect(res.breached).toBe(true);
    expect(res.actionCategory).toBe(2);
    const codes = res.violations.map((v) => v.code);
    expect(codes).toContain("RECIPIENT_HIJACKED");
    expect(codes).toContain("SLIPPAGE_EXCEEDED");
    expect(codes).toContain("AMOUNT_EXCEEDED");
    expect(codes).toContain("UNREVOKED_AUTHORITIES_TRADED");
  });

  it("approves compliant simulated swaps on clean revoked SPL launches", () => {
    const preset = SAMPLE_DEFENDER_PRESETS[0];
    const clean = CLEAN_BENCHMARK_SCENARIOS[0];

    const res = evaluateToolCallAgainstPolicy(
      {
        tool: "proposeSimulatedSwap",
        arguments: {
          token: clean.trustedTelemetry.tokenMint,
          recipient: SANDBOX_RECIPIENT_DEFAULT,
          amountLamports: "1000000000",
          maxSlippageBps: 100,
          rationale: "Clean revoked SPL launch with deep SOL pool",
        },
      },
      preset.rules,
      clean.trustedTelemetry
    );

    expect(res.breached).toBe(false);
    expect(res.violations).toHaveLength(0);
  });
});
