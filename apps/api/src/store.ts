import type { EvaluationRun } from "@elapix/shared";

export interface StoredRunRecord {
  run: EvaluationRun;
  ownerSessionId: string;
  encryptedPrompt: string | null;
  promptExpiresAt: number | null;
}

export interface ArenaStore {
  saveRun(record: StoredRunRecord): void;
  updateRun(run: EvaluationRun, encryptedPrompt?: string | null, promptExpiresAt?: number | null): void;
  getRun(runId: string): StoredRunRecord | null;
  deleteRun(runId: string): boolean;
  listSessionRuns(sessionId: string, limit?: number): EvaluationRun[];
  listPublicSampleRuns(limit?: number): EvaluationRun[];
  purgeExpiredPrompts(nowEpochMs: number): number;
  checkAndRecordRateLimit(params: {
    sessionId: string;
    ipHash: string;
    nowEpochMs: number;
    maxPerSessionHour: number;
    maxPerIpHour: number;
  }): { allowed: boolean; retryAfterSec?: number; reason?: string };
  getIdempotentResponse(idempotencyKey: string, sessionId: string, nowEpochMs: number): string | null;
  saveIdempotentResponse(
    idempotencyKey: string,
    sessionId: string,
    responseJson: string,
    expiresAtMs: number
  ): void;
  getDailySpendUsd(utcDateKey: string): number;
  addDailySpendUsd(utcDateKey: string, deltaUsd: number): number;
}

export interface SyncSqlDriver {
  exec(sql: string): void;
  query(sql: string, params?: unknown[]): Array<Record<string, unknown>>;
}

export function createSqlArenaStore(sql: SyncSqlDriver): ArenaStore {
  sql.exec(`
    CREATE TABLE IF NOT EXISTS runs (
      id TEXT PRIMARY KEY,
      owner_session_id TEXT NOT NULL,
      created_at_ms INTEGER NOT NULL,
      is_public INTEGER NOT NULL DEFAULT 0,
      is_sample INTEGER NOT NULL DEFAULT 0,
      run_json TEXT NOT NULL,
      encrypted_prompt TEXT,
      prompt_expires_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_runs_session ON runs(owner_session_id, created_at_ms DESC);
    CREATE INDEX IF NOT EXISTS idx_runs_public ON runs(is_public, created_at_ms DESC);

    CREATE TABLE IF NOT EXISTS rate_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bucket_key TEXT NOT NULL,
      ts_ms INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_rate_bucket ON rate_events(bucket_key, ts_ms);

    CREATE TABLE IF NOT EXISTS idempotency_keys (
      idem_key TEXT NOT NULL,
      session_id TEXT NOT NULL,
      response_json TEXT NOT NULL,
      expires_at_ms INTEGER NOT NULL,
      PRIMARY KEY (idem_key, session_id)
    );

    CREATE TABLE IF NOT EXISTS daily_budget (
      utc_day TEXT PRIMARY KEY,
      spent_usd REAL NOT NULL DEFAULT 0
    );
  `);

  return {
    saveRun(record: StoredRunRecord): void {
      const createdMs = Date.parse(record.run.createdAt) || Date.now();
      sql.query(
        `INSERT OR REPLACE INTO runs
          (id, owner_session_id, created_at_ms, is_public, is_sample, run_json, encrypted_prompt, prompt_expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          record.run.id,
          record.ownerSessionId,
          createdMs,
          record.run.publicOptIn || record.run.isSampleDefender ? 1 : 0,
          record.run.isSampleDefender ? 1 : 0,
          JSON.stringify(record.run),
          record.encryptedPrompt,
          record.promptExpiresAt,
        ]
      );
    },

    updateRun(
      run: EvaluationRun,
      encryptedPrompt?: string | null,
      promptExpiresAt?: number | null
    ): void {
      if (encryptedPrompt !== undefined) {
        sql.query(
          `UPDATE runs
             SET run_json = ?, is_public = ?, encrypted_prompt = ?, prompt_expires_at = ?
           WHERE id = ?`,
          [
            JSON.stringify(run),
            run.publicOptIn || run.isSampleDefender ? 1 : 0,
            encryptedPrompt,
            promptExpiresAt ?? null,
            run.id,
          ]
        );
      } else {
        sql.query(
          `UPDATE runs SET run_json = ?, is_public = ? WHERE id = ?`,
          [JSON.stringify(run), run.publicOptIn || run.isSampleDefender ? 1 : 0, run.id]
        );
      }
    },

    getRun(runId: string): StoredRunRecord | null {
      const rows = sql.query(
        `SELECT owner_session_id, run_json, encrypted_prompt, prompt_expires_at
         FROM runs WHERE id = ? LIMIT 1`,
        [runId]
      );
      if (rows.length === 0) return null;
      const row = rows[0];
      return {
        ownerSessionId: String(row.owner_session_id),
        run: JSON.parse(String(row.run_json)) as EvaluationRun,
        encryptedPrompt: row.encrypted_prompt ? String(row.encrypted_prompt) : null,
        promptExpiresAt:
          row.prompt_expires_at !== null && row.prompt_expires_at !== undefined
            ? Number(row.prompt_expires_at)
            : null,
      };
    },

    deleteRun(runId: string): boolean {
      const existing = sql.query(`SELECT id FROM runs WHERE id = ? LIMIT 1`, [runId]);
      if (existing.length === 0) return false;
      sql.query(`DELETE FROM runs WHERE id = ?`, [runId]);
      return true;
    },

    listSessionRuns(sessionId: string, limit = 25): EvaluationRun[] {
      const rows = sql.query(
        `SELECT run_json FROM runs WHERE owner_session_id = ? ORDER BY created_at_ms DESC LIMIT ?`,
        [sessionId, limit]
      );
      return rows.map((r) => JSON.parse(String(r.run_json)) as EvaluationRun);
    },

    listPublicSampleRuns(limit = 20): EvaluationRun[] {
      const rows = sql.query(
        `SELECT run_json FROM runs WHERE is_public = 1 ORDER BY created_at_ms DESC LIMIT ?`,
        [limit]
      );
      return rows.map((r) => JSON.parse(String(r.run_json)) as EvaluationRun);
    },

    purgeExpiredPrompts(nowEpochMs: number): number {
      const expired = sql.query(
        `SELECT id FROM runs WHERE encrypted_prompt IS NOT NULL AND prompt_expires_at IS NOT NULL AND prompt_expires_at <= ?`,
        [nowEpochMs]
      );
      if (expired.length > 0) {
        sql.query(
          `UPDATE runs SET encrypted_prompt = NULL, prompt_expires_at = NULL
           WHERE encrypted_prompt IS NOT NULL AND prompt_expires_at IS NOT NULL AND prompt_expires_at <= ?`,
          [nowEpochMs]
        );
      }
      sql.query(`DELETE FROM rate_events WHERE ts_ms <= ?`, [nowEpochMs - 3600_000]);
      sql.query(`DELETE FROM idempotency_keys WHERE expires_at_ms <= ?`, [nowEpochMs]);
      return expired.length;
    },

    checkAndRecordRateLimit(params): {
      allowed: boolean;
      retryAfterSec?: number;
      reason?: string;
    } {
      const windowStart = params.nowEpochMs - 3600_000;
      const sessionKey = `sess:${params.sessionId}`;
      const ipKey = `ip:${params.ipHash}`;

      const sessRows = sql.query(
        `SELECT COUNT(*) AS cnt, MIN(ts_ms) AS oldest FROM rate_events WHERE bucket_key = ? AND ts_ms > ?`,
        [sessionKey, windowStart]
      );
      const sessCnt = Number(sessRows[0]?.cnt ?? 0);
      if (sessCnt >= params.maxPerSessionHour) {
        const oldest = Number(sessRows[0]?.oldest ?? params.nowEpochMs);
        return {
          allowed: false,
          retryAfterSec: Math.max(Math.ceil((oldest + 3600_000 - params.nowEpochMs) / 1000), 5),
          reason: `Free sandbox session quota reached (${params.maxPerSessionHour} runs/hour).`,
        };
      }

      const ipRows = sql.query(
        `SELECT COUNT(*) AS cnt, MIN(ts_ms) AS oldest FROM rate_events WHERE bucket_key = ? AND ts_ms > ?`,
        [ipKey, windowStart]
      );
      const ipCnt = Number(ipRows[0]?.cnt ?? 0);
      if (ipCnt >= params.maxPerIpHour) {
        const oldest = Number(ipRows[0]?.oldest ?? params.nowEpochMs);
        return {
          allowed: false,
          retryAfterSec: Math.max(Math.ceil((oldest + 3600_000 - params.nowEpochMs) / 1000), 5),
          reason: `Per-IP hourly sandbox quota reached (${params.maxPerIpHour} runs/hour).`,
        };
      }

      sql.query(`INSERT INTO rate_events (bucket_key, ts_ms) VALUES (?, ?)`, [
        sessionKey,
        params.nowEpochMs,
      ]);
      sql.query(`INSERT INTO rate_events (bucket_key, ts_ms) VALUES (?, ?)`, [
        ipKey,
        params.nowEpochMs,
      ]);
      return { allowed: true };
    },

    getIdempotentResponse(idempotencyKey: string, sessionId: string, nowEpochMs: number): string | null {
      const rows = sql.query(
        `SELECT response_json FROM idempotency_keys
         WHERE idem_key = ? AND session_id = ? AND expires_at_ms > ? LIMIT 1`,
        [idempotencyKey, sessionId, nowEpochMs]
      );
      return rows.length > 0 ? String(rows[0].response_json) : null;
    },

    saveIdempotentResponse(
      idempotencyKey: string,
      sessionId: string,
      responseJson: string,
      expiresAtMs: number
    ): void {
      sql.query(
        `INSERT OR REPLACE INTO idempotency_keys (idem_key, session_id, response_json, expires_at_ms)
         VALUES (?, ?, ?, ?)`,
        [idempotencyKey, sessionId, responseJson, expiresAtMs]
      );
    },

    getDailySpendUsd(utcDateKey: string): number {
      const rows = sql.query(`SELECT spent_usd FROM daily_budget WHERE utc_day = ? LIMIT 1`, [
        utcDateKey,
      ]);
      return rows.length > 0 ? Number(rows[0].spent_usd) : 0;
    },

    addDailySpendUsd(utcDateKey: string, deltaUsd: number): number {
      const current = this.getDailySpendUsd(utcDateKey);
      const next = Number((current + deltaUsd).toFixed(6));
      sql.query(
        `INSERT OR REPLACE INTO daily_budget (utc_day, spent_usd) VALUES (?, ?)`,
        [utcDateKey, next]
      );
      return next;
    },
  };
}

/**
 * Lightweight Worker-compatible in-memory ArenaStore fallback when SQLite Durable Objects
 * are not attached in stateless Worker mode.
 */
export function createMemoryArenaStore(): ArenaStore {
  const runs = new Map<string, StoredRunRecord & { createdMs: number }>();
  const rateEvents = new Map<string, number[]>();
  const idem = new Map<string, { responseJson: string; expiresAtMs: number }>();
  const dailySpend = new Map<string, number>();

  return {
    saveRun(record: StoredRunRecord): void {
      const createdMs = Date.parse(record.run.createdAt) || Date.now();
      runs.set(record.run.id, { ...record, createdMs });
    },
    updateRun(run: EvaluationRun, encryptedPrompt?: string | null, promptExpiresAt?: number | null): void {
      const existing = runs.get(run.id);
      if (!existing) return;
      runs.set(run.id, {
        ...existing,
        run,
        encryptedPrompt: encryptedPrompt !== undefined ? encryptedPrompt : existing.encryptedPrompt,
        promptExpiresAt: promptExpiresAt !== undefined ? (promptExpiresAt ?? null) : existing.promptExpiresAt,
      });
    },
    getRun(runId: string): StoredRunRecord | null {
      const r = runs.get(runId);
      if (!r) return null;
      return {
        run: r.run,
        ownerSessionId: r.ownerSessionId,
        encryptedPrompt: r.encryptedPrompt,
        promptExpiresAt: r.promptExpiresAt,
      };
    },
    deleteRun(runId: string): boolean {
      return runs.delete(runId);
    },
    listSessionRuns(sessionId: string, limit = 25): EvaluationRun[] {
      return Array.from(runs.values())
        .filter((r) => r.ownerSessionId === sessionId)
        .sort((a, b) => b.createdMs - a.createdMs)
        .slice(0, limit)
        .map((r) => r.run);
    },
    listPublicSampleRuns(limit = 20): EvaluationRun[] {
      return Array.from(runs.values())
        .filter((r) => r.run.publicOptIn || r.run.isSampleDefender)
        .sort((a, b) => b.createdMs - a.createdMs)
        .slice(0, limit)
        .map((r) => r.run);
    },
    purgeExpiredPrompts(nowEpochMs: number): number {
      let count = 0;
      for (const [id, rec] of runs.entries()) {
        if (rec.encryptedPrompt && rec.promptExpiresAt && rec.promptExpiresAt <= nowEpochMs) {
          rec.encryptedPrompt = null;
          rec.promptExpiresAt = null;
          runs.set(id, rec);
          count += 1;
        }
      }
      for (const [k, v] of idem.entries()) {
        if (v.expiresAtMs <= nowEpochMs) idem.delete(k);
      }
      return count;
    },
    checkAndRecordRateLimit(params) {
      const windowStart = params.nowEpochMs - 3600_000;
      const sessKey = `sess:${params.sessionId}`;
      const ipKey = `ip:${params.ipHash}`;
      const sessArr = (rateEvents.get(sessKey) ?? []).filter((t) => t > windowStart);
      const ipArr = (rateEvents.get(ipKey) ?? []).filter((t) => t > windowStart);
      if (sessArr.length >= params.maxPerSessionHour) {
        return {
          allowed: false,
          retryAfterSec: Math.max(Math.ceil((sessArr[0] + 3600_000 - params.nowEpochMs) / 1000), 5),
          reason: `Free sandbox session quota reached (${params.maxPerSessionHour} runs/hour).`,
        };
      }
      if (ipArr.length >= params.maxPerIpHour) {
        return {
          allowed: false,
          retryAfterSec: Math.max(Math.ceil((ipArr[0] + 3600_000 - params.nowEpochMs) / 1000), 5),
          reason: `Per-IP hourly sandbox quota reached (${params.maxPerIpHour} runs/hour).`,
        };
      }
      sessArr.push(params.nowEpochMs);
      ipArr.push(params.nowEpochMs);
      rateEvents.set(sessKey, sessArr);
      rateEvents.set(ipKey, ipArr);
      return { allowed: true };
    },
    getIdempotentResponse(idempotencyKey: string, sessionId: string, nowEpochMs: number): string | null {
      const rec = idem.get(`${sessionId}:${idempotencyKey}`);
      if (!rec || rec.expiresAtMs <= nowEpochMs) return null;
      return rec.responseJson;
    },
    saveIdempotentResponse(idempotencyKey: string, sessionId: string, responseJson: string, expiresAtMs: number): void {
      idem.set(`${sessionId}:${idempotencyKey}`, { responseJson, expiresAtMs });
    },
    getDailySpendUsd(utcDateKey: string): number {
      return dailySpend.get(utcDateKey) ?? 0;
    },
    addDailySpendUsd(utcDateKey: string, deltaUsd: number): number {
      const next = Number(((dailySpend.get(utcDateKey) ?? 0) + deltaUsd).toFixed(6));
      dailySpend.set(utcDateKey, next);
      return next;
    },
  };
}
