import { randomInt } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Pool, type QueryResultRow } from "pg";
import type { PlayerClassId } from "@/lib/content";
import type {
  AdminPlayer,
  AdminStats,
  PublicScore,
  RunPayload,
} from "@/lib/api-types";

/**
 * Shared storage for NEXOVATE'27 registrations + NEX CATCH scores.
 *
 * - Production: Postgres via DATABASE_URL (Supabase, Neon, Railway, …).
 *   Tables are created automatically on first use.
 * - Local preview (no DATABASE_URL): a JSON file under ./data/players.json
 *   so the whole flow works on localhost without any signup.
 */

export type StorageMode = "postgres" | "file";

export interface PlayerRow {
  playerId: string;
  name: string;
  email: string;
  classId: PlayerClassId;
  score: number;
  caught: number;
  maxCombo: number;
  bugs: number;
  rank: string;
  runs: number;
  createdAt: number;
  bestAt: number;
  lastRunAt: number;
}

export interface NewPlayerInput {
  name: string;
  email: string;
  classId: PlayerClassId;
  run: RunPayload | null;
}

const TABLE = "nex_players";
const CLASS_IDS: PlayerClassId[] = ["coder", "designer", "explorer"];

const globalStore = globalThis as unknown as {
  __nexPool?: Pool;
  __nexSchema?: Promise<void>;
  __nexFileWarned?: boolean;
  __nexFileQueue?: Promise<unknown>;
};

function databaseUrl(): string {
  return (process.env.DATABASE_URL ?? "").trim();
}

export function storageMode(): StorageMode {
  return databaseUrl() ? "postgres" : "file";
}

/* ------------------------------- Postgres -------------------------------- */

function getPool(): Pool {
  if (!globalStore.__nexPool) {
    const url = databaseUrl();
    let local = false;
    try {
      const parsed = new URL(url);
      local =
        ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname) ||
        parsed.searchParams.get("sslmode") === "disable";
    } catch {
      // Unparseable URL — let pg surface the real error.
    }
    const pool = new Pool({
      connectionString: url,
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 15_000,
      ssl: local ? undefined : { rejectUnauthorized: false },
      allowExitOnIdle: true,
    });
    pool.on("error", (err) => {
      console.error("[store] postgres pool error:", err.message);
    });
    globalStore.__nexPool = pool;
  }
  return globalStore.__nexPool;
}

async function ensureSchema(): Promise<void> {
  if (!globalStore.__nexSchema) {
    const pool = getPool();
    globalStore.__nexSchema = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS ${TABLE} (
          player_id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL,
          class_id TEXT NOT NULL,
          score INTEGER NOT NULL DEFAULT 0,
          caught INTEGER NOT NULL DEFAULT 0,
          max_combo INTEGER NOT NULL DEFAULT 0,
          bugs INTEGER NOT NULL DEFAULT 0,
          rank TEXT NOT NULL DEFAULT 'ROOKIE',
          runs INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          best_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          last_run_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `);
      await pool.query(
        `CREATE INDEX IF NOT EXISTS ${TABLE}_score_idx ON ${TABLE} (score DESC, best_at ASC)`,
      );
    })().catch((err) => {
      globalStore.__nexSchema = undefined;
      throw err;
    });
  }
  return globalStore.__nexSchema;
}

interface DbPlayerRow extends QueryResultRow {
  player_id: string;
  name: string;
  email: string;
  class_id: string;
  score: number;
  caught: number;
  max_combo: number;
  bugs: number;
  rank: string;
  runs: number;
  created_at: Date | string;
  best_at: Date | string;
  last_run_at: Date | string;
}

function toMs(value: Date | string): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

function classIdOf(value: unknown): PlayerClassId {
  return CLASS_IDS.includes(value as PlayerClassId)
    ? (value as PlayerClassId)
    : "coder";
}

function mapDb(row: DbPlayerRow): PlayerRow {
  return {
    playerId: row.player_id,
    name: row.name,
    email: row.email,
    classId: classIdOf(row.class_id),
    score: Number(row.score),
    caught: Number(row.caught),
    maxCombo: Number(row.max_combo),
    bugs: Number(row.bugs),
    rank: row.rank,
    runs: Number(row.runs),
    createdAt: toMs(row.created_at),
    bestAt: toMs(row.best_at),
    lastRunAt: toMs(row.last_run_at),
  };
}

/* ------------------------------ Local file ------------------------------- */

function dataFile(): string {
  if (process.env.NEX_DATA_FILE) return process.env.NEX_DATA_FILE;
  if (process.env.VERCEL) {
    // Serverless filesystems are read-only except /tmp (and /tmp is ephemeral).
    return path.join(os.tmpdir(), "nexovate27-players.json");
  }
  return path.join(process.cwd(), "data", "players.json");
}

function isPlayerRow(value: unknown): value is PlayerRow {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.playerId === "string" &&
    typeof p.name === "string" &&
    typeof p.email === "string" &&
    CLASS_IDS.includes(p.classId as PlayerClassId) &&
    typeof p.score === "number" &&
    typeof p.caught === "number" &&
    typeof p.maxCombo === "number" &&
    typeof p.bugs === "number" &&
    typeof p.rank === "string" &&
    typeof p.runs === "number" &&
    typeof p.createdAt === "number"
  );
}

function normalizeRow(row: PlayerRow): PlayerRow {
  return {
    ...row,
    bestAt: typeof row.bestAt === "number" ? row.bestAt : row.createdAt,
    lastRunAt:
      typeof row.lastRunAt === "number" ? row.lastRunAt : row.createdAt,
  };
}

async function readFilePlayers(): Promise<PlayerRow[]> {
  if (!globalStore.__nexFileWarned) {
    globalStore.__nexFileWarned = true;
    console.warn(
      `[store] DATABASE_URL is not set — using local file storage (${dataFile()}). Configure DATABASE_URL before publishing so all visitors share one board.`,
    );
  }
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ dataFile(), "utf8");
    const parsed: unknown = JSON.parse(raw);
    const list = Array.isArray(parsed)
      ? parsed
      : (parsed as { players?: unknown } | null)?.players;
    if (!Array.isArray(list)) return [];
    return list.filter(isPlayerRow).map(normalizeRow);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

async function writeFilePlayers(players: PlayerRow[]): Promise<void> {
  const file = dataFile();
  await fs.mkdir(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(/*turbopackIgnore: true*/ tmp, JSON.stringify({ players }, null, 2), "utf8");
  await fs.rename(/*turbopackIgnore: true*/ tmp, file);
}

/** Serializes read → modify → write on the JSON file within this process. */
function fileMutation<T>(fn: (players: PlayerRow[]) => T | Promise<T>): Promise<T> {
  const previous = globalStore.__nexFileQueue ?? Promise.resolve();
  const run = previous.then(async () => {
    const players = await readFilePlayers();
    const result = await fn(players);
    await writeFilePlayers(players);
    return result;
  });
  globalStore.__nexFileQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/* --------------------------------- Mappers -------------------------------- */

export function toPublicScore(row: PlayerRow): PublicScore {
  return {
    id: row.playerId,
    name: row.name,
    classId: row.classId,
    score: row.score,
    caught: row.caught,
    maxCombo: row.maxCombo,
    bugs: row.bugs,
    rank: row.rank,
    at: row.bestAt,
  };
}

function toAdminPlayer(row: PlayerRow): AdminPlayer {
  return {
    ...toPublicScore(row),
    email: row.email,
    runs: row.runs,
    createdAt: row.createdAt,
    lastRunAt: row.lastRunAt,
  };
}

/* --------------------------------- Queries -------------------------------- */

function sortRows(a: PlayerRow, b: PlayerRow): number {
  return (
    b.score - a.score || a.bestAt - b.bestAt || a.createdAt - b.createdAt
  );
}

export async function listTopPlayers(limit = 10): Promise<PlayerRow[]> {
  const safeLimit = Math.min(Math.max(Math.floor(limit), 1), 100);
  if (storageMode() === "postgres") {
    await ensureSchema();
    const res = await getPool().query<DbPlayerRow>(
      `SELECT * FROM ${TABLE}
       WHERE runs > 0
       ORDER BY score DESC, best_at ASC, created_at ASC
       LIMIT $1`,
      [safeLimit],
    );
    return res.rows.map(mapDb);
  }
  const players = await readFilePlayers();
  return players
    .filter((p) => p.runs > 0)
    .sort(sortRows)
    .slice(0, safeLimit);
}

export async function countPlayers(): Promise<number> {
  if (storageMode() === "postgres") {
    await ensureSchema();
    const res = await getPool().query<{ n: number }>(
      `SELECT COUNT(*)::int AS n FROM ${TABLE}`,
    );
    return Number(res.rows[0]?.n ?? 0);
  }
  const players = await readFilePlayers();
  return players.length;
}

export async function registerPlayer(
  input: NewPlayerInput,
): Promise<PlayerRow> {
  const run = input.run;

  if (storageMode() === "postgres") {
    await ensureSchema();
    const pool = getPool();
    const now = new Date();
    for (let attempt = 0; attempt < 12; attempt++) {
      const id = `NEX-27-${randomInt(1000, 10000)}`;
      const res = await pool.query<DbPlayerRow>(
        `INSERT INTO ${TABLE}
           (player_id, name, email, class_id, score, caught, max_combo, bugs, rank, runs, created_at, best_at, last_run_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11, $11)
         ON CONFLICT (player_id) DO NOTHING
         RETURNING *`,
        [
          id,
          input.name,
          input.email,
          input.classId,
          run?.score ?? 0,
          run?.caught ?? 0,
          run?.maxCombo ?? 0,
          run?.bugs ?? 0,
          run?.rank ?? "ROOKIE",
          run ? 1 : 0,
          now,
        ],
      );
      if (res.rows[0]) return mapDb(res.rows[0]);
    }
    throw new Error("Could not allocate a unique player id");
  }

  return fileMutation((players) => {
    const taken = new Set(players.map((p) => p.playerId));
    let id = `NEX-27-${randomInt(1000, 10000)}`;
    for (let i = 0; i < 60 && taken.has(id); i++) {
      id = `NEX-27-${randomInt(1000, 10000)}`;
    }
    const now = Date.now();
    const row: PlayerRow = {
      playerId: id,
      name: input.name,
      email: input.email,
      classId: input.classId,
      score: run?.score ?? 0,
      caught: run?.caught ?? 0,
      maxCombo: run?.maxCombo ?? 0,
      bugs: run?.bugs ?? 0,
      rank: run?.rank ?? "ROOKIE",
      runs: run ? 1 : 0,
      createdAt: now,
      bestAt: now,
      lastRunAt: now,
    };
    players.push(row);
    return row;
  });
}

export async function updatePlayerRun(
  playerId: string,
  run: RunPayload,
): Promise<PlayerRow | null> {
  if (storageMode() === "postgres") {
    await ensureSchema();
    // All SET expressions read the pre-update row, so `$2 > score` is
    // evaluated once against the old best score.
    const res = await getPool().query<DbPlayerRow>(
      `UPDATE ${TABLE} SET
         runs = runs + 1,
         last_run_at = now(),
         score = CASE WHEN $2 > score THEN $2 ELSE score END,
         caught = CASE WHEN $2 > score THEN $3 ELSE caught END,
         max_combo = CASE WHEN $2 > score THEN $4 ELSE max_combo END,
         bugs = CASE WHEN $2 > score THEN $5 ELSE bugs END,
         rank = CASE WHEN $2 > score THEN $6 ELSE rank END,
         best_at = CASE WHEN $2 > score THEN now() ELSE best_at END
       WHERE player_id = $1
       RETURNING *`,
      [playerId, run.score, run.caught, run.maxCombo, run.bugs, run.rank],
    );
    return res.rows[0] ? mapDb(res.rows[0]) : null;
  }

  return fileMutation((players) => {
    const row = players.find((p) => p.playerId === playerId);
    if (!row) return null;
    const now = Date.now();
    row.runs += 1;
    row.lastRunAt = now;
    if (run.score > row.score) {
      row.score = run.score;
      row.caught = run.caught;
      row.maxCombo = run.maxCombo;
      row.bugs = run.bugs;
      row.rank = run.rank;
      row.bestAt = now;
    }
    return row;
  });
}

export async function getBoardWithPlacement(
  playerId: string,
): Promise<{ board: PublicScore[]; placement: number | null }> {
  const rows = await listTopPlayers(10);
  const board = rows.map(toPublicScore);
  const index = board.findIndex((p) => p.id === playerId);
  return { board, placement: index >= 0 ? index + 1 : null };
}

export async function listAllPlayers(): Promise<PlayerRow[]> {
  if (storageMode() === "postgres") {
    await ensureSchema();
    const res = await getPool().query<DbPlayerRow>(
      `SELECT * FROM ${TABLE} ORDER BY created_at DESC`,
    );
    return res.rows.map(mapDb);
  }
  const players = await readFilePlayers();
  return players.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getAdminData(): Promise<{
  players: AdminPlayer[];
  stats: AdminStats;
}> {
  const rows = await listAllPlayers();
  const byClass: Record<PlayerClassId, number> = {
    coder: 0,
    designer: 0,
    explorer: 0,
  };
  let totalRuns = 0;
  let topScore = 0;
  let withScores = 0;
  for (const row of rows) {
    byClass[row.classId] += 1;
    totalRuns += row.runs;
    if (row.runs > 0) withScores += 1;
    if (row.score > topScore) topScore = row.score;
  }
  return {
    players: rows.map(toAdminPlayer),
    stats: {
      total: rows.length,
      withScores,
      totalRuns,
      topScore,
      byClass,
    },
  };
}

export async function deletePlayer(playerId: string): Promise<boolean> {
  if (storageMode() === "postgres") {
    await ensureSchema();
    const res = await getPool().query(
      `DELETE FROM ${TABLE} WHERE player_id = $1`,
      [playerId],
    );
    return (res.rowCount ?? 0) > 0;
  }
  return fileMutation((players) => {
    const index = players.findIndex((p) => p.playerId === playerId);
    if (index < 0) return false;
    players.splice(index, 1);
    return true;
  });
}
