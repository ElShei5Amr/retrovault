import { storage } from './storage';

export type SoundEffect =
  | 'tap'
  | 'jump'
  | 'flap'
  | 'jetpackTick'
  | 'coin'
  | 'slice'
  | 'combo'
  | 'bomb'
  | 'slingshotPull'
  | 'launch'
  | 'woodHit'
  | 'glassHit'
  | 'pigPop'
  | 'chomp'
  | 'powerPellet'
  | 'eatGhost'
  | 'hurt'
  | 'gameover'
  | 'victory'
  | 'boost'
  | 'whistle'
  | 'kick'
  | 'shoot'
  | 'splash'
  | 'hop'
  | 'marbleClick'
  | 'marblePop'
  | 'drift'
  | 'swish'
  | 'yahoo'
  | 'spring'
  | 'crack'
  | 'laser'
  | 'mech'
  | 'freeze'
  | 'shred';

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
const lastPlayedAt = new Map<SoundEffect, number>();
const activeNodes = new Set<AudioScheduledSourceNode>();

const COOLDOWNS_MS: Partial<Record<SoundEffect, number>> = {
  jetpackTick: 70,
  chomp: 115,
  boost: 260,
  shoot: 85,
  laser: 95,
  woodHit: 60,
  glassHit: 60,
  hurt: 240,
  gameover: 600,
  victory: 450,
  yahoo: 380,
  drift: 160,
  slingshotPull: 110,
};

function ensureContext(): AudioContext | null {
  if (!storage.getSettings().soundEnabled) return null;
  if (!ctx && typeof window !== 'undefined') {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.85;
      masterGain.connect(ctx.destination);
    }
  }
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume();
  }
  return ctx;
}

function registerNode(node: AudioScheduledSourceNode): void {
  activeNodes.add(node);
  node.onended = () => {
    activeNodes.delete(node);
  };
}

function tone(
  freq: number,
  endFreq: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.14,
  delay = 0,
): void {
  const c = ensureContext();
  if (!c || !masterGain) return;
  if (activeNodes.size > 28) return;

  const start = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  const pitchJitter = 0.97 + Math.random() * 0.06;
  osc.frequency.setValueAtTime(Math.max(30, freq * pitchJitter), start);
  if (endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq * pitchJitter), start + duration);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + Math.min(0.015, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(masterGain);
  registerNode(osc);
  osc.start(start);
  osc.stop(start + duration + 0.025);
}

function noiseBurst(duration: number, volume = 0.13, lowpassHz = 1400, delay = 0): void {
  const c = ensureContext();
  if (!c || !masterGain) return;
  if (activeNodes.size > 28) return;

  const sampleCount = Math.max(1, Math.floor(c.sampleRate * duration));
  const buffer = c.createBuffer(1, sampleCount, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
  }
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpassHz;
  const gain = c.createGain();
  const start = c.currentTime + delay;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  registerNode(src);
  src.start(start);
}

export const audio = {
  unlock(): void {
    ensureContext();
  },

  stopAll(): void {
    for (const node of Array.from(activeNodes)) {
      try {
        node.stop();
      } catch {
        // Ignore already stopped nodes
      }
      activeNodes.delete(node);
    }
  },

  play(sfx: SoundEffect): void {
    if (!storage.getSettings().soundEnabled) return;
    const now = performance.now();
    const cd = COOLDOWNS_MS[sfx] ?? 30;
    const prev = lastPlayedAt.get(sfx) ?? 0;
    if (now - prev < cd) return;
    lastPlayedAt.set(sfx, now);

    switch (sfx) {
      case 'tap':
        tone(540, 720, 0.055, 'triangle', 0.09);
        break;
      case 'jump':
        tone(240, 590, 0.14, 'triangle', 0.12);
        tone(360, 720, 0.1, 'sine', 0.07, 0.02);
        break;
      case 'flap':
        noiseBurst(0.05, 0.08, 2200);
        tone(320, 590, 0.085, 'sine', 0.13);
        break;
      case 'jetpackTick':
        noiseBurst(0.05, 0.06, 950);
        tone(115, 80, 0.05, 'sawtooth', 0.04);
        break;
      case 'coin':
        tone(987, 987, 0.055, 'square', 0.08, 0);
        tone(1318, 1396, 0.13, 'triangle', 0.1, 0.05);
        break;
      case 'slice':
        noiseBurst(0.09, 0.15, 3600);
        tone(880, 290, 0.09, 'sawtooth', 0.09);
        tone(1240, 620, 0.06, 'sine', 0.06, 0.02);
        break;
      case 'combo':
        tone(523, 523, 0.07, 'triangle', 0.13, 0);
        tone(659, 659, 0.07, 'triangle', 0.13, 0.055);
        tone(784, 1046, 0.16, 'triangle', 0.16, 0.11);
        break;
      case 'bomb':
        noiseBurst(0.45, 0.25, 650);
        tone(140, 34, 0.42, 'sawtooth', 0.2);
        tone(85, 30, 0.35, 'sine', 0.18, 0.04);
        break;
      case 'slingshotPull':
        tone(160, 230, 0.06, 'triangle', 0.08);
        break;
      case 'launch':
        tone(220, 660, 0.18, 'sine', 0.14);
        noiseBurst(0.11, 0.08, 2000);
        break;
      case 'woodHit':
        noiseBurst(0.07, 0.12, 950);
        tone(200, 95, 0.065, 'triangle', 0.1);
        break;
      case 'glassHit':
        tone(1750, 1050, 0.08, 'sine', 0.1);
        tone(2450, 1480, 0.07, 'triangle', 0.08, 0.02);
        break;
      case 'pigPop':
        tone(340, 780, 0.09, 'sine', 0.15);
        tone(580, 240, 0.08, 'triangle', 0.11, 0.05);
        break;
      case 'chomp':
        tone(430, 240, 0.06, 'triangle', 0.075);
        break;
      case 'powerPellet':
        tone(330, 660, 0.12, 'square', 0.09, 0);
        tone(440, 880, 0.16, 'square', 0.09, 0.09);
        break;
      case 'eatGhost':
        tone(420, 980, 0.12, 'sawtooth', 0.12);
        tone(820, 1280, 0.12, 'triangle', 0.12, 0.08);
        break;
      case 'hurt':
        tone(280, 88, 0.18, 'sawtooth', 0.14);
        noiseBurst(0.12, 0.12, 950);
        break;
      case 'gameover':
        tone(392, 349, 0.14, 'triangle', 0.14, 0);
        tone(349, 293, 0.14, 'triangle', 0.14, 0.14);
        tone(293, 185, 0.3, 'sawtooth', 0.12, 0.28);
        break;
      case 'victory':
        tone(523, 523, 0.09, 'triangle', 0.14, 0);
        tone(659, 659, 0.09, 'triangle', 0.14, 0.085);
        tone(784, 784, 0.09, 'triangle', 0.14, 0.17);
        tone(1046, 1046, 0.26, 'triangle', 0.17, 0.255);
        break;
      case 'boost':
        tone(260, 780, 0.18, 'sawtooth', 0.1);
        noiseBurst(0.12, 0.08, 2400);
        break;
      case 'whistle':
        tone(2150, 2320, 0.13, 'sine', 0.1);
        tone(2180, 1960, 0.15, 'sine', 0.1, 0.15);
        break;
      case 'kick':
        tone(155, 52, 0.11, 'triangle', 0.17);
        noiseBurst(0.055, 0.13, 950);
        break;
      case 'shoot':
        tone(790, 260, 0.065, 'square', 0.07);
        break;
      case 'splash':
        noiseBurst(0.28, 0.17, 720);
        tone(190, 88, 0.18, 'sine', 0.11);
        break;
      case 'hop':
        tone(340, 580, 0.075, 'sine', 0.11);
        break;
      case 'marbleClick':
        tone(980, 620, 0.045, 'triangle', 0.1);
        break;
      case 'marblePop':
        tone(540, 1020, 0.09, 'sine', 0.13);
        tone(820, 1320, 0.1, 'triangle', 0.11, 0.04);
        break;
      case 'drift':
        noiseBurst(0.09, 0.065, 2600);
        break;
      case 'swish':
        noiseBurst(0.11, 0.1, 3100);
        tone(640, 880, 0.095, 'sine', 0.08, 0.025);
        break;
      case 'yahoo':
        // Expressive "YA-HOOOW!" ascending vocal-formant sweep
        tone(330, 520, 0.1, 'sawtooth', 0.12, 0);
        tone(520, 960, 0.24, 'triangle', 0.15, 0.09);
        tone(760, 580, 0.16, 'sine', 0.12, 0.31);
        break;
      case 'spring':
        tone(220, 920, 0.22, 'sine', 0.15);
        tone(310, 1180, 0.18, 'triangle', 0.1, 0.03);
        break;
      case 'crack':
        noiseBurst(0.1, 0.15, 2600);
        tone(1400, 420, 0.08, 'square', 0.08);
        break;
      case 'laser':
        tone(960, 420, 0.12, 'sawtooth', 0.08);
        tone(1440, 640, 0.1, 'sine', 0.07, 0.02);
        break;
      case 'mech':
        tone(110, 440, 0.18, 'sawtooth', 0.14, 0);
        tone(220, 880, 0.2, 'square', 0.11, 0.1);
        break;
      case 'freeze':
        tone(1800, 2600, 0.16, 'sine', 0.11);
        tone(1400, 2100, 0.18, 'triangle', 0.09, 0.05);
        break;
      case 'shred':
        noiseBurst(0.22, 0.14, 1800);
        tone(160, 90, 0.18, 'sawtooth', 0.1);
        break;
    }
  },
};
