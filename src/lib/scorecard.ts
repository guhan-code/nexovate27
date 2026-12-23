export interface ScoreCardData {
  score: number;
  rank: string;
  tagline: string;
  caught: number;
  maxCombo: number;
  high: number;
  accent: string;
  accentRgb: string;
}

function rr(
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

export function downloadScoreCard(data: ScoreCardData) {
  try {
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { accent, accentRgb } = data;
    const display = '"Arial Black", "Arial", Impact, sans-serif';
    const body = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';
    const mono = '"Courier New", ui-monospace, monospace';

    // background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0c0b1d");
    bg.addColorStop(0.55, "#070711");
    bg.addColorStop(1, "#04040a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // colour glows
    let glow = ctx.createRadialGradient(880, 140, 0, 880, 140, 700);
    glow.addColorStop(0, "rgba(124,92,255,0.34)");
    glow.addColorStop(1, "rgba(124,92,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    glow = ctx.createRadialGradient(160, 1180, 0, 160, 1180, 760);
    glow.addColorStop(0, `rgba(${accentRgb},0.3)`);
    glow.addColorStop(1, `rgba(${accentRgb},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // stars
    for (let i = 0; i < 46; i++) {
      const sx = ((i * 173 + 31) % 1000) / 1000 * W;
      const sy = ((i * 89 + 17) % 760) / 1000 * H;
      ctx.fillStyle = `rgba(230,230,255,${0.08 + (i % 5) * 0.045})`;
      ctx.fillRect(sx, sy, i % 7 === 0 ? 4 : 2.5, i % 7 === 0 ? 4 : 2.5);
    }

    // perspective grid
    const horizon = 1060;
    const vx = W / 2;
    for (let i = -8; i <= 16; i++) {
      const bx = (i / 10) * W;
      ctx.beginPath();
      ctx.moveTo(vx + (bx - vx) * 0.22, horizon);
      ctx.lineTo(bx, H);
      ctx.strokeStyle = "rgba(150,140,255,0.11)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (let i = 0; i < 7; i++) {
      const y = horizon + Math.pow(i / 6, 2.1) * (H - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.strokeStyle = `rgba(150,140,255,${0.05 + i * 0.02})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // frame
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 3;
    rr(ctx, 42, 42, W - 84, H - 84, 46);
    ctx.stroke();

    // corner brackets
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    const corners: [number, number, number, number][] = [
      [88, 88, 1, 1],
      [W - 88, 88, -1, 1],
      [88, H - 88, 1, -1],
      [W - 88, H - 88, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * 52, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * 52);
      ctx.stroke();
    }

    // top bar
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillStyle = "#f4f1ff";
    ctx.font = `900 34px ${display}`;
    ctx.fillText("NEXOVATE'27", 96, 138);

    ctx.textAlign = "right";
    ctx.fillStyle = accent;
    ctx.font = `700 20px ${mono}`;
    ctx.fillText("ARCADE BREAK // SCORE CARD", W - 96, 136);

    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(96, 172);
    ctx.lineTo(W - 96, 172);
    ctx.stroke();

    // decorative orbit
    ctx.save();
    ctx.strokeStyle = `rgba(${accentRgb},0.22)`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(W / 2, 560, 330, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W / 2, 560, 390, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(W / 2 + 330, 560, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // title
    ctx.textAlign = "center";
    ctx.fillStyle = "#f4f1ff";
    ctx.font = `900 122px ${display}`;
    ctx.fillText("NEX CATCH", W / 2, 330);

    ctx.fillStyle = accent;
    ctx.font = `700 22px ${mono}`;
    ctx.fillText("Y O U R   R U N   I N   N U M B E R S", W / 2, 382);

    // giant score
    const scoreStr = String(data.score).padStart(4, "0");
    const scoreGrad = ctx.createLinearGradient(0, 430, 0, 660);
    scoreGrad.addColorStop(0, "#ffffff");
    scoreGrad.addColorStop(0.45, "#cfc4ff");
    scoreGrad.addColorStop(0.7, "#8d7aff");
    scoreGrad.addColorStop(1, "#f4f1ff");
    ctx.save();
    ctx.shadowColor = `rgba(${accentRgb},0.5)`;
    ctx.shadowBlur = 50;
    ctx.fillStyle = scoreGrad;
    ctx.font = `900 236px ${display}`;
    ctx.fillText(scoreStr, W / 2, 660);
    ctx.restore();

    ctx.fillStyle = "rgba(244,241,255,0.55)";
    ctx.font = `700 24px ${mono}`;
    ctx.fillText("P O I N T S", W / 2, 712);

    // rank pill
    const rankText = `RANK // ${data.rank}`;
    ctx.font = `900 30px ${display}`;
    const pillW = Math.max(360, ctx.measureText(rankText).width + 92);
    const pillX = (W - pillW) / 2;
    ctx.save();
    ctx.shadowColor = `rgba(${accentRgb},0.45)`;
    ctx.shadowBlur = 34;
    ctx.fillStyle = accent;
    rr(ctx, pillX, 752, pillW, 68, 34);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#07070c";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(rankText, W / 2, 789);
    ctx.textBaseline = "alphabetic";

    // stats
    const stats: [string, string][] = [
      ["IDEAS CAUGHT", String(data.caught)],
      ["BEST STREAK", `×${data.maxCombo}`],
      ["HIGH SCORE", String(data.high)],
    ];
    const cardW = 278;
    const gap = 24;
    const totalW = cardW * 3 + gap * 2;
    const startX = (W - totalW) / 2;
    stats.forEach(([label, value], i) => {
      const x = startX + i * (cardW + gap);
      ctx.fillStyle = "rgba(255,255,255,0.045)";
      rr(ctx, x, 858, cardW, 168, 26);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.13)";
      ctx.lineWidth = 2;
      rr(ctx, x, 858, cardW, 168, 26);
      ctx.stroke();

      ctx.fillStyle = "rgba(244,241,255,0.55)";
      ctx.font = `700 17px ${mono}`;
      ctx.textAlign = "center";
      ctx.fillText(label, x + cardW / 2, 902);

      ctx.fillStyle = i === 0 ? accent : "#f4f1ff";
      ctx.font = `900 74px ${display}`;
      ctx.fillText(value, x + cardW / 2, 986);
    });

    // tagline
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(244,241,255,0.82)";
    ctx.font = `500 30px ${body}`;
    ctx.fillText(`“${data.tagline}”`, W / 2, 1102);

    // footer
    ctx.fillStyle = accent;
    ctx.fillRect(96, 1172, 64, 5);
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(244,241,255,0.65)";
    ctx.font = `700 18px ${mono}`;
    ctx.fillText("KONGU ENGINEERING COLLEGE · DEPT. OF CSD", 96, 1214);

    ctx.fillStyle = "#f4f1ff";
    ctx.font = `900 26px ${display}`;
    ctx.fillText("SEE YOU AT THE NEXT LEVEL", 96, 1256);
    ctx.textAlign = "right";
    ctx.fillStyle = accent;
    ctx.font = `900 26px ${display}`;
    ctx.fillText("2027", W - 96, 1256);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `nexovate27-nexcatch-${data.score}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2500);
    }, "image/png");
  } catch {
    // silently ignore canvas failures so the UI stays usable
  }
}
