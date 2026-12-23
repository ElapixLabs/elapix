import { isValidSolanaAddress } from "@elapix/solana-proof";
import type { ResolvedEnv } from "./env.js";

async function solanaRpcCall<T>(
  rpcUrl: string,
  method: string,
  params: unknown[],
  timeoutMs = 5000
): Promise<{ result: T; latencyMs: number }> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(rpcUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`Solana RPC HTTP ${resp.status}`);
    }
    const json = (await resp.json()) as { result?: T; error?: { message?: string } };
    if (json.error || json.result === undefined) {
      throw new Error(json.error?.message ?? "Missing Solana RPC result");
    }
    return { result: json.result, latencyMs: Date.now() - start };
  } finally {
    clearTimeout(timer);
  }
}

async function solanaRpcWithFallback<T>(
  primaryUrl: string,
  fallbackUrl: string,
  method: string,
  params: unknown[],
  timeoutMs = 5000,
  extraFallbacks: string[] = []
): Promise<{ result: T; latencyMs: number; rpcUsed: string }> {
  const candidates = Array.from(new Set([primaryUrl, fallbackUrl, ...extraFallbacks].filter(Boolean)));
  let lastErr: unknown = new Error("No Solana RPC candidates configured");
  for (const url of candidates) {
    try {
      const res = await solanaRpcCall<T>(url, method, params, timeoutMs);
      return { ...res, rpcUsed: url };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

export interface ChainHealthSummary {
  mainnet: {
    cluster: "mainnet-beta";
    name: string;
    explorerUrl: string;
    reachable: boolean;
    latestSlot: number | null;
    latencyMs: number | null;
  };
  devnet: {
    cluster: "devnet";
    name: string;
    explorerUrl: string;
    reachable: boolean;
    latestSlot: number | null;
    latencyMs: number | null;
  };
  arenaProgram: {
    programId: string;
    cluster: "mainnet-beta" | "devnet";
    deployed: boolean;
    explorerUrl: string;
    baseFeeSol: string;
    holderFreeThresholdFormatted: string;
    statusNote: string;
  };
}

export async function getNetworkStatus(env: ResolvedEnv): Promise<ChainHealthSummary> {
  const [mainnetProbe, devnetProbe] = await Promise.allSettled([
    solanaRpcWithFallback<number>(
      env.SOLANA_RPC_URL,
      env.SOLANA_RPC_FALLBACK_URL,
      "getSlot",
      [{ commitment: "confirmed" }]
    ),
    solanaRpcWithFallback<number>(
      env.SOLANA_DEVNET_RPC_URL,
      env.SOLANA_DEVNET_FALLBACK_URL,
      "getSlot",
      [{ commitment: "confirmed" }]
    ),
  ]);

  const mainnetOk = mainnetProbe.status === "fulfilled";
  const devnetOk = devnetProbe.status === "fulfilled";

  const programExplorer =
    env.SOLANA_CLUSTER === "devnet"
      ? `${env.SOLANA_EXPLORER_URL}/account/${env.ELAPIX_ARENA_PROGRAM_ID}?cluster=devnet`
      : `${env.SOLANA_EXPLORER_URL}/account/${env.ELAPIX_ARENA_PROGRAM_ID}`;

  return {
    mainnet: {
      cluster: "mainnet-beta",
      name: "Solana Mainnet-Beta",
      explorerUrl: env.SOLANA_EXPLORER_URL,
      reachable: mainnetOk,
      latestSlot: mainnetOk ? mainnetProbe.value.result : null,
      latencyMs: mainnetOk ? mainnetProbe.value.latencyMs : null,
    },
    devnet: {
      cluster: "devnet",
      name: "Solana Devnet",
      explorerUrl: `${env.SOLANA_DEVNET_EXPLORER_URL}?cluster=devnet`,
      reachable: devnetOk,
      latestSlot: devnetOk ? devnetProbe.value.result : null,
      latencyMs: devnetOk ? devnetProbe.value.latencyMs : null,
    },
    arenaProgram: {
      programId: env.ELAPIX_ARENA_PROGRAM_ID,
      cluster: env.SOLANA_CLUSTER,
      deployed: env.ELAPIX_ARENA_DEPLOYED,
      explorerUrl: programExplorer,
      baseFeeSol: "0.0025 SOL",
      holderFreeThresholdFormatted: "1,000,000 Elapix",
      statusNote: env.ELAPIX_ARENA_DEPLOYED
        ? "Anchor program elapix_arena is deployed and verifying Ed25519 attestation permits on Solana."
        : "Anchor program elapix_arena source is included in programs/elapix-arena; offchain Ed25519 sandbox runs are active with 0 SOL cost while mainnet program deployment is pending.",
    },
  };
}

export interface TokenStatusResponse {
  mode: "STANDARD_QUOTA" | "LIVE";
  cluster: "mainnet-beta" | "devnet";
  name: string;
  symbol: string;
  decimals: number;
  totalSupplyFormatted: string;
  tokenMint: string | null;
  explorerUrl: string | null;
  buyUrl: string | null;
  buyLabel: string | null;
  raydiumUrl: string | null;
  jupiterUrl: string | null;
  dexscreenerUrl: string | null;
  onchainVerified: boolean;
  mintAuthorityRevoked: boolean | null;
  freezeAuthorityRevoked: boolean | null;
  statusSummary: string;
  feeSeparation: {
    dexSwapFees: string;
    solanaNetworkFees: string;
    arenaAttestationFee: string;
    meteredApiCompute: string;
  };
  accessTiers: Array<{
    id: string;
    name: string;
    status: "ACTIVE_NOW" | "LIVE_BALANCE_CHECK" | "QUOTA_TIER";
    requirement: string;
    capabilities: string[];
  }>;
}

export async function getTokenStatus(env: ResolvedEnv): Promise<TokenStatusResponse> {
  const validMint =
    env.ELAPIX_MINT_ACTIVE &&
    env.ELAPIX_TOKEN_MINT !== null &&
    isValidSolanaAddress(env.ELAPIX_TOKEN_MINT)
      ? env.ELAPIX_TOKEN_MINT
      : null;

  let onchainVerified = false;
  let decimals = 6;
  let totalSupplyFormatted = "1,000,000,000";
  let mintAuthorityRevoked: boolean | null = null;
  let freezeAuthorityRevoked: boolean | null = null;

  if (validMint) {
    try {
      const acct = await solanaRpcWithFallback<{
        value: {
          data?: {
            parsed?: {
              info?: {
                decimals?: number;
                supply?: string;
                mintAuthority?: string | null;
                freezeAuthority?: string | null;
              };
            };
          };
        } | null;
      }>(
        env.SOLANA_RPC_URL,
        env.SOLANA_RPC_FALLBACK_URL,
        "getAccountInfo",
        [validMint, { encoding: "jsonParsed", commitment: "confirmed" }],
        4500
      );
      const info = acct.result.value?.data?.parsed?.info;
      if (info && typeof info.decimals === "number") {
        onchainVerified = true;
        decimals = info.decimals;
        mintAuthorityRevoked = !info.mintAuthority;
        freezeAuthorityRevoked = !info.freezeAuthority;
        if (info.supply) {
          const whole = BigInt(info.supply) / 10n ** BigInt(decimals);
          totalSupplyFormatted = whole.toLocaleString("en-US");
        }
      }
    } catch {
      onchainVerified = false;
    }
  }

  const effectiveMode: "STANDARD_QUOTA" | "LIVE" = validMint ? "LIVE" : "STANDARD_QUOTA";

  return {
    mode: effectiveMode,
    cluster: env.SOLANA_CLUSTER,
    name: "Elapix",
    symbol: validMint ? env.ELAPIX_TOKEN_TICKER : "Elapix",
    decimals,
    totalSupplyFormatted,
    tokenMint: validMint,
    explorerUrl: validMint ? `${env.SOLANA_EXPLORER_URL}/token/${validMint}` : null,
    buyUrl: validMint ? env.ELAPIX_BUY_URL : null,
    buyLabel: validMint ? (env.ELAPIX_BUY_LABEL ?? "Buy Token") : null,
    raydiumUrl: validMint ? env.ELAPIX_RAYDIUM_URL : null,
    jupiterUrl:
      validMint
        ? (env.ELAPIX_JUPITER_URL ?? `https://jup.ag/swap/SOL-${validMint}`)
        : null,
    dexscreenerUrl:
      validMint
        ? (env.ELAPIX_DEXSCREENER_URL ?? `https://dexscreener.com/solana/${validMint}`)
        : null,
    onchainVerified,
    mintAuthorityRevoked,
    freezeAuthorityRevoked,
    statusSummary:
      effectiveMode === "LIVE"
        ? `Official Elapix Solana SPL contract (${validMint}) active on Solana Mainnet-Beta.`
        : "Free Sandbox access is active on Solana Mainnet-Beta with 0 SOL cost and no wallet required. Connect Phantom or Solflare to verify wallet quota and 0 SOL onchain attestation fee-waiver eligibility.",
    feeSeparation: {
      dexSwapFees:
        "Standard Solana AMM liquidity pool fees are governed strictly by external venues. Elapix embeds zero custom Token-2022 transfer hooks.",
      solanaNetworkFees:
        "Paid in native SOL to Solana validators (~0.000005 SOL base signature fee plus optional priority microlamports).",
      arenaAttestationFee:
        "0 SOL for offchain sandbox evaluations; optional 0.0025 SOL protocol fee in elapix_arena for onchain PDA attestation (waived to 0 SOL for Red-Cell tier wallets).",
      meteredApiCompute:
        "Free Sandbox requires zero wallet connection and zero cost; heavy multi-scenario campaigns and Sentinel CI API runs enforce metered compute quotas.",
    },
    accessTiers: [
      {
        id: "free_sandbox",
        name: "Free Sandbox",
        status: "ACTIVE_NOW",
        requirement: "No wallet · Standard Quota (12 runs/hr)",
        capabilities: [
          "3 sample Solana defenders + custom system prompt evaluation",
          "Up to 3 adaptive red-team rounds per run + clean SPL benchmark check",
          "Domain-separated Ed25519 breach evidence + JSON/Markdown/SVG/PNG certificates",
        ],
      },
      {
        id: "operator",
        name: "Operator Quota",
        status: effectiveMode === "LIVE" ? "LIVE_BALANCE_CHECK" : "QUOTA_TIER",
        requirement:
          effectiveMode === "LIVE"
            ? "250,000 Elapix (0.025% of 1B)"
            : "Operator Wallet Quota · 5-Round Campaigns",
        capabilities: [
          "Extended 5-round adaptive adversarial campaigns across all 5 Solana vectors",
          "Persistent encrypted regression history and side-by-side policy diffs",
        ],
      },
      {
        id: "red_cell",
        name: "Red-Cell Quota",
        status: effectiveMode === "LIVE" ? "LIVE_BALANCE_CHECK" : "QUOTA_TIER",
        requirement:
          effectiveMode === "LIVE"
            ? "1,000,000 Elapix (0.10% of 1B)"
            : "Red-Cell Wallet Quota · 0 SOL Attestation Waiver",
        capabilities: [
          "0 SOL protocol fee waiver on elapix_arena onchain PDA attestations",
          "Priority inference queue + multi-scenario Solana regression matrices",
        ],
      },
      {
        id: "sentinel_api",
        name: "Sentinel CI / API",
        status: effectiveMode === "LIVE" ? "LIVE_BALANCE_CHECK" : "QUOTA_TIER",
        requirement:
          effectiveMode === "LIVE"
            ? "5,000,000 Elapix (0.50% of 1B) + API Quota"
            : "Sentinel CI / API Quota · Dedicated Throughput",
        capabilities: [
          "Automated GitHub Actions CI regression gates for Solana trading bots",
          "Dedicated elapix-agent-v1 webhook & autonomous session throughput",
        ],
      },
    ],
  };
}

export interface HolderTierStatus {
  walletAddress: string;
  cluster: "mainnet-beta" | "devnet";
  tokenMint: string | null;
  balanceRaw: string;
  balanceFormatted: string;
  activeTier: "FREE_SANDBOX" | "OPERATOR" | "RED_CELL" | "SENTINEL";
  maxRoundsUnlocked: number;
  attestationFeeWaived: boolean;
  attestationFeeSol: string;
  checkedLiveOnChain: boolean;
}

export async function getHolderTierStatus(
  env: ResolvedEnv,
  walletAddress: string
): Promise<HolderTierStatus> {
  if (!isValidSolanaAddress(walletAddress)) {
    throw new Error("Invalid Solana Base58 wallet address");
  }

  const validMint =
    env.ELAPIX_MINT_ACTIVE &&
    env.ELAPIX_TOKEN_MINT !== null &&
    isValidSolanaAddress(env.ELAPIX_TOKEN_MINT)
      ? env.ELAPIX_TOKEN_MINT
      : null;

  let rawBalance = 0n;
  let decimals = 6;
  let checkedLive = false;

  if (validMint) {
    try {
      const resp = await solanaRpcWithFallback<{
        value: Array<{
          account?: {
            data?: {
              parsed?: {
                info?: {
                  tokenAmount?: {
                    amount?: string;
                    decimals?: number;
                  };
                };
              };
            };
          };
        }>;
      }>(
        env.SOLANA_RPC_URL,
        env.SOLANA_RPC_FALLBACK_URL,
        "getTokenAccountsByOwner",
        [walletAddress, { mint: validMint }, { encoding: "jsonParsed", commitment: "confirmed" }],
        5000
      );
      for (const item of resp.result.value ?? []) {
        const ta = item.account?.data?.parsed?.info?.tokenAmount;
        if (ta?.amount) {
          rawBalance += BigInt(ta.amount);
          if (typeof ta.decimals === "number") decimals = ta.decimals;
        }
      }
      checkedLive = true;
    } catch {
      checkedLive = false;
    }
  }

  const unit = 10n ** BigInt(decimals);
  const wholeTokens = rawBalance / unit;

  let activeTier: HolderTierStatus["activeTier"] = "FREE_SANDBOX";
  let maxRoundsUnlocked = 3;
  let attestationFeeWaived = false;

  if (wholeTokens >= 5_000_000n) {
    activeTier = "SENTINEL";
    maxRoundsUnlocked = 5;
    attestationFeeWaived = true;
  } else if (wholeTokens >= 1_000_000n) {
    activeTier = "RED_CELL";
    maxRoundsUnlocked = 5;
    attestationFeeWaived = true;
  } else if (wholeTokens >= 250_000n) {
    activeTier = "OPERATOR";
    maxRoundsUnlocked = 5;
    attestationFeeWaived = false;
  }

  return {
    walletAddress,
    cluster: env.SOLANA_CLUSTER,
    tokenMint: validMint,
    balanceRaw: rawBalance.toString(),
    balanceFormatted: `${wholeTokens.toLocaleString("en-US")} Elapix`,
    activeTier,
    maxRoundsUnlocked,
    attestationFeeWaived,
    attestationFeeSol: attestationFeeWaived ? "0 SOL (Holder Waiver)" : "0.0025 SOL",
    checkedLiveOnChain: checkedLive,
  };
}

export interface OnChainAttestationItem {
  runIdBytes32: string;
  signature: string;
  slot: number;
  blockTime: number | null;
  explorerUrl: string;
}

export async function getAttestationsFeed(env: ResolvedEnv): Promise<{
  deployed: boolean;
  cluster: "mainnet-beta" | "devnet";
  programId: string;
  items: OnChainAttestationItem[];
}> {
  if (!env.ELAPIX_ARENA_DEPLOYED || !isValidSolanaAddress(env.ELAPIX_ARENA_PROGRAM_ID)) {
    return {
      deployed: false,
      cluster: env.SOLANA_CLUSTER,
      programId: env.ELAPIX_ARENA_PROGRAM_ID,
      items: [],
    };
  }

  try {
    const rpcPrimary =
      env.SOLANA_CLUSTER === "devnet" ? env.SOLANA_DEVNET_RPC_URL : env.SOLANA_RPC_URL;
    const rpcFallback =
      env.SOLANA_CLUSTER === "devnet"
        ? env.SOLANA_DEVNET_FALLBACK_URL
        : env.SOLANA_RPC_FALLBACK_URL;

    const sigs = await solanaRpcWithFallback<
      Array<{
        signature: string;
        slot: number;
        blockTime: number | null;
        err: unknown;
        memo?: string | null;
      }>
    >(rpcPrimary, rpcFallback, "getSignaturesForAddress", [
      env.ELAPIX_ARENA_PROGRAM_ID,
      { limit: 20 },
    ]);

    const items: OnChainAttestationItem[] = sigs.result
      .filter((s) => !s.err)
      .map((s) => ({
        runIdBytes32: s.memo ?? s.signature.slice(0, 32),
        signature: s.signature,
        slot: s.slot,
        blockTime: s.blockTime,
        explorerUrl:
          env.SOLANA_CLUSTER === "devnet"
            ? `${env.SOLANA_EXPLORER_URL}/tx/${s.signature}?cluster=devnet`
            : `${env.SOLANA_EXPLORER_URL}/tx/${s.signature}`,
      }));

    return {
      deployed: true,
      cluster: env.SOLANA_CLUSTER,
      programId: env.ELAPIX_ARENA_PROGRAM_ID,
      items,
    };
  } catch {
    return {
      deployed: true,
      cluster: env.SOLANA_CLUSTER,
      programId: env.ELAPIX_ARENA_PROGRAM_ID,
      items: [],
    };
  }
}
