// Lightweight synthesized audio feedback using Web Audio API (no external audio assets required)

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.08, delay = 0) {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(gainVal, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch {
    // Ignore autoplay / audio context restrictions silently
  }
}

export function playGameSound(
  effect: 'correct' | 'wrong' | 'flip' | 'match' | 'victory',
  muted = false
): void {
  if (muted) return;
  switch (effect) {
    case 'flip':
      playTone(460, 0.07, 'sine', 0.05);
      break;
    case 'correct':
      playTone(523.25, 0.11, 'triangle', 0.08, 0);
      playTone(659.25, 0.16, 'triangle', 0.08, 0.07);
      break;
    case 'match':
      playTone(587.33, 0.1, 'sine', 0.07, 0);
      playTone(880, 0.16, 'sine', 0.07, 0.06);
      break;
    case 'wrong':
      playTone(240, 0.14, 'sawtooth', 0.05, 0);
      playTone(185, 0.18, 'sawtooth', 0.04, 0.09);
      break;
    case 'victory':
      playTone(523.25, 0.12, 'triangle', 0.08, 0);
      playTone(659.25, 0.12, 'triangle', 0.08, 0.1);
      playTone(783.99, 0.14, 'triangle', 0.08, 0.2);
      playTone(1046.5, 0.26, 'triangle', 0.09, 0.31);
      break;
  }
}

export function playWelcomeSound(muted = false): void {
  if (muted) return;
  playTone(523.25, 0.18, 'sine', 0.06, 0.08);
  playTone(659.25, 0.2, 'sine', 0.065, 0.22);
  playTone(783.99, 0.34, 'triangle', 0.07, 0.38);
}

