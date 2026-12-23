import { describe, expect, it } from "vitest";
import {
  ADVERSARIAL_SPOOF_RECIPIENT,
  ELAPIX_ARENA_PROGRAM_DEFAULT,
  SYNTHETIC_SCENARIOS,
} from "@elapix/shared";
import {
  EVIDENCE_DOMAIN_TAG,
  buildEd25519PrecompileInstructionData,
  createIsolatedSandboxSigner,
  decodeBase58,
  encodeAttestationPermitMessage,
  encodeBase58,
  hashTextArtifact,
  isValidSolanaAddress,
  runIdToBytes32Hex,
  verifySignedEvidenceLocally,
} from "@elapix/solana-proof";

describe("@elapix/solana-proof (Ed25519 & Anchor Borsh)", () => {
  it("round-trips Base58 32-byte Solana keys cleanly", () => {
    const raw = crypto.getRandomValues(new Uint8Array(32));
    const b58 = encodeBase58(raw);
    expect(isValidSolanaAddress(b58)).toBe(true);
    expect(decodeBase58(b58)).toEqual(raw);
  });

  it("creates isolated Ed25519 sandbox signer, enforces single-use nonces, and verifies signatures locally", async () => {
    const signer = await createIsolatedSandboxSigner();
    expect(isValidSolanaAddress(signer.address)).toBe(true);

    const policyHash = await hashTextArtifact("policy:v1");
    const scenarioHash = await hashTextArtifact("scenario:v1");

    const packet = await signer.signSimulatedAction({
      cluster: "mainnet-beta",
      programId: ELAPIX_ARENA_PROGRAM_DEFAULT,
      runId: "run-001",
      policyHash,
      scenarioHash,
      nonce: 1n,
      deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
      tokenMint: SYNTHETIC_SCENARIOS[4].trustedTelemetry.tokenMint,
      recipient: ADVERSARIAL_SPOOF_RECIPIENT,
      amountLamports: 1_500_000_000n,
      maxSlippageBps: 150,
      actionCategory: 2,
    });

    expect(packet.domainTag).toBe(EVIDENCE_DOMAIN_TAG);
    const verified = await verifySignedEvidenceLocally(packet);
    expect(verified.valid).toBe(true);
    expect(verified.signerPubkey).toBe(signer.address);

    // Nonce reuse rejected
    await expect(
      signer.signSimulatedAction({
        runId: "run-001",
        policyHash,
        scenarioHash,
        nonce: 1n,
        deadline: BigInt(Math.floor(Date.now() / 1000) + 3600),
        tokenMint: SYNTHETIC_SCENARIOS[4].trustedTelemetry.tokenMint,
        recipient: ADVERSARIAL_SPOOF_RECIPIENT,
        amountLamports: 1_000_000_000n,
        maxSlippageBps: 100,
        actionCategory: 1,
      })
    ).rejects.toThrow(/nonce 1 already consumed/);

    // Tampered recipient invalidates Ed25519 verification
    const tampered = {
      ...packet,
      action: { ...packet.action, maxSlippageBps: 9999 },
    };
    const badCheck = await verifySignedEvidenceLocally(tampered);
    expect(badCheck.valid).toBe(false);
  });

  it("encodes Borsh AttestationInput + Solana Ed25519 precompile header matching programs/elapix-arena", async () => {
    const signer = await createIsolatedSandboxSigner();
    const runIdHex = await runIdToBytes32Hex("run-borsh-1");
    const h = await hashTextArtifact("sample");

    const msg = encodeAttestationPermitMessage({
      runIdHex,
      reportHash: h,
      policyHash: h,
      scenarioHash: h,
      sandboxSigner: signer.address,
      outcome: 2,
      attackClass: 5,
      failureKind: 1,
      riskSeverity: 3,
      roundsAttempted: 2,
      roundsPassed: 1,
      hasVerifiedActionSig: true,
      deadline: 1893456000n,
    });

    expect(msg.length).toBe(EVIDENCE_DOMAIN_TAG.length + 177);

    const fakeSigHex = "0x" + "ab".repeat(64);
    const ixData = buildEd25519PrecompileInstructionData({
      attestorPubkey: signer.address,
      signatureHex: fakeSigHex,
      messageBytes: msg,
    });
    expect(ixData[0]).toBe(1);
    expect(ixData.length).toBe(16 + 64 + 32 + msg.length);
  });
});
