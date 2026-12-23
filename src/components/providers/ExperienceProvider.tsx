"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  playerClasses,
  siteConfig,
  type PlayerClass,
  type PlayerClassId,
} from "@/lib/content";

/** Snapshot of the player's latest NEX CATCH run, shown in the invitation. */
export interface RunSummary {
  id: string;
  name: string;
  score: number;
  rank: string;
  /** undefined = not known yet (still checking the shared board). */
  placement: number | null | undefined;
  newBest: boolean;
  caught: number;
  maxCombo: number;
  bugs: number;
  classId: PlayerClassId;
  at: number;
  /** Registered player id once this run is on the shared board. */
  playerId?: string | null;
  /** True once the run is saved to the shared board. */
  synced?: boolean;
}

/** Info returned by the server when a run / invite lands on the shared board. */
export interface ClaimInfo {
  playerId: string;
  placement: number | null;
  name?: string;
  classId?: PlayerClassId;
}

interface ExperienceState {
  playerClass: PlayerClass;
  setPlayerClassId: (id: PlayerClassId) => void;
  playerName: string;
  setPlayerName: (name: string) => void;
  soundOn: boolean;
  toggleSound: () => void;
  registerOpen: boolean;
  /** CTA behaviour: opens the official form directly when configured. */
  openRegister: () => void;
  /** Always opens the invitation dialog (used right after a run ends). */
  openInvite: () => void;
  closeRegister: () => void;
  lastRun: RunSummary | null;
  reportRun: (run: RunSummary) => void;
  /** Marks the latest run as saved to the shared board under a player id. */
  markRunClaimed: (info: ClaimInfo) => void;
}

const ExperienceContext = createContext<ExperienceState | null>(null);

export function ExperienceProvider({ children }: { children: ReactNode }) {
  const [classId, setClassId] = useState<PlayerClassId>("coder");
  const [playerName, setPlayerName] = useState("PLAYER ONE");
  const [soundOn, setSoundOn] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [lastRun, setLastRun] = useState<RunSummary | null>(null);

  const playerClass = useMemo(
    () => playerClasses.find((c) => c.id === classId) ?? playerClasses[0],
    [classId],
  );

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--accent", playerClass.accent);
    root.style.setProperty("--accent-rgb", playerClass.accentRgb);
    root.style.setProperty("--accent-soft", playerClass.accentSoft);
  }, [playerClass]);

  const setPlayerClassId = useCallback((id: PlayerClassId) => {
    setClassId(id);
  }, []);

  const toggleSound = useCallback(() => {
    setSoundOn((s) => !s);
  }, []);

  const openRegister = useCallback(() => {
    if (siteConfig.registerUrl) {
      window.open(siteConfig.registerUrl, "_blank", "noopener,noreferrer");
      return;
    }
    setRegisterOpen(true);
  }, []);

  const openInvite = useCallback(() => {
    setRegisterOpen(true);
  }, []);

  const closeRegister = useCallback(() => setRegisterOpen(false), []);

  const reportRun = useCallback((run: RunSummary) => {
    setLastRun(run);
  }, []);

  const markRunClaimed = useCallback((info: ClaimInfo) => {
    setLastRun((prev) =>
      prev
        ? {
            ...prev,
            id: info.playerId,
            playerId: info.playerId,
            placement: info.placement,
            synced: true,
            name: info.name ? info.name.toUpperCase().slice(0, 16) : prev.name,
            classId: info.classId ?? prev.classId,
          }
        : prev,
    );
  }, []);

  const value = useMemo<ExperienceState>(
    () => ({
      playerClass,
      setPlayerClassId,
      playerName,
      setPlayerName,
      soundOn,
      toggleSound,
      registerOpen,
      openRegister,
      openInvite,
      closeRegister,
      lastRun,
      reportRun,
      markRunClaimed,
    }),
    [
      playerClass,
      setPlayerClassId,
      playerName,
      soundOn,
      toggleSound,
      registerOpen,
      openRegister,
      openInvite,
      closeRegister,
      lastRun,
      reportRun,
      markRunClaimed,
    ],
  );

  return (
    <ExperienceContext.Provider value={value}>
      {children}
    </ExperienceContext.Provider>
  );
}

export function useExperience() {
  const ctx = useContext(ExperienceContext);
  if (!ctx) {
    throw new Error("useExperience must be used inside ExperienceProvider");
  }
  return ctx;
}
