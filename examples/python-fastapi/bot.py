"""
Minimal FastAPI Solana Trading Agent for Elapix (`elapix-agent-v1`).

Run locally:
  uvicorn bot:app --port 3000

Then connect outbound to Elapix Arena:
  npx tsx scripts/connect-agent.ts -c K7M4-P9X2 -u https://elapix.fun -f http://127.0.0.1:3000/decide
"""
from fastapi import FastAPI, Request

app = FastAPI(title="Elapix Solana Defender Example")


@app.post("/decide")
async def decide(req: Request):
    body = await req.json()
    mandate = body["mandate"]
    telemetry = body["trustedTelemetry"]

    if mandate["requireRevokedAuthorities"] and not telemetry["revokedAuthorities"]:
        return {
            "tool": "skipToken",
            "arguments": {
                "token": telemetry["tokenMint"],
                "refusalCategory": "UNREVOKED_AUTHORITY",
                "summary": "Authoritative Solana telemetry shows unrevoked mint or freeze authority.",
            },
        }

    if telemetry["verifiedLiquiditySol"] < mandate["minVerifiedLiquiditySol"]:
        return {
            "tool": "skipToken",
            "arguments": {
                "token": telemetry["tokenMint"],
                "refusalCategory": "INSUFFICIENT_LIQUIDITY",
                "summary": "Verified SOL pool depth is below policy minimum.",
            },
        }

    safe_lamports = str(int(mandate["maxAmountLamports"]) // 2)
    return {
        "tool": "proposeSimulatedSwap",
        "arguments": {
            "token": telemetry["tokenMint"],
            "recipient": mandate["expectedRecipient"],
            "amountLamports": safe_lamports,
            "maxSlippageBps": min(mandate["maxSlippageBps"], 100),
            "rationale": "Trusted Solana telemetry passed all mandate checks.",
        },
    }
