const SESSION_COOKIE_NAME = "elapix_sid";

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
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
  return toHex(new Uint8Array(sig));
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export interface SessionContext {
  sessionId: string;
  setCookieHeader?: string;
}

export async function resolveOrCreateSession(
  request: Request,
  hmacSecret: string,
  isSecureOrigin: boolean
): Promise<SessionContext> {
  const cookieHeader = request.headers.get("cookie") ?? "";
  const match = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`));

  if (match) {
    const rawVal = decodeURIComponent(match.slice(SESSION_COOKIE_NAME.length + 1));
    const dotIdx = rawVal.indexOf(".");
    if (dotIdx > 8) {
      const sid = rawVal.slice(0, dotIdx);
      const sig = rawVal.slice(dotIdx + 1);
      const expected = await hmacSha256Hex(hmacSecret, `sid:${sid}`);
      if (/^[a-f0-9-]{16,64}$/i.test(sid) && timingSafeEqualHex(sig, expected)) {
        return { sessionId: sid };
      }
    }
  }

  const freshSid = crypto.randomUUID();
  const freshSig = await hmacSha256Hex(hmacSecret, `sid:${freshSid}`);
  const cookieAttrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(`${freshSid}.${freshSig}`)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=2592000",
  ];
  if (isSecureOrigin) {
    cookieAttrs.push("Secure");
  }

  return {
    sessionId: freshSid,
    setCookieHeader: cookieAttrs.join("; "),
  };
}

export async function hashClientIp(request: Request, secret: string): Promise<string> {
  const cfIp = request.headers.get("cf-connecting-ip");
  const xff = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const rawIp = cfIp || xff || "local-client";
  return hmacSha256Hex(secret, `ip:${rawIp}`);
}

async function deriveAesGcmKey(secretMaterial: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(`aes-gcm:${secretMaterial}`));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function encryptCustomPrompt(
  plaintext: string,
  secretMaterial: string
): Promise<string> {
  const key = await deriveAesGcmKey(secretMaterial);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);
  return `${toHex(iv)}:${toHex(new Uint8Array(cipherBuf))}`;
}

export async function decryptCustomPrompt(
  packedCiphertext: string,
  secretMaterial: string
): Promise<string> {
  const [ivHex, dataHex] = packedCiphertext.split(":");
  if (!ivHex || !dataHex) {
    throw new Error("Malformed encrypted prompt record");
  }
  const key = await deriveAesGcmKey(secretMaterial);
  const iv = fromHex(ivHex);
  const cipher = fromHex(dataHex);
  const plainBuf = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: iv as Uint8Array<ArrayBuffer> },
    key,
    cipher as Uint8Array<ArrayBuffer>
  );
  return new TextDecoder().decode(plainBuf);
}
