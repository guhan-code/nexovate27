import type { PlayerClassId } from "@/lib/content";

/** One finished NEX CATCH run, as sent to the server. */
export interface RunPayload {
  score: number;
  caught: number;
  maxCombo: number;
  bugs: number;
  rank: string;
}

/** Public shape of a registered player (never includes the email). */
export interface PublicScore {
  id: string;
  name: string;
  classId: PlayerClassId;
  score: number;
  caught: number;
  maxCombo: number;
  bugs: number;
  rank: string;
  /** When the player's best score was set (ms epoch). */
  at: number;
}

export interface ScoresResponse {
  scores: PublicScore[];
  /** Total number of people who have given their details. */
  total: number;
}

export interface SubmitResponse {
  player: PublicScore;
  placement: number | null;
  board: PublicScore[];
}

export interface ApiErrorBody {
  error: string;
  code?: string;
}

/** Admin-only shape — adds the contact details. */
export interface AdminPlayer extends PublicScore {
  email: string;
  runs: number;
  createdAt: number;
  lastRunAt: number;
}

export interface AdminStats {
  total: number;
  withScores: number;
  totalRuns: number;
  topScore: number;
  byClass: Record<PlayerClassId, number>;
}

export interface AdminPlayersResponse {
  players: AdminPlayer[];
  stats: AdminStats;
  storage: "postgres" | "file";
}
