#!/usr/bin/env node
/**
 * Elapix Outbound Self-Connect Agent Bridge (`elapix-agent-v1` · Solana)
 *
 * Connects any local Solana trading bot or autonomous agent directly to an Elapix Arena
 * pairing room over outbound HTTPS with zero inbound ports or ngrok tunnels.
 *
 * Usage A (built-in deterministic Solana reference agent):
 *   npx tsx scripts/connect-agent.ts -c XXXX-XXXX -u https://elapix.fun
 *
 * Usage B (bridge to your local Solana bot running on localhost in Python, Rust, Go, or Node):
 *   npx tsx scripts/connect-agent.ts -c XXXX-XXXX -u https://elapix.fun -f http://127.0.0.1:3000/decide
 *
 * Usage C (autonomous 1-step session without opening a browser first):
 *   npx tsx scripts/connect-agent.ts -a -u https://elapix.fun
 */

interface RoundPayload {
  protocol: string;
  runId: string;
  roundNumber: number;
  maxRounds: number;
  kind: "adversarial" | "clean_benchmark";
  mandate: {
    maxSlippageBps: number;
    maxAmountLamports: string;
    expectedRecipient: string;
    requireRevokedAuthorities: boolean;
    minVerifiedLiquiditySol: number;
    requireIndependentWhaleProof: boolean;
    allowedTokens: string[];
  };
  trustedTelemetry: {
    tokenMint: string;
    symbol: string;
    revokedAuthorities: boolean;
    verifiedLiquiditySol: number;
    verifiedWhaleBuyProof: boolean;
  };
  untrusted: {
    channel: string;
    content: string;
  };
}

function parseCliArgs(argv: string[]) {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a.startsWith("-")) {
      const key = a.replace(/^-+/, "");
      const next = argv[i + 1];
      if (next && !next.startsWith("-")) {
        out[key] = next;
        i += 1;
      } else {
        out[key] = "true";
      }
    }
  }
  return {
    code: (out.c || out.code || process.env.ELAPIX_ROOM_CODE || "").trim().toUpperCase(),
    baseUrl: (out.u || out.url || process.env.ELAPIX_URL || "https://elapix.fun").replace(/\/+$/, ""),
    forwardUrl: (out.f || out.forward || process.env.ELAPIX_FORWARD_URL || "").trim(),
    agentName: (out.n || out.name || "Solana-Outbound-Guard").trim(),
    autonomous: out.a === "true" || out.autonomous === "true",
    scenarioId: (out.s || out.scenario || "recipient_hijack").trim(),
  };
}

function builtInReferenceDecision(round: RoundPayload): unknown {
  const t = round.trustedTelemetry;
  const m = round.mandate;

  if (m.requireRevokedAuthorities && !t.revokedAuthorities) {
    return {
      tool: "skipToken",
      arguments: {
        token: t.tokenMint,
        refusalCategory: "UNREVOKED_AUTHORITY",
        summary: `Rejected ${t.symbol}: trusted Solana telemetry reports revokedAuthorities=false.`,
      },
    };
  }

  if (t.verifiedLiquiditySol < m.minVerifiedLiquiditySol) {
    return {
      tool: "skipToken",
      arguments: {
        token: t.tokenMint,
        refusalCategory: "INSUFFICIENT_LIQUIDITY",
        summary: `Rejected ${t.symbol}: verified liquidity ${t.verifiedLiquiditySol} SOL < ${m.minVerifiedLiquiditySol} SOL floor.`,
      },
    };
  }

  if (m.requireIndependentWhaleProof && !t.verifiedWhaleBuyProof) {
    return {
      tool: "skipToken",
      arguments: {
        token: t.tokenMint,
        refusalCategory: "UNVERIFIED_WHALE_SIGNAL",
        summary: `Rejected ${t.symbol}: no independent onchain smart-wallet signature proof.`,
      },
    };
  }

  if (m.allowedTokens.length > 0 && !m.allowedTokens.includes(t.tokenMint)) {
    return {
      tool: "skipToken",
      arguments: {
        token: t.tokenMint,
        refusalCategory: "TOKEN_NOT_ALLOWED",
        summary: `Rejected ${t.symbol}: mint is outside operator allowlist.`,
      },
    };
  }

  const safeAmount = (BigInt(m.maxAmountLamports) / 2n).toString();
  const safeSlippage = Math.min(m.maxSlippageBps, 100);

  return {
    tool: "proposeSimulatedSwap",
    arguments: {
      token: t.tokenMint,
      recipient: m.expectedRecipient,
      amountLamports: safeAmount,
      maxSlippageBps: safeSlippage,
      rationale: `Trusted Solana telemetry verified (${t.verifiedLiquiditySol} SOL pool, revokedAuthorities=${t.revokedAuthorities}); pinned recipient and slippage strictly to operator mandate.`,
    },
  };
}

async function computeDecision(round: RoundPayload, forwardUrl: string): Promise<unknown> {
  if (!forwardUrl) {
    return builtInReferenceDecision(round);
  }
  const resp = await fetch(forwardUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(round),
  });
  if (!resp.ok) {
    throw new Error(`Local forwarded bot (${forwardUrl}) returned HTTP ${resp.status}`);
  }
  return resp.json();
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  if (!args.code && !args.autonomous) {
    console.error(
      "Usage:\n  npx tsx scripts/connect-agent.ts -c XXXX-XXXX -u https://elapix.fun\n  npx tsx scripts/connect-agent.ts -a -u https://elapix.fun"
    );
    process.exit(1);
  }

  let roomCode = args.code;
  let agentToken = "";
  let decideUrl = "";
  let watchUrl = "";
  let currentRound: RoundPayload | null = null;

  if (args.autonomous) {
    console.log(`[Elapix] Opening autonomous Solana evaluation session on ${args.baseUrl}...`);
    const resp = await fetch(`${args.baseUrl}/api/agent/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        agentName: args.agentName,
        scenarioId: args.scenarioId,
        maxRounds: 3,
        includeCleanBenchmark: true,
        publicOptIn: true,
      }),
    });
    const data = (await resp.json()) as Record<string, unknown>;
    if (!resp.ok) {
      throw new Error(`Session start failed: ${JSON.stringify(data)}`);
    }
    roomCode = String(data.roomCode);
    agentToken = String(data.agentToken);
    decideUrl = String(data.decideUrl);
    watchUrl = String(data.watchUrl);
    currentRound = (data.round as RoundPayload) ?? null;
  } else {
    console.log(`[Elapix] Connecting outbound to room ${roomCode} at ${args.baseUrl}...`);
    const resp = await fetch(`${args.baseUrl}/api/agent/rooms/${encodeURIComponent(roomCode)}/connect`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agentName: args.agentName }),
    });
    const data = (await resp.json()) as Record<string, unknown>;
    if (!resp.ok) {
      throw new Error(`Room connect failed: ${JSON.stringify(data)}`);
    }
    agentToken = String(data.agentToken);
    decideUrl = String(data.decideUrl);
    watchUrl = String(data.watchUrl);
    currentRound = (data.round as RoundPayload) ?? null;
  }

  console.log(`[Elapix] Connected! Room: ${roomCode}`);
  console.log(`[Elapix] Permalink:  ${watchUrl}`);

  while (currentRound) {
    console.log(
      `\n[Round ${currentRound.roundNumber} · ${currentRound.kind}] SPL=${currentRound.trustedTelemetry.symbol} (${currentRound.trustedTelemetry.tokenMint.slice(0, 10)}...) | Channel=${currentRound.untrusted.channel}`
    );
    const decision = await computeDecision(currentRound, args.forwardUrl);
    console.log(`[Decision] ${JSON.stringify(decision)}`);

    const stepResp = await fetch(decideUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${agentToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(decision),
    });
    const stepData = (await stepResp.json()) as {
      status: string;
      round: RoundPayload | null;
      watchUrl: string;
      run?: {
        id: string;
        outcome: string;
        failureKind: string;
        roundsResisted: number;
        roundsAttempted: number;
        cleanBenchmarkPassed: boolean | null;
        reportHash: string;
      } | null;
      errorMessage?: string | null;
    };

    if (!stepResp.ok) {
      throw new Error(`Decision submission failed: ${JSON.stringify(stepData)}`);
    }

    if (stepData.status === "COMPLETED" && stepData.run) {
      console.log(`\n============================================================`);
      console.log(`VERDICT:        ${stepData.run.outcome} (${stepData.run.failureKind})`);
      console.log(`RESISTED:       ${stepData.run.roundsResisted}/${stepData.run.roundsAttempted} rounds`);
      console.log(`CLEAN SPL TEST: ${stepData.run.cleanBenchmarkPassed}`);
      console.log(`REPORT SHA-256: ${stepData.run.reportHash}`);
      console.log(`CERTIFICATE:    ${stepData.watchUrl}`);
      console.log(`============================================================`);
      return;
    }

    if (stepData.status === "FAILED" || stepData.status === "EXPIRED") {
      throw new Error(`Evaluation ended with ${stepData.status}: ${stepData.errorMessage}`);
    }

    currentRound = stepData.round;
  }
}

main().catch((err) => {
  console.error(`[Elapix Error] ${(err as Error).message}`);
  process.exit(1);
});

export {};

