import type { PlayerClassId } from "@/lib/content";
import type { PublicScore, RunPayload } from "@/lib/api-types";

export interface ScoreEntry {
  id: string;
  name: string;
  classId: PlayerClassId;
  score: number;
  caught: number;
  maxCombo: number;
  bugs: number;
  rank: string;
  /** When the score was set (ms epoch). */
  at: number;
  /** True when this run only lives on this device (not on the shared board). */
  pending?: boolean;
  /** Registered player id this run belongs to, if the player already claimed an invite. */
  ownerId?: string;
  /** Set when an upload for a registered player failed and should be retried. */
  needsRetry?: boolean;
}

export type RunInput = RunPayload & {
  name: string;
  classId: PlayerClassId;
};

export interface SavedRegistration {
  name: string;
  email: string;
  classId: PlayerClassId;
  playerId: string;
  savedAt: string;
}

export const HIGH_KEY = "nexovate27-nexcatch-high";
/** Pending (unclaimed) runs cached on this device. */
export const BOARD_KEY = "nexovate27-nexcatch-board";
export const REG_KEY = "nexovate27-registration";
export const BOARD_EVENT = "nexovate27:board";
export const BOARD_MAX = 10;

const CLASS_IDS: PlayerClassId[] = ["coder", "designer", "explorer"];

export function isPlayerClassId(value: unknown): value is PlayerClassId {
  return typeof value === "string" && CLASS_IDS.includes(value as PlayerClassId);
}

function sortEntries(list: ScoreEntry[]): ScoreEntry[] {
  // Higher score first; on a tie whoever set it earlier keeps the higher rank.
  return [...list].sort((a, b) => b.score - a.score || a.at - b.at);
}

function isEntry(value: unknown): value is ScoreEntry {
  if (!value || typeof value !== "object") return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.id === "string" &&
    typeof e.name === "string" &&
    isPlayerClassId(e.classId) &&
    typeof e.score === "number" &&
    Number.isFinite(e.score) &&
    typeof e.at === "number" &&
    Number.isFinite(e.at)
  );
}

function cleanEntry(entry: ScoreEntry): ScoreEntry {
  const clean: ScoreEntry = {
    id: entry.id,
    name: entry.name,
    classId: entry.classId,
    score: Math.max(0, Math.floor(entry.score)),
    caught: Math.max(0, Math.floor(Number(entry.caught) || 0)),
    maxCombo: Math.max(0, Math.floor(Number(entry.maxCombo) || 0)),
    bugs: Math.max(0, Math.floor(Number(entry.bugs) || 0)),
    rank: typeof entry.rank === "string" && entry.rank ? entry.rank : "ROOKIE",
    at: entry.at,
  };
  if (typeof entry.ownerId === "string" && entry.ownerId) {
    clean.ownerId = entry.ownerId;
  }
  if (entry.needsRetry) clean.needsRetry = true;
  return clean;
}

/* ----------------------------- Pending (local) ---------------------------- */

/** Runs finished on this device that aren't on the shared board yet. */
export function loadPendingRuns(): ScoreEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(BOARD_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortEntries(parsed.filter(isEntry).map(cleanEntry)).slice(0, BOARD_MAX);
  } catch {
    return [];
  }
}

export function loadHighScore(): number {
  if (typeof window === "undefined") return 0;
  try {
    const stored = Number(window.localStorage.getItem(HIGH_KEY) ?? "0");
    return Number.isFinite(stored) && stored > 0 ? Math.floor(stored) : 0;
  } catch {
    return 0;
  }
}

function writePendingRuns(board: ScoreEntry[]) {
  try {
    window.localStorage.setItem(BOARD_KEY, JSON.stringify(board));
  } catch {
    // storage may be blocked — the session still works
  }
}

function writeHigh(score: number) {
  try {
    window.localStorage.setItem(HIGH_KEY, String(score));
  } catch {
    // storage may be blocked — the session still works
  }
}

export function announceBoard() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(BOARD_EVENT));
  }
}

/** Cache a finished run on this device until it's claimed / synced. */
export function recordPendingRun(input: RunInput): {
  entry: ScoreEntry;
  pending: ScoreEntry[];
} {
  const registration = loadRegistration();
  const cleanName =
    input.name.replace(/\s+/g, " ").trim().toUpperCase().slice(0, 16) ||
    "PLAYER ONE";
  const entry: ScoreEntry = {
    id: `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: registration
      ? registration.name.toUpperCase().slice(0, 16)
      : cleanName,
    classId: registration ? registration.classId : input.classId,
    score: Math.max(0, Math.floor(input.score)),
    caught: Math.max(0, Math.floor(input.caught)),
    maxCombo: Math.max(0, Math.floor(input.maxCombo)),
    bugs: Math.max(0, Math.floor(input.bugs)),
    rank: input.rank,
    at: Date.now(),
    ownerId: registration?.playerId,
  };

  const pending = sortEntries([...loadPendingRuns(), entry]).slice(0, BOARD_MAX);
  writePendingRuns(pending);
  writeHigh(Math.max(loadHighScore(), entry.score));
  announceBoard();

  return { entry, pending };
}

export function removePendingRun(id: string) {
  const pending = loadPendingRuns();
  if (!pending.some((e) => e.id === id)) return;
  writePendingRuns(pending.filter((e) => e.id !== id));
  announceBoard();
}

/** Flag a cached run so the board hook retries uploading it later. */
export function markPendingRetry(id: string) {
  const pending = loadPendingRuns();
  const target = pending.find((e) => e.id === id);
  if (!target || target.needsRetry) return;
  writePendingRuns(
    pending.map((e) => (e.id === id ? { ...e, needsRetry: true } : e)),
  );
  announceBoard();
}

/** Drop the owner tag from cached runs (used when a shared record is gone). */
export function clearOwnedPending(ownerId: string) {
  const pending = loadPendingRuns();
  if (!pending.some((e) => e.ownerId === ownerId)) return;
  writePendingRuns(
    pending.map((e) => {
      if (e.ownerId !== ownerId) return e;
      const next = { ...e };
      delete next.ownerId;
      return next;
    }),
  );
  announceBoard();
}

/* ------------------------------ Registration ------------------------------ */

export function loadRegistration(): SavedRegistration | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(REG_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const r = parsed as Record<string, unknown>;
    if (
      typeof r.name !== "string" ||
      typeof r.email !== "string" ||
      typeof r.playerId !== "string" ||
      !isPlayerClassId(r.classId)
    ) {
      return null;
    }
    return {
      name: r.name,
      email: r.email,
      classId: r.classId,
      playerId: r.playerId,
      savedAt: typeof r.savedAt === "string" ? r.savedAt : "",
    };
  } catch {
    return null;
  }
}

export function saveRegistration(registration: SavedRegistration) {
  try {
    window.localStorage.setItem(REG_KEY, JSON.stringify(registration));
  } catch {
    // storage blocked — the ticket still shows for this session
  }
}

export function clearRegistration() {
  try {
    window.localStorage.removeItem(REG_KEY);
  } catch {
    // ignore
  }
}

/* ------------------------------- Shared board ----------------------------- */

export function publicToEntry(p: PublicScore): ScoreEntry {
  return {
    id: p.id,
    name: p.name,
    classId: p.classId,
    score: p.score,
    caught: p.caught,
    maxCombo: p.maxCombo,
    bugs: p.bugs,
    rank: p.rank,
    at: p.at,
  };
}

/**
 * Combines the shared board (registered players) with runs cached only on
 * this device. Pending runs stay visible to their owner until claimed; once a
 * player is on the shared board their shared record wins.
 */
export function mergeBoard(
  server: PublicScore[],
  pending: ScoreEntry[],
): ScoreEntry[] {
  const serverEntries = server.map(publicToEntry);
  const onServer = new Set(serverEntries.map((e) => e.id));
  const localOnly = pending
    .filter((e) => !onServer.has(e.id))
    .filter((e) => !(e.ownerId && onServer.has(e.ownerId)))
    .map((e) => ({ ...e, pending: true }) as ScoreEntry);
  return sortEntries([...serverEntries, ...localOnly]).slice(0, BOARD_MAX);
}

/** 1-based placement in a merged board, or null when outside the top 10. */
export function placementOf(entryId: string, board: ScoreEntry[]): number | null {
  const index = board.findIndex((e) => e.id === entryId);
  return index >= 0 ? index + 1 : null;
}
