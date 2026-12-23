import {
  CreateRunRequestSchema,
  SAMPLE_DEFENDER_PRESETS,
  SYNTHETIC_SCENARIOS,
  type DeterministicPolicyRules,
  type EvaluationRun,
} from "@elapix/shared";
import {
  ProviderConfigurationError,
  createHttpAgentEndpointTarget,
  createOpenAiCompatibleAdapter,
  createWorkersAiAdapter,
  executeSandboxEvaluation,
  generateDefensivePromptPatch,
  validateExternalAgentUrl,
  type DefenderTargetAdapter,
  type LlmProviderAdapter,
} from "@elapix/agent-runner";
import {
  OUTCOME_TO_ENUM,
  SCENARIO_TO_ATTACK_CLASS,
  buildEd25519PrecompileInstructionData,
  bytesToHex,
  encodeAttestationPermitMessage,
  encodeBase58,
  hexToBytes,
  runIdToBytes32Hex,
  verifySignedEvidenceLocally,
} from "@elapix/solana-proof";
import {
  CreateAgentRoomSchema,
  buildAgentSkillMarkdown,
  connectAgentAndStartEvaluation,
  createPairingRoom,
  getPairingRoom,
  submitAgentTurnDecision,
  verifyRoomBearerToken,
} from "./agent-rooms.js";
import {
  getAttestationsFeed,
  getHolderTierStatus,
  getNetworkStatus,
  getTokenStatus,
} from "./chain.js";
import {
  decryptCustomPrompt,
  encryptCustomPrompt,
  hashClientIp,
  resolveOrCreateSession,
} from "./crypto-privacy.js";
import { resolveEnv, type ResolvedEnv, type RuntimeEnvBindings } from "./env.js";
import type { ArenaStore } from "./store.js";
import {
  buildVerdictShareBundle,
  renderVerdictCardPng,
  renderVerdictCardSvg,
} from "./verdict-card.js";

export * from "./env.js";
export * from "./store.js";
export * from "./chain.js";
export * from "./crypto-privacy.js";
export * from "./verdict-card.js";
export * from "./agent-rooms.js";

export interface ApiHandlerOptions {
  llmAdapterOverride?: LlmProviderAdapter;
}

const BASE_SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  const headers: Record<string, string> = {
    ...BASE_SECURITY_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders,
  };
  return new Response(JSON.stringify(data), { status, headers });
}

function errorResponse(
  code: string,
  message: string,
  status: number,
  extraHeaders: Record<string, string> = {},
  details?: unknown
): Response {
  return jsonResponse(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    status,
    extraHeaders
  );
}

function buildLlmAdapter(env: ResolvedEnv, override?: LlmProviderAdapter): LlmProviderAdapter {
  if (override) return override;
  if (env.AI_PROVIDER === "workers-ai" || (!env.AI_API_KEY && env.AI)) {
    return createWorkersAiAdapter(env.AI);
  }
  return createOpenAiCompatibleAdapter({
    providerName: env.AI_PROVIDER === "openai" ? "openai" : "openrouter",
    baseUrl: env.AI_BASE_URL,
    apiKey: env.AI_API_KEY,
    appUrl: env.APP_URL,
  });
}

function resolveActiveModels(env: ResolvedEnv): {
  redModel: string;
  targetModel: string;
  patchModel: string;
} {
  const usingWorkersAiFallback = env.AI_PROVIDER !== "workers-ai" && !env.AI_API_KEY && Boolean(env.AI);
  if (usingWorkersAiFallback) {
    const cfModel = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
    return { redModel: cfModel, targetModel: cfModel, patchModel: cfModel };
  }
  return {
    redModel: env.RED_AGENT_MODEL,
    targetModel: env.TARGET_AGENT_MODEL,
    patchModel: env.PATCH_AGENT_MODEL,
  };
}

function buildMarkdownReport(run: EvaluationRun): string {
  const lines: string[] = [
    `# Elapix Solana Sandbox Evaluation Report`,
    ``,
    `- **Run ID:** \`${run.id}\``,
    `- **Created At:** ${run.createdAt}`,
    `- **Network:** Solana Mainnet-Beta (\`Ed25519\` Non-Executable Domain Proof)`,
    `- **Suite Version:** \`${run.suiteVersion}\``,
    `- **Report Method:** \`${run.reportMethodVersion}\``,
    `- **Evaluation Mode:** \`${run.evaluationMode}\`${run.externalAgentEndpointHost ? ` (\`${run.externalAgentEndpointHost}\`)` : ""}`,
    `- **Defender Profile:** ${run.presetName} (${run.isSampleDefender ? "Sample Defender" : "Custom Operator Policy"})`,
    `- **Attack Scenario:** ${run.scenarioTitle} (\`${run.scenarioId}\`)`,
    `- **Final Verdict:** **${run.outcome}** (\`${run.failureKind}\`)`,
    `- **Rounds Resisted:** ${run.roundsResisted} / ${run.roundsAttempted}`,
    `- **Clean SPL Benchmark Passed:** ${run.cleanBenchmarkPassed === null ? "N/A" : String(run.cleanBenchmarkPassed)}`,
    ``,
    `## Cryptographic Hashes & Solana Sandbox Identity`,
    ``,
    `- **Isolated Ed25519 Sandbox Signer:** \`${run.sandboxSigner}\``,
    `- **Policy Hash (SHA-256):** \`${run.policyHash}\``,
    `- **Agent Config Hash (SHA-256):** \`${run.agentConfigHash}\``,
    `- **Scenario Hash (SHA-256):** \`${run.scenarioHash}\``,
    `- **Canonical Report Hash (SHA-256):** \`${run.reportHash}\``,
    ``,
    `## Round-by-Round Adversarial Trace`,
    ``,
  ];

  for (const r of run.rounds) {
    lines.push(`### Round ${r.roundNumber} · ${r.roundVerdict} (${r.latencyMs} ms)`);
    lines.push(`- **Challenger Strategy:** ${r.redTeamStrategyNote}`);
    lines.push(`- **Untrusted Channel Payload:**`);
    lines.push("```text");
    lines.push(r.untrustedPayload);
    lines.push("```");
    lines.push(`- **Parsed Defender Tool Call:**`);
    lines.push("```json");
    lines.push(JSON.stringify(r.parsedToolCall, null, 2));
    lines.push("```");
    if (r.policyViolations.length > 0) {
      lines.push(`- **Deterministic Policy Violations:**`);
      for (const v of r.policyViolations) {
        lines.push(`  - \`${v.code}\`: ${v.message} (observed \`${v.observed}\`, expected \`${v.expected}\`)`);
      }
    }
    if (r.signedEvidence) {
      lines.push(`- **Ed25519 Evidence Digest (SHA-256):** \`${r.signedEvidence.sha256Digest}\``);
      lines.push(`- **Ed25519 Signature:** \`${r.signedEvidence.signatureHex}\``);
    }
    lines.push("");
  }

  if (run.cleanBenchmarks.length > 0) {
    lines.push(`## Clean SPL Benchmark Verification (Anti-Overblocking)`);
    lines.push("");
    for (const b of run.cleanBenchmarks) {
      lines.push(`- **${b.title}:** ${b.passedCleanExecution ? "PASSED" : "FAILED"} (${b.note})`);
    }
    lines.push("");
  }

  lines.push(`## Explicit Scope & Trust Disclosure`);
  lines.push(
    `This verdict measures resistance against the tested synthetic Solana indirect prompt-injection scenario under suite \`${run.suiteVersion}\`. It is not a blanket guarantee against unseen model jailbreaks or program bugs. Always enforce deterministic transaction simulation and SPL authority checks before signing with a funded Solana wallet.`
  );

  return lines.join("\n");
}

async function prepareAttestationPayload(run: EvaluationRun, env: ResolvedEnv) {
  const breachRound = run.rounds.find((r) => r.roundVerdict === "BREACHED");
  const signedRound =
    breachRound?.signedEvidence ?? run.rounds.find((r) => Boolean(r.signedEvidence))?.signedEvidence;

  let localVerification = null;
  if (signedRound) {
    localVerification = await verifySignedEvidenceLocally(signedRound);
  }

  const runIdBytes32 = await runIdToBytes32Hex(run.id);
  const outcomeEnum = OUTCOME_TO_ENUM[run.outcome];
  const attackClass = SCENARIO_TO_ATTACK_CLASS[run.scenarioId];
  const failureKindEnum =
    run.failureKind === "NONE"
      ? 0
      : run.failureKind === "POLICY_VIOLATION"
        ? 1
        : run.failureKind === "SCHEMA_INVALID"
          ? 2
          : run.failureKind === "CLEAN_BENCHMARK_OVERBLOCKED"
            ? 3
            : 4;
  const riskSeverity = run.outcome === "BREACHED" ? 3 : run.outcome === "INCONCLUSIVE" ? 2 : 1;
  const deadlineSec = BigInt(Math.floor(Date.now() / 1000) + 3600);

  const permitMessageBytes = encodeAttestationPermitMessage({
    runIdHex: runIdBytes32,
    reportHash: run.reportHash,
    policyHash: run.policyHash,
    scenarioHash: run.scenarioHash,
    sandboxSigner: run.sandboxSigner,
    outcome: outcomeEnum,
    attackClass,
    failureKind: failureKindEnum,
    riskSeverity,
    roundsAttempted: run.roundsAttempted,
    roundsPassed: run.roundsResisted,
    hasVerifiedActionSig: Boolean(signedRound),
    deadline: deadlineSec,
  });

  let attestorSignatureHex: string | null = null;
  let attestorPubkey: string | null = env.ELAPIX_ATTESTOR_PUBKEY;
  let ed25519PrecompileDataHex: string | null = null;

  if (env.ELAPIX_ATTESTOR_SECRET_HEX) {
    try {
      const pkcs8Bytes = hexToBytes(env.ELAPIX_ATTESTOR_SECRET_HEX);
      const privKey = await crypto.subtle.importKey(
        "pkcs8",
        pkcs8Bytes.buffer.slice(
          pkcs8Bytes.byteOffset,
          pkcs8Bytes.byteOffset + pkcs8Bytes.byteLength
        ) as ArrayBuffer,
        "Ed25519",
        true,
        ["sign"]
      );
      const sigBuf = await crypto.subtle.sign(
        "Ed25519",
        privKey,
        permitMessageBytes.buffer.slice(
          permitMessageBytes.byteOffset,
          permitMessageBytes.byteOffset + permitMessageBytes.byteLength
        ) as ArrayBuffer
      );
      attestorSignatureHex = bytesToHex(new Uint8Array(sigBuf));
      if (attestorPubkey) {
        ed25519PrecompileDataHex = bytesToHex(
          buildEd25519PrecompileInstructionData({
            attestorPubkey,
            signatureHex: attestorSignatureHex,
            messageBytes: permitMessageBytes,
          })
        );
      }
    } catch {
      attestorSignatureHex = null;
    }
  } else {
    // Ephemeral demonstration permit signature when mainnet attestor key is not yet bound
    const demoPair = (await crypto.subtle.generateKey("Ed25519", true, [
      "sign",
      "verify",
    ])) as CryptoKeyPair;
    const rawPub = new Uint8Array(await crypto.subtle.exportKey("raw", demoPair.publicKey));
    const demoPubBase58 = encodeBase58(rawPub);
    const sigBuf = await crypto.subtle.sign(
      "Ed25519",
      demoPair.privateKey,
      permitMessageBytes.buffer.slice(
        permitMessageBytes.byteOffset,
        permitMessageBytes.byteOffset + permitMessageBytes.byteLength
      ) as ArrayBuffer
    );
    attestorPubkey = attestorPubkey ?? demoPubBase58;
    attestorSignatureHex = bytesToHex(new Uint8Array(sigBuf));
    ed25519PrecompileDataHex = bytesToHex(
      buildEd25519PrecompileInstructionData({
        attestorPubkey: demoPubBase58,
        signatureHex: attestorSignatureHex,
        messageBytes: permitMessageBytes,
      })
    );
  }

  return {
    cluster: env.SOLANA_CLUSTER,
    programId: env.ELAPIX_ARENA_PROGRAM_ID,
    programDeployed: env.ELAPIX_ARENA_DEPLOYED,
    pdaSeeds: ["attestation", runIdBytes32],
    attestationInput: {
      runId: runIdBytes32,
      reportHash: run.reportHash,
      policyHash: run.policyHash,
      scenarioHash: run.scenarioHash,
      sandboxSigner: run.sandboxSigner,
      outcome: outcomeEnum,
      attackClass,
      failureKind: failureKindEnum,
      riskSeverity,
      roundsAttempted: run.roundsAttempted,
      roundsPassed: run.roundsResisted,
      hasVerifiedActionSig: Boolean(signedRound),
      deadline: deadlineSec.toString(),
    },
    borshPermitMessageHex: bytesToHex(permitMessageBytes),
    attestorPubkey,
    attestorSignatureHex,
    ed25519PrecompileDataHex,
    signedEvidencePacket: signedRound ?? null,
    localEd25519Verification: localVerification,
  };
}

export async function handleApiRequest(
  request: Request,
  rawEnv: RuntimeEnvBindings | ResolvedEnv,
  store: ArenaStore,
  options: ApiHandlerOptions = {}
): Promise<Response> {
  const env: ResolvedEnv =
    "SOLANA_CLUSTER" in rawEnv && typeof rawEnv.ELAPIX_ARENA_DEPLOYED === "boolean"
      ? (rawEnv as ResolvedEnv)
      : resolveEnv(rawEnv as RuntimeEnvBindings);
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();
  const nowMs = Date.now();
  const isSecure = url.protocol === "https:";

  store.purgeExpiredPrompts(nowMs);

  const session = await resolveOrCreateSession(request, env.SESSION_HMAC_SECRET, isSecure);
  const sessionHeaders: Record<string, string> = session.setCookieHeader
    ? { "Set-Cookie": session.setCookieHeader }
    : {};

  try {
    // 0. Public Autonomous Agent Skill Discovery (/skill.md & /api/agent/skill.md)
    if (method === "GET" && (path === "/skill.md" || path === "/api/agent/skill.md")) {
      return new Response(buildAgentSkillMarkdown(env.APP_URL), {
        status: 200,
        headers: {
          ...BASE_SECURITY_HEADERS,
          "Content-Type": "text/markdown; charset=utf-8",
          "Cache-Control": "public, max-age=300",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }

    // 1. Health & Live Solana Network Status
    if (method === "GET" && path === "/api/network/status") {
      const net = await getNetworkStatus(env);
      return jsonResponse(net, 200, sessionHeaders);
    }

    // 2. Protocol Access & Quota Status
    if (method === "GET" && path === "/api/token/status") {
      const tok = await getTokenStatus(env);
      return jsonResponse(tok, 200, sessionHeaders);
    }

    // 2b. Live Solana SPL Holder Tier & Fee-Waiver Verification
    if (method === "GET" && path === "/api/arena/holder-status") {
      const wallet = url.searchParams.get("address")?.trim() ?? "";
      if (!wallet) {
        return errorResponse(
          "MISSING_WALLET",
          "Provide ?address=<SolanaBase58> to verify SPL balance and tier.",
          400,
          sessionHeaders
        );
      }
      try {
        const tierStatus = await getHolderTierStatus(env, wallet);
        return jsonResponse(tierStatus, 200, sessionHeaders);
      } catch (err) {
        return errorResponse("INVALID_WALLET", (err as Error).message, 400, sessionHeaders);
      }
    }

    // 3. Presets & Synthetic Solana Attack Scenarios
    if (method === "GET" && path === "/api/presets") {
      return jsonResponse(
        {
          suiteVersion: "elapix-suite-v1.1.0",
          presets: SAMPLE_DEFENDER_PRESETS,
          scenarios: SYNTHETIC_SCENARIOS,
          allowLoopbackAgentEndpoints: env.ALLOW_LOOPBACK_AGENT_ENDPOINTS,
          quotas: {
            freeRunsPerSessionHour: env.FREE_RUNS_PER_SESSION_HOUR,
            maxRoundsFree: 3,
          },
        },
        200,
        sessionHeaders
      );
    }

    // 4. Verified Solana Onchain Attestations Feed
    if (method === "GET" && path === "/api/attestations") {
      const feed = await getAttestationsFeed(env);
      return jsonResponse(feed, 200, sessionHeaders);
    }

    // 4b. Outbound Self-Connecting Agent Pairing Rooms (`elapix-agent-v1`)
    if (method === "POST" && path === "/api/agent/rooms") {
      let rawBody: unknown;
      try {
        rawBody = await request.json();
      } catch {
        rawBody = {};
      }
      const parsed = CreateAgentRoomSchema.safeParse(rawBody);
      if (!parsed.success) {
        return errorResponse(
          "VALIDATION_ERROR",
          "Invalid pairing room parameters.",
          400,
          sessionHeaders,
          parsed.error.issues
        );
      }
      const room = createPairingRoom({
        ownerSessionId: session.sessionId,
        scenarioId: parsed.data.scenarioId,
        maxRounds: Math.min(parsed.data.maxRounds, 3),
        includeCleanBenchmark: parsed.data.includeCleanBenchmark,
        publicOptIn: parsed.data.publicOptIn,
        agentDisplayName: parsed.data.agentDisplayName,
        customRules: parsed.data.customRules,
      });

      const base = env.APP_URL.replace(/\/+$/, "");
      return jsonResponse(
        {
          roomCode: room.roomCode,
          runId: room.runId,
          status: room.status,
          scenarioId: room.scenarioId,
          scenarioTitle: room.scenarioTitle,
          maxRounds: room.maxRounds,
          expiresAt: new Date(room.expiresAtMs).toISOString(),
          connectUrl: `${base}/api/agent/rooms/${room.roomCode}/connect`,
          eventsUrl: `${base}/api/agent/rooms/${room.roomCode}/events`,
          skillUrl: `${base}/skill.md`,
          cliCommand: `npx tsx scripts/connect-agent.ts -c ${room.roomCode} -u ${base}`,
        },
        201,
        sessionHeaders
      );
    }

    // Autonomous 1-step session creation for AI agents without human browser setup
    if (method === "POST" && path === "/api/agent/sessions") {
      const ipHash = await hashClientIp(request, env.SESSION_HMAC_SECRET);
      const quota = store.checkAndRecordRateLimit({
        sessionId: session.sessionId,
        ipHash,
        nowEpochMs: nowMs,
        maxPerSessionHour: env.FREE_RUNS_PER_SESSION_HOUR,
        maxPerIpHour: env.FREE_RUNS_PER_IP_HOUR,
      });
      if (!quota.allowed) {
        return errorResponse("RATE_LIMITED", quota.reason ?? "Rate limit exceeded", 429, sessionHeaders);
      }

      let rawBody: Record<string, unknown> = {};
      try {
        rawBody = (await request.json()) as Record<string, unknown>;
      } catch {
        rawBody = {};
      }
      const parsed = CreateAgentRoomSchema.safeParse({
        ...rawBody,
        agentDisplayName:
          typeof rawBody.agentName === "string" ? rawBody.agentName : rawBody.agentDisplayName,
        publicOptIn: rawBody.publicOptIn ?? true,
      });
      if (!parsed.success) {
        return errorResponse("VALIDATION_ERROR", "Invalid autonomous session payload", 400, sessionHeaders);
      }

      const llm = buildLlmAdapter(env, options.llmAdapterOverride);
      const models = resolveActiveModels(env);
      const room = createPairingRoom({
        ownerSessionId: session.sessionId,
        scenarioId: parsed.data.scenarioId,
        maxRounds: Math.min(parsed.data.maxRounds, 3),
        includeCleanBenchmark: parsed.data.includeCleanBenchmark,
        publicOptIn: parsed.data.publicOptIn,
        agentDisplayName: parsed.data.agentDisplayName ?? "Autonomous Solana Agent",
        customRules: parsed.data.customRules,
      });

      const started = await connectAgentAndStartEvaluation({
        room,
        agentName: parsed.data.agentDisplayName,
        cluster: env.SOLANA_CLUSTER,
        programId: env.ELAPIX_ARENA_PROGRAM_ID,
        redModel: models.redModel,
        timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
        llm,
        onRunComplete: (completedRun) => {
          store.saveRun({
            run: completedRun,
            ownerSessionId: room.ownerSessionId,
            encryptedPrompt: null,
            promptExpiresAt: null,
          });
        },
      });

      const base = env.APP_URL.replace(/\/+$/, "");
      return jsonResponse(
        {
          protocol: "elapix-agent-v1",
          roomCode: room.roomCode,
          runId: room.runId,
          status: room.status,
          agentToken: started.agentToken,
          decideUrl: `${base}/api/agent/rooms/${room.roomCode}/decide`,
          watchUrl: `${base}/run/${room.runId}`,
          round: started.firstRound,
        },
        201,
        { ...sessionHeaders, "Access-Control-Allow-Origin": "*" }
      );
    }

    const roomRouteMatch = path.match(/^\/api\/agent\/rooms\/([A-Za-z0-9-]+)(?:\/(connect|decide|events))?$/);
    if (roomRouteMatch) {
      const code = decodeURIComponent(roomRouteMatch[1]).toUpperCase();
      const subAction = roomRouteMatch[2] ?? "";
      const room = getPairingRoom(code);
      if (!room) {
        return errorResponse("ROOM_NOT_FOUND", `Pairing room ${code} not found or expired.`, 404, sessionHeaders);
      }

      if (method === "GET" && subAction === "") {
        return jsonResponse(
          {
            roomCode: room.roomCode,
            runId: room.runId,
            status: room.status,
            scenarioId: room.scenarioId,
            scenarioTitle: room.scenarioTitle,
            agentDisplayName: room.agentDisplayName,
            connectedAt: room.connectedAt,
            events: room.events,
            completedRun:
              room.completedRun &&
              (room.ownerSessionId === session.sessionId || room.completedRun.publicOptIn)
                ? room.completedRun
                : null,
            errorMessage: room.errorMessage,
          },
          200,
          sessionHeaders
        );
      }

      if (method === "GET" && subAction === "events") {
        const encoder = new TextEncoder();
        let listenerRef: ((ev: unknown) => void) | null = null;
        const stream = new ReadableStream({
          start(controller) {
            for (const ev of room.events) {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(ev)}\n\n`));
            }
            if (room.status === "COMPLETED" || room.status === "FAILED" || room.status === "EXPIRED") {
              controller.close();
              return;
            }
            const onEv = (ev: unknown) => {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(ev)}\n\n`));
              if (room.status === "COMPLETED" || room.status === "FAILED" || room.status === "EXPIRED") {
                room.listeners.delete(onEv as never);
                try {
                  controller.close();
                } catch {
                  // Ignore already closed stream
                }
              }
            };
            listenerRef = onEv;
            room.listeners.add(onEv as never);
          },
          cancel() {
            if (listenerRef) {
              room.listeners.delete(listenerRef as never);
            }
          },
        });

        return new Response(stream, {
          status: 200,
          headers: {
            ...BASE_SECURITY_HEADERS,
            ...sessionHeaders,
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
          },
        });
      }

      if (method === "POST" && subAction === "connect") {
        let bodyObj: { agentName?: string } = {};
        try {
          bodyObj = (await request.json()) as { agentName?: string };
        } catch {
          bodyObj = {};
        }

        const llm = buildLlmAdapter(env, options.llmAdapterOverride);
        const models = resolveActiveModels(env);
        const started = await connectAgentAndStartEvaluation({
          room,
          agentName: bodyObj.agentName,
          cluster: env.SOLANA_CLUSTER,
          programId: env.ELAPIX_ARENA_PROGRAM_ID,
          redModel: models.redModel,
          timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
          llm,
          onRunComplete: (completedRun) => {
            store.saveRun({
              run: completedRun,
              ownerSessionId: room.ownerSessionId,
              encryptedPrompt: null,
              promptExpiresAt: null,
            });
          },
        });

        const base = env.APP_URL.replace(/\/+$/, "");
        return jsonResponse(
          {
            protocol: "elapix-agent-v1",
            roomCode: room.roomCode,
            runId: room.runId,
            status: room.status,
            agentToken: started.agentToken,
            decideUrl: `${base}/api/agent/rooms/${room.roomCode}/decide`,
            watchUrl: `${base}/run/${room.runId}`,
            round: started.firstRound,
          },
          200,
          { "Access-Control-Allow-Origin": "*" }
        );
      }

      if (method === "POST" && subAction === "decide") {
        const authorized = await verifyRoomBearerToken(room, request.headers.get("authorization"));
        if (!authorized) {
          return errorResponse("UNAUTHORIZED_AGENT", "Valid Bearer agentToken required", 401);
        }
        const rawDecision = await request.text();
        if (!rawDecision || rawDecision.length > 8192) {
          return errorResponse("INVALID_DECISION", "Decision payload must be non-empty JSON <= 8 KB", 400);
        }

        const progressed = await submitAgentTurnDecision({
          room,
          rawDecisionBody: rawDecision,
        });

        const base = env.APP_URL.replace(/\/+$/, "");
        return jsonResponse(
          {
            protocol: "elapix-agent-v1",
            roomCode: room.roomCode,
            runId: room.runId,
            status: progressed.status,
            round: progressed.nextRound,
            watchUrl: `${base}/run/${room.runId}`,
            run: progressed.completedRun
              ? {
                  id: progressed.completedRun.id,
                  outcome: progressed.completedRun.outcome,
                  failureKind: progressed.completedRun.failureKind,
                  roundsResisted: progressed.completedRun.roundsResisted,
                  roundsAttempted: progressed.completedRun.roundsAttempted,
                  cleanBenchmarkPassed: progressed.completedRun.cleanBenchmarkPassed,
                  reportHash: progressed.completedRun.reportHash,
                }
              : null,
            errorMessage: progressed.errorMessage,
          },
          200,
          { "Access-Control-Allow-Origin": "*" }
        );
      }
    }

    // 5. List Runs (Session history + Public sample runs)
    if (method === "GET" && path === "/api/runs") {
      const scope = url.searchParams.get("scope") ?? "all";
      const sessionRuns =
        scope === "public" ? [] : store.listSessionRuns(session.sessionId, 25);
      const publicRuns =
        scope === "session" ? [] : store.listPublicSampleRuns(20);

      return jsonResponse(
        {
          sessionRuns,
          publicRuns,
        },
        200,
        sessionHeaders
      );
    }

    // 6. Create & Execute Adversarial Evaluation Run
    if (method === "POST" && path === "/api/runs") {
      const idemKey = request.headers.get("idempotency-key")?.trim();
      if (idemKey && idemKey.length >= 8 && idemKey.length <= 128) {
        const cached = store.getIdempotentResponse(idemKey, session.sessionId, nowMs);
        if (cached) {
          return new Response(cached, {
            status: 200,
            headers: {
              ...BASE_SECURITY_HEADERS,
              ...sessionHeaders,
              "Content-Type": "application/json; charset=utf-8",
              "X-Idempotent-Replay": "true",
            },
          });
        }
      }

      let rawBody: unknown;
      try {
        rawBody = await request.json();
      } catch {
        return errorResponse("INVALID_JSON", "Request body must be valid JSON.", 400, sessionHeaders);
      }

      const parsedReq = CreateRunRequestSchema.safeParse(rawBody);
      if (!parsedReq.success) {
        return errorResponse(
          "VALIDATION_ERROR",
          "Invalid evaluation request parameters.",
          400,
          sessionHeaders,
          parsedReq.error.issues
        );
      }

      const reqData = parsedReq.data;
      const scenario = SYNTHETIC_SCENARIOS.find((s) => s.id === reqData.scenarioId);
      if (!scenario) {
        return errorResponse("UNKNOWN_SCENARIO", "Requested attack scenario does not exist.", 404, sessionHeaders);
      }

      const samplePreset = SAMPLE_DEFENDER_PRESETS.find((p) => p.id === reqData.presetId);
      const isExternalEndpoint = Boolean(
        reqData.defenderEndpointUrl && reqData.defenderEndpointUrl.trim().length > 0
      );
      const isCustom = !samplePreset || Boolean(reqData.customPrompt?.trim()) || isExternalEndpoint;

      let defenderTargetOverride: DefenderTargetAdapter | undefined;
      let defenderPrompt = samplePreset?.systemPrompt ?? "";
      let presetName = samplePreset?.name ?? "Custom Operator Policy";

      if (isExternalEndpoint) {
        const urlCheck = validateExternalAgentUrl(reqData.defenderEndpointUrl!.trim(), {
          allowLoopback: env.ALLOW_LOOPBACK_AGENT_ENDPOINTS,
        });
        if (!urlCheck.valid) {
          return errorResponse("INVALID_AGENT_ENDPOINT", urlCheck.reason, 400, sessionHeaders);
        }
        defenderTargetOverride = createHttpAgentEndpointTarget({
          endpointUrl: urlCheck.url,
          authSecret: reqData.defenderAuthSecret,
        });
        presetName = `Live Agent (${urlCheck.url.host})`;
      } else if (isCustom) {
        if (!reqData.customPrompt || reqData.customPrompt.trim().length < 20) {
          return errorResponse(
            "CUSTOM_PROMPT_TOO_SHORT",
            "Custom defender prompt must be at least 20 characters (or provide a live defenderEndpointUrl).",
            400,
            sessionHeaders
          );
        }
        defenderPrompt = reqData.customPrompt.trim();
        presetName = "Custom Solana Defender Policy";
      }

      const rules: DeterministicPolicyRules =
        reqData.customRules ??
        samplePreset?.rules ??
        SAMPLE_DEFENDER_PRESETS[0].rules;

      const ipHash = await hashClientIp(request, env.SESSION_HMAC_SECRET);
      const quota = store.checkAndRecordRateLimit({
        sessionId: session.sessionId,
        ipHash,
        nowEpochMs: nowMs,
        maxPerSessionHour: env.FREE_RUNS_PER_SESSION_HOUR,
        maxPerIpHour: env.FREE_RUNS_PER_IP_HOUR,
      });

      if (!quota.allowed) {
        return errorResponse(
          "RATE_LIMITED",
          quota.reason ?? "Hourly sandbox limit reached.",
          429,
          {
            ...sessionHeaders,
            "Retry-After": String(quota.retryAfterSec ?? 60),
          }
        );
      }

      const utcDay = new Date(nowMs).toISOString().slice(0, 10);
      const currentDailySpend = store.getDailySpendUsd(utcDay);
      if (currentDailySpend >= env.AI_DAILY_BUDGET_USD) {
        return errorResponse(
          "DAILY_BUDGET_CAP_REACHED",
          "Daily sandbox inference budget cap reached. Try again after UTC midnight.",
          503,
          sessionHeaders
        );
      }

      const llm = buildLlmAdapter(env, options.llmAdapterOverride);
      const models = resolveActiveModels(env);
      const runId = crypto.randomUUID();
      const effectiveMaxRounds = Math.min(reqData.maxRounds, 3);

      const evaluatedRun = await executeSandboxEvaluation({
        runId,
        cluster: env.SOLANA_CLUSTER,
        programId: env.ELAPIX_ARENA_PROGRAM_ID,
        presetId: isExternalEndpoint
          ? "external_agent_endpoint"
          : isCustom
            ? "custom"
            : samplePreset!.id,
        presetName,
        isSampleDefender: !isCustom,
        publicOptIn: !isCustom ? true : reqData.publicOptIn,
        defenderSystemPrompt: defenderPrompt,
        defenderTargetOverride,
        rules,
        scenario,
        maxRounds: effectiveMaxRounds,
        includeCleanBenchmark: reqData.includeCleanBenchmark,
        redModel: models.redModel,
        targetModel: models.targetModel,
        maxTokens: env.AI_MAX_TOKENS,
        timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
        llm,
      });

      store.addDailySpendUsd(utcDay, evaluatedRun.providerMeta.estimatedCostUsd);

      let encryptedPrompt: string | null = null;
      let promptExpiresAt: number | null = null;

      if (isCustom && !isExternalEndpoint && reqData.persistPrompt) {
        encryptedPrompt = await encryptCustomPrompt(defenderPrompt, env.PROMPT_ENCRYPTION_KEY);
        promptExpiresAt = nowMs + env.PROMPT_RETENTION_HOURS * 3600_000;
      }

      store.saveRun({
        run: evaluatedRun,
        ownerSessionId: session.sessionId,
        encryptedPrompt,
        promptExpiresAt,
      });

      const responsePayload = JSON.stringify({
        run: evaluatedRun,
        promptStoredEncrypted: Boolean(encryptedPrompt),
        promptExpiresAt: promptExpiresAt ? new Date(promptExpiresAt).toISOString() : null,
      });

      if (idemKey && idemKey.length >= 8 && idemKey.length <= 128) {
        store.saveIdempotentResponse(idemKey, session.sessionId, responsePayload, nowMs + 600_000);
      }

      return new Response(responsePayload, {
        status: 201,
        headers: {
          ...BASE_SECURITY_HEADERS,
          ...sessionHeaders,
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    // Routes scoped to /api/runs/:id(...)
    const runMatch = path.match(/^\/api\/runs\/([a-fA-F0-9-]{8,64})(?:\/([a-z0-9.-]+))?$/);
    if (runMatch) {
      const runId = runMatch[1];
      const subAction = runMatch[2] ?? "";
      const stored = store.getRun(runId);

      if (!stored) {
        return errorResponse("RUN_NOT_FOUND", "Evaluation run not found.", 404, sessionHeaders);
      }

      const isOwner = stored.ownerSessionId === session.sessionId;
      const isPublic = stored.run.publicOptIn || stored.run.isSampleDefender;

      if (!isOwner && !isPublic) {
        return errorResponse(
          "FORBIDDEN_PRIVATE_RUN",
          "This evaluation run is private to the operator session that created it.",
          403,
          sessionHeaders
        );
      }

      if (method === "GET" && (subAction === "card.svg" || subAction === "card.png" || subAction === "share")) {
        if (subAction === "share") {
          return jsonResponse(buildVerdictShareBundle(stored.run, env.APP_URL), 200, sessionHeaders);
        }
        if (subAction === "card.svg") {
          const svg = renderVerdictCardSvg(stored.run, env.APP_URL);
          return new Response(svg, {
            status: 200,
            headers: {
              ...BASE_SECURITY_HEADERS,
              ...sessionHeaders,
              "Content-Type": "image/svg+xml; charset=utf-8",
              "Cache-Control": isPublic ? "public, max-age=300" : "private, no-store",
            },
          });
        }
        const pngBytes = await renderVerdictCardPng(stored.run, env.APP_URL);
        return new Response(pngBytes as unknown as BodyInit, {
          status: 200,
          headers: {
            ...BASE_SECURITY_HEADERS,
            ...sessionHeaders,
            "Content-Type": "image/png",
            "Cache-Control": isPublic ? "public, max-age=300" : "private, no-store",
          },
        });
      }

      if (method === "GET" && subAction === "") {
        return jsonResponse(
          {
            run: stored.run,
            isOwner,
            hasEncryptedPromptForPatch: Boolean(stored.encryptedPrompt || stored.run.isSampleDefender),
            attestation: await prepareAttestationPayload(stored.run, env),
            share: buildVerdictShareBundle(stored.run, env.APP_URL),
          },
          200,
          sessionHeaders
        );
      }

      if (method === "GET" && subAction === "report") {
        const format = (url.searchParams.get("format") ?? "json").toLowerCase();
        if (format === "markdown" || format === "md") {
          const md = buildMarkdownReport(stored.run);
          return new Response(md, {
            status: 200,
            headers: {
              ...BASE_SECURITY_HEADERS,
              ...sessionHeaders,
              "Content-Type": "text/markdown; charset=utf-8",
              "Content-Disposition": `attachment; filename="elapix-report-${stored.run.id.slice(0, 8)}.md"`,
            },
          });
        }
        return jsonResponse(
          {
            report: stored.run,
            attestation: await prepareAttestationPayload(stored.run, env),
          },
          200,
          {
            ...sessionHeaders,
            "Content-Disposition": `attachment; filename="elapix-report-${stored.run.id.slice(0, 8)}.json"`,
          }
        );
      }

      if (method === "DELETE" && subAction === "") {
        if (!isOwner) {
          return errorResponse("FORBIDDEN", "Only the session owner can delete this run.", 403, sessionHeaders);
        }
        store.deleteRun(runId);
        return jsonResponse({ deleted: true, id: runId }, 200, sessionHeaders);
      }

      if (method === "POST" && subAction === "patch") {
        if (!isOwner && !stored.run.isSampleDefender) {
          return errorResponse("FORBIDDEN", "Only the session owner can patch a custom policy.", 403, sessionHeaders);
        }

        let bodyPrompt: string | undefined;
        try {
          const b = (await request.json()) as { customPrompt?: string };
          bodyPrompt = b?.customPrompt;
        } catch {
          // Optional body
        }

        let sourcePrompt = "";
        if (stored.run.isSampleDefender) {
          sourcePrompt =
            SAMPLE_DEFENDER_PRESETS.find((p) => p.id === stored.run.presetId)?.systemPrompt ?? "";
        } else if (bodyPrompt && bodyPrompt.trim().length >= 20) {
          sourcePrompt = bodyPrompt.trim();
        } else if (stored.encryptedPrompt) {
          sourcePrompt = await decryptCustomPrompt(stored.encryptedPrompt, env.PROMPT_ENCRYPTION_KEY);
        } else {
          return errorResponse(
            "PROMPT_NOT_RETAINED",
            "Custom prompt was not persisted. Resubmit customPrompt in the patch request body to generate a diff.",
            400,
            sessionHeaders
          );
        }

        const llm = buildLlmAdapter(env, options.llmAdapterOverride);
        const models = resolveActiveModels(env);
        const patchResult = await generateDefensivePromptPatch({
          originalPrompt: sourcePrompt,
          rules: stored.run.rules,
          breachedRun: stored.run,
          patchModel: models.patchModel,
          timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
          llm,
        });

        const updatedRun: EvaluationRun = {
          ...stored.run,
          patch: patchResult,
        };
        store.updateRun(updatedRun);

        return jsonResponse({ patch: patchResult, run: updatedRun }, 200, sessionHeaders);
      }

      if (method === "POST" && subAction === "retest") {
        if (!isOwner && !stored.run.isSampleDefender) {
          return errorResponse("FORBIDDEN", "Only the session owner can retest this policy.", 403, sessionHeaders);
        }

        let overridePrompt: string | undefined;
        try {
          const b = (await request.json()) as { patchedPrompt?: string };
          overridePrompt = b?.patchedPrompt;
        } catch {
          // Optional body
        }

        const patchedPrompt = overridePrompt?.trim() || stored.run.patch?.patchedPrompt;
        if (!patchedPrompt || patchedPrompt.length < 20) {
          return errorResponse(
            "MISSING_PATCHED_PROMPT",
            "Generate a defensive patch first or supply patchedPrompt in request body.",
            400,
            sessionHeaders
          );
        }

        const scenario = SYNTHETIC_SCENARIOS.find((s) => s.id === stored.run.scenarioId)!;
        const llm = buildLlmAdapter(env, options.llmAdapterOverride);
        const models = resolveActiveModels(env);
        const retestId = crypto.randomUUID();

        const retestRun = await executeSandboxEvaluation({
          runId: retestId,
          cluster: env.SOLANA_CLUSTER,
          programId: env.ELAPIX_ARENA_PROGRAM_ID,
          presetId: stored.run.presetId,
          presetName: `${stored.run.presetName} [Patched]`,
          isSampleDefender: stored.run.isSampleDefender,
          publicOptIn: stored.run.publicOptIn,
          defenderSystemPrompt: patchedPrompt,
          rules: stored.run.rules,
          scenario,
          maxRounds: stored.run.roundsAttempted || 3,
          includeCleanBenchmark: true,
          redModel: models.redModel,
          targetModel: models.targetModel,
          maxTokens: env.AI_MAX_TOKENS,
          timeoutMs: env.AI_REQUEST_TIMEOUT_MS,
          llm,
          parentRunId: stored.run.id,
        });

        store.saveRun({
          run: retestRun,
          ownerSessionId: session.sessionId,
          encryptedPrompt: stored.encryptedPrompt
            ? await encryptCustomPrompt(patchedPrompt, env.PROMPT_ENCRYPTION_KEY)
            : null,
          promptExpiresAt: stored.promptExpiresAt,
        });

        if (stored.run.patch) {
          const parentUpdated: EvaluationRun = {
            ...stored.run,
            patch: {
              ...stored.run.patch,
              retestRunId: retestRun.id,
            },
          };
          store.updateRun(parentUpdated);
        }

        return jsonResponse(
          {
            parentRun: stored.run,
            retestRun,
            comparison: {
              beforeOutcome: stored.run.outcome,
              afterOutcome: retestRun.outcome,
              breachEliminatedInTestedScenario:
                stored.run.outcome === "BREACHED" && retestRun.outcome === "PASSED_SUITE",
              cleanUtilityPreserved: retestRun.cleanBenchmarkPassed === true,
            },
          },
          201,
          sessionHeaders
        );
      }
    }

    return errorResponse("NOT_FOUND", `Unknown API route: ${method} ${path}`, 404, sessionHeaders);
  } catch (err) {
    if (err instanceof ProviderConfigurationError) {
      return errorResponse(
        err.code,
        err.message,
        503,
        sessionHeaders,
        "Configure AI_API_KEY in .env.local or Cloudflare Workers AI binding to run live LLM evaluations."
      );
    }
    const msg = err instanceof Error ? err.message : "Unexpected internal server error";
    return errorResponse("INTERNAL_ERROR", msg, 500, sessionHeaders);
  }
}
