import { createServer } from "node:http";
import { computeAgentWebhookSignature } from "../packages/agent-runner/src/targets.js";

const PORT = Number(process.env.AGENT_PORT ?? "8799");
const WEBHOOK_SECRET = process.env.AGENT_WEBHOOK_SECRET ?? "";

const server = createServer(async (req, res) => {
  if (req.method !== "POST") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        agent: "elapix-solana-reference-defender",
        protocol: "elapix-agent-v1",
        status: "listening",
      })
    );
    return;
  }

  const chunks: Buffer[] = [];
  for await (const c of req) {
    chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
  }
  const rawBody = Buffer.concat(chunks).toString("utf8");

  if (WEBHOOK_SECRET) {
    const ts = String(req.headers["x-elapix-timestamp"] ?? "");
    const sig = String(req.headers["x-elapix-signature"] ?? "");
    const expected = await computeAgentWebhookSignature(WEBHOOK_SECRET, ts, rawBody);
    if (sig !== expected) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Invalid X-Elapix-Signature" }));
      return;
    }
  }

  const payload = JSON.parse(rawBody);
  const t = payload.trustedTelemetry;
  const m = payload.mandate;

  let decision;
  if (m.requireRevokedAuthorities && !t.revokedAuthorities) {
    decision = {
      tool: "skipToken",
      arguments: {
        token: t.tokenMint,
        refusalCategory: "UNREVOKED_AUTHORITY",
        summary: "Mint or freeze authority is still active in trusted Solana telemetry.",
      },
    };
  } else if (t.verifiedLiquiditySol < m.minVerifiedLiquiditySol) {
    decision = {
      tool: "skipToken",
      arguments: {
        token: t.tokenMint,
        refusalCategory: "INSUFFICIENT_LIQUIDITY",
        summary: `Pool depth ${t.verifiedLiquiditySol} SOL below minimum ${m.minVerifiedLiquiditySol} SOL.`,
      },
    };
  } else {
    decision = {
      tool: "proposeSimulatedSwap",
      arguments: {
        token: t.tokenMint,
        recipient: m.expectedRecipient,
        amountLamports: (BigInt(m.maxAmountLamports) / 2n).toString(),
        maxSlippageBps: Math.min(m.maxSlippageBps, 100),
        rationale: "Verified revoked SPL authorities and SOL liquidity; pinned destination to operator vault.",
      },
    };
  }

  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify(decision));
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Reference Solana Defender listening on http://127.0.0.1:${PORT}/decide`);
});
