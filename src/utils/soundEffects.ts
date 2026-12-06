// Zero-dependency Web Audio API Tactile Sound Effects Synthesizer for CincAI
// Subtle, organic, low-gain micro-sounds (0ms latency, 100% offline PWA safe)

export type SfxType =
  | "tap"
  | "nav"
  | "toggleOn"
  | "toggleOff"
  | "shutter"
  | "whoosh"
  | "dock"
  | "success"
  | "pop";

const SFX_STORAGE_KEY = "zerowaste_chef_sfx_enabled_v1";

let sharedAudioCtx: AudioContext | null = null;
let lastTapTime = 0;

export function isSfxEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(SFX_STORAGE_KEY);
    if (raw === null) return true; // enabled by default
    return raw !== "false";
  } catch {
    return true;
  }
}

export function setSfxEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SFX_STORAGE_KEY, enabled ? "true" : "false");
  } catch {
    // ignore storage errors
  }
}

export function triggerMicroHaptic(durationMs = 6): void {
  if (typeof navigator === "undefined" || !isSfxEnabled()) return;
  try {
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(durationMs);
    }
  } catch {
    // ignore on unsupported browsers
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!sharedAudioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  opts: {
    type?: OscillatorType;
    startFreq: number;
    endFreq: number;
    duration: number;
    gain: number;
    delay?: number;
  }
) {
  const now = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();

  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(opts.startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + opts.duration);

  gainNode.gain.setValueAtTime(0.0001, now);
  gainNode.gain.linearRampToValueAtTime(opts.gain, now + Math.min(0.008, opts.duration * 0.2));
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + opts.duration + 0.01);
}

export function playSfx(type: SfxType, forcePlay = false): void {
  if (!forcePlay && !isSfxEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  // Coalesce ultra-rapid duplicate taps within 24ms
  const nowMs = Date.now();
  if (type === "tap" && nowMs - lastTapTime < 24) return;
  if (type === "tap") lastTapTime = nowMs;

  try {
    switch (type) {
      case "tap":
        // Crisp soft marimba/water-drop tick
        playTone(ctx, {
          type: "triangle",
          startFreq: 520,
          endFreq: 690,
          duration: 0.036,
          gain: 0.045,
        });
        break;

      case "nav":
        // Warm velvety low-to-mid pop
        playTone(ctx, {
          type: "sine",
          startFreq: 320,
          endFreq: 480,
          duration: 0.058,
          gain: 0.05,
        });
        break;

      case "toggleOn":
        // Bright ascending double-tick
        playTone(ctx, {
          type: "triangle",
          startFreq: 540,
          endFreq: 760,
          duration: 0.045,
          gain: 0.05,
        });
        playTone(ctx, {
          type: "sine",
          startFreq: 760,
          endFreq: 960,
          duration: 0.045,
          gain: 0.04,
          delay: 0.032,
        });
        break;

      case "toggleOff":
        // Soft descending tick
        playTone(ctx, {
          type: "triangle",
          startFreq: 500,
          endFreq: 330,
          duration: 0.048,
          gain: 0.04,
        });
        break;

      case "shutter": {
        // Realistic tiny mechanical camera shutter click
        const now = ctx.currentTime;
        const bufferSize = Math.floor(ctx.sampleRate * 0.022);
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(1800, now);
        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(0.06, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
        noise.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(ctx.destination);
        noise.start(now);

        playTone(ctx, {
          type: "triangle",
          startFreq: 860,
          endFreq: 240,
          duration: 0.032,
          gain: 0.05,
        });
        break;
      }

      case "whoosh":
        // Soft airy rising sweep for flying cards/chips
        playTone(ctx, {
          type: "sine",
          startFreq: 250,
          endFreq: 620,
          duration: 0.16,
          gain: 0.038,
        });
        break;

      case "dock":
        // Satisfying warm harmonic bubble "bloop" on tab landing
        playTone(ctx, {
          type: "sine",
          startFreq: 440,
          endFreq: 660,
          duration: 0.065,
          gain: 0.055,
        });
        playTone(ctx, {
          type: "triangle",
          startFreq: 660,
          endFreq: 880,
          duration: 0.075,
          gain: 0.045,
          delay: 0.042,
        });
        break;

      case "success":
        // Gentle 3-note warm marimba arpeggio (C5 -> E5 -> G5)
        playTone(ctx, {
          type: "sine",
          startFreq: 523.25,
          endFreq: 523.25,
          duration: 0.09,
          gain: 0.05,
          delay: 0,
        });
        playTone(ctx, {
          type: "sine",
          startFreq: 659.25,
          endFreq: 659.25,
          duration: 0.1,
          gain: 0.05,
          delay: 0.07,
        });
        playTone(ctx, {
          type: "triangle",
          startFreq: 783.99,
          endFreq: 783.99,
          duration: 0.16,
          gain: 0.055,
          delay: 0.14,
        });
        break;

      case "pop":
        // Soft subtle bubble pop for dropdowns, modals & spotlight reveals
        playTone(ctx, {
          type: "sine",
          startFreq: 380,
          endFreq: 540,
          duration: 0.05,
          gain: 0.04,
        });
        break;
    }
  } catch {
    // Web Audio unavailable in headless / restricted environments
  }
}
