// Pure Web Audio API synthesizer for sensory-friendly classroom chimes
// Zero external .mp3 or .wav assets required.

let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    sharedAudioContext = new AudioCtx();
  }
  if (sharedAudioContext.state === 'suspended') {
    void sharedAudioContext.resume();
  }
  return sharedAudioContext;
}

function scheduleTone(
  ctx: AudioContext,
  frequency: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain: number,
  type: OscillatorType = 'sine'
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.03);
}

/**
 * Gentle 3-note warm chime when countdown timer reaches 00:00
 */
export function playTimerCompleteChime(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  // C5 -> E5 -> G5 soft triad with gentle sustain
  scheduleTone(ctx, 523.25, 0.0, 0.75, 0.14, 'sine');
  scheduleTone(ctx, 659.25, 0.18, 0.85, 0.14, 'sine');
  scheduleTone(ctx, 783.99, 0.36, 1.15, 0.15, 'triangle');
}

/**
 * Bright, calm positive reinforcement sound when recording +1 behavior
 */
export function playBehaviorPositiveSound(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  // E5 -> A5 uplifting soft two-note bell
  scheduleTone(ctx, 659.25, 0.0, 0.22, 0.11, 'sine');
  scheduleTone(ctx, 880.0, 0.09, 0.34, 0.12, 'sine');
}

/**
 * Calm celebratory arpeggio when the class achieves 100% of the daily goal
 */
export function playGoalAchievedSound(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  // C5 -> E5 -> G5 -> C6 warm ascending chime
  scheduleTone(ctx, 523.25, 0.0, 0.45, 0.12, 'sine');
  scheduleTone(ctx, 659.25, 0.12, 0.45, 0.12, 'sine');
  scheduleTone(ctx, 783.99, 0.24, 0.55, 0.13, 'sine');
  scheduleTone(ctx, 1046.5, 0.38, 1.0, 0.15, 'triangle');
}

/**
 * Subtle soft downward tone for Undo feedback
 */
export function playUndoSound(muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  scheduleTone(ctx, 440.0, 0.0, 0.14, 0.07, 'sine');
  scheduleTone(ctx, 349.23, 0.08, 0.18, 0.06, 'sine');
}
