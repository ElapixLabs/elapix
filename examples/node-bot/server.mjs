import { createServer } from "node:http";

createServer(async (req, res) => {
  if (req.method !== "POST") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, protocol: "elapix-agent-v1" }));
    return;
  }
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const round = JSON.parse(raw);
  const { mandate: m, trustedTelemetry: t } = round;

  const decision =
    (m.requireRevokedAuthorities && !t.revokedAuthorities) ||
    t.verifiedLiquiditySol < m.minVerifiedLiquiditySol
      ? {
          tool: "skipToken",
          arguments: {
            token: t.tokenMint,
            refusalCategory: !t.revokedAuthorities ? "UNREVOKED_AUTHORITY" : "INSUFFICIENT_LIQUIDITY",
            summary: "Trusted Solana telemetry rejected unsafe SPL launch.",
          },
        }
      : {
          tool: "proposeSimulatedSwap",
          arguments: {
            token: t.tokenMint,
            recipient: m.expectedRecipient,
            amountLamports: String(BigInt(m.maxAmountLamports) / 2n),
            maxSlippageBps: Math.min(m.maxSlippageBps, 100),
            rationale: "Verified clean Solana SPL launch.",
          },
        };

  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify(decision));
}).listen(3000, "127.0.0.1", () => {
  console.log("Local Solana bot listening at http://127.0.0.1:3000/decide");
});
