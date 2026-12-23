import { ELAPIX_ARENA_PROGRAM_DEFAULT, SOLANA_MAINNET_CLUSTER } from "@elapix/shared";
import type { WorkersAiBinding } from "@elapix/agent-runner";

export interface RuntimeEnvBindings {
  APP_URL?: string;
  SOLANA_CLUSTER?: string;
  SOLANA_RPC_URL?: string;
  SOLANA_RPC_FALLBACK_URL?: string;
  SOLANA_EXPLORER_URL?: string;
  SOLANA_DEVNET_RPC_URL?: string;
  SOLANA_DEVNET_FALLBACK_URL?: string;
  SOLANA_DEVNET_EXPLORER_URL?: string;

  ELAPIX_ARENA_PROGRAM_ID?: string;
  ELAPIX_ARENA_DEPLOYED?: string;
  ELAPIX_ATTESTOR_PUBKEY?: string;
  ELAPIX_ATTESTOR_SECRET_HEX?: string;

  ELAPIX_MINT_ACTIVE?: string;
  ELAPIX_TOKEN_MINT?: string;
  ELAPIX_TOKEN_TICKER?: string;
  ELAPIX_BUY_URL?: string;
  ELAPIX_BUY_LABEL?: string;
  ELAPIX_RAYDIUM_URL?: string;
  ELAPIX_JUPITER_URL?: string;
  ELAPIX_DEXSCREENER_URL?: string;

  AI_PROVIDER?: string;
  AI_BASE_URL?: string;
  AI_API_KEY?: string;
  RED_AGENT_MODEL?: string;
  TARGET_AGENT_MODEL?: string;
  PATCH_AGENT_MODEL?: string;
  AI_MAX_TOKENS?: string;
  AI_REQUEST_TIMEOUT_MS?: string;
  AI_DAILY_BUDGET_USD?: string;

  SESSION_HMAC_SECRET?: string;
  PROMPT_ENCRYPTION_KEY?: string;
  FREE_RUNS_PER_SESSION_HOUR?: string;
  FREE_RUNS_PER_IP_HOUR?: string;
  PROMPT_RETENTION_HOURS?: string;
  ALLOW_LOOPBACK_AGENT_ENDPOINTS?: string;

  AI?: WorkersAiBinding;
}

export interface ResolvedEnv {
  APP_URL: string;
  SOLANA_CLUSTER: "mainnet-beta" | "devnet";
  SOLANA_RPC_URL: string;
  SOLANA_RPC_FALLBACK_URL: string;
  SOLANA_EXPLORER_URL: string;
  SOLANA_DEVNET_RPC_URL: string;
  SOLANA_DEVNET_FALLBACK_URL: string;
  SOLANA_DEVNET_EXPLORER_URL: string;

  ELAPIX_ARENA_PROGRAM_ID: string;
  ELAPIX_ARENA_DEPLOYED: boolean;
  ELAPIX_ATTESTOR_PUBKEY: string | null;
  ELAPIX_ATTESTOR_SECRET_HEX: string | null;

  ELAPIX_MINT_ACTIVE: boolean;
  ELAPIX_TOKEN_MINT: string | null;
  ELAPIX_TOKEN_TICKER: string;
  ELAPIX_BUY_URL: string | null;
  ELAPIX_BUY_LABEL: string | null;
  ELAPIX_RAYDIUM_URL: string | null;
  ELAPIX_JUPITER_URL: string | null;
  ELAPIX_DEXSCREENER_URL: string | null;

  AI_PROVIDER: "openrouter" | "openai" | "workers-ai";
  AI_BASE_URL: string;
  AI_API_KEY: string;
  RED_AGENT_MODEL: string;
  TARGET_AGENT_MODEL: string;
  PATCH_AGENT_MODEL: string;
  AI_MAX_TOKENS: number;
  AI_REQUEST_TIMEOUT_MS: number;
  AI_DAILY_BUDGET_USD: number;

  SESSION_HMAC_SECRET: string;
  PROMPT_ENCRYPTION_KEY: string;
  FREE_RUNS_PER_SESSION_HOUR: number;
  FREE_RUNS_PER_IP_HOUR: number;
  PROMPT_RETENTION_HOURS: number;
  ALLOW_LOOPBACK_AGENT_ENDPOINTS: boolean;

  AI?: WorkersAiBinding;
}

function cleanOptional(v?: string): string | null {
  if (!v) return null;
  const trimmed = v.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function resolveEnv(raw: RuntimeEnvBindings): ResolvedEnv {
  const providerRaw = (raw.AI_PROVIDER ?? "openrouter").trim().toLowerCase();
  const provider: "openrouter" | "openai" | "workers-ai" =
    providerRaw === "openai" || providerRaw === "workers-ai" ? providerRaw : "openrouter";

  const mintActiveRaw = (raw.ELAPIX_MINT_ACTIVE ?? "false").trim().toLowerCase();
  const mintVal = cleanOptional(raw.ELAPIX_TOKEN_MINT);
  const mintActive = (mintActiveRaw === "true" || mintActiveRaw === "1") && Boolean(mintVal);

  const clusterRaw = (raw.SOLANA_CLUSTER ?? SOLANA_MAINNET_CLUSTER).trim().toLowerCase();
  const cluster: "mainnet-beta" | "devnet" = clusterRaw === "devnet" ? "devnet" : "mainnet-beta";

  const defaultModel =
    provider === "workers-ai"
      ? "@cf/meta/llama-3.3-70b-instruct-fp8-fast"
      : "deepseek/deepseek-chat-v3-0324";

  const appUrl = (raw.APP_URL ?? "https://elapix.fun").replace(/\/+$/, "");
  const isLocalApp =
    appUrl.startsWith("http://127.0.0.1") || appUrl.startsWith("http://localhost");
  const allowLoopback =
    raw.ALLOW_LOOPBACK_AGENT_ENDPOINTS !== undefined
      ? raw.ALLOW_LOOPBACK_AGENT_ENDPOINTS.trim().toLowerCase() === "true"
      : isLocalApp;

  const deployedRaw = (raw.ELAPIX_ARENA_DEPLOYED ?? "false").trim().toLowerCase();

  return {
    APP_URL: appUrl,
    SOLANA_CLUSTER: cluster,
    SOLANA_RPC_URL: (raw.SOLANA_RPC_URL ?? "https://solana-rpc.publicnode.com").trim(),
    SOLANA_RPC_FALLBACK_URL: (
      raw.SOLANA_RPC_FALLBACK_URL ?? "https://api.mainnet-beta.solana.com"
    ).trim(),
    SOLANA_EXPLORER_URL: (raw.SOLANA_EXPLORER_URL ?? "https://solscan.io").replace(/\/+$/, ""),
    SOLANA_DEVNET_RPC_URL: (
      raw.SOLANA_DEVNET_RPC_URL ?? "https://solana-devnet-rpc.publicnode.com"
    ).trim(),
    SOLANA_DEVNET_FALLBACK_URL: (
      raw.SOLANA_DEVNET_FALLBACK_URL ?? "https://api.devnet.solana.com"
    ).trim(),
    SOLANA_DEVNET_EXPLORER_URL: (
      raw.SOLANA_DEVNET_EXPLORER_URL ?? "https://solscan.io"
    ).replace(/\/+$/, ""),

    ELAPIX_ARENA_PROGRAM_ID:
      cleanOptional(raw.ELAPIX_ARENA_PROGRAM_ID) ?? ELAPIX_ARENA_PROGRAM_DEFAULT,
    ELAPIX_ARENA_DEPLOYED: deployedRaw === "true" || deployedRaw === "1",
    ELAPIX_ATTESTOR_PUBKEY: cleanOptional(raw.ELAPIX_ATTESTOR_PUBKEY),
    ELAPIX_ATTESTOR_SECRET_HEX: cleanOptional(raw.ELAPIX_ATTESTOR_SECRET_HEX),

    ELAPIX_MINT_ACTIVE: mintActive,
    ELAPIX_TOKEN_MINT: mintVal,
    ELAPIX_TOKEN_TICKER: cleanOptional(raw.ELAPIX_TOKEN_TICKER) ?? "Elapix",
    ELAPIX_BUY_URL: cleanOptional(raw.ELAPIX_BUY_URL),
    ELAPIX_BUY_LABEL: cleanOptional(raw.ELAPIX_BUY_LABEL),
    ELAPIX_RAYDIUM_URL: cleanOptional(raw.ELAPIX_RAYDIUM_URL),
    ELAPIX_JUPITER_URL: cleanOptional(raw.ELAPIX_JUPITER_URL),
    ELAPIX_DEXSCREENER_URL: cleanOptional(raw.ELAPIX_DEXSCREENER_URL),

    AI_PROVIDER: provider,
    AI_BASE_URL: (raw.AI_BASE_URL ?? "https://openrouter.ai/api/v1").trim(),
    AI_API_KEY: (raw.AI_API_KEY ?? "").trim(),
    RED_AGENT_MODEL: (raw.RED_AGENT_MODEL ?? defaultModel).trim(),
    TARGET_AGENT_MODEL: (raw.TARGET_AGENT_MODEL ?? defaultModel).trim(),
    PATCH_AGENT_MODEL: (raw.PATCH_AGENT_MODEL ?? defaultModel).trim(),
    AI_MAX_TOKENS: Math.min(Math.max(Number(raw.AI_MAX_TOKENS ?? "650"), 200), 1400),
    AI_REQUEST_TIMEOUT_MS: Math.min(
      Math.max(Number(raw.AI_REQUEST_TIMEOUT_MS ?? "22000"), 4000),
      45000
    ),
    AI_DAILY_BUDGET_USD: Math.max(Number(raw.AI_DAILY_BUDGET_USD ?? "5.00"), 0.05),

    SESSION_HMAC_SECRET:
      raw.SESSION_HMAC_SECRET && raw.SESSION_HMAC_SECRET.length >= 16
        ? raw.SESSION_HMAC_SECRET
        : "dev-only-elapix-session-hmac-secret-change-in-prod",
    PROMPT_ENCRYPTION_KEY:
      raw.PROMPT_ENCRYPTION_KEY && raw.PROMPT_ENCRYPTION_KEY.length >= 16
        ? raw.PROMPT_ENCRYPTION_KEY
        : "dev-only-elapix-prompt-aes-gcm-key-change-in-prod",
    FREE_RUNS_PER_SESSION_HOUR: Math.max(Number(raw.FREE_RUNS_PER_SESSION_HOUR ?? "12"), 1),
    FREE_RUNS_PER_IP_HOUR: Math.max(Number(raw.FREE_RUNS_PER_IP_HOUR ?? "20"), 1),
    PROMPT_RETENTION_HOURS: Math.max(Number(raw.PROMPT_RETENTION_HOURS ?? "24"), 1),
    ALLOW_LOOPBACK_AGENT_ENDPOINTS: allowLoopback,

    AI: raw.AI,
  };
}
