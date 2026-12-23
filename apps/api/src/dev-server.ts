import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { handleApiRequest, createSqlArenaStore, type RuntimeEnvBindings, type SyncSqlDriver } from "./index.js";

const ROOT_DIR = resolve(import.meta.dirname, "../../..");
const WEB_DIR = join(ROOT_DIR, "apps", "web");
const DATA_DIR = join(ROOT_DIR, ".data");

function loadDotEnvIfPresent(filePath: string): void {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadDotEnvIfPresent(join(ROOT_DIR, ".env.local"));
loadDotEnvIfPresent(join(ROOT_DIR, ".env"));

mkdirSync(DATA_DIR, { recursive: true });
const sqliteDb = new DatabaseSync(join(DATA_DIR, "elapix-arena.sqlite"));

const sqlDriver: SyncSqlDriver = {
  exec(sql: string) {
    sqliteDb.exec(sql);
  },
  query(sql: string, params: unknown[] = []) {
    const stmt = sqliteDb.prepare(sql);
    const trimmed = sql.trim().toUpperCase();
    if (trimmed.startsWith("SELECT")) {
      return stmt.all(...(params as never[])) as Array<Record<string, unknown>>;
    }
    stmt.run(...(params as never[]));
    return [];
  },
};

const store = createSqlArenaStore(sqlDriver);

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".ico": "image/x-icon",
};

const ROUTE_HTML_MAP: Record<string, string> = {
  "/": "index.html",
  "/arena": "arena.html",
  "/protocol": "protocol.html",
  "/token": "token.html",
  "/docs": "docs.html",
  "/privacy": "privacy.html",
};

const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: https:",
  "connect-src 'self' https://solana-rpc.publicnode.com https://api.mainnet-beta.solana.com https://solana-devnet-rpc.publicnode.com https://api.devnet.solana.com",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

async function toWebRequest(req: IncomingMessage, port: number): Promise<Request> {
  const host = req.headers.host ?? `127.0.0.1:${port}`;
  const url = `http://${host}${req.url ?? "/"}`;
  const method = req.method ?? "GET";

  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (Array.isArray(v)) {
      headers.set(k, v.join(", "));
    } else if (v !== undefined) {
      headers.set(k, v);
    }
  }

  if (method === "GET" || method === "HEAD") {
    return new Request(url, { method, headers });
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const body = Buffer.concat(chunks);
  return new Request(url, { method, headers, body });
}

function sendStaticFile(res: ServerResponse, filePath: string): void {
  const ext = extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
  const data = readFileSync(filePath);
  res.writeHead(200, {
    "Content-Type": contentType,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    ...(ext === ".html" ? { "Content-Security-Policy": CSP_HEADER } : {}),
  });
  res.end(data);
}

const port = Number(process.env.PORT ?? "8788");

const server = createServer(async (req, res) => {
  try {
    const rawUrl = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
    const pathname = rawUrl.pathname.replace(/\/+$/, "") || "/";

    if (pathname.startsWith("/api/") || pathname === "/skill.md") {
      const webReq = await toWebRequest(req, port);
      const apiResp = await handleApiRequest(
        webReq,
        process.env as unknown as RuntimeEnvBindings,
        store
      );
      const respHeaders: Record<string, string> = {};
      apiResp.headers.forEach((v, k) => {
        respHeaders[k] = v;
      });
      res.writeHead(apiResp.status, respHeaders);
      const buf = Buffer.from(await apiResp.arrayBuffer());
      res.end(buf);
      return;
    }

    if (pathname.startsWith("/run/")) {
      const runPage = join(WEB_DIR, "run.html");
      if (existsSync(runPage)) {
        sendStaticFile(res, runPage);
        return;
      }
    }

    const mappedHtml = ROUTE_HTML_MAP[pathname];
    if (mappedHtml) {
      const htmlPath = join(WEB_DIR, mappedHtml);
      if (existsSync(htmlPath)) {
        sendStaticFile(res, htmlPath);
        return;
      }
    }

    const safeRel = normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, "");
    const candidate = join(WEB_DIR, safeRel);
    if (candidate.startsWith(WEB_DIR) && existsSync(candidate) && statSync(candidate).isFile()) {
      sendStaticFile(res, candidate);
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("404 Not Found");
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(`Internal Server Error: ${(err as Error).message}`);
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Elapix Solana Arena server listening on http://127.0.0.1:${port}`);
});
