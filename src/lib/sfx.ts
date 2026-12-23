let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    if (!audioCtx) audioCtx = new Ctor();
    if (audioCtx.state === "suspended") void audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

type Tone = {
  freq: number;
  to?: number;
  dur?: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
};

function playTone({
  freq,
  to,
  dur = 0.12,
  type = "square",
  gain = 0.045,
  delay = 0,
}: Tone) {
  const ctx = getCtx();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(to, 20), start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

export type SfxName =
  | "click"
  | "start"
  | "catch"
  | "gold"
  | "bug"
  | "combo"
  | "over"
  | "win";

export function playSfx(name: SfxName) {
  switch (name) {
    case "click":
      playTone({ freq: 520, to: 760, dur: 0.07, gain: 0.03 });
      break;
    case "start":
      playTone({ freq: 392, dur: 0.09 });
      playTone({ freq: 523, dur: 0.09, delay: 0.09 });
      playTone({ freq: 784, dur: 0.18, delay: 0.18 });
      break;
    case "catch":
      playTone({ freq: 660, to: 990, dur: 0.09, gain: 0.04 });
      break;
    case "gold":
      playTone({ freq: 880, dur: 0.08, gain: 0.045 });
      playTone({ freq: 1320, dur: 0.14, gain: 0.045, delay: 0.07 });
      break;
    case "combo":
      playTone({ freq: 990, to: 1480, dur: 0.12, gain: 0.04 });
      break;
    case "bug":
      playTone({ freq: 190, to: 70, dur: 0.22, type: "sawtooth", gain: 0.05 });
      break;
    case "over":
      playTone({ freq: 523, dur: 0.12, gain: 0.04 });
      playTone({ freq: 392, dur: 0.14, gain: 0.04, delay: 0.12 });
      playTone({ freq: 262, dur: 0.26, gain: 0.04, delay: 0.27 });
      break;
    case "win":
      playTone({ freq: 523, dur: 0.1, gain: 0.04 });
      playTone({ freq: 659, dur: 0.1, gain: 0.04, delay: 0.1 });
      playTone({ freq: 784, dur: 0.1, gain: 0.04, delay: 0.2 });
      playTone({ freq: 1047, dur: 0.28, gain: 0.045, delay: 0.3 });
      break;
  }
}

export function primeAudio() {
  getCtx();
}
