// Subtle procedural Web Audio feedback for game actions (respects mute preference).

let audioCtx: AudioContext | null = null;
let muted = false;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setAudioMuted(value: boolean) {
  muted = value;
}

export function isAudioMuted(): boolean {
  return muted;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.08,
  delay = 0,
) {
  if (muted) return;
  const ctx = getCtx();
  if (!ctx) return;

  try {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Ignore autoplay errors silently
  }
}

export function playTapSound() {
  playTone(520, 0.07, 'sine', 0.04);
}

export function playCorrectSound() {
  playTone(523.25, 0.14, 'triangle', 0.07, 0);
  playTone(659.25, 0.16, 'triangle', 0.07, 0.08);
  playTone(783.99, 0.24, 'sine', 0.065, 0.16);
}

export function playIncorrectSound() {
  playTone(290, 0.14, 'sine', 0.06, 0);
  playTone(220, 0.22, 'sine', 0.055, 0.1);
}

export function playTickWarningSound() {
  playTone(740, 0.05, 'sine', 0.035);
}

export function playSessionCompleteSound() {
  playTone(440, 0.16, 'triangle', 0.06, 0);
  playTone(554.37, 0.16, 'triangle', 0.06, 0.1);
  playTone(659.25, 0.18, 'triangle', 0.065, 0.2);
  playTone(880, 0.36, 'sine', 0.07, 0.3);
}
