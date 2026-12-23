"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { PublicScore } from "@/lib/api-types";
import {
  BOARD_EVENT,
  clearOwnedPending,
  clearRegistration,
  loadHighScore,
  loadPendingRuns,
  loadRegistration,
  mergeBoard,
  removePendingRun,
  type ScoreEntry,
} from "@/lib/scoreboard";
import { ApiRequestError, fetchScores, submitRun } from "@/lib/sync";

export type BoardStatus = "loading" | "live" | "offline";

export interface BoardState {
  /** Shared board of registered players merged with this device's pending runs. */
  board: ScoreEntry[];
  /** Highest score visible right now (shared champion or a local pending run). */
  high: number;
  /** Total number of people who have given their details. */
  total: number;
  status: BoardStatus;
  refresh: () => void;
}

const POLL_MS = 20_000;

/**
 * Live scoreboard: fetches the shared top-10 from /api/scores, merges any
 * runs cached on this device, and refreshes on board events, focus, and a
 * gentle poll. Runs of already-registered players that failed to upload
 * (offline) are retried automatically.
 */
export function useBoard(): BoardState {
  const [server, setServer] = useState<PublicScore[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<BoardStatus>("loading");
  const [local, setLocal] = useState<{
    pending: ScoreEntry[];
    personalHigh: number;
  }>({ pending: [], personalHigh: 0 });
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  // Local pending runs + personal best.
  useEffect(() => {
    const syncLocal = () => {
      setLocal({ pending: loadPendingRuns(), personalHigh: loadHighScore() });
    };
    syncLocal();
    window.addEventListener(BOARD_EVENT, syncLocal);
    window.addEventListener("storage", syncLocal);
    return () => {
      window.removeEventListener(BOARD_EVENT, syncLocal);
      window.removeEventListener("storage", syncLocal);
    };
  }, []);

  // Shared board from the server.
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const data = await fetchScores();
        if (!alive) return;
        setServer(data.scores);
        setTotal(data.total);
        setStatus("live");
      } catch {
        if (!alive) return;
        setStatus((prev) => (prev === "live" ? "live" : "offline"));
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    const onBoard = () => void load();
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    window.addEventListener(BOARD_EVENT, onBoard);
    window.addEventListener("focus", onBoard);
    window.addEventListener("online", onBoard);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener(BOARD_EVENT, onBoard);
      window.removeEventListener("focus", onBoard);
      window.removeEventListener("online", onBoard);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [tick]);

  // Retry cached runs that belong to a registered player (one per pass). The
  // pending list updates after each upload, which triggers the next pass.
  useEffect(() => {
    const registration = loadRegistration();
    if (!registration) return;
    const owned = local.pending.filter(
      (p) => p.ownerId === registration.playerId && p.needsRetry,
    );
    if (!owned.length) return;
    const run = owned[0];
    let alive = true;

    submitRun(registration.playerId, {
      score: run.score,
      caught: run.caught,
      maxCombo: run.maxCombo,
      bugs: run.bugs,
      rank: run.rank,
    })
      .then(() => {
        removePendingRun(run.id);
      })
      .catch((err: unknown) => {
        if (!alive) return;
        if (err instanceof ApiRequestError && err.status === 404) {
          // The shared record was removed (e.g. via /admin) — keep this run
          // as a fresh local run and let the player claim an invite again.
          clearOwnedPending(registration.playerId);
          clearRegistration();
        }
      });

    return () => {
      alive = false;
    };
  }, [local.pending, status]);

  const board = useMemo(
    () => mergeBoard(server, local.pending),
    [server, local.pending],
  );
  const high = Math.max(local.personalHigh, board[0]?.score ?? 0);

  return { board, high, total, status, refresh };
}
