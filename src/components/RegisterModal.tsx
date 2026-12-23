"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import {
  ArrowUpRight,
  Check,
  LoaderCircle,
  ShieldCheck,
  Sparkles,
  Ticket,
  X,
} from "lucide-react";
import {
  playerClasses,
  siteConfig,
  type PlayerClassId,
} from "@/lib/content";
import {
  useExperience,
  type RunSummary,
} from "@/components/providers/ExperienceProvider";
import { PlayerClassIcon } from "@/components/ui";
import { useBoard } from "@/lib/useBoard";
import {
  announceBoard,
  loadRegistration,
  removePendingRun,
  saveRegistration,
  type SavedRegistration,
} from "@/lib/scoreboard";
import { ApiRequestError, claimInvite } from "@/lib/sync";
import type { RunPayload } from "@/lib/api-types";
import { playSfx } from "@/lib/sfx";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BOARD_PREVIEW = 5;

function pad(n: number) {
  return Math.max(0, Math.floor(n)).toString().padStart(4, "0");
}

export default function RegisterModal() {
  const { registerOpen, closeRegister, playerName, playerClass, lastRun } =
    useExperience();

  if (!registerOpen) return null;

  // The dialog mounts fresh every time the invitation opens, so its form state
  // starts from the last run, the saved pass and the current player class.
  return (
    <InviteDialog
      initialName={playerName === "PLAYER ONE" ? "" : playerName}
      initialClassId={playerClass.id}
      lastRun={lastRun}
      onClose={closeRegister}
    />
  );
}

function InviteDialog({
  initialName,
  initialClassId,
  lastRun,
  onClose,
}: {
  initialName: string;
  initialClassId: PlayerClassId;
  lastRun: RunSummary | null;
  onClose: () => void;
}) {
  const { setPlayerName, setPlayerClassId, soundOn, markRunClaimed } =
    useExperience();
  const { board, status } = useBoard();
  const [saved, setSaved] = useState<SavedRegistration | null>(() =>
    loadRegistration(),
  );
  const external = Boolean(siteConfig.registerUrl);
  const externalUrl = siteConfig.registerUrl;

  const [name, setName] = useState(saved?.name ?? initialName);
  const [email, setEmail] = useState(saved?.email ?? "");
  const [classId, setClassId] = useState<PlayerClassId>(
    saved?.classId ?? initialClassId,
  );
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusView, setStatusView] = useState<"form" | "success">(
    saved ? "success" : "form",
  );
  const [savedId, setSavedId] = useState(saved?.playerId ?? "");
  const [savedName, setSavedName] = useState(
    saved ? saved.name.toUpperCase() : "",
  );
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer =
      !external && !saved
        ? window.setTimeout(() => nameRef.current?.focus(), 120)
        : 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      if (focusTimer) window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, external, saved]);

  const selectedClass =
    playerClasses.find((c) => c.id === classId) ?? playerClasses[0];

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;

    const cleanName = name.replace(/\s+/g, " ").trim();
    if (cleanName.length < 2) {
      setError("Give us a name with at least 2 characters.");
      nameRef.current?.focus();
      return;
    }
    const cleanEmail = email.trim();
    if (!EMAIL_RE.test(cleanEmail)) {
      setError("That email doesn't look right. Double-check it?");
      return;
    }
    setError("");
    setSubmitting(true);

    // The run that just ended rides along with the registration so it lands
    // straight on the shared board under the player's name.
    const run: RunPayload | null =
      lastRun && !lastRun.synced
        ? {
            score: lastRun.score,
            caught: lastRun.caught,
            maxCombo: lastRun.maxCombo,
            bugs: lastRun.bugs,
            rank: lastRun.rank,
          }
        : null;

    try {
      const res = await claimInvite({
        name: cleanName,
        email: cleanEmail,
        classId,
        run,
      });
      const upperName = cleanName.toUpperCase().slice(0, 16);
      const registration: SavedRegistration = {
        name: cleanName,
        email: cleanEmail,
        classId,
        playerId: res.player.id,
        savedAt: new Date().toISOString(),
      };
      saveRegistration(registration);
      setSaved(registration);

      if (lastRun) {
        removePendingRun(lastRun.id);
        markRunClaimed({
          playerId: res.player.id,
          placement: res.placement,
          name: res.player.name,
          classId: res.player.classId,
        });
      }

      setPlayerName(upperName);
      setPlayerClassId(classId);
      setSavedId(res.player.id);
      setSavedName(res.player.name || upperName);
      setStatusView("success");
      announceBoard();
      if (soundOn) playSfx("win");

      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const accent = selectedClass.accent;
        import("canvas-confetti").then(({ default: confetti }) => {
          confetti({
            particleCount: 80,
            spread: 75,
            origin: { y: 0.6 },
            colors: [accent, "#ff5c9a", "#7c5cff", "#5ce1ff", "#ffffff"],
            zIndex: 200,
          });
        });
      }
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : "Couldn't reach the server. Check your connection and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const boardPreview = Array.from(
    { length: BOARD_PREVIEW },
    (_, i) => board[i] ?? null,
  );
  const offline = status === "offline";

  return (
    <div
      className="modal-backdrop reg-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="register-modal inv-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="register-modal-title"
        style={
          {
            "--reg-accent": selectedClass.accent,
            "--reg-rgb": selectedClass.accentRgb,
          } as CSSProperties
        }
      >
        <div className="inv-bar">
          <span className="hud">
            <span className="hud-dot" />
            NEXOVATE&apos;27 // THE INVITATION
          </span>
          <button
            type="button"
            className="modal-close is-inline"
            onClick={onClose}
            aria-label="Close invitation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="inv-layout">
          <div className="inv-main">
            <div className={`inv-run ${lastRun ? "" : "is-empty"}`}>
              <div className="inv-run-head">
                <span className="hud">
                  {lastRun ? "YOUR LAST RUN" : "NO RUN LOGGED YET"}
                </span>
                {lastRun?.newBest ? (
                  <span className="inv-run-flag">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    NEW BEST
                  </span>
                ) : lastRun ? (
                  <span className="inv-run-flag is-quiet">{lastRun.rank}</span>
                ) : null}
              </div>

              {lastRun ? (
                <div className="inv-run-grid">
                  <div>
                    <span className="hud">SCORE</span>
                    <strong>{pad(lastRun.score)}</strong>
                  </div>
                  <div>
                    <span className="hud">RANK</span>
                    <strong className="is-rank">{lastRun.rank}</strong>
                  </div>
                  <div>
                    <span className="hud">BOARD</span>
                    <strong>
                      {lastRun.placement === undefined
                        ? "…"
                        : lastRun.placement
                          ? `#${lastRun.placement}`
                          : "—"}
                    </strong>
                  </div>
                  <div>
                    <span className="hud">STREAK</span>
                    <strong>×{lastRun.maxCombo}</strong>
                  </div>
                </div>
              ) : (
                <p className="inv-run-empty">
                  Play one 40-second round of NEX CATCH and your run lands
                  here automatically.
                </p>
              )}
            </div>

            {statusView === "form" ? (
              external ? (
                <div className="reg-form">
                  <div className="reg-modal-head">
                    <span className="hud text-accent">THE INVITATION</span>
                    <h3 id="register-modal-title">YOU&apos;RE INVITED</h3>
                    <p>
                      Registration for NEXOVATE&apos;27 happens on the official
                      form. Tap below to claim your spot.
                    </p>
                  </div>
                  <a
                    href={externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary btn-lg reg-submit"
                  >
                    OPEN OFFICIAL FORM
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                  <p className="reg-modal-note">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Opens in a new tab. Your run summary stays on the
                    scoreboard.
                  </p>
                </div>
              ) : (
                <form
                  className="reg-form"
                  onSubmit={handleSubmit}
                  noValidate
                  aria-busy={submitting}
                >
                  <div className="reg-modal-head">
                    <span className="hud text-accent">THE INVITATION</span>
                    <h3 id="register-modal-title">CLAIM YOUR INVITE</h3>
                    <p>
                      Add your name and email to put your run on the shared
                      scoreboard for NEXOVATE&apos;27.
                    </p>
                  </div>

                  <div className="reg-field">
                    <label htmlFor="reg-name" className="hud">
                      PLAYER NAME
                    </label>
                    <input
                      ref={nameRef}
                      id="reg-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. ARJUN"
                      autoComplete="name"
                      maxLength={24}
                      aria-invalid={Boolean(error) && name.trim().length < 2}
                    />
                  </div>

                  <div className="reg-field">
                    <label htmlFor="reg-email" className="hud">
                      EMAIL
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      maxLength={80}
                    />
                  </div>

                  <fieldset className="reg-classes">
                    <legend className="hud">CHOOSE YOUR CLASS</legend>
                    <div className="reg-class-grid">
                      {playerClasses.map((c) => {
                        const active = c.id === classId;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            aria-pressed={active}
                            disabled={submitting}
                            className={`reg-class-btn ${
                              active ? "is-active" : ""
                            }`}
                            style={
                              {
                                "--btn-accent": c.accent,
                                "--btn-rgb": c.accentRgb,
                              } as CSSProperties
                            }
                            onClick={() => {
                              setClassId(c.id);
                              if (soundOn) playSfx("click");
                            }}
                          >
                            <PlayerClassIcon
                              icon={c.icon}
                              className="h-4 w-4"
                            />
                            {c.label}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  {error ? (
                    <p className="form-error" role="alert">
                      {error}
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    className="btn btn-primary btn-lg reg-submit"
                    disabled={submitting}
                  >
                    {submitting ? (
                      <>
                        <LoaderCircle
                          className="h-4 w-4 reg-spin"
                          aria-hidden="true"
                        />
                        CLAIMING YOUR SEAT...
                      </>
                    ) : (
                      <>
                        CLAIM MY INVITE
                        <Ticket className="h-4 w-4" />
                      </>
                    )}
                  </button>

                  <p className="reg-modal-note">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Your name, class and best score go on the shared board.
                    Email stays private.
                  </p>
                </form>
              )
            ) : (
              <div className="reg-success" aria-live="polite">
                <div className="reg-success-icon" aria-hidden="true">
                  <Check className="h-8 w-8" />
                </div>
                <span className="hud text-accent">INVITE CONFIRMED</span>
                <h3 id="register-modal-title">
                  YOU&apos;RE IN, {savedName}!
                </h3>
                <p className="reg-success-copy">
                  Your invite for NEXOVATE&apos;27 is locked in. Keep your
                  player pass close — we&apos;ll see you at the next level.
                </p>

                <div className="reg-ticket">
                  <div>
                    <span className="hud">PLAYER ID</span>
                    <strong>{savedId}</strong>
                  </div>
                  <div>
                    <span className="hud">CLASS</span>
                    <strong>{selectedClass.label}</strong>
                  </div>
                  <div>
                    <span className="hud">YEAR</span>
                    <strong>2027</strong>
                  </div>
                </div>

                <div className="reg-success-actions">
                  <a
                    href="#arcade"
                    className="btn btn-primary"
                    onClick={onClose}
                  >
                    BACK TO THE ARCADE
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                  <a
                    href="#scoreboard"
                    className="btn btn-ghost"
                    onClick={onClose}
                  >
                    SEE THE BOARD
                  </a>
                </div>

                <p className="reg-modal-note">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {external
                    ? "Confirmation details are on their way from the official form."
                    : "Ticket saved on this device. Your run is live on the shared scoreboard."}
                </p>
              </div>
            )}
          </div>

          <aside className="inv-side" aria-label="Top scores">
            <div className="inv-board">
              <div className="inv-board-head">
                <span className="hud">TOP SCORES</span>
                <span className="inv-board-live">
                  <i aria-hidden="true" />
                  {offline ? "CACHED" : "LIVE"}
                </span>
              </div>
              <ol className="inv-board-list">
                {boardPreview.map((entry, i) =>
                  entry ? (
                    <li
                      key={entry.id}
                      className={
                        entry.id === lastRun?.id ? "is-latest" : ""
                      }
                    >
                      <span className="inv-rank">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="inv-name">{entry.name}</span>
                      <strong>{pad(entry.score)}</strong>
                    </li>
                  ) : (
                    <li
                      key={`open-${i}`}
                      className="is-empty"
                      aria-hidden="true"
                    >
                      <span className="inv-rank">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="inv-name">OPEN SLOT</span>
                      <strong>—</strong>
                    </li>
                  ),
                )}
              </ol>
              <a
                href="#scoreboard"
                className="inv-board-more"
                onClick={onClose}
              >
                FULL SCOREBOARD
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
            <p className="inv-side-note">
              {offline
                ? "Live board unreachable — showing runs cached on this device."
                : "Only players who claimed an invite appear on the shared board."}
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
