// RUIN RUSH — chase-cam pseudo-3D runner through ancient ruins, painted in flat dusk tones with Cinzel lettering.
// The explorer is drawn at true world scale (1.8 units tall, 0.75 when sliding), so arches, logs and braziers read
// at the right size against the body: a lintel at chest height means slide, a log at the knees means jump.
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { FONTS, loadFont } from '../engine/fonts';
import { haptics } from '../engine/haptics';
import { bindKeys, bindSwipe, createStage, ftext, keyToDir, Particles, rand, Trauma, type Dir } from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const ID = 'temple-run';
const FT = FONTS.ruin;
const LANE_W = 1.1;
const HALF = LANE_W * 1.8; // road half width
const SEG = 2;
const DRAW_DIST = 80;
const D_R = 4; // runner depth in front of the camera
const ARCH_LO = 1.15; // underside of an arch lintel — above a slide, below the shoulders
const ARCH_HI = 2.5;
const LOG_H = 0.5;

// ---------- colour helpers ----------
const hex = (c: string): [number, number, number] => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mixCache = new Map<string, string>();
const mix = (a: string, b: string, t: number): string => {
  const q = Math.round(t * 20) / 20;
  const k = `${a}${b}${q}`;
  const hit = mixCache.get(k);
  if (hit) return hit;
  const A = hex(a);
  const B = hex(b);
  const m = (i: number): string => Math.round(A[i] + (B[i] - A[i]) * q).toString(16).padStart(2, '0');
  const out = `#${m(0)}${m(1)}${m(2)}`;
  mixCache.set(k, out);
  return out;
};

// ---------- cosmetics ----------
type Prop = 'pillar' | 'tree' | 'obelisk' | 'palm' | 'pine' | 'spire';
interface World {
  id: string;
  name: string;
  sky: [string, string, string];
  sun: string;
  fog: string;
  floorA: string;
  floorB: string;
  pathA: string;
  pathB: string;
  edge: string;
  stone: string;
  stoneHi: string;
  leaf: string;
  props: [Prop, Prop];
  ember?: string;
  ink: string;
}
const WORLDS: World[] = [
  { id: 'dusk', name: 'Dusk Jungle', sky: ['#2b0f3a', '#a8344a', '#f6a24a'], sun: '#ffe3a0', fog: '#c8604a', floorA: '#2f5a2c', floorB: '#264c25', pathA: '#c9a676', pathB: '#b7935f', edge: '#5d4430', stone: '#8c7a66', stoneHi: '#b4a08a', leaf: '#2f6b2a', props: ['pillar', 'tree'], ink: '#1d0b1c' },
  { id: 'dune', name: 'Sunken Sands', sky: ['#5f8fc4', '#d9b991', '#f8dcae'], sun: '#fff6dc', fog: '#e8c79c', floorA: '#d6aa6a', floorB: '#c99b5c', pathA: '#b5673f', pathB: '#a55b36', edge: '#6e3a20', stone: '#c99c66', stoneHi: '#ecc690', leaf: '#5f8a34', props: ['obelisk', 'palm'], ink: '#3a1d0c' },
  { id: 'moon', name: 'Moonlit Ruins', sky: ['#050a1e', '#17305a', '#3d5a85'], sun: '#e9f1ff', fog: '#2b4366', floorA: '#1d3a3a', floorB: '#173131', pathA: '#7c8aa0', pathB: '#6c7a90', edge: '#2b3344', stone: '#5c6b82', stoneHi: '#8597b2', leaf: '#21473f', props: ['pillar', 'tree'], ember: '#7fd6ff', ink: '#03060f' },
  { id: 'peak', name: 'Frost Peak Shrine', sky: ['#8fb7dc', '#cfe2f0', '#f4f8fb'], sun: '#ffffff', fog: '#dde9f2', floorA: '#eef4f8', floorB: '#e1ebf2', pathA: '#8a8f96', pathB: '#7b8087', edge: '#4a4f57', stone: '#9aa3ad', stoneHi: '#c9d1da', leaf: '#2e5b48', props: ['pine', 'pillar'], ink: '#1a2430' },
  { id: 'ember', name: 'Ember Caldera', sky: ['#14060a', '#5c140f', '#d2491c'], sun: '#ffb35a', fog: '#5a1a10', floorA: '#231614', floorB: '#1b100e', pathA: '#4c3e3a', pathB: '#42352f', edge: '#e2541b', stone: '#3c302d', stoneHi: '#5b4a45', leaf: '#3a1e16', props: ['spire', 'obelisk'], ember: '#ff7a2a', ink: '#080203' },
];
interface Outfit {
  id: string;
  name: string;
  hat: string | null;
  band: string;
  shirt: string;
  pants: string;
  pack: string;
  skin: string;
  boots: string;
  wrap?: boolean;
}
const OUTFITS: Outfit[] = [
  { id: 'explorer', name: 'Explorer', hat: '#a87a3e', band: '#5a3418', shirt: '#d8c38c', pants: '#5b4a2e', pack: '#7a4b22', skin: '#e2a06f', boots: '#3b2414' },
  { id: 'scout', name: 'Trail Scout', hat: null, band: '#c8322c', shirt: '#3f6fb5', pants: '#2e3440', pack: '#d08a2a', skin: '#c98a5c', boots: '#222222' },
  { id: 'ranger', name: 'Jungle Ranger', hat: '#4f6a32', band: '#2c3a1a', shirt: '#6f8a46', pants: '#3e4a2a', pack: '#4a3a24', skin: '#8d5a3a', boots: '#2b2016' },
  { id: 'shadow', name: 'Shadow Runner', hat: null, band: '#d6262e', shirt: '#22222a', pants: '#16161c', pack: '#33333d', skin: '#22222a', boots: '#0d0d10' },
  { id: 'mummy', name: 'Runaway Mummy', hat: null, band: '#d9cfae', shirt: '#e6dcbc', pants: '#d4c9a6', pack: '#b5a882', skin: '#e6dcbc', boots: '#a89c7a', wrap: true },
  { id: 'golden', name: 'Golden Idol', hat: '#f2c230', band: '#a8780c', shirt: '#e9b72a', pants: '#c8951c', pack: '#f7d35a', skin: '#f2c230', boots: '#8a640a' },
];
type Chaser = 'spirits' | 'monkeys' | 'geese' | 'boulder';

// ---------- the explorer (seen from behind) ----------
type Pose = 'run' | 'jump' | 'slide' | 'fall';
function drawRunner(g: CanvasRenderingContext2D, x: number, y: number, u: number, pose: Pose, ph: number, lean: number, o: Outfit): void {
  // u = pixels per world unit; local units are world units (feet at 0, head top ~1.85)
  g.save();
  g.translate(x, y);
  g.scale(u, u);
  const limb = (x0: number, y0: number, a1: number, l1: number, a2: number, l2: number, col: string, w: number, end?: string): void => {
    const kx = x0 + Math.sin(a1) * l1;
    const ky = y0 + Math.cos(a1) * l1;
    const fx2 = kx + Math.sin(a2) * l2;
    const fy2 = ky + Math.cos(a2) * l2;
    g.strokeStyle = col;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(kx, ky);
    g.lineTo(fx2, fy2);
    g.stroke();
    if (end) {
      g.fillStyle = end;
      g.beginPath();
      g.ellipse(fx2, fy2, w * 0.62, w * 0.5, 0, 0, Math.PI * 2);
      g.fill();
    }
  };
  if (pose === 'slide') {
    g.rotate(lean * 0.2);
    g.fillStyle = o.pants;
    g.beginPath();
    g.ellipse(0, -0.22, 0.42, 0.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = o.pack;
    g.beginPath();
    g.roundRect(-0.3, -0.62, 0.6, 0.36, 0.08);
    g.fill();
    g.fillStyle = o.shirt;
    g.beginPath();
    g.ellipse(0, -0.42, 0.34, 0.2, 0, 0, Math.PI * 2);
    g.fill();
    limb(-0.28, -0.42, -2.2, 0.3, -2.6, 0.26, o.shirt, 0.12, o.skin);
    limb(0.28, -0.42, 2.2, 0.3, 2.6, 0.26, o.shirt, 0.12, o.skin);
    g.fillStyle = o.skin;
    g.beginPath();
    g.arc(0, -0.72, 0.17, 0, Math.PI * 2);
    g.fill();
    if (o.hat) {
      g.fillStyle = o.hat;
      g.beginPath();
      g.ellipse(0, -0.8, 0.3, 0.08, 0, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = o.band;
      g.fillRect(-0.17, -0.78, 0.34, 0.05);
    }
    g.restore();
    return;
  }
  g.rotate(lean * 0.18);
  const run = pose === 'run';
  const s = Math.sin(ph);
  const c = Math.cos(ph);
  const hipY = -0.9;
  if (run) {
    limb(-0.12, hipY, 0.5 * s, 0.45, 0.5 * s - 0.9 * Math.max(0, -c), 0.45, o.pants, 0.17, o.boots);
    limb(0.12, hipY, -0.5 * s, 0.45, -0.5 * s - 0.9 * Math.max(0, c), 0.45, o.pants, 0.17, o.boots);
  } else if (pose === 'jump') {
    limb(-0.12, hipY, -0.7, 0.4, 0.5, 0.36, o.pants, 0.17, o.boots);
    limb(0.12, hipY, 0.3, 0.42, -0.2, 0.42, o.pants, 0.17, o.boots);
  } else {
    limb(-0.12, hipY, -0.4, 0.45, -1.2, 0.45, o.pants, 0.17, o.boots);
    limb(0.12, hipY, 0.4, 0.45, 1.2, 0.45, o.pants, 0.17, o.boots);
  }
  const bob = run ? Math.abs(c) * 0.05 : 0;
  g.translate(0, -bob);
  g.fillStyle = o.shirt;
  g.beginPath();
  g.roundRect(-0.25, -1.5, 0.5, 0.66, 0.12);
  g.fill();
  g.fillStyle = o.pants;
  g.fillRect(-0.24, -0.96, 0.48, 0.1);
  // arms swing opposite to legs (angles measured from straight down)
  if (run) {
    // seen from behind the swing is mostly foreshortening: arms shorten as they reach forward
    const la = -0.2 + 0.12 * s;
    const ra = 0.2 + 0.12 * s;
    limb(-0.27, -1.42, la, 0.3 * (0.85 + 0.15 * s), la + 0.75, 0.26 * (0.8 + 0.2 * s), o.shirt, 0.12, o.skin);
    limb(0.27, -1.42, ra, 0.3 * (0.85 - 0.15 * s), ra - 0.75, 0.26 * (0.8 - 0.2 * s), o.shirt, 0.12, o.skin);
  } else {
    const a = pose === 'jump' ? 2.4 : 2.8;
    limb(-0.27, -1.42, -a, 0.3, -a + 0.3, 0.28, o.shirt, 0.12, o.skin);
    limb(0.27, -1.42, a, 0.3, a - 0.3, 0.28, o.shirt, 0.12, o.skin);
  }
  // backpack with bedroll
  g.fillStyle = o.pack;
  g.beginPath();
  g.roundRect(-0.2, -1.44, 0.4, 0.44, 0.07);
  g.fill();
  g.fillStyle = mix(o.pack, '#000000', 0.3);
  g.fillRect(-0.2, -1.24, 0.4, 0.05);
  g.fillStyle = mix(o.pack, '#ffffff', 0.25);
  g.beginPath();
  g.roundRect(-0.23, -1.52, 0.46, 0.12, 0.06);
  g.fill();
  if (o.wrap) {
    g.strokeStyle = 'rgba(120,100,70,0.5)';
    g.lineWidth = 0.025;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(-0.25, -1.45 + i * 0.12);
      g.lineTo(0.25, -1.4 + i * 0.12);
      g.stroke();
    }
  }
  // head (from behind)
  g.fillStyle = o.skin;
  g.beginPath();
  g.arc(0, -1.64, 0.15, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = o.wrap ? mix(o.skin, '#000000', 0.08) : mix(o.skin, '#2a1408', 0.7);
  g.beginPath();
  g.arc(0, -1.66, 0.14, Math.PI * 0.85, Math.PI * 2.15);
  g.fill();
  if (o.hat) {
    g.fillStyle = mix(o.hat, '#000000', 0.2);
    g.beginPath();
    g.ellipse(0, -1.72, 0.3, 0.07, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = o.hat;
    g.beginPath();
    g.roundRect(-0.14, -1.88, 0.28, 0.16, 0.06);
    g.fill();
    g.fillStyle = o.band;
    g.fillRect(-0.14, -1.78, 0.28, 0.04);
  } else {
    g.fillStyle = o.band;
    g.fillRect(-0.15, -1.7, 0.3, 0.05);
    const fl = Math.sin(ph * 2) * 0.05;
    g.beginPath();
    g.moveTo(0.1, -1.69);
    g.lineTo(0.34, -1.62 + fl);
    g.lineTo(0.32, -1.55 + fl);
    g.closePath();
    g.fill();
  }
  g.restore();
}

function drawChaser(g: CanvasRenderingContext2D, kind: Chaser, x: number, y: number, u: number, t: number, i: number): void {
  g.save();
  g.translate(x, y);
  g.scale(u, u);
  if (kind === 'spirits') {
    const w = Math.sin(t * 6 + i) * 0.06;
    g.fillStyle = '#1a0a20';
    g.beginPath();
    g.moveTo(-0.4, 0);
    g.quadraticCurveTo(-0.5, -1.1, 0, -1.2);
    g.quadraticCurveTo(0.5, -1.1, 0.4, 0);
    for (let k = 0; k < 4; k++) g.lineTo(0.4 - (k + 0.5) * 0.2, -0.12 + (k % 2) * 0.12 + w);
    g.closePath();
    g.fill();
    g.fillStyle = '#ff4a2a';
    g.fillRect(-0.2, -0.85, 0.1, 0.08);
    g.fillRect(0.1, -0.85, 0.1, 0.08);
  } else if (kind === 'monkeys') {
    const hop = Math.abs(Math.sin(t * 9 + i * 2)) * 0.25;
    g.translate(0, -hop);
    g.fillStyle = '#6b4225';
    g.beginPath();
    g.ellipse(0, -0.45, 0.32, 0.36, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(0, -0.95, 0.24, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e0b48a';
    g.beginPath();
    g.ellipse(0, -0.9, 0.16, 0.13, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(-0.26, -0.98, 0.08, 0, Math.PI * 2);
    g.arc(0.26, -0.98, 0.08, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#111';
    g.fillRect(-0.09, -0.98, 0.05, 0.05);
    g.fillRect(0.04, -0.98, 0.05, 0.05);
    g.fillRect(-0.06, -0.84, 0.12, 0.03);
    const wv = Math.sin(t * 12 + i) * 0.6;
    g.strokeStyle = '#6b4225';
    g.lineWidth = 0.1;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-0.28, -0.6);
    g.lineTo(-0.5, -1.1 + wv * 0.2);
    g.moveTo(0.28, -0.6);
    g.lineTo(0.5, -1.1 - wv * 0.2);
    g.stroke();
    g.fillStyle = '#f2d03a';
    g.beginPath();
    g.ellipse(0.52, -1.18 - wv * 0.2, 0.06, 0.16, 0.5, 0, Math.PI * 2);
    g.fill();
  } else if (kind === 'geese') {
    const flap = Math.sin(t * 14 + i * 1.7);
    g.fillStyle = '#f3f1ea';
    g.beginPath();
    g.ellipse(0, -0.4, 0.3, 0.26, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(-0.3, -0.5);
    g.lineTo(-0.75, -0.5 - flap * 0.35);
    g.lineTo(-0.25, -0.3);
    g.moveTo(0.3, -0.5);
    g.lineTo(0.75, -0.5 - flap * 0.35);
    g.lineTo(0.25, -0.3);
    g.fill();
    g.strokeStyle = '#f3f1ea';
    g.lineWidth = 0.1;
    g.beginPath();
    g.moveTo(0, -0.55);
    g.quadraticCurveTo(0.05, -0.85, 0, -1);
    g.stroke();
    g.beginPath();
    g.arc(0, -1.02, 0.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f08a1a';
    g.beginPath();
    g.moveTo(-0.06, -1);
    g.lineTo(0.06, -1);
    g.lineTo(0, -0.86);
    g.fill();
    g.fillStyle = '#111';
    g.fillRect(-0.06, -1.07, 0.03, 0.03);
    g.fillRect(0.03, -1.07, 0.03, 0.03);
  } else if (i === 1) {
    const r = 1.3;
    const grd = g.createRadialGradient(-0.4, -r - 0.4, 0.2, 0, -r, r);
    grd.addColorStop(0, '#a49482');
    grd.addColorStop(1, '#4e4236');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(0, -r, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#3a3026';
    g.lineWidth = 0.06;
    for (let k = 0; k < 4; k++) {
      const a = t * 5 + k * 1.6;
      g.beginPath();
      g.moveTo(Math.cos(a) * 0.3, -r + Math.sin(a) * 0.12);
      g.lineTo(Math.cos(a) * 1.1, -r + Math.sin(a) * 0.44);
      g.stroke();
    }
  }
  g.restore();
}

// ---------- shop ----------
const skyPreview = (g: CanvasRenderingContext2D, w: number, h: number, wd: World): void => {
  const grd = g.createLinearGradient(0, 0, 0, h * 0.55);
  grd.addColorStop(0, wd.sky[0]);
  grd.addColorStop(0.6, wd.sky[1]);
  grd.addColorStop(1, wd.sky[2]);
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h * 0.55);
  g.fillStyle = wd.floorA;
  g.fillRect(0, h * 0.55, w, h * 0.45);
  g.fillStyle = wd.pathA;
  g.beginPath();
  g.moveTo(w * 0.45, h * 0.55);
  g.lineTo(w * 0.55, h * 0.55);
  g.lineTo(w * 0.95, h);
  g.lineTo(w * 0.05, h);
  g.fill();
};
const worldItem = (wd: World, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `world_${wd.id}`,
  cat: 'world',
  name: wd.name,
  price,
  challenge,
  draw: (g, w, h) => {
    skyPreview(g, w, h, wd);
    g.fillStyle = wd.sun;
    g.beginPath();
    g.arc(w * 0.7, h * 0.32, h * 0.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = wd.stone;
    g.fillRect(w * 0.12, h * 0.28, w * 0.08, h * 0.4);
    g.fillRect(w * 0.8, h * 0.3, w * 0.07, h * 0.36);
    g.fillStyle = wd.stoneHi;
    g.fillRect(w * 0.1, h * 0.26, w * 0.12, h * 0.04);
  },
});
const outfitItem = (o: Outfit, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `fit_${o.id}`,
  cat: 'fit',
  name: o.name,
  price,
  challenge,
  draw: (g, w, h) => {
    skyPreview(g, w, h, WORLDS[0]);
    drawRunner(g, w / 2, h * 0.94, h * 0.44, 'run', 0.9, 0, o);
  },
});
const chaserItem = (c: Chaser, name: string, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `chase_${c}`,
  cat: 'chase',
  name,
  price,
  challenge,
  draw: (g, w, h) => {
    skyPreview(g, w, h, WORLDS[0]);
    for (let i = 0; i < 3; i++) drawChaser(g, c, w * (0.28 + i * 0.22), h * 0.95, h * (c === 'boulder' ? 0.32 : 0.55), 0.3, i);
  },
});

export const templeRunShop: ShopSpec = {
  currency: 'relics',
  categories: [
    { id: 'fit', label: 'Runners' },
    { id: 'world', label: 'Ruins' },
    { id: 'chase', label: 'Chasers' },
  ],
  items: [
    outfitItem(OUTFITS[0], 0),
    outfitItem(OUTFITS[1], 120),
    outfitItem(OUTFITS[2], 160),
    outfitItem(OUTFITS[3], 240),
    outfitItem(OUTFITS[4], 300),
    outfitItem(OUTFITS[5], 0, { text: 'Run 2000m in one go', stat: 'dist', target: 2000 }),
    worldItem(WORLDS[0], 0),
    worldItem(WORLDS[1], 180),
    worldItem(WORLDS[2], 220),
    worldItem(WORLDS[3], 260),
    worldItem(WORLDS[4], 0, { text: 'Collect 40 gems', stat: 'gems', target: 40 }),
    chaserItem('spirits', 'Temple Spirits', 0),
    chaserItem('monkeys', 'Angry Monkeys', 150),
    chaserItem('geese', 'Furious Geese', 200),
    chaserItem('boulder', 'Rolling Boulder', 260),
  ],
  defaults: ['fit_explorer', 'world_dusk', 'chase_spirits'],
  roulette: { price: 110 },
};

// ---------- game ----------
type ObKind = 'log' | 'arch' | 'gap' | 'fire' | 'roots' | 'coin' | 'gem';
interface Ob {
  z: number;
  lane: number; // -1..1, or 9 = full width
  kind: ObKind;
  done: boolean;
}
interface Junction {
  z: number;
  dir: 'left' | 'right';
  turned: boolean;
}

export const templeRunGame: GameModule = {
  shop: templeRunShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const r0 = container.getBoundingClientRect();
    const portrait = r0.height > r0.width * 1.1;
    const stage = portrait
      ? createStage(container, { width: 200, height: 340, pixel: false, flex: 'height', flexMin: 300, flexMax: 460, border: '#0c0610' })
      : createStage(container, { width: 320, height: 200, pixel: false, flex: 'width', flexMin: 260, flexMax: 420, border: '#0c0610' });
    const ctx = stage.ctx;
    void loadFont(`16px ${FT}`);
    const trauma = new Trauma(() => storage.getSettings().reduceMotion, 4);
    const fx = new Particles();

    let world = WORLDS[0];
    let fit = OUTFITS[0];
    let chaserKind: Chaser = 'spirits';
    const applyCosmetics = (): void => {
      world = WORLDS.find((w) => `world_${w.id}` === equippedItem(ID, templeRunShop, 'world').id) ?? WORLDS[0];
      fit = OUTFITS.find((o) => `fit_${o.id}` === equippedItem(ID, templeRunShop, 'fit').id) ?? OUTFITS[0];
      chaserKind = equippedItem(ID, templeRunShop, 'chase').id.slice(6) as Chaser;
    };
    applyCosmetics();

    let z = 0;
    let speed = 12;
    let lane = 0;
    let laneX = 0;
    let jumpH = 0;
    let jumpV = 0;
    let slideT = 0;
    let obs: Ob[] = [];
    let junction: Junction | null = null;
    let nextSpawn = 30;
    let nextJunction = 160;
    let curve = 0;
    let curveTarget = 0;
    let coins = 0;
    let stumbleT = 0;
    let chaser = 1;
    let state: 'ready' | 'run' | 'dead' = 'ready';
    let deadWhy = '';
    let t = 0;
    let runPh = 0;
    let lastStep = 0;
    let wipe = 0;
    let wipeDir = 1;
    let msg = '';
    let msgT = 0;

    const W = (): number => stage.w;
    const H = (): number => stage.h;
    const FOC = (): number => Math.min(W(), H() * 1.15) * 0.62;
    const horizon = (): number => Math.round(H() * (portrait ? 0.36 : 0.3));
    const groundY = (): number => H() * (portrait ? 0.86 : 0.88);
    const camH = (): number => ((groundY() - horizon()) * D_R) / FOC();
    const score = (): number => Math.floor(z) + coins * 10;

    // ---------- projection: d is depth from the camera ----------
    function proj(worldX: number, worldY: number, d: number): { x: number; y: number; s: number } {
      const s = FOC() / Math.max(0.3, d);
      const off = curve * d * d * 40;
      return { x: W() / 2 + (worldX - laneX * LANE_W * 0.45) * s + off, y: horizon() + (camH() - worldY) * s, s };
    }
    const fogK = (d: number): number => Math.min(0.85, Math.max(0, (d - 10) / (DRAW_DIST - 10)) * 0.95);

    const reset = (): void => {
      z = 0;
      speed = 12;
      lane = 0;
      laneX = 0;
      jumpH = 0;
      jumpV = 0;
      slideT = 0;
      obs = [];
      junction = null;
      nextSpawn = 30;
      nextJunction = 150;
      curve = 0;
      curveTarget = 0;
      coins = 0;
      stumbleT = 0;
      chaser = 1;
      state = 'ready';
      wipe = 0;
      msgT = 0;
      fx.clear();
      trauma.reset();
      callbacks.onScore(0);
    };

    const spawnRow = (atZ: number): void => {
      const r = Math.random();
      if (r < 0.18) obs.push({ z: atZ, lane: 9, kind: 'log', done: false });
      else if (r < 0.34) obs.push({ z: atZ, lane: 9, kind: 'arch', done: false });
      else if (r < 0.44 && z > 120) obs.push({ z: atZ, lane: 9, kind: 'gap', done: false });
      else if (r < 0.66) {
        const free = Math.floor(Math.random() * 3) - 1;
        for (const l of [-1, 0, 1]) if (l !== free) obs.push({ z: atZ, lane: l, kind: Math.random() < 0.6 ? 'fire' : 'roots', done: false });
        obs.push({ z: atZ, lane: free, kind: 'coin', done: false });
      } else {
        const l = Math.floor(Math.random() * 3) - 1;
        for (let i = 0; i < 6; i++) obs.push({ z: atZ + i * 1.6, lane: l, kind: i === 5 && Math.random() < 0.25 ? 'gem' : 'coin', done: false });
      }
    };

    const die = (why: string): void => {
      if (state !== 'run') return;
      state = 'dead';
      deadWhy = why;
      trauma.add(0.8);
      audio.play('hurt');
      haptics.heavy();
      shop.maxStat(ID, 'dist', Math.floor(z));
      window.setTimeout(() => {
        audio.play('gameover');
        callbacks.onGameOver({ score: score(), label: `${why} · ${Math.floor(z)}m`, coins: coins + Math.floor(z / 100) });
      }, 1200);
    };

    const stumble = (): void => {
      if (stumbleT > 0) {
        die('CAUGHT FROM BEHIND');
        return;
      }
      stumbleT = 6;
      chaser = 1;
      speed *= 0.7;
      trauma.add(0.4);
      audio.play('woodHit');
      haptics.medium();
      msg = 'STUMBLE!';
      msgT = 1;
    };

    const input = (d: Dir): void => {
      audio.unlock();
      if (state === 'ready') {
        state = 'run';
        audio.play('whistle');
        if (d === 'up' || d === 'down') return;
      }
      if (state !== 'run') return;
      if ((d === 'left' || d === 'right') && junction && !junction.turned && junction.z - z < 16) {
        if (d === junction.dir) {
          junction.turned = true;
          wipe = 1;
          wipeDir = d === 'left' ? -1 : 1;
          curveTarget = 0;
          curve = 0;
          audio.play('swish');
          haptics.light();
          obs = obs.filter((o) => o.z > junction!.z + 6 || o.z < z);
          return;
        }
      }
      if (d === 'left') lane = Math.max(-1, lane - 1);
      else if (d === 'right') lane = Math.min(1, lane + 1);
      else if (d === 'up' && jumpH <= 0.01) {
        jumpV = 6.2;
        slideT = 0;
        audio.play('jump');
      } else if (d === 'down') {
        slideT = 0.75;
        if (jumpH > 0) jumpV = -9;
        audio.play('swish');
      }
    };

    const step = (dt: number): void => {
      t += dt;
      fx.update(dt);
      if (msgT > 0) msgT -= dt;
      wipe = Math.max(0, wipe - dt * 2.5);
      if (state !== 'run') return;
      speed = Math.min(26, speed + dt * (stumbleT > 0 ? 3 : 0.25));
      z += speed * dt;
      runPh += dt * speed * 0.95;
      laneX += (lane - laneX) * Math.min(1, dt * 14);
      const rp = proj(laneX * LANE_W, 0, D_R);
      if (jumpH > 0 || jumpV > 0) {
        jumpV -= 18 * dt;
        jumpH = Math.max(0, jumpH + jumpV * dt);
        if (jumpH === 0) {
          jumpV = 0;
          for (let i = 0; i < 6; i++) fx.add({ x: rp.x + rand(-0.3, 0.3) * rp.s, y: rp.y, vx: rand(-25, 25), vy: rand(-18, -6), life: 0.35, color: world.pathB, size: 1.6 });
        }
      }
      slideT = Math.max(0, slideT - dt);
      // footstep dust
      const stepN = Math.floor(runPh / Math.PI);
      if (stepN !== lastStep && jumpH === 0 && slideT === 0) {
        lastStep = stepN;
        for (let i = 0; i < 2; i++) fx.add({ x: rp.x + rand(-0.2, 0.2) * rp.s, y: rp.y, vx: rand(-14, 14), vy: rand(-14, -4), life: 0.3, color: world.pathB, size: 1.3 });
      }
      if (slideT > 0) fx.add({ x: rp.x + rand(-0.3, 0.3) * rp.s, y: rp.y, vx: rand(-20, 20), vy: rand(-25, -8), life: 0.3, color: world.pathA, size: 1.6 });
      if (stumbleT > 0) {
        stumbleT -= dt;
        if (stumbleT <= 0) chaser = 0;
      }
      chaser = stumbleT > 0 ? Math.min(1, chaser + dt) : Math.max(0, chaser - dt * 0.5);

      if (Math.random() < dt * 0.3) curveTarget = rand(-0.0035, 0.0035);
      curve += (curveTarget - curve) * dt * 0.8;

      while (nextSpawn < z + DRAW_DIST) {
        if (junction && Math.abs(nextSpawn - junction.z) < 14) {
          nextSpawn += 8;
          continue;
        }
        spawnRow(nextSpawn);
        nextSpawn += Math.max(10, 19 - z / 120) + rand(0, 6);
      }
      if (!junction && nextJunction < z + DRAW_DIST) {
        junction = { z: nextJunction, dir: Math.random() < 0.5 ? 'left' : 'right', turned: false };
        nextJunction += rand(140, 220);
      }
      if (junction) {
        if (!junction.turned && junction.z - z < 0.5) die('RAN INTO THE WALL');
        else if (junction.z < z - 5) junction = null;
      }

      for (const o of obs) {
        if (o.done) continue;
        const d = o.z - z;
        if (d > 0.6) continue;
        if (d < -0.8) {
          o.done = true;
          continue;
        }
        const inLane = o.lane === 9 || Math.abs(o.lane - laneX) < 0.5;
        if (!inLane) continue;
        o.done = true;
        switch (o.kind) {
          case 'coin':
          case 'gem':
            coins += o.kind === 'gem' ? 10 : 1;
            if (o.kind === 'gem') shop.addStat(ID, 'gems');
            audio.play('coin');
            fx.burst(rp.x, rp.y - (0.8 + jumpH) * rp.s, 6, o.kind === 'gem' ? ['#6af4f4', '#ffffff'] : ['#f8d838', '#ffffff'], 50, 0.35, 1.6, 0);
            break;
          case 'log':
            if (jumpH < 0.45) die('TRIPPED ON A LOG');
            break;
          case 'gap':
            if (jumpH < 0.3) die('FELL INTO THE CHASM');
            break;
          case 'arch':
            if (slideT <= 0) die('HIT THE STONE ARCH');
            break;
          case 'fire':
            if (jumpH < 0.45) die('BURNED BY THE BRAZIER');
            break;
          case 'roots':
            if (jumpH < 0.3) stumble();
            break;
        }
      }
      obs = obs.filter((o) => o.z > z - 3);
      callbacks.onScore(score());
    };

    const drawRoad = (): void => {
      const h = H();
      const w = W();
      const start = Math.floor(z / SEG) * SEG;
      for (let wz = start + DRAW_DIST; wz >= start - SEG * 2; wz -= SEG) {
        const d0 = wz - z + D_R;
        const d1 = d0 + SEG;
        if (d0 <= 0.6) continue;
        const a = proj(0, 0, d0);
        const b = proj(0, 0, d1);
        const ya = Math.min(h + 2, a.y);
        const yb = b.y;
        if (yb >= ya) continue;
        const fk = fogK(d0);
        const stripe = Math.floor(wz / SEG) % 2 === 0;
        const gapHere = obs.some((o) => o.kind === 'gap' && wz >= o.z - 0.5 && wz < o.z + 1.5);
        const atJunction = junction && !junction.turned && wz > junction.z;
        ctx.fillStyle = mix(stripe ? world.floorA : world.floorB, world.fog, fk);
        ctx.fillRect(0, yb, w, ya - yb + 0.6);
        if (atJunction) continue;
        const quad = (hw: number, col: string): void => {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(a.x - hw * a.s, ya);
          ctx.lineTo(b.x - hw * b.s, yb);
          ctx.lineTo(b.x + hw * b.s, yb);
          ctx.lineTo(a.x + hw * a.s, ya);
          ctx.closePath();
          ctx.fill();
        };
        quad(HALF + 0.25, mix(world.edge, world.fog, fk));
        if (gapHere) {
          quad(HALF, '#07030a');
          ctx.fillStyle = mix(world.pathA, '#ffffff', 0.15);
          ctx.fillRect(b.x - HALF * b.s, yb, HALF * 2 * b.s, Math.max(1, b.s * 0.08));
          continue;
        }
        quad(HALF, mix(stripe ? world.pathA : world.pathB, world.fog, fk));
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = mix(world.edge, world.fog, fk);
        ctx.fillRect(b.x - HALF * b.s, yb, HALF * 2 * b.s, Math.max(0.5, b.s * 0.03));
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = Math.max(0.5, a.s * 0.03);
        ctx.beginPath();
        for (const sx of [-0.55, 0.55]) {
          ctx.moveTo(a.x + sx * LANE_W * a.s, ya);
          ctx.lineTo(b.x + sx * LANE_W * b.s, yb);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    };

    const box = (x0: number, y0: number, x1: number, y1: number, d: number, col: string): void => {
      const p = proj(x0, y1, d);
      const q = proj(x1, y0, d);
      ctx.fillStyle = col;
      ctx.fillRect(p.x, p.y, q.x - p.x, q.y - p.y);
    };

    const drawProp = (kind: Prop, x: number, d: number, fk: number): void => {
      const st = mix(world.stone, world.fog, fk);
      const hi = mix(world.stoneHi, world.fog, fk);
      const lf = mix(world.leaf, world.fog, fk);
      const p = proj(x, 0, d);
      const s = p.s;
      if (kind === 'pillar') {
        box(x - 0.35, 0, x + 0.35, 2.6, d, st);
        box(x - 0.35, 0, x - 0.2, 2.6, d, hi);
        box(x - 0.48, 2.6, x + 0.48, 2.85, d, hi);
        box(x - 0.35, 1.5, x + 0.35, 1.62, d, mix(world.edge, world.fog, fk));
        ctx.fillStyle = lf;
        ctx.beginPath();
        ctx.ellipse(p.x + 0.2 * s, p.y - 2.75 * s, 0.4 * s, 0.18 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'obelisk') {
        ctx.fillStyle = st;
        ctx.beginPath();
        ctx.moveTo(p.x - 0.3 * s, p.y);
        ctx.lineTo(p.x - 0.2 * s, p.y - 3.2 * s);
        ctx.lineTo(p.x, p.y - 3.6 * s);
        ctx.lineTo(p.x + 0.2 * s, p.y - 3.2 * s);
        ctx.lineTo(p.x + 0.3 * s, p.y);
        ctx.fill();
        ctx.fillStyle = hi;
        ctx.fillRect(p.x - 0.25 * s, p.y - 3.1 * s, 0.1 * s, 3.1 * s);
      } else if (kind === 'spire') {
        ctx.fillStyle = st;
        ctx.beginPath();
        ctx.moveTo(p.x - 0.6 * s, p.y);
        ctx.lineTo(p.x - 0.1 * s, p.y - 3.4 * s);
        ctx.lineTo(p.x + 0.5 * s, p.y);
        ctx.fill();
        if (world.ember) {
          ctx.strokeStyle = mix(world.ember, world.fog, fk);
          ctx.lineWidth = Math.max(0.5, s * 0.05);
          ctx.beginPath();
          ctx.moveTo(p.x - 0.2 * s, p.y);
          ctx.lineTo(p.x - 0.05 * s, p.y - 1.4 * s);
          ctx.lineTo(p.x - 0.15 * s, p.y - 2.2 * s);
          ctx.stroke();
        }
      } else {
        box(x - 0.1, 0, x + 0.1, kind === 'palm' ? 3.2 : 2.4, d, mix('#4a2a1a', world.fog, fk));
        ctx.fillStyle = lf;
        if (kind === 'pine') {
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.moveTo(p.x - (0.9 - i * 0.22) * s, p.y - (1 + i * 0.8) * s);
            ctx.lineTo(p.x, p.y - (2.3 + i * 0.8) * s);
            ctx.lineTo(p.x + (0.9 - i * 0.22) * s, p.y - (1 + i * 0.8) * s);
            ctx.fill();
          }
          ctx.fillStyle = mix('#ffffff', world.fog, fk);
          ctx.beginPath();
          ctx.moveTo(p.x - 0.3 * s, p.y - 3.5 * s);
          ctx.lineTo(p.x, p.y - 3.9 * s);
          ctx.lineTo(p.x + 0.3 * s, p.y - 3.5 * s);
          ctx.fill();
        } else if (kind === 'palm') {
          for (let i = 0; i < 5; i++) {
            const a = -Math.PI / 2 + (i - 2) * 0.6;
            ctx.beginPath();
            ctx.ellipse(p.x + Math.cos(a) * 0.6 * s, p.y - 3.2 * s + Math.sin(a) * 0.3 * s + 0.2 * s, 0.7 * s, 0.14 * s, a, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.beginPath();
          ctx.ellipse(p.x, p.y - 2.8 * s, 1 * s, 0.75 * s, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = mix(mix(world.leaf, '#ffffff', 0.18), world.fog, fk);
          ctx.beginPath();
          ctx.ellipse(p.x - 0.3 * s, p.y - 3.1 * s, 0.45 * s, 0.3 * s, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const hintOn = (): boolean => z < 450 && state === 'run';
    const hint = (text: string, x: number, y: number): void => {
      ftext(ctx, text, x, y, { font: FT, size: 11, weight: 700, align: 'center', baseline: 'bottom', color: '#ffd34a', stroke: world.ink, strokeWidth: 3 });
    };

    const drawObstacle = (o: Ob, d: number): void => {
      const fk = fogK(d);
      const lx = o.lane === 9 ? 0 : o.lane * LANE_W;
      const p = proj(lx, 0, d);
      const s = p.s;
      switch (o.kind) {
        case 'log': {
          const y0 = proj(0, LOG_H, d).y;
          const hh = p.y - y0;
          ctx.fillStyle = mix('#6a3a1a', world.fog, fk);
          ctx.beginPath();
          ctx.roundRect(p.x - (HALF + 0.2) * s, y0, (HALF + 0.2) * 2 * s, hh, hh / 2);
          ctx.fill();
          ctx.fillStyle = mix('#9a5a2a', world.fog, fk);
          ctx.fillRect(p.x - (HALF + 0.1) * s, y0 + hh * 0.18, (HALF + 0.1) * 2 * s, hh * 0.16);
          ctx.fillStyle = mix('#d9a86a', world.fog, fk);
          ctx.beginPath();
          ctx.ellipse(p.x + (HALF + 0.2) * s - hh / 2, y0 + hh / 2, hh / 2.4, hh / 2.2, 0, 0, Math.PI * 2);
          ctx.fill();
          if (hintOn() && d < 30) hint('JUMP', p.x, y0 - 3);
          break;
        }
        case 'arch': {
          // posts at the road edge + a heavy lintel at chest height, dark gap underneath
          const st = mix(world.stone, world.fog, fk);
          const hi = mix(world.stoneHi, world.fog, fk);
          box(-HALF - 0.55, 0, -HALF - 0.05, ARCH_HI, d, st);
          box(HALF + 0.05, 0, HALF + 0.55, ARCH_HI, d, st);
          box(-HALF - 0.55, ARCH_LO, HALF + 0.55, ARCH_HI, d, st);
          box(-HALF - 0.55, ARCH_HI - 0.18, HALF + 0.55, ARCH_HI, d, hi);
          box(-HALF - 0.05, ARCH_LO, HALF + 0.05, ARCH_LO + 0.14, d, mix(world.ink, world.fog, fk * 0.7));
          ctx.fillStyle = mix('#ffb03a', world.fog, fk);
          for (let i = -2; i <= 2; i++) {
            const c = proj(i * 0.75, (ARCH_LO + ARCH_HI) / 2 + 0.1, d);
            ctx.beginPath();
            ctx.moveTo(c.x - 0.22 * s, c.y - 0.15 * s);
            ctx.lineTo(c.x + 0.22 * s, c.y - 0.15 * s);
            ctx.lineTo(c.x, c.y + 0.15 * s);
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(p.x - HALF * s, p.y - 0.1 * s, HALF * 2 * s, 0.2 * s);
          ctx.strokeStyle = mix(world.leaf, world.fog, fk);
          ctx.lineWidth = Math.max(0.6, s * 0.05);
          ctx.beginPath();
          for (let i = -3; i <= 3; i += 2) {
            const v = proj(i * 0.5, ARCH_LO, d);
            ctx.moveTo(v.x, v.y);
            ctx.lineTo(v.x + Math.sin(t * 2 + i) * 0.05 * s, v.y + 0.22 * s);
          }
          ctx.stroke();
          if (hintOn() && d < 30) hint('SLIDE', p.x, proj(0, ARCH_HI, d).y - 3);
          break;
        }
        case 'fire': {
          box(lx - 0.32, 0, lx + 0.32, 0.5, d, mix(world.stone, world.fog, fk));
          box(lx - 0.4, 0.42, lx + 0.4, 0.55, d, mix(world.stoneHi, world.fog, fk));
          const f = Math.sin(t * 18 + o.z) * 0.08;
          const q = proj(lx, 0.55, d);
          ctx.fillStyle = '#ff6a1a';
          ctx.beginPath();
          ctx.moveTo(q.x - 0.32 * s, q.y);
          ctx.quadraticCurveTo(q.x - 0.3 * s, q.y - 0.5 * s, q.x + f * s, q.y - (0.9 + f) * s);
          ctx.quadraticCurveTo(q.x + 0.3 * s, q.y - 0.5 * s, q.x + 0.32 * s, q.y);
          ctx.fill();
          ctx.fillStyle = '#ffd34a';
          ctx.beginPath();
          ctx.moveTo(q.x - 0.16 * s, q.y);
          ctx.quadraticCurveTo(q.x - 0.14 * s, q.y - 0.3 * s, q.x - f * s, q.y - 0.55 * s);
          ctx.quadraticCurveTo(q.x + 0.14 * s, q.y - 0.3 * s, q.x + 0.16 * s, q.y);
          ctx.fill();
          break;
        }
        case 'roots':
          ctx.strokeStyle = mix('#5a3a1a', world.fog, fk);
          ctx.lineWidth = Math.max(0.8, s * 0.1);
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let i = -2; i <= 2; i++) {
            const a = proj(lx + i * 0.18, 0, d);
            ctx.moveTo(a.x - 0.1 * s, a.y);
            ctx.quadraticCurveTo(a.x, a.y - (0.25 + (i & 1) * 0.12) * s, a.x + 0.1 * s, a.y);
          }
          ctx.stroke();
          break;
        case 'coin': {
          const q = proj(lx, 0.7, d);
          const w = Math.abs(Math.sin(t * 5 + o.z)) * 0.26 * s + 0.6;
          ctx.fillStyle = '#b8860b';
          ctx.beginPath();
          ctx.ellipse(q.x, q.y, w, 0.26 * s, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f8d838';
          ctx.beginPath();
          ctx.ellipse(q.x, q.y, Math.max(0.4, w - 0.05 * s), 0.21 * s, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'gem': {
          const q = proj(lx, 0.8 + Math.sin(t * 3) * 0.06, d);
          ctx.fillStyle = '#2bb5c9';
          ctx.beginPath();
          ctx.moveTo(q.x, q.y - 0.3 * s);
          ctx.lineTo(q.x + 0.22 * s, q.y - 0.05 * s);
          ctx.lineTo(q.x, q.y + 0.3 * s);
          ctx.lineTo(q.x - 0.22 * s, q.y - 0.05 * s);
          ctx.fill();
          ctx.fillStyle = '#c8ffff';
          ctx.beginPath();
          ctx.moveTo(q.x, q.y - 0.3 * s);
          ctx.lineTo(q.x + 0.22 * s, q.y - 0.05 * s);
          ctx.lineTo(q.x, q.y);
          ctx.fill();
          break;
        }
        default:
          break;
      }
    };

    const drawHero = (): void => {
      const rp = proj(laneX * LANE_W, 0, D_R);
      const u = rp.s;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, (0.45 - Math.min(0.2, jumpH * 0.15)) * u, 0.1 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      const pose: Pose = state === 'dead' ? 'fall' : slideT > 0 ? 'slide' : jumpH > 0.02 ? 'jump' : 'run';
      const lean = (lane - laneX) * 1.2;
      if (state !== 'dead' || Math.floor(t * 10) % 2) drawRunner(ctx, rp.x, rp.y - jumpH * u, u, pose, runPh, lean, fit);
    };

    const drawScene = (): void => {
      const items: { d: number; draw: () => void }[] = [];
      const start = Math.floor(z / 6) * 6;
      for (let wz = start + DRAW_DIST; wz > z - 4; wz -= 6) {
        const d = wz - z + D_R;
        if (d < 1) continue;
        const k = Math.floor(wz / 6);
        const kind = world.props[k % 3 === 0 ? 0 : 1];
        for (const side of [-1, 1]) {
          const x = side * (HALF + 1.3 + ((k * 7 + (side > 0 ? 3 : 0)) % 3) * 0.5);
          items.push({ d, draw: () => drawProp(kind, x, d, fogK(d)) });
        }
      }
      if (junction && !junction.turned) {
        const d = junction.z - z + D_R;
        const jn = junction;
        items.push({
          d,
          draw: () => {
            const fk = fogK(d);
            box(-6, 0, 6, 3.2, d, mix(world.stone, world.fog, fk));
            for (let i = 0; i < 12; i++) box(-6 + i, 0.4 + (i % 2) * 0.8, -5.2 + i, 0.75 + (i % 2) * 0.8, d, mix(world.stoneHi, world.fog, fk));
            box(-6, 3, 6, 3.2, d, mix(world.stoneHi, world.fog, fk));
            const dir = jn.dir === 'left' ? -1 : 1;
            const c = proj(dir * 1.2, 1.8, d);
            const s = c.s;
            ctx.fillStyle = Math.floor(t * 5) % 2 === 0 ? '#ffd34a' : '#c98a1a';
            ctx.beginPath();
            ctx.moveTo(c.x - dir * 0.7 * s, c.y - 0.6 * s);
            ctx.lineTo(c.x + dir * 0.5 * s, c.y);
            ctx.lineTo(c.x - dir * 0.7 * s, c.y + 0.6 * s);
            ctx.lineTo(c.x - dir * 0.4 * s, c.y);
            ctx.closePath();
            ctx.fill();
          },
        });
      }
      for (const o of obs) {
        if (o.done) continue;
        const d = o.z - z + D_R;
        if (d < 0.8 || d > DRAW_DIST + D_R) continue;
        items.push({ d, draw: () => drawObstacle(o, d) });
      }
      // the runner sorts into the scene at its own depth (slightly in front of things at the same depth)
      items.push({ d: D_R - 0.01, draw: drawHero });
      items.sort((a, b) => b.d - a.d);
      for (const it of items) it.draw();
    };

    const render = (dt: number): void => {
      const w = W();
      const h = H();
      const sh = trauma.update(dt);
      ctx.save();
      ctx.translate(sh.x, sh.y);
      const hz = horizon();
      const grd = ctx.createLinearGradient(0, 0, 0, hz);
      grd.addColorStop(0, world.sky[0]);
      grd.addColorStop(0.65, world.sky[1]);
      grd.addColorStop(1, world.sky[2]);
      ctx.fillStyle = grd;
      ctx.fillRect(-6, -6, w + 12, hz + 6);
      const sx = w * 0.5 + curve * 3000;
      ctx.fillStyle = world.sun;
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(sx, hz - 18, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(sx, hz - 18, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mix(world.sky[0], world.fog, 0.45);
      ctx.beginPath();
      ctx.moveTo(-6, hz);
      for (let x = -6; x <= w + 6; x += 12) ctx.lineTo(x, hz - 8 - ((x * 13 + 7 + 200) % 11));
      ctx.lineTo(w + 6, hz);
      ctx.fill();
      const tx = w * 0.72 + curve * 2200;
      ctx.fillStyle = mix(world.sky[0], world.fog, 0.25);
      for (let i = 0; i < 4; i++) ctx.fillRect(tx - 22 + i * 5, hz - 8 - i * 7, 44 - i * 10, 8);
      ctx.fillRect(tx - 3, hz - 36, 6, 5);
      ctx.fillStyle = mix(world.floorB, world.fog, 0.85);
      ctx.fillRect(-6, hz, w + 12, h - hz + 6);
      drawRoad();
      drawScene();
      if (chaser > 0.02 || state === 'dead') {
        const k = state === 'dead' ? 1 : chaser;
        const rp = proj(laneX * LANE_W, 0, D_R);
        const u = rp.s * 0.9;
        const by = h + u * 1.4 - k * u * 1.2;
        for (let i = 0; i < 3; i++) drawChaser(ctx, chaserKind, w / 2 + (i - 1) * u * 1.3 + Math.sin(t * 5 + i) * 3, by + (i === 1 ? 0 : u * 0.2), u, t, i);
      }
      fx.draw(ctx);
      ctx.restore();

      if (wipe > 0) {
        const k = 1 - wipe;
        ctx.fillStyle = world.ink;
        for (let y = 0; y < h; y += 10) {
          const x = wipeDir > 0 ? w * (1 - k) - ((y / 10) % 2) * 24 : w * k - w + ((y / 10) % 2) * 24;
          ctx.fillRect(x, y, w, 6);
        }
      }

      const txt = (s: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'center'): void =>
        ftext(ctx, s, x, y, { font: FT, size, weight: 700, align, color: col, stroke: world.ink, strokeWidth: 3.5 });
      txt(`${Math.floor(z)} m`, w / 2, 8, 18, '#fff1cc');
      ctx.fillStyle = '#b8860b';
      ctx.beginPath();
      ctx.arc(w - 36, 16, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8d838';
      ctx.beginPath();
      ctx.arc(w - 36, 16, 4.3, 0, Math.PI * 2);
      ctx.fill();
      txt(String(coins), w - 8, 9, 13, '#f8d838', 'right');
      if (stumbleT > 0) txt('CAREFUL!', 8, 9, 12, '#ff6a4a', 'left');
      if (junction && !junction.turned && junction.z - z < 24 && state === 'run') txt(`SWIPE ${junction.dir.toUpperCase()}!`, w / 2, hz + 8, 15, '#ffd34a');
      if (msgT > 0) txt(msg, w / 2, hz + 28, 13, '#ffffff');
      if (state === 'ready') {
        const y = hz + 14;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.beginPath();
        ctx.roundRect(w / 2 - 92, y - 6, 184, 96, 8);
        ctx.fill();
        txt('RUIN RUSH', w / 2, y, 22, '#ffd34a');
        txt('SWIPE TO START', w / 2, y + 28, 11, '#ffffff');
        txt('UP — JUMP LOGS & FIRE', w / 2, y + 46, 10, '#ffe9b8');
        txt('DOWN — SLIDE UNDER ARCHES', w / 2, y + 60, 10, '#ffe9b8');
        txt('LEFT / RIGHT — LANES & TURNS', w / 2, y + 74, 10, '#ffe9b8');
      }
      if (state === 'dead') txt(deadWhy, w / 2, hz + 30, 14, '#ff6a4a');
    };

    const unbindS = bindSwipe(container, input, () => input('up'), 18);
    const unbindK = bindKeys((code) => {
      const d = keyToDir(code);
      if (d) input(d);
      else if (code === 'Space') input('up');
    });

    const loop = createFixedStepLoop(1 / 120, step, render);
    reset();
    return {
      start: () => {
        reset();
        loop.start();
      },
      pause: () => loop.pause(),
      resume: () => loop.resume(),
      restart: () => {
        reset();
        loop.resume();
      },
      destroy: () => {
        loop.stop();
        unbindS();
        unbindK();
        stage.destroy();
      },
      sendDirection: input,
      applyCosmetics,
    };
  },
};
