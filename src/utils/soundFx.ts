import type { PackAnimationStage } from '../utils/packAnimation';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number,
  delay = 0,
  endFreq?: number
) {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function playFoilRustle(ctx: AudioContext, duration = 0.25, gainLevel = 0.05) {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.6));
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2800;
  filter.Q.value = 1.6;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainLevel, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();
}

export function playStageSound(stage: PackAnimationStage, muted: boolean): void {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (stage) {
      case 'intro':
        playTone(ctx, 392, 0.28, 'sine', 0.06, 0, 523.25);
        break;
      case 'movement':
        playTone(ctx, 523.25, 0.22, 'triangle', 0.04, 0, 587.33);
        break;
      case 'opening':
        playFoilRustle(ctx, 0.34, 0.07);
        playTone(ctx, 440, 0.45, 'sine', 0.07, 0.08, 880);
        break;
      case 'emergence':
        playTone(ctx, 330, 0.55, 'sine', 0.06, 0, 659.25);
        playTone(ctx, 493.88, 0.5, 'triangle', 0.04, 0.12, 783.99);
        break;
      case 'flip':
        playFoilRustle(ctx, 0.18, 0.04);
        playTone(ctx, 587.33, 0.35, 'triangle', 0.07, 0.05, 880);
        break;
      case 'reveal':
        playTone(ctx, 523.25, 0.35, 'sine', 0.07, 0);
        playTone(ctx, 659.25, 0.35, 'sine', 0.07, 0.09);
        playTone(ctx, 783.99, 0.4, 'sine', 0.07, 0.18);
        playTone(ctx, 1046.5, 0.65, 'triangle', 0.08, 0.27);
        break;
      case 'collection':
        playTone(ctx, 880, 0.22, 'sine', 0.05, 0);
        break;
      default:
        break;
    }
  } catch {
    // Audio playback may be blocked prior to gesture; fail silently
  }
}
