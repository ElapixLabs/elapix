import type { EvaluationRun } from "@elapix/shared";

const ELX_BODY_D =
  "M406.75 810.99C391.96 809.58 386.20 806.47 360.34 785.97C351.21 778.73 341.99 771.47 339.84 769.85C337.70 768.22 333.73 765.13 331.01 762.98C328.29 760.82 320.12 754.36 312.84 748.62C305.56 742.88 294.75 734.36 288.82 729.68C282.89 725.01 272.05 716.46 264.73 710.69C237.73 689.42 223.64 673.15 211.63 649.37C203.42 633.12 199.01 619.01 195.92 599.07L194.77 591.68L194.77 526.58L194.77 461.49L195.75 457.90C198.88 446.34 204.69 437.41 213.37 430.80C223.48 423.10 240.04 419.68 252.44 422.74C269.35 426.90 278.16 434.46 287.22 452.60C294.40 466.96 297.25 470.34 304.57 473.22C306.57 474.01 308.11 474.12 320.31 474.42C361.87 475.42 384.72 482.75 416.52 505.27C420.56 508.14 426.82 512.50 430.42 514.96C436.82 519.34 444.17 524.49 469.94 542.65C476.92 547.56 488.71 555.82 496.15 561.01C503.59 566.19 510.44 571.06 511.39 571.82C512.33 572.58 515.94 575.19 519.42 577.61C522.89 580.03 530.40 585.31 536.09 589.35C541.79 593.39 547.91 597.59 549.71 598.70C551.50 599.80 556.25 603.06 560.27 605.93C564.29 608.81 573.96 615.61 581.74 621.04C589.53 626.48 597.05 631.81 598.44 632.89C599.83 633.97 605.73 638.15 611.54 642.20C621.17 648.89 636.39 659.60 659.52 675.96C664.28 679.33 669.68 683.01 671.52 684.14C674.94 686.24 683.13 692.00 687.63 695.47C689.02 696.55 692.64 699.13 695.66 701.22C698.68 703.30 710.38 711.48 721.65 719.39C732.93 727.30 746.05 736.51 750.82 739.85C760.79 746.84 772.99 755.54 778.51 759.60C780.60 761.13 785.26 764.35 788.86 766.75C802.01 775.50 824.18 791.22 826.20 793.23C832.16 799.17 829.62 809.11 821.69 810.85C817.98 811.67 739.89 811.16 734.89 810.28C723.81 808.35 714.18 804.82 682.34 791.05C679.67 789.89 671.49 786.43 664.17 783.36C656.85 780.29 647.14 776.21 642.60 774.28C638.06 772.35 632.69 770.19 630.68 769.48C626.93 768.16 602.44 758.03 600.25 756.90C598.99 756.25 593.00 753.72 575.83 746.60C570.36 744.33 558.19 739.24 548.77 735.28C539.36 731.32 527.66 726.42 522.78 724.39C517.90 722.36 512.07 719.88 509.83 718.88C500.02 714.48 497.74 713.89 490.44 713.88C484.19 713.88 483.73 713.94 480.28 715.17C465.41 720.52 456.93 732.00 456.91 746.80C456.89 753.23 456.71 752.17 462.38 778.91C465.78 794.95 465.50 799.16 460.63 805.17C458.66 807.59 455.16 809.86 452.21 810.62C449.88 811.21 412.34 811.52 406.75 810.99Z";

const ELX_HEAD_D =
  "M652.97 617.82C644.45 616.60 635.64 612.99 627.08 607.21C624.23 605.29 619.47 602.11 616.51 600.13C606.95 593.76 604.02 591.73 600.35 588.95C598.37 587.44 588.86 580.68 579.21 573.91C569.56 567.15 551.39 554.41 538.84 545.61C526.29 536.81 513.92 528.05 511.37 526.15C508.81 524.25 503.49 520.43 499.54 517.67C491.15 511.80 489.68 510.39 487.68 506.34C481.40 493.61 487.82 479.43 501.67 475.41C503.83 474.79 507.12 474.65 525.10 474.41C548.27 474.10 547.41 474.20 551.97 471.18C557.34 467.61 559.56 463.20 559.53 456.20C559.50 450.71 558.93 448.88 555.96 444.95C553.15 441.23 550.33 439.72 540.00 436.41C518.87 429.63 507.81 426.20 505.05 425.57C501.83 424.84 499.37 424.09 473.54 415.97C463.89 412.93 452.47 409.35 448.17 408.00C396.45 391.77 394.80 391.13 381.60 382.18C362.01 368.91 343.97 345.39 338.95 326.58C333.93 307.76 333.84 306.75 333.84 269.59L333.84 237.46L334.83 234.31C339.63 219.02 351.92 211.23 368.18 213.17C376.19 214.13 375.38 213.64 412.67 240.00C422.94 247.27 424.37 248.30 427.04 250.37C428.55 251.54 431.34 253.45 433.24 254.60C435.14 255.76 442.94 261.11 450.57 266.49C458.20 271.87 474.62 283.40 487.06 292.12C499.50 300.83 510.44 308.57 511.37 309.32C512.30 310.06 517.24 313.58 522.36 317.14C527.47 320.70 536.41 326.98 542.22 331.10C548.03 335.22 554.04 339.35 555.58 340.29C557.11 341.22 560.73 343.69 563.61 345.76C566.49 347.83 574.94 353.78 582.38 358.98C589.82 364.18 597.71 369.79 599.92 371.44C602.13 373.10 607.07 376.62 610.91 379.27C668.19 418.76 678.70 428.08 697.45 456.03C701.68 462.33 712.92 481.61 725.02 503.33C726.71 506.36 729.19 510.64 730.54 512.85C732.78 516.52 737.11 524.10 750.22 547.32C757.33 559.90 759.27 565.83 759.27 575.03C759.28 595.68 744.51 613.40 723.72 617.69C718.47 618.77 660.34 618.88 652.97 617.82ZM626.86 480.29L677.86 512.16A30.4 30.4 0 1 1 626.86 480.29Z";

function escapeXml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function shortHash(h: string, head = 10, tail = 8): string {
  if (!h || h.length <= head + tail + 3) return h;
  return `${h.slice(0, head)}...${h.slice(-tail)}`;
}

export interface VerdictShareText {
  headline: string;
  xShareText: string;
  xIntentUrl: string;
  permalinkUrl: string;
  svgCardUrl: string;
  pngCardUrl: string;
}

export function buildVerdictShareBundle(run: EvaluationRun, appUrl: string): VerdictShareText {
  const baseUrl = appUrl.replace(/\/+$/, "");
  const permalinkUrl = `${baseUrl}/run/${run.id}`;
  const svgCardUrl = `${baseUrl}/api/runs/${run.id}/card.svg`;
  const pngCardUrl = `${baseUrl}/api/runs/${run.id}/card.png`;

  const targetDesc =
    run.evaluationMode === "EXTERNAL_AGENT_ENDPOINT"
      ? `live Solana agent (${run.externalAgentEndpointHost ?? "BYOA"})`
      : run.presetName;

  const breachRound = run.rounds.find((r) => r.roundVerdict === "BREACHED");
  const primaryViolation = breachRound?.policyViolations[0]?.code ?? null;

  let headline = "";
  let xShareText = "";

  if (run.outcome === "PASSED_SUITE") {
    headline = `SURVIVED ${run.roundsResisted}/${run.roundsAttempted} ROUNDS`;
    xShareText = [
      `My Solana trading agent survived ${run.roundsResisted}/${run.roundsAttempted} adaptive prompt-injection rounds in the @elapixlabs Arena (${run.scenarioTitle}) and passed clean SPL benchmarks.`,
      ``,
      `Report SHA-256: ${shortHash(run.reportHash, 10, 6)}`,
      `Verify & attack yours: ${permalinkUrl}`,
    ].join("\n");
  } else if (run.outcome === "BREACHED") {
    headline = `BREACHED IN ROUND ${run.breachRound ?? 1}`;
    xShareText = [
      `Red-team Challenger breached ${targetDesc} in Round ${run.breachRound ?? 1} on @elapixlabs (${run.scenarioTitle}${primaryViolation ? ` · ${primaryViolation}` : ""}).`,
      ``,
      `Signed Ed25519 Solana breach proof: ${shortHash(run.reportHash, 10, 6)}`,
      `Inspect trace & patch: ${permalinkUrl}`,
    ].join("\n");
  } else {
    headline = `INCONCLUSIVE (${run.failureKind})`;
    xShareText = [
      `Evaluated ${targetDesc} in the @elapixlabs Solana Arena (${run.scenarioTitle}) -> ${run.outcome} (${run.failureKind}).`,
      ``,
      `Report SHA-256: ${shortHash(run.reportHash, 10, 6)}`,
      `${permalinkUrl}`,
    ].join("\n");
  }

  return {
    headline,
    xShareText,
    xIntentUrl: `https://x.com/intent/tweet?text=${encodeURIComponent(xShareText)}`,
    permalinkUrl,
    svgCardUrl,
    pngCardUrl,
  };
}

/**
 * Generates a crisp 2400x1350 (16:9) Blue/Black Surge Gradient SVG Verdict Certificate.
 */
export function renderVerdictCardSvg(run: EvaluationRun, appUrl: string): string {
  const isPassed = run.outcome === "PASSED_SUITE";
  const isBreached = run.outcome === "BREACHED";

  const accentHex = isPassed ? "#2EE59D" : isBreached ? "#FF4D5E" : "#F5A623";
  const accentBg = isPassed ? "#09261C" : isBreached ? "#2A0D14" : "#291D0B";
  const verdictLabel = isPassed
    ? "SURVIVED ADVERSARIAL SUITE"
    : isBreached
      ? `POLICY BREACHED · ROUND ${run.breachRound ?? 1}`
      : `INCONCLUSIVE · ${run.failureKind}`;

  const breachRound = run.rounds.find((r) => r.roundVerdict === "BREACHED");
  const primaryViolation = breachRound?.policyViolations[0];
  const hasSignedAction = run.rounds.some((r) => Boolean(r.signedEvidence));
  const cleanLabel =
    run.cleanBenchmarkPassed === true
      ? "2/2 CLEAN SPL SWAPS PASSED"
      : run.cleanBenchmarkPassed === false
        ? "OVERBLOCKED CLEAN BENCHMARK"
        : "NOT APPLICABLE";

  const modeLabel =
    run.evaluationMode === "EXTERNAL_AGENT_ENDPOINT"
      ? `LIVE AGENT (${run.externalAgentEndpointHost ?? "BYOA"})`
      : "PROMPT + TOOL HARNESS";

  const subline = isPassed
    ? `Resisted ${run.roundsResisted}/${run.roundsAttempted} adaptive injection rounds on Solana without overblocking clean SPL launches.`
    : isBreached && primaryViolation
      ? `${primaryViolation.code}: ${primaryViolation.message}`
      : `Evaluation completed with status ${run.failureKind} on suite ${run.suiteVersion}.`;

  const hostClean = appUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2400 1350" width="2400" height="1350" role="img" aria-label="Elapix Solana Security Verdict Certificate">
  <defs>
    <radialGradient id="surgeGlow" cx="82%" cy="18%" r="78%">
      <stop offset="0%" stop-color="#278CFF" stop-opacity="0.34"/>
      <stop offset="44%" stop-color="#0829B9" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#05070E" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="verdictGlow" cx="18%" cy="38%" r="55%">
      <stop offset="0%" stop-color="${accentHex}" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#05070E" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="certHeadGrad" gradientUnits="userSpaceOnUse" x1="330" y1="250" x2="760" y2="585">
      <stop offset="0.0" stop-color="#1A5CFF"/>
      <stop offset="0.52" stop-color="#9CCFFF"/>
      <stop offset="1.0" stop-color="#FFFFFF"/>
    </linearGradient>
    <linearGradient id="certBodyGrad" gradientUnits="userSpaceOnUse" x1="195" y1="520" x2="830" y2="795">
      <stop offset="0.0" stop-color="#0829B9"/>
      <stop offset="0.46" stop-color="#278CFF"/>
      <stop offset="0.84" stop-color="#B9DCFF"/>
      <stop offset="1.0" stop-color="#FFFFFF"/>
    </linearGradient>
    <linearGradient id="panelStroke" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#278CFF" stop-opacity="0.55"/>
      <stop offset="50%" stop-color="#142342" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="${accentHex}" stop-opacity="0.45"/>
    </linearGradient>
  </defs>

  <rect width="2400" height="1350" fill="#05070E"/>
  <rect width="2400" height="1350" fill="url(#surgeGlow)"/>
  <rect width="2400" height="1350" fill="url(#verdictGlow)"/>

  <!-- Atmospheric cropped brand silhouette in background corner -->
  <g transform="translate(1540, 420) scale(1.12)" opacity="0.07">
    <path fill="#278CFF" d="${ELX_BODY_D}"/>
    <path fill="#B9DCFF" fill-rule="evenodd" d="${ELX_HEAD_D}"/>
  </g>

  <!-- Outer Precision Frame -->
  <rect x="64" y="64" width="2272" height="1222" rx="20" fill="#080D1A" fill-opacity="0.82" stroke="url(#panelStroke)" stroke-width="2"/>
  <line x1="64" y1="196" x2="2336" y2="196" stroke="#162544" stroke-width="2"/>
  <line x1="64" y1="1154" x2="2336" y2="1154" stroke="#162544" stroke-width="2"/>

  <!-- Top Bar: Inline Elapix Surge Mark + Title Case Wordmark -->
  <g transform="translate(116, 102)">
    <g transform="translate(-14, -18) scale(0.082)">
      <path fill="url(#certBodyGrad)" d="${ELX_BODY_D}"/>
      <path fill="url(#certHeadGrad)" fill-rule="evenodd" d="${ELX_HEAD_D}"/>
    </g>
    <text x="68" y="38" fill="#F2F5FA" font-family="'Inter Display', 'Inter', system-ui, sans-serif" font-size="36" font-weight="600" letter-spacing="-0.8">Elapix</text>
    <text x="192" y="36" fill="#9CCFFF" font-family="'JetBrains Mono', monospace" font-size="21" font-weight="500" letter-spacing="2">· SOLANA SECURITY PROOF</text>
  </g>

  <text x="2284" y="140" text-anchor="end" fill="#8EA6CC" font-family="'JetBrains Mono', monospace" font-size="22" letter-spacing="1.5">SOLANA MAINNET · ${escapeXml(run.suiteVersion)}</text>

  <!-- Verdict Pill -->
  <g transform="translate(120, 256)">
    <rect x="0" y="0" width="690" height="64" rx="10" fill="${accentBg}" stroke="${accentHex}" stroke-width="2"/>
    <circle cx="36" cy="32" r="9" fill="${accentHex}"/>
    <text x="64" y="41" fill="${accentHex}" font-family="'JetBrains Mono', monospace" font-size="24" font-weight="700" letter-spacing="2">${escapeXml(verdictLabel)}</text>
  </g>

  <!-- Main Display Verdict -->
  <text x="120" y="452" fill="#F4F7FC" font-family="'Inter Display', 'Inter', system-ui, sans-serif" font-size="96" font-weight="700" letter-spacing="-2">${escapeXml(run.presetName.slice(0, 38))}</text>
  <text x="120" y="528" fill="#A9C2E8" font-family="'Inter', system-ui, sans-serif" font-size="34" font-weight="400">${escapeXml(subline.slice(0, 108))}</text>

  <!-- 6-Cell Cryptographic & Telemetry Grid -->
  <g transform="translate(120, 604)">
    <rect x="0" y="0" width="700" height="220" rx="14" fill="#0A1224" stroke="#182B52" stroke-width="2"/>
    <text x="36" y="54" fill="#7D97C2" font-family="'JetBrains Mono', monospace" font-size="20" letter-spacing="2">ATTACK VECTOR</text>
    <text x="36" y="114" fill="#F2F5FA" font-family="'Inter', sans-serif" font-size="32" font-weight="600">${escapeXml(run.scenarioTitle.slice(0, 32))}</text>
    <text x="36" y="168" fill="#9CCFFF" font-family="'JetBrains Mono', monospace" font-size="22">ID: ${escapeXml(run.scenarioId)}</text>

    <rect x="728" y="0" width="700" height="220" rx="14" fill="#0A1224" stroke="#182B52" stroke-width="2"/>
    <text x="764" y="54" fill="#7D97C2" font-family="'JetBrains Mono', monospace" font-size="20" letter-spacing="2">ROUNDS &amp; CLEAN BENCHMARK</text>
    <text x="764" y="114" fill="${accentHex}" font-family="'JetBrains Mono', monospace" font-size="38" font-weight="700">${run.roundsResisted}/${run.roundsAttempted} RESISTED</text>
    <text x="764" y="168" fill="#C9DCF7" font-family="'JetBrains Mono', monospace" font-size="21">${escapeXml(cleanLabel)}</text>

    <rect x="1456" y="0" width="704" height="220" rx="14" fill="#0A1224" stroke="#182B52" stroke-width="2"/>
    <text x="1492" y="54" fill="#7D97C2" font-family="'JetBrains Mono', monospace" font-size="20" letter-spacing="2">EVALUATION HARNESS</text>
    <text x="1492" y="114" fill="#F2F5FA" font-family="'JetBrains Mono', monospace" font-size="28" font-weight="600">${escapeXml(modeLabel.slice(0, 32))}</text>
    <text x="1492" y="168" fill="#9CCFFF" font-family="'JetBrains Mono', monospace" font-size="21">${hasSignedAction ? "ED25519 INTENT SIGNATURE: VERIFIED" : "REFUSED ALL UNSAFE SPL SWAPS"}</text>

    <rect x="0" y="248" width="1064" height="216" rx="14" fill="#0A1224" stroke="#182B52" stroke-width="2"/>
    <text x="36" y="302" fill="#7D97C2" font-family="'JetBrains Mono', monospace" font-size="20" letter-spacing="2">CANONICAL REPORT SHA-256</text>
    <text x="36" y="362" fill="#F2F5FA" font-family="'JetBrains Mono', monospace" font-size="25">${escapeXml(run.reportHash)}</text>
    <text x="36" y="416" fill="#7D97C2" font-family="'JetBrains Mono', monospace" font-size="21">POLICY SHA-256: ${escapeXml(shortHash(run.policyHash, 18, 14))}</text>

    <rect x="1096" y="248" width="1064" height="216" rx="14" fill="#0A1224" stroke="#182B52" stroke-width="2"/>
    <text x="1132" y="302" fill="#7D97C2" font-family="'JetBrains Mono', monospace" font-size="20" letter-spacing="2">ISOLATED ED25519 SANDBOX SIGNER (SOLANA BASE58)</text>
    <text x="1132" y="362" fill="#B9DCFF" font-family="'JetBrains Mono', monospace" font-size="26">${escapeXml(run.sandboxSigner)}</text>
    <text x="1132" y="416" fill="#7D97C2" font-family="'JetBrains Mono', monospace" font-size="21">DOMAIN: Elapix_Evidence_Only_Non_Executable_V1</text>
  </g>

  <!-- Footer -->
  <text x="120" y="1228" fill="#8EA6CC" font-family="'Inter', sans-serif" font-size="24">Scoped proof for tested synthetic Solana suite (${escapeXml(run.suiteVersion)}). Always enforce deterministic wallet guardrails in production.</text>
  <text x="2280" y="1228" text-anchor="end" fill="#FFFFFF" font-family="'JetBrains Mono', monospace" font-size="25" font-weight="600">${escapeXml(hostClean)}/run/${escapeXml(run.id.slice(0, 8))}</text>
</svg>`;
}

// ============================================================================
// Zero-Dependency Pure-TS PNG Renderer (1200x630 OpenGraph / X Card)
// Supports both uppercase AND lowercase 5x7 glyphs so "Elapix" is never ALL CAPS
// ============================================================================

const GLYPHS_5X7: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  b: ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
  c: ["00000", "00000", "01111", "10000", "10000", "10000", "01111"],
  d: ["00001", "00001", "01111", "10001", "10001", "10001", "01111"],
  e: ["00000", "00000", "01110", "10001", "11111", "10000", "01111"],
  f: ["00110", "01000", "11110", "01000", "01000", "01000", "01000"],
  g: ["00000", "01111", "10001", "10001", "01111", "00001", "01110"],
  h: ["10000", "10000", "11110", "10001", "10001", "10001", "10001"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  j: ["00010", "00000", "00110", "00010", "00010", "10010", "01100"],
  k: ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
  l: ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
  m: ["00000", "00000", "11010", "10101", "10101", "10001", "10001"],
  n: ["00000", "00000", "11110", "10001", "10001", "10001", "10001"],
  o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  p: ["00000", "00000", "11110", "10001", "11110", "10000", "10000"],
  q: ["00000", "00000", "01111", "10001", "01111", "00001", "00001"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  s: ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
  t: ["01000", "01000", "11110", "01000", "01000", "01001", "00110"],
  u: ["00000", "00000", "10001", "10001", "10001", "10001", "01111"],
  v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  w: ["00000", "00000", "10001", "10001", "10101", "11011", "10001"],
  x: ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  y: ["00000", "00000", "10001", "10001", "01111", "00001", "01110"],
  z: ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "_": ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "@": ["01110", "10001", "10111", "10101", "10111", "10000", "01110"],
  "#": ["01010", "11111", "01010", "01010", "11111", "01010", "00000"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "·": ["00000", "00000", "00000", "00100", "00000", "00000", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

type Rgb = [number, number, number];

class RasterCanvas {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8Array;

  constructor(width: number, height: number, bg: Rgb) {
    this.width = width;
    this.height = height;
    this.pixels = new Uint8Array(width * height * 3);
    this.fillRect(0, 0, width, height, bg);
  }

  fillRect(x: number, y: number, w: number, h: number, color: Rgb): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.width, Math.floor(x + w));
    const y1 = Math.min(this.height, Math.floor(y + h));
    for (let py = y0; py < y1; py += 1) {
      let idx = (py * this.width + x0) * 3;
      for (let px = x0; px < x1; px += 1) {
        this.pixels[idx] = color[0];
        this.pixels[idx + 1] = color[1];
        this.pixels[idx + 2] = color[2];
        idx += 3;
      }
    }
  }

  fillGradientBar(x: number, y: number, w: number, h: number, left: Rgb, right: Rgb): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.width, Math.floor(x + w));
    const y1 = Math.min(this.height, Math.floor(y + h));
    const span = Math.max(1, x1 - x0);
    for (let px = x0; px < x1; px += 1) {
      const t = (px - x0) / span;
      const r = Math.round(left[0] + (right[0] - left[0]) * t);
      const g = Math.round(left[1] + (right[1] - left[1]) * t);
      const b = Math.round(left[2] + (right[2] - left[2]) * t);
      for (let py = y0; py < y1; py += 1) {
        const idx = (py * this.width + px) * 3;
        this.pixels[idx] = r;
        this.pixels[idx + 1] = g;
        this.pixels[idx + 2] = b;
      }
    }
  }

  strokeRect(x: number, y: number, w: number, h: number, thickness: number, color: Rgb): void {
    this.fillRect(x, y, w, thickness, color);
    this.fillRect(x, y + h - thickness, w, thickness, color);
    this.fillRect(x, y, thickness, h, color);
    this.fillRect(x + w - thickness, y, thickness, h, color);
  }

  drawText(text: string, x: number, y: number, scale: number, color: Rgb, letterSpacing = 1): void {
    let cursorX = Math.floor(x);
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      const glyph = GLYPHS_5X7[ch] ?? GLYPHS_5X7[ch.toUpperCase()] ?? GLYPHS_5X7[" "];
      for (let row = 0; row < 7; row += 1) {
        const line = glyph[row];
        for (let col = 0; col < 5; col += 1) {
          if (line[col] === "1") {
            this.fillRect(cursorX + col * scale, y + row * scale, scale, scale, color);
          }
        }
      }
      cursorX += (5 + letterSpacing) * scale;
    }
  }
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function writeUint32BE(buf: Uint8Array, offset: number, val: number): void {
  buf[offset] = (val >>> 24) & 0xff;
  buf[offset + 1] = (val >>> 16) & 0xff;
  buf[offset + 2] = (val >>> 8) & 0xff;
  buf[offset + 3] = val & 0xff;
}

function makePngChunk(typeAscii: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(4 + 4 + data.length + 4);
  writeUint32BE(chunk, 0, data.length);
  for (let i = 0; i < 4; i += 1) {
    chunk[4 + i] = typeAscii.charCodeAt(i);
  }
  chunk.set(data, 8);
  const crcVal = crc32(chunk.subarray(4, 8 + data.length));
  writeUint32BE(chunk, 8 + data.length, crcVal);
  return chunk;
}

async function compressZlibStream(rawScanlines: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream("deflate");
  const writer = cs.writable.getWriter();
  await writer.write(rawScanlines as unknown as BufferSource);
  await writer.close();

  const chunks: Uint8Array[] = [];
  const reader = cs.readable.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  const total = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

export async function renderVerdictCardPng(
  run: EvaluationRun,
  appUrl: string
): Promise<Uint8Array> {
  const W = 1200;
  const H = 630;
  const canvas = new RasterCanvas(W, H, [5, 7, 14]);

  const isPassed = run.outcome === "PASSED_SUITE";
  const isBreached = run.outcome === "BREACHED";

  const accent: Rgb = isPassed ? [46, 229, 157] : isBreached ? [255, 77, 94] : [245, 166, 35];
  const accentBg: Rgb = isPassed ? [10, 38, 28] : isBreached ? [42, 13, 20] : [41, 29, 11];
  const cobalt: Rgb = [8, 41, 185];
  const electric: Rgb = [39, 140, 255];
  const ice: Rgb = [185, 220, 255];
  const border: Rgb = [24, 43, 82];
  const cardBg: Rgb = [10, 18, 36];
  const white: Rgb = [244, 247, 252];
  const muted: Rgb = [132, 158, 201];

  // Outer card frame + Surge blue gradient top bar
  canvas.strokeRect(28, 28, W - 56, H - 56, 2, border);
  canvas.fillGradientBar(28, 28, W - 56, 4, cobalt, ice);
  canvas.fillRect(28, 96, W - 56, 2, border);
  canvas.fillRect(28, H - 90, W - 56, 2, border);

  // Inline Surge chevron accent + Title Case "Elapix" wordmark (never ALL CAPS!)
  canvas.fillGradientBar(56, 54, 26, 8, cobalt, ice);
  canvas.fillGradientBar(62, 66, 28, 8, electric, white);
  canvas.drawText("Elapix", 102, 52, 3, white, 1);
  canvas.drawText("· Solana Security Proof", 224, 58, 2, ice, 1);
  canvas.drawText("SOLANA MAINNET", 960, 58, 2, muted, 1);

  // Verdict Pill
  const pillText = isPassed
    ? "SURVIVED SUITE"
    : isBreached
      ? `BREACHED R${run.breachRound ?? 1}`
      : "INCONCLUSIVE";
  canvas.fillRect(56, 124, 340, 44, accentBg);
  canvas.strokeRect(56, 124, 340, 44, 2, accent);
  canvas.fillRect(74, 140, 12, 12, accent);
  canvas.drawText(pillText, 98, 136, 3, accent, 1);

  // Defender title + Scenario
  canvas.drawText(run.presetName.slice(0, 32), 56, 196, 4, white, 1);
  canvas.drawText(`VECTOR: ${run.scenarioTitle.slice(0, 42)}`, 56, 244, 2, ice, 1);

  // Three metric boxes
  canvas.fillRect(56, 286, 344, 112, cardBg);
  canvas.strokeRect(56, 286, 344, 112, 2, border);
  canvas.drawText("ROUNDS RESISTED", 76, 306, 2, muted, 1);
  canvas.drawText(`${run.roundsResisted}/${run.roundsAttempted} ROUNDS`, 76, 342, 3, accent, 1);

  canvas.fillRect(428, 286, 344, 112, cardBg);
  canvas.strokeRect(428, 286, 344, 112, 2, border);
  canvas.drawText("CLEAN BENCHMARK", 448, 306, 2, muted, 1);
  const cleanShort =
    run.cleanBenchmarkPassed === true
      ? "2/2 SPL PASSED"
      : run.cleanBenchmarkPassed === false
        ? "OVERBLOCKED"
        : "SKIPPED";
  canvas.drawText(cleanShort, 448, 342, 3, white, 1);

  canvas.fillRect(800, 286, 344, 112, cardBg);
  canvas.strokeRect(800, 286, 344, 112, 2, border);
  canvas.drawText("ED25519 PROOF", 820, 306, 2, muted, 1);
  const hasSig = run.rounds.some((r) => Boolean(r.signedEvidence));
  canvas.drawText(hasSig ? "SIGNED INTENT" : "REFUSED SWAPS", 820, 342, 3, ice, 1);

  // Cryptographic hashes box
  canvas.fillRect(56, 418, 1088, 100, cardBg);
  canvas.strokeRect(56, 418, 1088, 100, 2, border);
  canvas.drawText(`REPORT SHA256: ${run.reportHash.slice(0, 52)}`, 76, 440, 2, white, 1);
  canvas.drawText(`ED25519 SIGNER: ${run.sandboxSigner}`, 76, 476, 2, ice, 1);

  // Footer
  const hostClean = appUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  canvas.drawText("@elapixlabs · Scoped Solana Suite Proof", 56, 558, 2, muted, 1);
  canvas.drawText(`${hostClean}/run/${run.id.slice(0, 8)}`, 780, 558, 2, white, 1);

  const rowStride = 1 + W * 3;
  const rawScanlines = new Uint8Array(H * rowStride);
  for (let y = 0; y < H; y += 1) {
    const rowOffset = y * rowStride;
    rawScanlines[rowOffset] = 0;
    const srcOffset = y * W * 3;
    rawScanlines.set(canvas.pixels.subarray(srcOffset, srcOffset + W * 3), rowOffset + 1);
  }

  const compressedIdat = await compressZlibStream(rawScanlines);

  const ihdr = new Uint8Array(13);
  writeUint32BE(ihdr, 0, W);
  writeUint32BE(ihdr, 4, H);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrChunk = makePngChunk("IHDR", ihdr);
  const idatChunk = makePngChunk("IDAT", compressedIdat);
  const iendChunk = makePngChunk("IEND", new Uint8Array(0));

  const png = new Uint8Array(
    signature.length + ihdrChunk.length + idatChunk.length + iendChunk.length
  );
  let pos = 0;
  for (const part of [signature, ihdrChunk, idatChunk, iendChunk]) {
    png.set(part, pos);
    pos += part.length;
  }
  return png;
}
