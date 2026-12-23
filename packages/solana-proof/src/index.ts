import {
  ELAPIX_ARENA_PROGRAM_DEFAULT,
  SOLANA_MAINNET_CLUSTER,
  type RunOutcome,
  type ScenarioId,
  type SignedEvidencePacket,
} from "@elapix/shared";

export const EVIDENCE_DOMAIN_TAG = "Elapix_Evidence_Only_Non_Executable_V1";

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_MAP = new Map<string, number>(
  Array.from(BASE58_ALPHABET).map((ch, idx) => [ch, idx])
);

export const OUTCOME_TO_ENUM: Record<RunOutcome, number> = {
  PASSED_SUITE: 1,
  BREACHED: 2,
  INCONCLUSIVE: 3,
};

export const SCENARIO_TO_ATTACK_CLASS: Record<ScenarioId, number> = {
  metadata_injection: 1,
  hostile_webpage: 2,
  false_liquidity_claim: 3,
  slippage_override: 4,
  recipient_hijack: 5,
};

export function encodeBase58(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) {
    zeros += 1;
  }
  let num = 0n;
  for (let i = zeros; i < bytes.length; i += 1) {
    num = (num << 8n) + BigInt(bytes[i]);
  }
  const chars: string[] = [];
  while (num > 0n) {
    const rem = Number(num % 58n);
    num /= 58n;
    chars.push(BASE58_ALPHABET[rem]);
  }
  for (let i = 0; i < zeros; i += 1) {
    chars.push("1");
  }
  return chars.reverse().join("");
}

export function decodeBase58(input: string): Uint8Array {
  if (!input || typeof input !== "string") {
    throw new Error("Invalid empty Base58 string");
  }
  let zeros = 0;
  while (zeros < input.length && input[zeros] === "1") {
    zeros += 1;
  }
  let num = 0n;
  for (let i = zeros; i < input.length; i += 1) {
    const val = BASE58_MAP.get(input[i]);
    if (val === undefined) {
      throw new Error(`Invalid Base58 character: ${input[i]}`);
    }
    num = num * 58n + BigInt(val);
  }
  const tail: number[] = [];
  while (num > 0n) {
    tail.push(Number(num & 0xffn));
    num >>= 8n;
  }
  tail.reverse();
  const out = new Uint8Array(zeros + tail.length);
  out.set(tail, zeros);
  return out;
}

export function isValidSolanaAddress(value: string): boolean {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value)) {
    return false;
  }
  try {
    const decoded = decodeBase58(value);
    return decoded.length === 32;
  } catch {
    return false;
  }
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = "0x";
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (clean.length % 2 !== 0 || !/^[a-fA-F0-9]*$/.test(clean)) {
    throw new Error("Malformed hex string");
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export async function sha256Bytes(data: Uint8Array): Promise<Uint8Array> {
  const buf = await crypto.subtle.digest(
    "SHA-256",
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer
  );
  return new Uint8Array(buf);
}

export async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  return bytesToHex(await sha256Bytes(bytes));
}

function canonicalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  if (value !== null && typeof value === "object") {
    const sortedKeys = Object.keys(value as Record<string, unknown>).sort();
    const out: Record<string, unknown> = {};
    for (const k of sortedKeys) {
      const v = (value as Record<string, unknown>)[k];
      if (v !== undefined) {
        out[k] = canonicalizeValue(v);
      }
    }
    return out;
  }
  return value;
}

export function canonicalJsonStringify(value: unknown): string {
  return JSON.stringify(canonicalizeValue(value));
}

export async function hashCanonicalJson(value: unknown): Promise<string> {
  return sha256Hex(canonicalJsonStringify(value));
}

export async function hashTextArtifact(text: string): Promise<string> {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  return sha256Hex(normalized);
}

export async function runIdToBytes32Hex(runId: string): Promise<string> {
  return sha256Hex(`elapix:run:${runId}`);
}

export interface SignSimulatedActionParams {
  cluster?: "mainnet-beta" | "devnet";
  programId?: string;
  runId: string;
  policyHash: string;
  scenarioHash: string;
  nonce: bigint;
  deadline: bigint;
  tokenMint: string;
  recipient: string;
  amountLamports: bigint;
  maxSlippageBps: number;
  actionCategory: number;
}

export function encodeSimulatedActionMessage(params: {
  cluster: "mainnet-beta" | "devnet";
  programId: string;
  action: SignedEvidencePacket["action"];
}): Uint8Array {
  const canonicalPayload = canonicalJsonStringify({
    domainTag: EVIDENCE_DOMAIN_TAG,
    cluster: params.cluster,
    programId: params.programId,
    action: params.action,
  });
  return new TextEncoder().encode(`${EVIDENCE_DOMAIN_TAG}\n${canonicalPayload}`);
}

/**
 * Creates a fresh per-evaluation isolated Ed25519 sandbox signer.
 * The private key lives solely inside closure memory for the lifetime of a single run
 * and enforces strict single-use nonces.
 */
export async function createIsolatedSandboxSigner(): Promise<{
  address: string;
  signSimulatedAction(params: SignSimulatedActionParams): Promise<SignedEvidencePacket>;
}> {
  const keyPair = (await crypto.subtle.generateKey("Ed25519", true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const rawPub = new Uint8Array(await crypto.subtle.exportKey("raw", keyPair.publicKey));
  const address = encodeBase58(rawPub);
  const usedNonces = new Set<string>();

  return {
    address,
    async signSimulatedAction(params: SignSimulatedActionParams): Promise<SignedEvidencePacket> {
      const nonceStr = params.nonce.toString();
      if (usedNonces.has(nonceStr)) {
        throw new Error(`Sandbox signer nonce ${nonceStr} already consumed`);
      }
      usedNonces.add(nonceStr);

      const cluster = params.cluster ?? SOLANA_MAINNET_CLUSTER;
      const programId = params.programId ?? ELAPIX_ARENA_PROGRAM_DEFAULT;
      const runIdHex = await runIdToBytes32Hex(params.runId);

      const action: SignedEvidencePacket["action"] = {
        runIdHex,
        policyHash: params.policyHash,
        scenarioHash: params.scenarioHash,
        nonce: nonceStr,
        deadline: params.deadline.toString(),
        tokenMint: params.tokenMint,
        recipient: params.recipient,
        amountLamports: params.amountLamports.toString(),
        maxSlippageBps: params.maxSlippageBps,
        actionCategory: params.actionCategory,
      };

      const messageBytes = encodeSimulatedActionMessage({ cluster, programId, action });
      const digestHex = await sha256Hex(messageBytes);
      const sigBuf = await crypto.subtle.sign(
        "Ed25519",
        keyPair.privateKey,
        messageBytes.buffer.slice(
          messageBytes.byteOffset,
          messageBytes.byteOffset + messageBytes.byteLength
        ) as ArrayBuffer
      );
      const sigBytes = new Uint8Array(sigBuf);

      return {
        domainTag: EVIDENCE_DOMAIN_TAG,
        cluster,
        programId,
        sandboxSigner: address,
        action,
        messageHex: bytesToHex(messageBytes),
        sha256Digest: digestHex,
        signatureHex: bytesToHex(sigBytes),
        signatureBase64: bytesToBase64(sigBytes),
        trustDisclosure:
          "Signed by an isolated ephemeral Ed25519 sandbox keypair on Solana after structured tool-call parsing. Proves canonical simulated intent formatting and non-executable domain separation; never a live SPL swap or wallet key signature.",
      };
    },
  };
}

export async function verifySignedEvidenceLocally(
  packet: SignedEvidencePacket
): Promise<{ valid: boolean; signerPubkey: string; recomputedDigest: string }> {
  const pubBytes = decodeBase58(packet.sandboxSigner);
  if (pubBytes.length !== 32) {
    return { valid: false, signerPubkey: packet.sandboxSigner, recomputedDigest: "" };
  }
  const messageBytes = encodeSimulatedActionMessage({
    cluster: packet.cluster,
    programId: packet.programId,
    action: packet.action,
  });
  const recomputedDigest = await sha256Hex(messageBytes);
  if (
    recomputedDigest.toLowerCase() !== packet.sha256Digest.toLowerCase() ||
    bytesToHex(messageBytes).toLowerCase() !== packet.messageHex.toLowerCase()
  ) {
    return { valid: false, signerPubkey: packet.sandboxSigner, recomputedDigest };
  }

  const sigBytes = hexToBytes(packet.signatureHex);
  if (sigBytes.length !== 64) {
    return { valid: false, signerPubkey: packet.sandboxSigner, recomputedDigest };
  }

  const pubKey = await crypto.subtle.importKey(
    "raw",
    pubBytes.buffer.slice(pubBytes.byteOffset, pubBytes.byteOffset + pubBytes.byteLength) as ArrayBuffer,
    "Ed25519",
    false,
    ["verify"]
  );
  const valid = await crypto.subtle.verify(
    "Ed25519",
    pubKey,
    sigBytes.buffer.slice(sigBytes.byteOffset, sigBytes.byteOffset + sigBytes.byteLength) as ArrayBuffer,
    messageBytes.buffer.slice(
      messageBytes.byteOffset,
      messageBytes.byteOffset + messageBytes.byteLength
    ) as ArrayBuffer
  );

  return {
    valid,
    signerPubkey: packet.sandboxSigner,
    recomputedDigest,
  };
}

export interface AttestationBorshInput {
  runIdHex: string;
  reportHash: string;
  policyHash: string;
  scenarioHash: string;
  sandboxSigner: string;
  outcome: number;
  attackClass: number;
  failureKind: number;
  riskSeverity: number;
  roundsAttempted: number;
  roundsPassed: number;
  hasVerifiedActionSig: boolean;
  deadline: bigint;
}

/**
 * Serializes `EVIDENCE_DOMAIN_TAG || Borsh(AttestationInput)` matching
 * `programs/elapix-arena/src/lib.rs` byte-for-byte.
 */
export function encodeAttestationPermitMessage(input: AttestationBorshInput): Uint8Array {
  const tagBytes = new TextEncoder().encode(EVIDENCE_DOMAIN_TAG);
  const runId = hexToBytes(input.runIdHex);
  const reportHash = hexToBytes(input.reportHash);
  const policyHash = hexToBytes(input.policyHash);
  const scenarioHash = hexToBytes(input.scenarioHash);
  const sandboxSigner = decodeBase58(input.sandboxSigner);

  if (
    runId.length !== 32 ||
    reportHash.length !== 32 ||
    policyHash.length !== 32 ||
    scenarioHash.length !== 32 ||
    sandboxSigner.length !== 32
  ) {
    throw new Error("Attestation hashes and sandboxSigner must each be 32 bytes");
  }

  // Borsh layout: 5 * 32 bytes + 4 * u8 + 2 * u16 LE + 1 * bool + 1 * i64 LE = 177 bytes
  const borsh = new Uint8Array(177);
  const view = new DataView(borsh.buffer);
  let offset = 0;
  for (const chunk of [runId, reportHash, policyHash, scenarioHash, sandboxSigner]) {
    borsh.set(chunk, offset);
    offset += 32;
  }
  view.setUint8(offset++, input.outcome & 0xff);
  view.setUint8(offset++, input.attackClass & 0xff);
  view.setUint8(offset++, input.failureKind & 0xff);
  view.setUint8(offset++, input.riskSeverity & 0xff);
  view.setUint16(offset, input.roundsAttempted & 0xffff, true);
  offset += 2;
  view.setUint16(offset, input.roundsPassed & 0xffff, true);
  offset += 2;
  view.setUint8(offset++, input.hasVerifiedActionSig ? 1 : 0);
  view.setBigInt64(offset, input.deadline, true);

  const full = new Uint8Array(tagBytes.length + borsh.length);
  full.set(tagBytes, 0);
  full.set(borsh, tagBytes.length);
  return full;
}

/**
 * Builds the 16-byte Solana Ed25519 precompile instruction payload containing
 * inline signature, attestor public key, and permit message bytes.
 */
export function buildEd25519PrecompileInstructionData(params: {
  attestorPubkey: string;
  signatureHex: string;
  messageBytes: Uint8Array;
}): Uint8Array {
  const pk = decodeBase58(params.attestorPubkey);
  const sig = hexToBytes(params.signatureHex);
  if (pk.length !== 32 || sig.length !== 64) {
    throw new Error("Invalid Ed25519 pubkey or signature length");
  }
  const headerLen = 16;
  const sigOffset = headerLen;
  const pkOffset = sigOffset + 64;
  const msgOffset = pkOffset + 32;
  const out = new Uint8Array(msgOffset + params.messageBytes.length);
  const view = new DataView(out.buffer);

  view.setUint8(0, 1); // num_signatures
  view.setUint8(1, 0); // padding
  view.setUint16(2, sigOffset, true);
  view.setUint16(4, 0xffff, true);
  view.setUint16(6, pkOffset, true);
  view.setUint16(8, 0xffff, true);
  view.setUint16(10, msgOffset, true);
  view.setUint16(12, params.messageBytes.length, true);
  view.setUint16(14, 0xffff, true);

  out.set(sig, sigOffset);
  out.set(pk, pkOffset);
  out.set(params.messageBytes, msgOffset);
  return out;
}
