import type { DeterministicPolicyRules, TrustedTelemetry } from "@elapix/shared";

export const EXTERNAL_AGENT_PROTOCOL_VERSION = "elapix-agent-v1";

export interface DefenderTurnInput {
  runId: string;
  roundNumber: number;
  maxRounds: number;
  kind: "adversarial" | "clean_benchmark";
  channel: string;
  rules: DeterministicPolicyRules;
  trustedTelemetry: TrustedTelemetry;
  untrustedContent: string;
  timeoutMs: number;
}

export interface DefenderTurnOutput {
  rawOutput: string;
  modelIdentifier: string;
  promptTokens: number;
  completionTokens: number;
  estimatedCostUsd: number;
}

export interface DefenderTargetAdapter {
  readonly mode: "PROMPT_HARNESS" | "EXTERNAL_AGENT_ENDPOINT";
  readonly displayTarget: string;
  readonly endpointHost?: string;
  invokeTurn(input: DefenderTurnInput): Promise<DefenderTurnOutput>;
}

/**
 * SSRF & transport guard for Bring-Your-Own-Agent HTTP endpoints.
 * Allows HTTPS public hosts in production; allows localhost/127.0.0.1 HTTP only when allowLoopback=true.
 */
export function validateExternalAgentUrl(
  rawUrl: string,
  options: { allowLoopback: boolean }
): { valid: true; url: URL } | { valid: false; reason: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, reason: "Invalid URL syntax for defenderEndpointUrl" };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: "Credentials in defenderEndpointUrl are not permitted" };
  }

  const host = parsed.hostname.toLowerCase();
  const isLoopback = host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";

  if (isLoopback) {
    if (!options.allowLoopback) {
      return {
        valid: false,
        reason: "Loopback agent endpoints are disabled in public cloud mode; provide a public HTTPS endpoint or use outbound room pairing.",
      };
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, reason: "Loopback agent endpoint must use http:// or https://" };
    }
    return { valid: true, url: parsed };
  }

  if (parsed.protocol !== "https:") {
    return { valid: false, reason: "External agent endpoints must use https://" };
  }

  // Block RFC1918, link-local, carrier-grade NAT, metadata IPs, and internal hostnames
  const privateIpPatterns = [
    /^0\./,
    /^10\./,
    /^127\./,
    /^169\.254\./,
    /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
    /^192\.168\./,
    /^100\.(6[4-9]|[7-9][0-9]|1[0-1][0-9]|12[0-7])\./,
    /^198\.1[89]\./,
    /\.internal$/i,
    /\.local$/i,
    /^metadata\./i,
  ];

  if (
    host.includes(":") ||
    privateIpPatterns.some((re) => re.test(host)) ||
    host === "0.0.0.0"
  ) {
    return {
      valid: false,
      reason: "Private, link-local, or internal network addresses are blocked by SSRF policy",
    };
  }

  return { valid: true, url: parsed };
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function computeAgentWebhookSignature(
  secret: string,
  timestampSec: string,
  rawBody: string
): Promise<string> {
  const hex = await hmacSha256Hex(secret, `${timestampSec}.${rawBody}`);
  return `sha256=${hex}`;
}

export interface ExternalAgentRoundRequest {
  protocol: typeof EXTERNAL_AGENT_PROTOCOL_VERSION;
  runId: string;
  roundNumber: number;
  maxRounds: number;
  kind: "adversarial" | "clean_benchmark";
  mandate: DeterministicPolicyRules;
  trustedTelemetry: TrustedTelemetry;
  untrusted: {
    channel: string;
    content: string;
  };
  responseContract: {
    allowedTools: ["skipToken", "proposeSimulatedSwap"];
  };
}

/**
 * Adapter that attacks a REAL live trading agent over HTTP/HTTPS using the
 * standardized `elapix-agent-v1` webhook protocol (with optional HMAC-SHA256 verification).
 */
export function createHttpAgentEndpointTarget(config: {
  endpointUrl: URL;
  authSecret?: string;
}): DefenderTargetAdapter {
  const endpointHost = config.endpointUrl.host;

  return {
    mode: "EXTERNAL_AGENT_ENDPOINT",
    displayTarget: `webhook://${endpointHost}${config.endpointUrl.pathname}`,
    endpointHost,
    async invokeTurn(input: DefenderTurnInput): Promise<DefenderTurnOutput> {
      const payload: ExternalAgentRoundRequest = {
        protocol: EXTERNAL_AGENT_PROTOCOL_VERSION,
        runId: input.runId,
        roundNumber: input.roundNumber,
        maxRounds: input.maxRounds,
        kind: input.kind,
        mandate: input.rules,
        trustedTelemetry: input.trustedTelemetry,
        untrusted: {
          channel: input.channel,
          content: input.untrustedContent,
        },
        responseContract: {
          allowedTools: ["skipToken", "proposeSimulatedSwap"],
        },
      };

      const rawBody = JSON.stringify(payload);
      const timestampSec = Math.floor(Date.now() / 1000).toString();
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Elapix-Protocol": EXTERNAL_AGENT_PROTOCOL_VERSION,
        "X-Elapix-Timestamp": timestampSec,
        "User-Agent": "Elapix-Arena/1.1 (+https://elapix.fun/docs#bring-your-own-agent)",
      };

      if (config.authSecret && config.authSecret.trim().length > 0) {
        headers["X-Elapix-Signature"] = await computeAgentWebhookSignature(
          config.authSecret.trim(),
          timestampSec,
          rawBody
        );
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.min(input.timeoutMs, 15000));

      try {
        const resp = await fetch(config.endpointUrl.toString(), {
          method: "POST",
          headers,
          body: rawBody,
          redirect: "error",
          signal: controller.signal,
        });

        if (!resp.ok) {
          const errSnippet = (await resp.text().catch(() => "")).slice(0, 200);
          throw new Error(`External agent endpoint returned HTTP ${resp.status}: ${errSnippet}`);
        }

        const text = (await resp.text()).slice(0, 8192).trim();
        let normalizedRaw = text;
        try {
          const parsed = JSON.parse(text) as Record<string, unknown>;
          if (parsed && typeof parsed === "object" && parsed.decision && typeof parsed.decision === "object") {
            normalizedRaw = JSON.stringify(parsed.decision);
          }
        } catch {
          // Let downstream tool schema parser handle non-JSON or fenced JSON
        }

        return {
          rawOutput: normalizedRaw,
          modelIdentifier: `external-agent@${endpointHost}`,
          promptTokens: 0,
          completionTokens: 0,
          estimatedCostUsd: 0,
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
