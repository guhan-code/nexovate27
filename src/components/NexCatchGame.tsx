"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Download,
  Gamepad2,
  Play,
  RotateCcw,
  Share2,
  Ticket,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { SectionHeading } from "@/components/ui";
import Reveal from "@/components/Reveal";
import { useExperience } from "@/components/providers/ExperienceProvider";
import { playSfx } from "@/lib/sfx";
import { downloadScoreCard } from "@/lib/scorecard";
import {
  HIGH_KEY,
  clearOwnedPending,
  clearRegistration,
  loadPendingRuns,
  loadRegistration,
  markPendingRetry,
  mergeBoard,
  placementOf,
  recordPendingRun,
  removePendingRun,
} from "@/lib/scoreboard";
import {
  ApiRequestError,
  fetchScores,
  submitRun,
} from "@/lib/sync";
import type { RunPayload } from "@/lib/api-types";

const GAME_LENGTH = 40;
const PLAYER_OFFSET = 56;
const SLOW_SECONDS = 4.5;
const SLOW_FACTOR = 0.52;

type Phase = "idle" | "countdown" | "playing" | "over";
type ItemKind = "idea" | "gold" | "clock" | "bug";

interface Item {
  kind: ItemKind;
  baseX: number;
  x: number;
  y: number;
  vy: number;
  r: number;
  label: string;
  color: string;
  phase: number;
  wobble: number;
  rot: number;
  vrot: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  square: boolean;
}

interface FloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface GameState {
  phase: Phase;
  countdown: number;
  cue: number;
  W: number;
  H: number;
  dpr: number;
  playerX: number;
  targetX: number;
  usePointer: boolean;
  keyLeft: boolean;
  keyRight: boolean;
  playerVelocity: number;
  items: Item[];
  particles: Particle[];
  texts: FloatText[];
  score: number;
  combo: number;
  maxCombo: number;
  caught: number;
  bugs: number;
  elapsed: number;
  timeLeft: number;
  slowTimer: number;
  spawnTimer: number;
  shake: number;
  flash: number;
  flashColor: string;
  high: number;
  lastSecond: number;
  fontFamily: string;
  accent: string;
  accentRgb: string;
}

interface HudState {
  phase: Phase;
  score: number;
  combo: number;
  seconds: number;
  high: number;
  caught: number;
  maxCombo: number;
  bugs: number;
  newBest: boolean;
  countdownCue: number;
  slow: boolean;
}

const IDEA_LABELS = ["AI", "UX", "CODE", "IDEA", "ART", "DATA", "BOT", "3D", "UI", "APP", "ML"];
const ORB_COLORS = ["#d9ff3f", "#7c5cff", "#5ce1ff", "#ff5c9a", "#ffb84d", "#c9b8ff"];

const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const rand = (min: number, max: number) => min + Math.random() * (max - min);

function parseHex(hex: string): [number, number, number] {
  let h = hex.replace("#", "");
  if (h.length === 3) {
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  }
  const n = parseInt(h, 16);
  if (Number.isNaN(n)) return [255, 255, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hexA(hex: string, alpha: number) {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

function shade(hex: string, percent: number) {
  const [r, g, b] = parseHex(hex);
  const f = (c: number) =>
    Math.round(clamp(percent >= 0 ? c + (255 - c) * percent : c * (1 + percent), 0, 255));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function pad(n: number) {
  return String(Math.max(0, Math.floor(n))).padStart(4, "0");
}

function getRank(score: number) {
  if (score >= 600)
    return {
      label: "NEX MASTER",
      tagline: "Certified idea magnet. The bugs fear you.",
    };
  if (score >= 350)
    return {
      label: "IDEA THIEF",
      tagline: "Smooth hands, sharper instincts.",
    };
  if (score >= 150)
    return {
      label: "SYNTH WIZARD",
      tagline: "The grid knows your name.",
    };
  return { label: "ROOKIE", tagline: "Warm-up run. The next one is yours." };
}

function comboMult(combo: number) {
  return Math.min(5, 1 + Math.floor(combo / 4));
}

function createInitialState(): GameState {
  return {
    phase: "idle",
    countdown: 0,
    cue: 3,
    W: 0,
    H: 0,
    dpr: 1,
    playerX: -1,
    targetX: -1,
    usePointer: false,
    keyLeft: false,
    keyRight: false,
    playerVelocity: 0,
    items: [],
    particles: [],
    texts: [],
    score: 0,
    combo: 0,
    maxCombo: 0,
    caught: 0,
    bugs: 0,
    elapsed: 0,
    timeLeft: GAME_LENGTH,
    slowTimer: 0,
    spawnTimer: 0,
    shake: 0,
    flash: 0,
    flashColor: "#ff2e63",
    high: 0,
    lastSecond: GAME_LENGTH,
    fontFamily: 'system-ui, "Segoe UI", sans-serif',
    accent: "#d9ff3f",
    accentRgb: "217, 255, 63",
  };
}

function burst(
  g: GameState,
  x: number,
  y: number,
  color: string,
  count: number,
  big = false,
) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = rand(50, big ? 340 : 230);
    g.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (big ? 60 : 30),
      life: 1,
      maxLife: rand(0.35, big ? 0.85 : 0.65),
      size: rand(2, big ? 6 : 4.5),
      color,
      square: Math.random() < 0.35,
    });
  }
  if (g.particles.length > 260) {
    g.particles.splice(0, g.particles.length - 260);
  }
}

function addText(
  g: GameState,
  x: number,
  y: number,
  text: string,
  color: string,
  size = 18,
) {
  g.texts.push({
    x: clamp(x, 60, Math.max(60, g.W - 60)),
    y,
    vy: -44,
    text,
    color,
    size,
    life: 1,
    maxLife: 0.85,
  });
  if (g.texts.length > 24) g.texts.splice(0, g.texts.length - 24);
}

function spawnItem(g: GameState) {
  const progress = clamp(g.elapsed / GAME_LENGTH, 0, 1);
  const roll = Math.random();
  let kind: ItemKind = "idea";
  if (roll < lerp(0.14, 0.27, progress)) kind = "bug";
  else if (roll > 0.93) kind = "gold";
  else if (roll > 0.862) kind = "clock";

  const r =
    kind === "bug" ? 23 : kind === "gold" ? 30 : kind === "clock" ? 27 : 24;
  const baseX = rand(52, Math.max(60, g.W - 52));
  const speed =
    lerp(148, 288, progress) +
    Math.random() * 65 +
    (kind === "bug" ? 8 : kind === "clock" ? -26 : 0);
  const color =
    kind === "bug"
      ? "#ff3d6e"
      : kind === "gold"
        ? "#ffd23f"
        : kind === "clock"
          ? "#5ce1ff"
          : ORB_COLORS[Math.floor(Math.random() * ORB_COLORS.length)];
  const label =
    kind === "bug"
      ? "BUG"
      : kind === "gold"
        ? "NEX"
        : kind === "clock"
          ? ""
          : IDEA_LABELS[Math.floor(Math.random() * IDEA_LABELS.length)];

  g.items.push({
    kind,
    baseX,
    x: baseX,
    y: -r - 14,
    vy: speed,
    r,
    label,
    color,
    phase: Math.random() * Math.PI * 2,
    wobble: rand(14, 34),
    rot: rand(-0.22, 0.22),
    vrot: rand(-1.3, 1.3),
  });
}

type Emit = (patch: Partial<HudState>) => void;

function finishRun(g: GameState, emit: Emit, audioOn: boolean) {
  g.phase = "over";
  g.timeLeft = 0;
  g.items = [];
  g.slowTimer = 0;
  g.keyLeft = false;
  g.keyRight = false;
  g.usePointer = false;
  g.playerVelocity = 0;

  const newBest = g.score > g.high;
  if (newBest) {
    g.high = g.score;
    try {
      localStorage.setItem(HIGH_KEY, String(g.high));
    } catch {
      // storage may be blocked — the run still works
    }
  }

  emit({
    phase: "over",
    score: g.score,
    combo: g.combo,
    seconds: 0,
    high: g.high,
    caught: g.caught,
    maxCombo: g.maxCombo,
    bugs: g.bugs,
    newBest,
    slow: false,
  });

  if (audioOn) playSfx(newBest ? "win" : "over");
}

function updateGame(
  g: GameState,
  dt: number,
  clockDt: number,
  emit: Emit,
  audioOn: boolean,
) {
  g.shake = Math.max(0, g.shake - dt * 36);
  g.flash = Math.max(0, g.flash - dt * 2.8);

  // particles
  for (let i = g.particles.length - 1; i >= 0; i--) {
    const p = g.particles[i];
    p.vx *= 1 - 1.6 * dt;
    p.vy += 430 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt / p.maxLife;
    if (p.life <= 0) g.particles.splice(i, 1);
  }

  // floating text
  for (let i = g.texts.length - 1; i >= 0; i--) {
    const f = g.texts[i];
    f.y += f.vy * dt;
    f.vy *= 1 - 1.2 * dt;
    f.life -= dt / f.maxLife;
    if (f.life <= 0) g.texts.splice(i, 1);
  }

  if (g.phase === "countdown") {
    g.countdown -= clockDt;
    const cue = Math.ceil(g.countdown);
    if (cue !== g.cue && cue > 0) {
      g.cue = cue;
      emit({ countdownCue: cue });
      if (audioOn) playSfx("click");
    }
    if (g.countdown <= 0) {
      g.phase = "playing";
      g.elapsed = 0;
      g.timeLeft = GAME_LENGTH;
      g.spawnTimer = 0.45;
      g.lastSecond = GAME_LENGTH;
      emit({
        phase: "playing",
        countdownCue: 0,
        seconds: GAME_LENGTH,
      });
    }
    return;
  }

  if (g.phase !== "playing") {
    g.playerVelocity *= Math.max(0, 1 - dt * 8);
    return;
  }

  g.elapsed += clockDt;
  g.timeLeft = Math.max(0, GAME_LENGTH - g.elapsed);

  // ---- slow-mo clock power-up ------------------------------------------
  if (g.slowTimer > 0) {
    g.slowTimer = Math.max(0, g.slowTimer - clockDt);
    if (g.slowTimer === 0) emit({ slow: false });
  }
  const slowFactor = g.slowTimer > 0 ? SLOW_FACTOR : 1;

  // ---- player movement -------------------------------------------------
  const prevX = g.playerX;
  const minX = 46;
  const maxX = Math.max(minX, g.W - 46);
  const keyboard = (g.keyRight ? 1 : 0) - (g.keyLeft ? 1 : 0);

  if (keyboard !== 0) {
    g.playerX += keyboard * 640 * dt;
    g.targetX = g.playerX;
  } else if (g.usePointer) {
    g.playerX += (g.targetX - g.playerX) * Math.min(1, dt * 15);
  }
  g.playerX = clamp(g.playerX, minX, maxX);
  g.targetX = clamp(g.targetX, minX, maxX);
  const rawVel = (g.playerX - prevX) / Math.max(dt, 0.001);
  g.playerVelocity = lerp(g.playerVelocity, rawVel, 0.3);

  // ---- spawning --------------------------------------------------------
  g.spawnTimer -= dt;
  if (g.spawnTimer <= 0) {
    spawnItem(g);
    const progress = clamp(g.elapsed / GAME_LENGTH, 0, 1);
    g.spawnTimer = lerp(0.56, 0.3, progress) + Math.random() * 0.12;
    if (progress > 0.5 && Math.random() < 0.22) spawnItem(g);
  }

  // ---- falling items + collisions -------------------------------------
  const playerY = g.H - PLAYER_OFFSET;

  for (let i = g.items.length - 1; i >= 0; i--) {
    const it = g.items[i];
    it.phase += dt * 3.1 * slowFactor;
    it.y += it.vy * dt * slowFactor;
    it.rot += it.vrot * dt * slowFactor;
    it.x = clamp(
      it.baseX + Math.sin(it.phase) * it.wobble,
      it.r + 8,
      Math.max(it.r + 9, g.W - it.r - 8),
    );

    const dx = it.x - g.playerX;
    const dy = it.y - playerY;
    const hitR = 44 + it.r * (it.kind === "bug" ? 0.34 : 0.62);

    if (Math.hypot(dx, dy) < hitR) {
      if (it.kind === "bug") {
        g.combo = 0;
        g.score = Math.max(0, g.score - 15);
        g.bugs += 1;
        g.shake = 12;
        g.flash = 0.7;
        g.flashColor = "#ff2e63";
        burst(g, it.x, it.y, "#ff4d6d", 16);
        addText(g, it.x, playerY - 24, "-15  BUG!", "#ff6b8a", 18);
        if (audioOn) playSfx("bug");
        emit({ score: g.score, combo: 0, bugs: g.bugs });
      } else {
        g.combo += 1;
        g.maxCombo = Math.max(g.maxCombo, g.combo);
        g.caught += 1;
        const mult = comboMult(g.combo);
        const base = it.kind === "gold" ? 25 : 10;
        const pts = base * mult;
        g.score += pts;

        if (it.kind === "gold") {
          g.shake = 4;
          g.flash = 0.45;
          g.flashColor = "accent";
          burst(g, it.x, it.y, it.color, 24, true);
          burst(g, it.x, it.y, "#fff6c2", 8);
        } else if (it.kind === "clock") {
          g.slowTimer = SLOW_SECONDS;
          g.flash = 0.42;
          g.flashColor = "#5ce1ff";
          burst(g, it.x, it.y, "#5ce1ff", 22, true);
          burst(g, it.x, it.y, "#ffffff", 8);
          addText(g, it.x, it.y - 44, "TIME SLOW!", "#9befff", 21);
        } else {
          burst(g, it.x, it.y, it.color, 10);
          if (mult > 1 && g.combo % 4 === 0) {
            g.flash = 0.35;
            g.flashColor = "accent";
            addText(g, g.playerX, playerY - 72, `COMBO ×${mult}`, g.accent, 22);
          }
        }

        addText(
          g,
          it.x,
          it.y - 8,
          it.kind === "clock" ? `+${pts}` : `+${pts}${mult > 1 ? `  ×${mult}` : ""}`,
          it.color,
          it.kind === "gold" ? 24 : 18,
        );

        if (audioOn) {
          if (it.kind === "gold") playSfx("gold");
          else if (it.kind === "clock") playSfx("combo");
          else if (g.combo % 4 === 0) playSfx("combo");
          else playSfx("catch");
        }
        emit({
          score: g.score,
          combo: g.combo,
          caught: g.caught,
          maxCombo: g.maxCombo,
          slow: g.slowTimer > 0,
        });
      }
      g.items.splice(i, 1);
      continue;
    }

    if (it.y - it.r > g.H + 24) {
      const wasGood = it.kind !== "bug";
      g.items.splice(i, 1);
      if (wasGood && g.combo > 0) {
        g.combo = 0;
        emit({ combo: 0 });
      }
    }
  }

  // ---- timer -----------------------------------------------------------
  const secs = Math.ceil(g.timeLeft);
  if (secs !== g.lastSecond) {
    g.lastSecond = secs;
    emit({ seconds: secs });
  }

  if (g.timeLeft <= 0) {
    finishRun(g, emit, audioOn);
  }
}

/* -------------------------------------------------------------------------- */
/*                                   DRAWING                                  */
/* -------------------------------------------------------------------------- */

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawBackdrop(ctx: CanvasRenderingContext2D, g: GameState, t: number) {
  const { W, H } = g;

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0c0b1d");
  bg.addColorStop(0.55, "#080713");
  bg.addColorStop(1, "#04040a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  let glow = ctx.createRadialGradient(
    W * 0.82,
    H * 0.04,
    0,
    W * 0.82,
    H * 0.04,
    W * 0.65,
  );
  glow.addColorStop(0, "rgba(124,92,255,0.24)");
  glow.addColorStop(1, "rgba(124,92,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  glow = ctx.createRadialGradient(
    W * 0.5,
    H * 1.02,
    0,
    W * 0.5,
    H * 1.02,
    W * 0.7,
  );
  glow.addColorStop(0, `rgba(${g.accentRgb},0.24)`);
  glow.addColorStop(1, `rgba(${g.accentRgb},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // pin-prick stars
  for (let i = 0; i < 28; i++) {
    const sx = (((i * 173 + 29) % 100) / 100) * W;
    const sy = (((i * 97 + 13) % 55) / 100) * H * 0.62;
    const tw = 0.18 + 0.32 * (0.5 + 0.5 * Math.sin(t * 1.4 + i * 1.7));
    ctx.fillStyle = `rgba(220,225,255,${tw})`;
    ctx.fillRect(sx, sy, 1.5, 1.5);
  }

  // synth floor grid
  const horizon = H * 0.37;
  const vx = W / 2;
  ctx.lineWidth = 1;
  for (let i = -3; i <= 16; i++) {
    const bx = (i / 13) * W;
    ctx.beginPath();
    ctx.moveTo(vx + (bx - vx) * 0.16, horizon - H * 0.05);
    ctx.lineTo(bx, H);
    ctx.strokeStyle = "rgba(150,140,255,0.075)";
    ctx.stroke();
  }
  const offset = (t * 0.22) % 1;
  for (let i = 0; i < 11; i++) {
    const f = (i + offset) / 10;
    const y = horizon + Math.pow(f, 2.2) * (H - horizon);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.strokeStyle = `rgba(160,150,255,${0.028 + f * 0.075})`;
    ctx.stroke();
  }

  const hg = ctx.createLinearGradient(0, horizon - 28, 0, horizon + 4);
  hg.addColorStop(0, "rgba(124,92,255,0)");
  hg.addColorStop(1, "rgba(160,140,255,0.13)");
  ctx.fillStyle = hg;
  ctx.fillRect(0, horizon - 28, W, 32);

  if (g.flash > 0.01) {
    ctx.fillStyle =
      g.flashColor === "accent"
        ? `rgba(${g.accentRgb},${g.flash * 0.2})`
        : hexA(g.flashColor, g.flash * 0.24);
    ctx.fillRect(0, 0, W, H);
  }
}

function drawItem(ctx: CanvasRenderingContext2D, g: GameState, it: Item, t: number) {
  ctx.save();
  ctx.translate(it.x, it.y);

  if (it.kind === "bug") {
    ctx.rotate(it.rot + Math.sin(t * 7 + it.phase) * 0.14);
    ctx.shadowColor = "#ff2e63";
    ctx.shadowBlur = 20;

    const spikes = 11;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = (Math.PI * 2 * i) / (spikes * 2);
      const rad = i % 2 === 0 ? it.r * 1.06 : it.r * 0.8;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = "#2b0617";
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = it.color;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, it.r * 0.6, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,61,110,0.24)";
    ctx.fill();

    ctx.font = `800 ${Math.round(it.r * 0.42)}px ${g.fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffe1ea";
    ctx.fillText("BUG", 0, 1);
  } else {
    ctx.rotate(Math.sin(t * 0.9 + it.phase) * 0.08);

    const halo = ctx.createRadialGradient(0, 0, it.r * 0.4, 0, 0, it.r * 1.9);
    halo.addColorStop(0, hexA(it.color, 0.32));
    halo.addColorStop(1, hexA(it.color, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, it.r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    if (it.kind === "gold") {
      ctx.save();
      ctx.rotate(t * 1.3);
      ctx.strokeStyle = hexA("#ffe27a", 0.8);
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * it.r * 1.62, Math.sin(a) * it.r * 1.62);
        ctx.lineTo(Math.cos(a) * it.r * 1.14, Math.sin(a) * it.r * 1.14);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (it.kind === "clock") {
      ctx.save();
      ctx.rotate(-t * 1.1);
      ctx.strokeStyle = "rgba(200,246,255,0.85)";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, it.r * 1.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.shadowColor = it.color;
    ctx.shadowBlur = it.kind === "gold" ? 30 : it.kind === "clock" ? 26 : 17;
    const grad = ctx.createRadialGradient(
      -it.r * 0.35,
      -it.r * 0.42,
      it.r * 0.1,
      0,
      0,
      it.r,
    );
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.3, it.color);
    grad.addColorStop(1, shade(it.color, -0.38));
    ctx.beginPath();
    ctx.arc(0, 0, it.r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255,255,255,0.62)";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, it.r * 0.82, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(8,8,18,0.24)";
    ctx.lineWidth = 1;
    ctx.stroke();

    if (it.kind === "clock") {
      // clock face + hands instead of a text label
      const stroke = "rgba(8,9,20,0.68)";
      ctx.strokeStyle = stroke;
      ctx.fillStyle = stroke;
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(2, it.r * 0.1);
      ctx.beginPath();
      ctx.arc(0, 0, it.r * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -it.r * 0.42);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(it.r * 0.28, it.r * 0.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, it.r * 0.09, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const fontSize = Math.round(
        it.r * (it.label.length >= 4 ? 0.37 : it.label.length === 3 ? 0.42 : 0.48),
      );
      ctx.font = `800 ${fontSize}px ${g.fontFamily}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#090914";
      ctx.fillText(it.label, 0, 1);
    }
  }

  ctx.restore();
}

function drawBot(ctx: CanvasRenderingContext2D, g: GameState, t: number) {
  const { H } = g;
  const bob =
    g.phase === "over" ? 0 : Math.sin(t * 3.3) * (g.phase === "idle" ? 3 : 2.1);
  const tilt = clamp(g.playerVelocity * 0.00032, -0.2, 0.2);

  // aim the eyes at the nearest good orb
  let lookX = 0;
  let lookY = 0;
  if (g.phase === "playing") {
    let best: Item | null = null;
    let bestD = Infinity;
    const py = H - PLAYER_OFFSET;
    for (const it of g.items) {
      if (it.kind === "bug") continue;
      const dx = it.x - g.playerX;
      const dy = it.y - py;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = it;
      }
    }
    if (best) {
      const dx = best.x - g.playerX;
      const dy = best.y - (H - PLAYER_OFFSET);
      lookX = clamp(dx / 70, -1, 1) * 2.1;
      lookY = clamp(dy / 90, -1, 1) * 1.7;
    }
  } else if (g.phase === "countdown") {
    lookX = Math.sin(t * 9) * 2.2;
  }

  const baseY = H - PLAYER_OFFSET;

  // capture-beam arc
  ctx.save();
  ctx.strokeStyle = `rgba(${g.accentRgb},0.38)`;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 7]);
  ctx.lineDashOffset = -t * 24;
  ctx.beginPath();
  ctx.ellipse(
    g.playerX,
    baseY + bob,
    48,
    34,
    0,
    Math.PI * 1.08,
    Math.PI * 1.92,
  );
  ctx.stroke();
  ctx.restore();

  // ground shadow
  ctx.save();
  const shadow = ctx.createRadialGradient(
    g.playerX,
    baseY + 36,
    0,
    g.playerX,
    baseY + 36,
    48,
  );
  shadow.addColorStop(0, "rgba(0,0,0,0.5)");
  shadow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(g.playerX, baseY + 36, 48, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(g.playerX, baseY + bob);
  ctx.rotate(tilt);

  // thruster glow
  const thrust = 0.55 + 0.25 * Math.sin(t * 22);
  ctx.save();
  ctx.shadowColor = g.accent;
  ctx.shadowBlur = 18;
  ctx.fillStyle = `rgba(${g.accentRgb},${0.65 * thrust + 0.2})`;
  roundRect(ctx, -31, 18, 13, 11 * thrust + 5, 5);
  ctx.fill();
  roundRect(ctx, 18, 18, 13, 11 * thrust + 5, 5);
  ctx.fill();
  ctx.restore();

  // antenna
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(0, -32);
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = g.accent;
  ctx.shadowBlur = 12;
  ctx.fillStyle = g.accent;
  ctx.beginPath();
  ctx.arc(0, -34, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // side fins
  ctx.fillStyle = g.accent;
  ctx.strokeStyle = "rgba(6,6,14,0.72)";
  ctx.lineWidth = 2.4;
  roundRect(ctx, -51, -5, 15, 21, 6);
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, 36, -5, 15, 21, 6);
  ctx.fill();
  ctx.stroke();

  // body
  ctx.save();
  ctx.shadowColor = `rgba(${g.accentRgb},0.75)`;
  ctx.shadowBlur = 26;
  const body = ctx.createLinearGradient(0, -22, 0, 22);
  body.addColorStop(0, shade(g.accent, 0.35));
  body.addColorStop(0.45, g.accent);
  body.addColorStop(1, shade(g.accent, -0.26));
  ctx.fillStyle = body;
  roundRect(ctx, -41, -22, 82, 43, 17);
  ctx.fill();
  ctx.restore();

  // body top highlight
  const sheen = ctx.createLinearGradient(0, -22, 0, 2);
  sheen.addColorStop(0, "rgba(255,255,255,0.5)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  roundRect(ctx, -37, -20, 74, 22, 13);
  ctx.fill();

  ctx.strokeStyle = "rgba(6,6,14,0.7)";
  ctx.lineWidth = 2.6;
  roundRect(ctx, -41, -22, 82, 43, 17);
  ctx.stroke();

  // visor
  ctx.fillStyle = "#080812";
  roundRect(ctx, -27, -13, 54, 21, 9);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // eyes
  for (const ex of [-12, 12]) {
    ctx.beginPath();
    ctx.arc(ex, -2.5, 6.2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fill();
    ctx.save();
    ctx.shadowColor = g.accent;
    ctx.shadowBlur = 9;
    ctx.fillStyle = g.accent;
    ctx.beginPath();
    ctx.arc(ex + lookX, -2.5 + lookY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath();
    ctx.arc(ex + lookX - 1.1, -3.7 + lookY, 1.05, 0, Math.PI * 2);
    ctx.fill();
  }

  // mouth / speaker grille
  ctx.fillStyle = "rgba(6,6,14,0.42)";
  roundRect(ctx, -9, 12, 18, 3.5, 2);
  ctx.fill();
  for (const gx of [-4.5, 0, 4.5]) {
    ctx.beginPath();
    ctx.arc(gx, 13.75, 0.9, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fill();
  }

  ctx.restore();
}

function drawGame(ctx: CanvasRenderingContext2D, g: GameState, t: number) {
  const { W, H } = g;
  if (W < 10 || H < 10) return;

  ctx.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  drawBackdrop(ctx, g, t);

  ctx.save();
  if (g.shake > 0.1) {
    ctx.translate(rand(-g.shake, g.shake), rand(-g.shake, g.shake));
  }

  for (const it of g.items) drawItem(ctx, g, it, t);

  // particles
  for (const p of g.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    if (p.square) {
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  if (g.playerX > 0) drawBot(ctx, g, t);

  // floating text
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const f of g.texts) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.font = `800 ${f.size}px ${g.fontFamily}`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(5,5,12,0.75)";
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // vignette
  const vig = ctx.createRadialGradient(
    W / 2,
    H / 2,
    Math.min(W, H) * 0.35,
    W / 2,
    H / 2,
    Math.max(W, H) * 0.75,
  );
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.42)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // slow-mo tint
  if (g.slowTimer > 0) {
    const slow = ctx.createRadialGradient(
      W / 2,
      H / 2,
      Math.min(W, H) * 0.18,
      W / 2,
      H / 2,
      Math.max(W, H) * 0.72,
    );
    slow.addColorStop(0, "rgba(92,225,255,0)");
    slow.addColorStop(0.7, "rgba(92,225,255,0.1)");
    slow.addColorStop(1, "rgba(92,225,255,0.32)");
    ctx.fillStyle = slow;
    ctx.fillRect(0, 0, W, H);
  }

  // top shade for HUD legibility
  if (g.phase === "playing") {
    const top = ctx.createLinearGradient(0, 0, 0, 92);
    top.addColorStop(0, "rgba(3,3,10,0.72)");
    top.addColorStop(1, "rgba(3,3,10,0)");
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, W, 92);
  }
}

/* -------------------------------------------------------------------------- */
/*                                  COMPONENT                                 */
/* -------------------------------------------------------------------------- */

export default function NexCatchGame() {
  const {
    playerClass,
    playerName,
    soundOn,
    toggleSound,
    openInvite,
    reportRun,
  } = useExperience();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timeBarRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<GameState>(createInitialState());
  const soundRef = useRef(soundOn);
  const firedConfetti = useRef(false);
  const noticeTimer = useRef<number | null>(null);
  const savedRunRef = useRef(false);

  const [hud, setHud] = useState<HudState>({
    phase: "idle",
    score: 0,
    combo: 0,
    seconds: GAME_LENGTH,
    high: 0,
    caught: 0,
    maxCombo: 0,
    bugs: 0,
    newBest: false,
    countdownCue: 3,
    slow: false,
  });
  const [notice, setNotice] = useState("");
  const [placement, setPlacement] = useState<number | null | undefined>(
    undefined,
  );

  const rank = getRank(hud.score);
  const mult = comboMult(hud.combo);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    const g = gameRef.current;
    g.accent = playerClass.accent;
    g.accentRgb = playerClass.accentRgb;
  }, [playerClass]);

  // main game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const g = gameRef.current;

    const computedFamily = getComputedStyle(canvas).fontFamily;
    if (computedFamily) g.fontFamily = computedFamily;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      g.W = rect.width;
      g.H = rect.height;
      g.dpr = dpr;

      if (g.playerX < 0 || g.phase === "idle") {
        g.playerX = g.W / 2;
        g.targetX = g.W / 2;
      } else {
        g.playerX = clamp(g.playerX, 46, Math.max(46, g.W - 46));
        g.targetX = clamp(g.targetX, 46, Math.max(46, g.W - 46));
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const emit: Emit = (patch) => {
      setHud((prev) => ({ ...prev, ...patch }));
    };

    let raf = 0;
    let last = performance.now();
    let highLoaded = false;

    const loop = (ts: number) => {
      // The clock (countdown / 40s sprint) follows wall time so a slow frame
      // rate never stretches the round. Physics uses a tighter step so items
      // don't teleport on a hiccup, and returning from a hidden tab doesn't
      // fast-forward the whole game.
      const rawDt = Math.max(0, (ts - last) / 1000);
      const dt = Math.min(0.05, rawDt);
      const clockDt = Math.min(0.5, rawDt);
      last = ts;

      if (!highLoaded) {
        highLoaded = true;
        try {
          const stored = Number(localStorage.getItem(HIGH_KEY) ?? "0");
          if (Number.isFinite(stored) && stored > 0) {
            const high = Math.floor(stored);
            g.high = high;
            emit({ high });
          }
        } catch {
          // ignore storage errors
        }
      }

      updateGame(g, dt, clockDt, emit, soundRef.current);

      const frac =
        g.phase === "playing"
          ? clamp(g.timeLeft / GAME_LENGTH, 0, 1)
          : g.phase === "countdown"
            ? 1
            : 0;
      if (timeBarRef.current) {
        timeBarRef.current.style.transform = `scaleX(${frac.toFixed(4)})`;
      }

      drawGame(ctx, g, ts / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onKeyDown = (e: KeyboardEvent) => {
      if (g.phase !== "playing") return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        g.keyLeft = true;
        g.usePointer = false;
        e.preventDefault();
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        g.keyRight = true;
        g.usePointer = false;
        e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        g.keyLeft = false;
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        g.keyRight = false;
      }
    };
    const onBlur = () => {
      g.keyLeft = false;
      g.keyRight = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  // new high score confetti
  useEffect(() => {
    if (hud.phase !== "over" || !hud.newBest || firedConfetti.current) return;
    firedConfetti.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const colors = [
      "#d9ff3f",
      "#ff5c9a",
      "#7c5cff",
      "#5ce1ff",
      "#ffffff",
      playerClass.accent,
    ];
    let cancelled = false;
    import("canvas-confetti").then(({ default: confetti }) => {
      if (cancelled) return;
      confetti({
        particleCount: 90,
        spread: 76,
        startVelocity: 42,
        origin: { y: 0.72 },
        colors,
        zIndex: 90,
      });
      window.setTimeout(() => {
        if (cancelled) return;
        confetti({
          particleCount: 45,
          angle: 60,
          spread: 58,
          origin: { x: 0.06, y: 0.85 },
          colors,
          zIndex: 90,
        });
        confetti({
          particleCount: 45,
          angle: 120,
          spread: 58,
          origin: { x: 0.94, y: 0.85 },
          colors,
          zIndex: 90,
        });
      }, 200);
    });
    return () => {
      cancelled = true;
    };
  }, [hud.phase, hud.newBest, playerClass.accent]);

  // Cache the finished run on this device, then sync it with the shared board:
  // registered players upload straight away, everyone else gets a local run
  // that goes live when they claim their invite.
  useEffect(() => {
    if (hud.phase !== "over") {
      if (hud.phase === "idle" || hud.phase === "countdown") {
        savedRunRef.current = false;
      }
      return;
    }
    if (savedRunRef.current) return;
    savedRunRef.current = true;

    const stillOver = () => gameRef.current.phase === "over";
    const runRank = getRank(hud.score);
    const payload: RunPayload = {
      score: hud.score,
      caught: hud.caught,
      maxCombo: hud.maxCombo,
      bugs: hud.bugs,
      rank: runRank.label,
    };
    const { entry } = recordPendingRun({
      name: playerName,
      classId: playerClass.id,
      ...payload,
    });
    const registration = loadRegistration();

    const baseSummary = {
      id: entry.id,
      name: entry.name,
      score: hud.score,
      rank: runRank.label,
      placement: undefined as number | null | undefined,
      newBest: hud.newBest,
      caught: hud.caught,
      maxCombo: hud.maxCombo,
      bugs: hud.bugs,
      classId: playerClass.id,
      at: entry.at,
      playerId: registration?.playerId ?? null,
      synced: false,
    };
    reportRun(baseSummary);

    void (async () => {
      if (registration) {
        try {
          const res = await submitRun(registration.playerId, payload);
          if (!stillOver()) return;
          removePendingRun(entry.id);
          setPlacement(res.placement);
          reportRun({
            ...baseSummary,
            id: res.player.id,
            name: res.player.name,
            classId: res.player.classId,
            placement: res.placement,
            playerId: res.player.id,
            synced: true,
          });
          return;
        } catch (err) {
          if (err instanceof ApiRequestError && err.status === 404) {
            // The shared record is gone (e.g. removed from /admin) — keep the
            // run as a fresh local one so the player can claim again.
            clearOwnedPending(registration.playerId);
            clearRegistration();
          } else {
            // Network hiccup: flag the cached run so useBoard retries it.
            markPendingRetry(entry.id);
          }
        }
      }

      if (!stillOver()) return;
      try {
        const data = await fetchScores();
        if (!stillOver()) return;
        const merged = mergeBoard(data.scores, loadPendingRuns());
        const place = placementOf(entry.id, merged);
        setPlacement(place);
        reportRun({ ...baseSummary, placement: place });
      } catch {
        // Offline — placement stays unknown; the run is still cached here.
      }
    })();
  }, [
    hud.phase,
    hud.score,
    hud.caught,
    hud.maxCombo,
    hud.bugs,
    hud.newBest,
    playerName,
    playerClass.id,
    reportRun,
  ]);

  // The invitation pops up on its own once the round is over.
  useEffect(() => {
    if (hud.phase !== "over") return;
    const timer = window.setTimeout(() => openInvite(), 1500);
    return () => window.clearTimeout(timer);
  }, [hud.phase, openInvite]);

  useEffect(() => {
    return () => {
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    };
  }, []);

  const flashNotice = useCallback((text: string) => {
    setNotice(text);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 2800);
  }, []);

  const startGame = useCallback(() => {
    const g = gameRef.current;
    g.phase = "countdown";
    g.countdown = 3;
    g.cue = 3;
    g.items = [];
    g.particles = [];
    g.texts = [];
    g.score = 0;
    g.combo = 0;
    g.maxCombo = 0;
    g.caught = 0;
    g.bugs = 0;
    g.elapsed = 0;
    g.timeLeft = GAME_LENGTH;
    g.slowTimer = 0;
    g.spawnTimer = 0.45;
    g.shake = 0;
    g.flash = 0;
    g.flashColor = "#ff2e63";
    g.keyLeft = false;
    g.keyRight = false;
    g.usePointer = false;
    g.playerVelocity = 0;
    g.lastSecond = GAME_LENGTH;
    if (g.W > 0) {
      g.playerX = g.W / 2;
      g.targetX = g.W / 2;
    }
    if (timeBarRef.current) timeBarRef.current.style.transform = "scaleX(1)";
    firedConfetti.current = false;
    savedRunRef.current = false;
    setPlacement(undefined);
    setNotice("");
    setHud((prev) => ({
      ...prev,
      phase: "countdown",
      score: 0,
      combo: 0,
      seconds: GAME_LENGTH,
      caught: 0,
      maxCombo: 0,
      bugs: 0,
      newBest: false,
      countdownCue: 3,
      slow: false,
    }));
    if (soundRef.current) playSfx("start");
  }, []);

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    if (g.phase !== "playing") return;
    const rect = e.currentTarget.getBoundingClientRect();
    g.targetX = clamp(e.clientX - rect.left, 46, Math.max(46, g.W - 46));
    g.usePointer = true;
  };

  const handleInvite = () => {
    if (soundRef.current) playSfx("click");
    openInvite();
  };

  const handleShare = async () => {
    const url = `${window.location.origin}${window.location.pathname}#arcade`;
    const text = `I scored ${hud.score} pts as ${rank.label} in NEX CATCH at NEXOVATE'27. Think you can beat me? ${url}`;
    try {
      await navigator.clipboard.writeText(text);
      flashNotice("SCORE COPIED — GO BRAG");
      if (soundRef.current) playSfx("click");
    } catch {
      flashNotice("COPY BLOCKED — TRY THE SCORE CARD");
    }
  };

  const handleDownload = () => {
    downloadScoreCard({
      score: hud.score,
      rank: rank.label,
      tagline: rank.tagline,
      caught: hud.caught,
      maxCombo: hud.maxCombo,
      high: hud.high,
      accent: playerClass.accent,
      accentRgb: playerClass.accentRgb,
    });
    flashNotice("SCORE CARD SAVED");
    if (soundRef.current) playSfx("gold");
  };

  return (
    <section id="arcade" className="section arcade">
      <div className="arcade-aura aura-left" aria-hidden="true" />
      <div className="arcade-aura aura-right" aria-hidden="true" />
      <div className="container-x">
        <Reveal>
          <SectionHeading
            align="center"
            level="THE GAME"
            label="NEX CATCH ARCADE"
            title={
              <>
                CATCH IDEAS.
                <br />
                <span className="text-accent">DODGE BUGS.</span>
              </>
            }
            copy="One 40-second sprint. Grab idea orbs, bank the NEX orb, snag a clock orb to slow the drop, and stay away from bugs. When the timer hits zero, your score hits the board — and your invitation unlocks."
          />
        </Reveal>

        <Reveal delay={90}>
          <div
            className="arcade-cabinet"
            style={
              {
                "--accent": playerClass.accent,
                "--accent-rgb": playerClass.accentRgb,
              } as CSSProperties
            }
          >
            <div className="cabinet-top">
              <div className="cabinet-brand">
                <span className="cabinet-led" aria-hidden="true" />
                <Gamepad2 className="h-4 w-4" />
                <span className="cabinet-title">NEX CATCH</span>
                <span className="hud cabinet-ver">v1.0</span>
              </div>
              <div className="cabinet-top-right">
                <span className="hud cabinet-serial">ARCADE UNIT 027</span>
                <button
                  type="button"
                  className="cabinet-sound"
                  onClick={() => {
                    toggleSound();
                    if (!soundOn) playSfx("click");
                  }}
                  aria-pressed={soundOn}
                  aria-label={soundOn ? "Mute game sound" : "Enable game sound"}
                  title={soundOn ? "Sound on" : "Sound off"}
                >
                  {soundOn ? (
                    <Volume2 className="h-4 w-4" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div
              className={`game-viewport phase-${hud.phase} ${
                hud.slow ? "is-slow" : ""
              }`}
            >
              <canvas
                ref={canvasRef}
                className="game-canvas"
                aria-label="NEX CATCH arcade game. Catch falling idea orbs with the NEX bot and avoid bugs. Use left and right arrow keys, A and D, or move with the mouse or your finger."
                onPointerMove={handlePointer}
                onPointerDown={(e) => {
                  handlePointer(e);
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // pointer capture is a nice-to-have
                  }
                }}
              >
                NEX CATCH needs a browser with canvas support.
              </canvas>

              <div className="game-scanlines" aria-hidden="true" />

              <div
                className={`game-hud ${hud.phase === "playing" ? "is-on" : ""}`}
                aria-hidden={hud.phase !== "playing"}
              >
                <div className="game-hud-cell">
                  <span className="hud">SCORE</span>
                  <strong>{pad(hud.score)}</strong>
                </div>
                <div
                  className={`game-combo ${mult > 1 ? "is-hot" : ""} ${
                    hud.combo > 0 ? "is-on" : ""
                  }`}
                >
                  {mult > 1 ? (
                    <>
                      COMBO <b>×{mult}</b>
                    </>
                  ) : hud.combo > 1 ? (
                    <>
                      STREAK <b>{hud.combo}</b>
                    </>
                  ) : (
                    <span className="combo-ghost">BUILD A STREAK</span>
                  )}
                </div>
                <div className="game-hud-cell is-right">
                  <span className="hud">TIME</span>
                  <strong>{hud.seconds}s</strong>
                </div>
              </div>

              {hud.phase === "playing" && hud.slow ? (
                <div className="game-slow-chip" aria-hidden="true">
                  <Timer className="h-3 w-3" />
                  SLOW-MO
                </div>
              ) : null}

              {hud.phase === "playing" || hud.phase === "countdown" ? (
                <div className="game-timebar" aria-hidden="true">
                  <div ref={timeBarRef} className="game-timefill" />
                </div>
              ) : null}

              {hud.phase === "idle" ? (
                <div className="game-overlay game-idle">
                  <span className="hud game-kicker">ORIGINAL MINI-GAME</span>
                  <h3 className="game-logo">
                    NEX <span>CATCH</span>
                  </h3>
                  <p className="game-tagline">
                    Catch the ideas. Grab the clock. Dodge the bugs. Don&apos;t
                    blink.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg game-start"
                    onClick={startGame}
                  >
                    <Play className="h-4 w-4 fill-current" />
                    INSERT COIN — START
                  </button>
                  <div className="idle-meta">
                    <div>
                      <span className="hud">HIGH SCORE</span>
                      <strong>{pad(hud.high)}</strong>
                    </div>
                    <span className="idle-sep" aria-hidden="true" />
                    <div>
                      <span className="hud">SPRINT</span>
                      <strong>{GAME_LENGTH}s</strong>
                    </div>
                    <span className="idle-sep" aria-hidden="true" />
                    <div>
                      <span className="hud">RANK</span>
                      <strong>4 TIERS</strong>
                    </div>
                  </div>
                </div>
              ) : null}

              {hud.phase === "countdown" ? (
                <div className="game-overlay game-countdown" aria-live="polite">
                  <span className="hud">GET READY</span>
                  <div
                    key={hud.countdownCue}
                    className="countdown-cue"
                    aria-label={`Starting in ${hud.countdownCue}`}
                  >
                    {hud.countdownCue}
                  </div>
                  <span className="hud countdown-sub">
                    CATCH IDEAS · DODGE BUGS
                  </span>
                </div>
              ) : null}

              {hud.phase === "over" ? (
                <div className="game-overlay game-over">
                  <div className="over-panel">
                    <span className="hud over-kicker">RUN COMPLETE</span>
                    <h3 className="over-rank">{rank.label}</h3>
                    <p className="over-tagline">{rank.tagline}</p>

                    <div className="over-score">
                      {pad(hud.score)}
                      <span>PTS</span>
                    </div>

                    {hud.newBest ? (
                      <div className="over-best is-new">
                        <span aria-hidden="true">★</span> NEW HIGH SCORE{" "}
                        <span aria-hidden="true">★</span>
                      </div>
                    ) : (
                      <div className="over-best">
                        BEST {pad(hud.high)} PTS
                      </div>
                    )}

                    {placement !== undefined ? (
                      <div
                        className={`over-place ${
                          placement === null ? "is-out" : ""
                        }`}
                      >
                        <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                        {placement === null
                          ? "RUN LOGGED · OUTSIDE TOP 10"
                          : `#${placement} ON THE SCOREBOARD`}
                      </div>
                    ) : null}

                    <div className="over-stats">
                      <div>
                        <span className="hud">CAUGHT</span>
                        <strong>{hud.caught}</strong>
                      </div>
                      <div>
                        <span className="hud">BEST STREAK</span>
                        <strong>×{hud.maxCombo}</strong>
                      </div>
                      <div>
                        <span className="hud">BUGS HIT</span>
                        <strong>{hud.bugs}</strong>
                      </div>
                    </div>

                    <div className="over-actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={handleInvite}
                      >
                        <Ticket className="h-4 w-4" />
                        CLAIM INVITE
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={startGame}
                      >
                        <RotateCcw className="h-4 w-4" />
                        PLAY AGAIN
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={handleShare}
                      >
                        <Share2 className="h-4 w-4" />
                        SHARE SCORE
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={handleDownload}
                      >
                        <Download className="h-4 w-4" />
                        SCORE CARD
                      </button>
                    </div>

                    <p className="over-notice" aria-live="polite">
                      {notice}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="cabinet-bottom">
              <div className="cabinet-controls">
                <span className="hud">CONTROLS</span>
                <span className="control-item">
                  <kbd>←</kbd>
                  <kbd>→</kbd>
                  <span className="control-or">or</span>
                  <kbd>A</kbd>
                  <kbd>D</kbd>
                </span>
                <span className="control-item">
                  <span className="control-mouse" aria-hidden="true">
                    ◉
                  </span>
                  point / drag
                </span>
              </div>
              <div className="cabinet-legend">
                <span>
                  <i className="legend-dot dot-idea" aria-hidden="true" /> Idea +10
                </span>
                <span>
                  <i className="legend-dot dot-gold" aria-hidden="true" /> NEX
                  orb +25
                </span>
                <span>
                  <i className="legend-dot dot-clock" aria-hidden="true" />{" "}
                  Clock orb — slow-mo
                </span>
                <span>
                  <i className="legend-dot dot-bug" aria-hidden="true" /> Bug −15
                </span>
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal delay={140}>
          <p className="section-footnote arcade-footnote">
            Chain catches for a combo up to ×5 · Clock orbs slow the drop for a
            few seconds · Your best runs stay on this device
          </p>
        </Reveal>
      </div>
    </section>
  );
}
