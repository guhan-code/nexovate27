"use client";

import type { CSSProperties } from "react";
import {
  ArrowUpRight,
  Crown,
  Gamepad2,
  Play,
  Ticket,
  Trophy,
} from "lucide-react";
import { SectionHeading } from "@/components/ui";
import Reveal from "@/components/Reveal";
import { useBoard } from "@/lib/useBoard";
import { useExperience } from "@/components/providers/ExperienceProvider";
import { playerClasses } from "@/lib/content";
import { BOARD_MAX, type ScoreEntry } from "@/lib/scoreboard";
import { playSfx } from "@/lib/sfx";

function pad(n: number) {
  return Math.max(0, Math.floor(n)).toString().padStart(4, "0");
}

function formatLogged(at: number) {
  try {
    return new Date(at)
      .toLocaleDateString("en-GB", { day: "2-digit", month: "short" })
      .toUpperCase();
  } catch {
    return "—";
  }
}

function classOf(id: ScoreEntry["classId"]) {
  return playerClasses.find((c) => c.id === id) ?? playerClasses[0];
}

export default function Scoreboard() {
  const { board, high, total, status } = useBoard();
  const { lastRun, openInvite, soundOn } = useExperience();

  const champion = board[0] ?? null;
  const championClass = champion ? classOf(champion.classId) : null;
  const slots = Array.from({ length: BOARD_MAX }, (_, i) => board[i] ?? null);

  const handleInvite = () => {
    if (soundOn) playSfx("click");
    openInvite();
  };

  return (
    <section id="scoreboard" className="section board">
      <div className="board-aura aura-left" aria-hidden="true" />
      <div className="board-aura aura-right" aria-hidden="true" />
      <span className="section-watermark board-watermark" aria-hidden="true">
        10
      </span>

      <div className="container-x">
        <Reveal>
          <SectionHeading
            align="center"
            level="HALL OF FAME"
            label="NEX CATCH SCOREBOARD"
            title={
              <>
                THE <span className="text-accent">LEADERBOARD</span>
              </>
            }
            copy="Every registered player's best run, ranked live. Ten slots, one champion, zero excuses — claim your invite to put your score on the board."
          />
        </Reveal>

        <Reveal delay={70}>
          <div className="board-meta" aria-label="Scoreboard summary">
            <div>
              <span className="hud">HIGH SCORE</span>
              <strong>{pad(high)}</strong>
            </div>
            <span className="board-meta-sep" aria-hidden="true" />
            <div>
              <span className="hud">REGISTERED</span>
              <strong>
                {total}
                <small> PLAYERS</small>
              </strong>
            </div>
            <span className="board-meta-sep" aria-hidden="true" />
            <div>
              <span className="hud">BOARD</span>
              <strong className="is-text">
                {status === "offline" ? "OFFLINE" : status === "loading" ? "SYNCING" : "LIVE"}
              </strong>
            </div>
          </div>
        </Reveal>

        <div className="board-grid">
          <Reveal>
            <aside
              className={`board-champ ${champion ? "" : "is-vacant"} ${
                champion && champion.id === lastRun?.id ? "is-you" : ""
              }`}
              style={
                championClass
                  ? ({
                      "--champ-accent": championClass.accent,
                      "--champ-rgb": championClass.accentRgb,
                    } as CSSProperties)
                  : undefined
              }
            >
              <div className="champ-rays" aria-hidden="true" />
              <div className="champ-top">
                <span className="hud">CURRENT CHAMPION</span>
                <span className="champ-crown" aria-hidden="true">
                  <Crown className="h-5 w-5" />
                </span>
              </div>

              {champion ? (
                <>
                  <div className="champ-name">{champion.name}</div>
                  <div className="champ-tags">
                    <span className="champ-class">
                      <i aria-hidden="true" />
                      {classOf(champion.classId).label}
                    </span>
                    <span className="champ-chip">
                      {champion.id === lastRun?.id ? "YOUR RUN" : champion.rank}
                    </span>
                  </div>

                  <div className="champ-score">
                    {pad(champion.score)}
                    <span>PTS</span>
                  </div>

                  <dl className="champ-stats">
                    <div>
                      <dt className="hud">CAUGHT</dt>
                      <dd>{champion.caught}</dd>
                    </div>
                    <div>
                      <dt className="hud">STREAK</dt>
                      <dd>×{champion.maxCombo}</dd>
                    </div>
                    <div>
                      <dt className="hud">BUGS HIT</dt>
                      <dd>{champion.bugs}</dd>
                    </div>
                  </dl>

                  <p className="champ-note">
                    <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                    {champion.pending
                      ? "Cached on this device — claim an invite to go live."
                      : "Live on the shared board. Beat it to take the crown."}
                  </p>
                </>
              ) : (
                <>
                  <div className="champ-name is-ghost">THRONE VACANT</div>
                  <p className="champ-empty">
                    No registered players on the board yet. One 40-second
                    round and an invite is all it takes to become the first
                    champion.
                  </p>
                  <a href="#arcade" className="btn btn-primary champ-cta">
                    <Play className="h-4 w-4 fill-current" />
                    PLAY NEX CATCH
                  </a>
                </>
              )}
            </aside>
          </Reveal>

          <Reveal delay={110}>
            <div className="board-table">
              <div className="board-table-head" aria-hidden="true">
                <span className="hud">RANK</span>
                <span className="hud">PLAYER</span>
                <span className="hud">SCORE</span>
                <span className="hud">STREAK</span>
                <span className="hud">LOGGED</span>
              </div>

              <ol className="board-rows">
                {slots.map((entry, i) =>
                  entry ? (
                    <li
                      key={entry.id}
                      className={`board-row ${
                        entry.id === lastRun?.id ? "is-latest" : ""
                      } ${i === 0 ? "is-first" : ""}`}
                      style={
                        {
                          "--row-accent": classOf(entry.classId).accent,
                          "--row-rgb": classOf(entry.classId).accentRgb,
                        } as CSSProperties
                      }
                    >
                      <span className="board-rank">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="board-player">
                        <span className="board-name">
                          {entry.name}
                          {entry.id === lastRun?.id ? (
                            <em className="board-you">LATEST</em>
                          ) : null}
                          {entry.pending ? (
                            <em className="board-you is-local">THIS DEVICE</em>
                          ) : null}
                        </span>
                        <span className="board-class">
                          {classOf(entry.classId).label}
                        </span>
                      </span>
                      <strong className="board-score">
                        {pad(entry.score)}
                      </strong>
                      <span className="board-streak">
                        ×{entry.maxCombo}
                      </span>
                      <span className="board-date">
                        {formatLogged(entry.at)}
                      </span>
                    </li>
                  ) : (
                    <li
                      key={`open-${i}`}
                      className="board-row is-empty"
                      aria-hidden="true"
                    >
                      <span className="board-rank">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="board-player">
                        <span className="board-open">— OPEN SLOT —</span>
                      </span>
                      <strong className="board-score">—</strong>
                      <span className="board-streak">—</span>
                      <span className="board-date">—</span>
                    </li>
                  ),
                )}
              </ol>
            </div>
          </Reveal>
        </div>

        <Reveal delay={150}>
          <div className="board-ctas">
            <a href="#arcade" className="btn btn-primary btn-lg">
              <Gamepad2 className="h-4 w-4" />
              {board.length ? "BEAT THE CHAMPION" : "PLAY NEX CATCH"}
            </a>
            <button
              type="button"
              className="btn btn-ghost btn-lg"
              onClick={handleInvite}
            >
              <Ticket className="h-4 w-4" />
              CLAIM YOUR INVITE
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
