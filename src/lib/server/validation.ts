import type { PlayerClassId } from "@/lib/content";
import type { RunPayload } from "@/lib/api-types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CLASS_IDS: PlayerClassId[] = ["coder", "designer", "explorer"];
const PLAYER_ID_RE = /^NEX-27-[A-Z0-9]{3,8}$/;

function isClassId(value: unknown): value is PlayerClassId {
  return (
    typeof value === "string" && CLASS_IDS.includes(value as PlayerClassId)
  );
}

function intInRange(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const n = Math.floor(value);
  if (n < min || n > max) return null;
  return n;
}

export function parseName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length < 2 || clean.length > 24) return null;
  return clean.toUpperCase().slice(0, 16);
}

export function parseEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim().toLowerCase();
  if (clean.length < 5 || clean.length > 80 || !EMAIL_RE.test(clean)) {
    return null;
  }
  return clean;
}

export function parseClassId(value: unknown): PlayerClassId | null {
  return isClassId(value) ? value : null;
}

export function parsePlayerId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim().toUpperCase();
  return PLAYER_ID_RE.test(clean) ? clean : null;
}

export function parseRun(value: unknown): RunPayload | null {
  if (!value || typeof value !== "object") return null;
  const r = value as Record<string, unknown>;
  const score = intInRange(r.score, 0, 100_000);
  const caught = intInRange(r.caught, 0, 10_000);
  const maxCombo = intInRange(r.maxCombo, 0, 1_000);
  const bugs = intInRange(r.bugs, 0, 10_000);
  if (score === null || caught === null || maxCombo === null || bugs === null) {
    return null;
  }
  const rank =
    typeof r.rank === "string" && r.rank.trim()
      ? r.rank.trim().toUpperCase().slice(0, 24)
      : "ROOKIE";
  return { score, caught, maxCombo, bugs, rank };
}
