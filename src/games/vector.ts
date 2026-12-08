// FREERUN — rooftop parkour as a flat dusk poster: crisp vector silhouettes, Bebas Neue type.
// Readability rule: SCENERY is drawn set-back in a muted tone and never overlaps a hazard;
// HAZARDS are high-contrast, striped and carry a floating badge that says what to do (jump / slide / smash).
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { FONTS, loadFont } from '../engine/fonts';
import { haptics } from '../engine/haptics';
import { bindKeys, bindPointer, clamp, createStage, ftext, Particles, rand, seeded, Trauma } from '../engine/retro';
import { equippedItem } from '../engine/shop';
import { storage } from '../engine/storage';
import type { GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const ID = 'vector';
const F = FONTS.freerun;
const H = 180;

// ---------- Cosmetics ----------
interface Sky {
  grad: string[];
  sun: string;
  slat: string;
  far: string;
  farWin: string;
  mid: string;
  midWin: string;
  roof: string; // the roofs you run on
  face: string; // facade windows
  lip: string; // lit roof edge
  prop: string; // set-back scenery tone
  text: string;
  moon?: boolean;
}
const SKIES: Record<string, Sky> = {
  dusk: { grad: ['#ffd27a', '#f79a5a', '#e0584a', '#8e2f55', '#3a1840'], sun: '#fff1b8', slat: '#e0584a', far: '#6a2a50', farWin: '#9a4566', mid: '#3a1438', midWin: '#ff8a5c', roof: '#0c0610', face: '#2a1222', lip: '#ff8a5c', prop: '#4a1e44', text: '#fff1b8' },
  midnight: { grad: ['#2a3a7a', '#1a2456', '#10163a', '#0a0c22', '#05060f'], sun: '#e8f0ff', slat: '#1a2456', far: '#1c2650', farWin: '#3c5aa0', mid: '#121a3a', midWin: '#ffd86a', roof: '#04050c', face: '#1a2040', lip: '#6ab0ff', prop: '#1e2a52', text: '#e8f0ff', moon: true },
  dawn: { grad: ['#bfe6ff', '#ffd6e0', '#ffb8a8', '#f08a8a', '#b45a78'], sun: '#ffffff', slat: '#ffb8a8', far: '#d8909a', farWin: '#f2b6b6', mid: '#a05a78', midWin: '#ffe2c0', roof: '#2a1424', face: '#4a2638', lip: '#ffffff', prop: '#c07890', text: '#2a1424' },
  smog: { grad: ['#e8e08a', '#c8c86a', '#98a050', '#5a6a3a', '#2a3020'], sun: '#fffbe0', slat: '#98a050', far: '#6a7044', farWin: '#9aa060', mid: '#3a4228', midWin: '#e8ff6a', roof: '#0e100a', face: '#262c1a', lip: '#e8ff6a', prop: '#4a5432', text: '#fffbe0' },
  synth: { grad: ['#ff6ad5', '#c774e8', '#8a5cf0', '#3a2a8a', '#120a30'], sun: '#ffe86a', slat: '#c774e8', far: '#4a2a8a', farWin: '#ff6ad5', mid: '#2a1660', midWin: '#6af0ff', roof: '#08041a', face: '#2a1450', lip: '#6af0ff', prop: '#3a2478', text: '#fff0ff' },
};
interface Outfit {
  body: string;
  scarf: string;
  shoe: string;
}
const OUTFITS: Record<string, Outfit> = {
  shadow: { body: '#0a0508', scarf: '#5ef2ff', shoe: '#5ef2ff' },
  crimson: { body: '#3a0612', scarf: '#ff3b3b', shoe: '#ffffff' },
  ghost: { body: '#f2ecff', scarf: '#8a5cff', shoe: '#8a5cff' },
  gold: { body: '#1c1406', scarf: '#ffc83a', shoe: '#ffc83a' },
  volt: { body: '#0a0a0a', scarf: '#39ff14', shoe: '#39ff14' },
};
const TRAILS: Record<string, string[]> = {
  wind: [],
  sparks: ['#ffd23a', '#ff7a2a', '#fff1b8'],
  prism: ['#ff3b3b', '#ffc83a', '#39ff14', '#5ef2ff', '#8a5cff'],
  smoke: ['#8a8a8a', '#b8b8b8', '#5a5a5a'],
};

// ---------- Physics (unchanged tuning) ----------
const JUMP_V = -250;
const GRAVITY = 600;
const FAST_FALL = 1500;
const STAND_H = 22;
const SLIDE_H = 10;
const SLIDE_TIME = 0.55;
const COYOTE = 0.1;
const JUMP_BUFFER = 0.14;

// Hazard colours are fixed across every skin so the language never changes
const HAZ = { yellow: '#ffd21a', black: '#111111', red: '#ff2e3a', white: '#ffffff', glass: '#9ff6ff' };

interface Prop {
  x: number; // offset in roof
  kind: 'tank' | 'antenna' | 'vent' | 'ac';
}
interface Roof {
  x: number;
  w: number;
  y: number;
  seed: number;
  props: Prop[];
}
type ObKind = 'hurdle' | 'pipe' | 'glass';
interface Obstacle {
  kind: ObKind;
  x: number;
  y: number;
  w: number;
  hit: boolean;
  passed: boolean;
  fall: number;
}

function bakeSkyline(width: number, base: number, color: string, win: string, seed: number, minH: number, maxH: number, k: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width * k;
  c.height = H * k;
  const g = c.getContext('2d')!;
  g.scale(k, k);
  const r = seeded(seed);
  let x = 0;
  while (x < width) {
    const bw = 14 + Math.floor(r() * 26);
    const bh = minH + Math.floor(r() * (maxH - minH));
    g.fillStyle = color;
    g.fillRect(x, base - bh, bw, H - (base - bh));
    if (r() < 0.35) g.fillRect(x + bw / 2, base - bh - 10 - r() * 10, 1, 20);
    if (r() < 0.3) g.fillRect(x + 3, base - bh - 4, bw - 6, 4);
    g.fillStyle = win;
    for (let wy = base - bh + 4; wy < base - 4; wy += 5) {
      for (let wx = x + 2; wx < x + bw - 2; wx += 4) if (r() < 0.14) g.fillRect(wx, wy, 1.4, 2);
    }
    x += bw + Math.floor(r() * 3);
  }
  return c;
}

// ---------- Shared drawing (also used by shop previews) ----------
function drawFigure(g: CanvasRenderingContext2D, x: number, y: number, o: Outfit, ph: number, mode: 'run' | 'air' | 'slide' | 'stumble', t: number, hunter = false): void {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = o.body;
  g.fillStyle = o.body;
  const line = (x0: number, y0: number, x1: number, y1: number, w: number): void => {
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  };
  const limb = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, w: number): void => {
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  };
  const head = (hx: number, hy: number): void => {
    g.beginPath();
    g.arc(hx, hy, 3.3, 0, Math.PI * 2);
    g.fill();
  };
  const scarf = (sx: number, sy: number): void => {
    if (hunter) return;
    const wave = Math.sin(t * 22);
    g.strokeStyle = o.scarf;
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(sx, sy);
    g.quadraticCurveTo(sx - 6, sy - 1 + wave * 1.5, sx - 12, sy + wave * 2.5);
    g.stroke();
    g.beginPath();
    g.moveTo(sx, sy + 1);
    g.quadraticCurveTo(sx - 5, sy + 2 - wave, sx - 9, sy + 3 + wave * 1.5);
    g.stroke();
    g.strokeStyle = o.body;
  };
  if (mode === 'slide') {
    limb(x + 9, y - 1.5, x + 2, y - 2, x - 5, y - 4, 2.6); // legs forward
    line(x - 5, y - 4, x - 2, y - 10, 4); // torso leaning back
    head(x - 2.5, y - 13.5);
    line(x - 3, y - 8, x - 9, y - 2, 2); // hand trailing on roof
    g.fillStyle = o.shoe;
    g.fillRect(x + 8, y - 3, 3, 2.5);
    scarf(x - 3, y - 11);
    g.restore();
    return;
  }
  const lean = mode === 'stumble' ? 5 : 3;
  const hipX = x;
  const hipY = y - 11;
  const nX = x + lean;
  const nY = y - 19.5;
  const s = Math.sin(ph);
  const k = Math.cos(ph);
  let f1: [number, number];
  let f2: [number, number];
  if (mode === 'air') {
    limb(hipX, hipY, hipX + 6, hipY + 2, hipX + 4, hipY + 9, 2.6);
    limb(hipX, hipY, hipX - 4, hipY + 5, hipX - 8, hipY + 8, 2.6);
    f1 = [hipX + 4, hipY + 9];
    f2 = [hipX - 8, hipY + 8];
  } else {
    const f1x = hipX + s * 6.5;
    const f2x = hipX - s * 6.5;
    const k1y = hipY + 5 - Math.max(0, k) * 2.5;
    const k2y = hipY + 5 - Math.max(0, -k) * 2.5;
    f1 = [f1x, y - Math.max(0, k) * 3.5];
    f2 = [f2x, y - Math.max(0, -k) * 3.5];
    limb(hipX, hipY, (hipX + f1x) / 2 + 2.5, k1y, f1[0], f1[1], 2.6);
    limb(hipX, hipY, (hipX + f2x) / 2 + 2.5, k2y, f2[0], f2[1], 2.6);
  }
  g.fillStyle = o.shoe;
  g.fillRect(f1[0] - 1, f1[1] - 1.6, 3.4, 2);
  g.fillRect(f2[0] - 1, f2[1] - 1.6, 3.4, 2);
  g.fillStyle = o.body;
  line(hipX, hipY, nX, nY, 4.2);
  const a = mode === 'air' ? 1 : s;
  limb(nX, nY + 1, nX - a * 4, nY + 4, nX - a * 6, nY + 8, 2.2);
  limb(nX, nY + 1, nX + a * 4 + 1, nY + 4, nX + a * 6 + 2, nY + 6, 2.2);
  head(nX + 1.5, nY - 3.5);
  if (hunter) {
    g.fillStyle = HAZ.red;
    g.fillRect(nX + 2, nY - 5, 3, 1.5);
    g.strokeStyle = o.body;
    line(nX + a * 6 + 2, nY + 6, nX + a * 6 + 8, nY - 1, 1.6);
    g.fillStyle = HAZ.red;
    g.beginPath();
    g.arc(nX + a * 6 + 8, nY - 1, 1.4, 0, Math.PI * 2);
    g.fill();
  } else scarf(nX - 0.5, nY);
  g.restore();
}

function drawHurdle(g: CanvasRenderingContext2D, x: number, y: number, fallen: number): void {
  if (fallen > 0) {
    g.save();
    g.translate(x + 4, y);
    g.rotate((Math.PI / 2) * Math.min(1, fallen));
    g.translate(-4, 0);
    drawHurdle(g, 0, 0, 0);
    g.restore();
    return;
  }
  // A-frame barricade: striped board on two black legs
  g.fillStyle = HAZ.black;
  g.fillRect(x, y - 12, 1.6, 12);
  g.fillRect(x + 6.4, y - 12, 1.6, 12);
  g.fillRect(x - 1, y - 13, 10, 6);
  g.save();
  g.beginPath();
  g.rect(x - 0.2, y - 12.2, 8.4, 4.4);
  g.clip();
  g.fillStyle = HAZ.yellow;
  g.fillRect(x - 1, y - 13, 10, 6);
  g.fillStyle = HAZ.black;
  for (let i = -6; i < 10; i += 3.4) {
    g.beginPath();
    g.moveTo(x + i, y - 7.6);
    g.lineTo(x + i + 1.7, y - 7.6);
    g.lineTo(x + i + 5.7, y - 12.4);
    g.lineTo(x + i + 4, y - 12.4);
    g.fill();
  }
  g.restore();
}

function drawPipe(g: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  // Low beam you must slide under: red/white hazard bar on thin posts, warning lamps blink
  g.fillStyle = '#2a2a2a';
  g.fillRect(x + 1.5, y - 13, 1.4, 13);
  g.fillRect(x + 23, y - 13, 1.4, 13);
  g.fillStyle = HAZ.black;
  g.fillRect(x - 1, y - 35, 28, 23);
  g.save();
  g.beginPath();
  g.rect(x, y - 34, 26, 21);
  g.clip();
  g.fillStyle = HAZ.red;
  g.fillRect(x, y - 34, 26, 21);
  g.fillStyle = HAZ.white;
  for (let i = -24; i < 30; i += 8) {
    g.beginPath();
    g.moveTo(x + i, y - 13);
    g.lineTo(x + i + 4, y - 13);
    g.lineTo(x + i + 25, y - 34);
    g.lineTo(x + i + 21, y - 34);
    g.fill();
  }
  g.restore();
  const on = Math.floor(t * 3) % 2 === 0;
  g.fillStyle = on ? HAZ.yellow : '#6a5a10';
  g.beginPath();
  g.arc(x + 4, y - 37, 1.8, 0, Math.PI * 2);
  g.arc(x + 22, y - 37, 1.8, 0, Math.PI * 2);
  g.fill();
}

function drawGlass(g: CanvasRenderingContext2D, x: number, y: number): void {
  g.fillStyle = 'rgba(159,246,255,0.55)';
  g.fillRect(x - 1, y - 40, 5, 40);
  g.strokeStyle = HAZ.glass;
  g.lineWidth = 1;
  g.strokeRect(x - 1, y - 40, 5, 40);
  g.fillStyle = '#ffffff';
  g.fillRect(x + 0.4, y - 36, 1, 12);
  g.fillRect(x + 0.4, y - 20, 1, 4);
}

function drawProp(g: CanvasRenderingContext2D, x: number, y: number, kind: Prop['kind'], col: string, t: number, i: number): void {
  g.fillStyle = col;
  if (kind === 'tank') {
    g.fillRect(x + 1, y - 7, 1, 7);
    g.fillRect(x + 8, y - 7, 1, 7);
    g.fillRect(x, y - 15, 10, 8);
    g.beginPath();
    g.moveTo(x - 1, y - 15);
    g.lineTo(x + 5, y - 19);
    g.lineTo(x + 11, y - 15);
    g.fill();
  } else if (kind === 'antenna') {
    g.fillRect(x, y - 22, 1, 22);
    g.fillRect(x - 3, y - 18, 7, 1);
    if (Math.floor(t * 1.5 + i) % 2 === 0) {
      g.fillStyle = '#ff5a6a';
      g.fillRect(x - 0.5, y - 23.5, 2, 2);
    }
  } else if (kind === 'vent') {
    g.fillRect(x, y - 5, 4, 5);
    g.fillRect(x - 1, y - 6, 6, 1.4);
  } else {
    g.fillRect(x, y - 6, 12, 6);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath();
    g.arc(x + 6, y - 3, 2, 0, Math.PI * 2);
    g.fill();
  }
}

// Floating instruction badge above each hazard
function drawBadge(g: CanvasRenderingContext2D, x: number, y: number, kind: ObKind, t: number, alpha: number): void {
  const bob = Math.sin(t * 6) * 1.2;
  const cy = y + bob;
  g.save();
  g.globalAlpha = alpha;
  const fill = kind === 'hurdle' ? HAZ.yellow : kind === 'pipe' ? HAZ.red : HAZ.glass;
  g.fillStyle = HAZ.black;
  g.beginPath();
  g.arc(x, cy, 6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = fill;
  g.beginPath();
  g.arc(x, cy, 5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = kind === 'pipe' ? HAZ.white : HAZ.black;
  g.beginPath();
  if (kind === 'hurdle') {
    g.moveTo(x, cy - 3.4);
    g.lineTo(x + 3, cy + 0.4);
    g.lineTo(x + 1, cy + 0.4);
    g.lineTo(x + 1, cy + 3);
    g.lineTo(x - 1, cy + 3);
    g.lineTo(x - 1, cy + 0.4);
    g.lineTo(x - 3, cy + 0.4);
  } else if (kind === 'pipe') {
    g.moveTo(x, cy + 3.4);
    g.lineTo(x + 3, cy - 0.4);
    g.lineTo(x + 1, cy - 0.4);
    g.lineTo(x + 1, cy - 3);
    g.lineTo(x - 1, cy - 3);
    g.lineTo(x - 1, cy - 0.4);
    g.lineTo(x - 3, cy - 0.4);
  } else {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 1.4 : 3.4;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      g.lineTo(x + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  }
  g.closePath();
  g.fill();
  g.restore();
}

// ---------- Shop ----------
const skyPreview = (sk: Sky, g: CanvasRenderingContext2D, w: number, h: number): void => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  sk.grad.forEach((c, i) => gr.addColorStop(i / (sk.grad.length - 1), c));
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  g.fillStyle = sk.sun;
  g.beginPath();
  g.arc(w * 0.7, h * 0.42, h * 0.2, 0, Math.PI * 2);
  g.fill();
  const r = seeded(4);
  for (let x = 0; x < w; x += 10) {
    const bh = 10 + r() * 22;
    g.fillStyle = sk.mid;
    g.fillRect(x, h * 0.78 - bh, 9, bh + 40);
  }
  g.fillStyle = sk.roof;
  g.fillRect(0, h * 0.8, w, h);
  g.fillStyle = sk.lip;
  g.fillRect(0, h * 0.8, w, 1.5);
};
const outfitItem = (id: string, name: string, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `fit_${id}`,
  cat: 'fit',
  name,
  price,
  challenge,
  draw: (g, w, h) => {
    skyPreview(SKIES.dusk, g, w, h);
    g.save();
    g.translate(w / 2, h * 0.8);
    g.scale(2.4, 2.4);
    drawFigure(g, 0, 0, OUTFITS[id], 0.9, 'run', 0.3);
    g.restore();
  },
});
const skyItem = (id: string, name: string, price: number): ShopItem => ({
  id: `sky_${id}`,
  cat: 'sky',
  name,
  price,
  draw: (g, w, h) => skyPreview(SKIES[id], g, w, h),
});
const trailItem = (id: string, name: string, price: number, desc: string): ShopItem => ({
  id: `trail_${id}`,
  cat: 'trail',
  name,
  price,
  desc,
  draw: (g, w, h) => {
    g.fillStyle = '#1b1220';
    g.fillRect(0, 0, w, h);
    const cols = TRAILS[id].length ? TRAILS[id] : ['#5ef2ff'];
    const r = seeded(9);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = cols[i % cols.length];
      const x = w * 0.15 + r() * w * 0.55;
      g.globalAlpha = 0.3 + (x / w) * 0.8;
      g.fillRect(x, h * 0.5 + (r() - 0.5) * 18, 3, 3);
    }
    g.globalAlpha = 1;
    g.save();
    g.translate(w * 0.8, h * 0.82);
    g.scale(2, 2);
    drawFigure(g, 0, 0, OUTFITS.shadow, 0.9, 'run', 0.3);
    g.restore();
  },
});

export const vectorShop: ShopSpec = {
  currency: 'tags',
  categories: [
    { id: 'fit', label: 'Runners' },
    { id: 'sky', label: 'Skylines' },
    { id: 'trail', label: 'Trails' },
  ],
  items: [
    outfitItem('shadow', 'Shadow', 0),
    outfitItem('crimson', 'Crimson', 150),
    outfitItem('ghost', 'Ghost', 220),
    outfitItem('volt', 'Volt', 0, { text: 'Score 3000 in one run', stat: 'best', target: 3000 }),
    outfitItem('gold', 'Gold Rush', 600),
    skyItem('dusk', 'Dusk', 0),
    skyItem('midnight', 'Midnight', 200),
    skyItem('dawn', 'Dawn', 200),
    skyItem('smog', 'Smog City', 260),
    skyItem('synth', 'Synthwave', 360),
    trailItem('wind', 'Scarf Wind', 0, 'Scarf-coloured streaks'),
    trailItem('sparks', 'Sparks', 180, 'Hot orange sparks'),
    trailItem('smoke', 'Smoke', 140, 'Grey exhaust puffs'),
    trailItem('prism', 'Prism', 0, ''),
  ],
  defaults: ['fit_shadow', 'sky_dusk', 'trail_wind'],
  roulette: { price: 120 },
};
// Prism trail is a challenge reward
vectorShop.items[vectorShop.items.length - 1].challenge = { text: 'Smash 25 glass panes (total)', stat: 'glass', target: 25 };
vectorShop.items[vectorShop.items.length - 1].desc = undefined;

export const vectorGame: GameModule = {
  shop: vectorShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    // Portrait phones get a zoomed, tall stage (world anchored to the bottom); landscape gets the wide strip.
    const r0 = container.getBoundingClientRect();
    const portrait = r0.height > r0.width * 1.1;
    const stage = portrait
      ? createStage(container, { width: 236, height: 400, pixel: false, flex: 'height', flexMin: 300, flexMax: 560, border: '#0c0610' })
      : createStage(container, { width: 320, height: H, pixel: false, flex: 'width', flexMin: 260, flexMax: 400, border: '#0c0610' });
    const ctx = stage.ctx;
    void loadFont(`20px ${F}`);
    const reduce = () => storage.getSettings().reduceMotion;
    const trauma = new Trauma(reduce, 5);
    const fx = new Particles();

    let sky = SKIES.dusk;
    let fit = OUTFITS.shadow;
    let trail: string[] = [];
    let far: HTMLCanvasElement;
    let mid: HTMLCanvasElement;
    const applyCosmetics = (): void => {
      sky = SKIES[equippedItem(ID, vectorShop, 'sky').id.slice(4)] ?? SKIES.dusk;
      fit = OUTFITS[equippedItem(ID, vectorShop, 'fit').id.slice(4)] ?? OUTFITS.shadow;
      trail = TRAILS[equippedItem(ID, vectorShop, 'trail').id.slice(6)] ?? [];
      far = bakeSkyline(512, 128, sky.far, sky.farWin, 7, 30, 70, 3);
      mid = bakeSkyline(512, 148, sky.mid, sky.midWin, 23, 20, 58, 3);
    };
    applyCosmetics();

    let state: 'ready' | 'run' | 'dead' = 'ready';
    let roofs: Roof[] = [];
    let obs: Obstacle[] = [];
    let px = 0;
    let py = 140;
    let vy = 0;
    let grounded = true;
    let coyote = 0;
    let jumpBuf = 0;
    let slideT = 0;
    let stumbleT = 0;
    let speed = 120;
    let gap = 70;
    let bonus = 0;
    let glassRun = 0;
    let phase = 0;
    let time = 0;
    let calloutText = '';
    let calloutT = 0;
    let calloutCol = '#fff';
    let flash = 0;
    let deathReason = '';

    const screenX = (): number => Math.round(stage.w * (portrait ? 0.3 : 0.26));
    const yOff = (): number => Math.round(Math.max(0, stage.h - H) * 0.55);
    const score = (): number => Math.floor(px / 8) + bonus;

    const callout = (t: string, c: string): void => {
      calloutText = t;
      calloutCol = c;
      calloutT = 0.9;
    };

    const addRoof = (): void => {
      const last = roofs[roofs.length - 1];
      const sp = clamp(speed, 120, 215);
      const higher = Math.random() < 0.4;
      const dy = higher ? -rand(6, 20) : rand(0, 30);
      const y = clamp(last.y + dy, 104, 158);
      const realDy = y - last.y;
      const gapFactor = realDy < -8 ? rand(0.16, 0.3) : rand(0.2, 0.42);
      const g = Math.round(sp * gapFactor) + 8;
      const w = Math.round(rand(140, 300));
      const roof: Roof = { x: last.x + last.w + g, w, y, seed: Math.floor(Math.random() * 1e6), props: [] };
      roofs.push(roof);
      const mine: number[] = [];
      let ox = roof.x + 60;
      while (ox < roof.x + roof.w - 50) {
        if (Math.random() < 0.55) {
          const r = Math.random();
          const kind: ObKind = r < 0.45 ? 'hurdle' : r < 0.8 ? 'pipe' : 'glass';
          const ow = kind === 'hurdle' ? 8 : kind === 'pipe' ? 26 : 4;
          obs.push({ kind, x: ox, y: roof.y, w: ow, hit: false, passed: false, fall: 0 });
          mine.push(ox - roof.x, ox - roof.x + ow);
          ox += Math.max(110, sp * 0.85);
        } else ox += 60;
      }
      // Scenery: kept 26px clear of every hazard so the two never read as one
      const rs = seeded(roof.seed);
      const kinds: Prop['kind'][] = ['tank', 'antenna', 'vent', 'ac'];
      for (let i = 0; i < 4; i++) {
        const x = 12 + Math.floor(rs() * (roof.w - 30));
        let clear = true;
        for (let j = 0; j < mine.length; j += 2) if (x + 12 > mine[j] - 26 && x < mine[j + 1] + 26) clear = false;
        for (const p of roof.props) if (Math.abs(p.x - x) < 16) clear = false;
        if (clear) roof.props.push({ x, kind: kinds[Math.floor(rs() * kinds.length)] });
      }
    };

    const reset = (): void => {
      roofs = [{ x: -200, w: 620, y: 140, seed: 1, props: [{ x: 60, kind: 'tank' }, { x: 150, kind: 'antenna' }, { x: 470, kind: 'ac' }] }];
      obs = [];
      px = 0;
      py = 140;
      vy = 0;
      grounded = true;
      coyote = 0;
      jumpBuf = 0;
      slideT = 0;
      stumbleT = 0;
      speed = 120;
      gap = 70;
      bonus = 0;
      glassRun = 0;
      phase = 0;
      calloutT = 0;
      flash = 0;
      fx.clear();
      trauma.reset();
      while (roofs[roofs.length - 1].x < 900) addRoof();
      state = 'ready';
      callbacks.onScore(0);
    };

    const roofAt = (x: number): Roof | null => {
      for (const r of roofs) if (x >= r.x - 2 && x <= r.x + r.w + 2) return r;
      return null;
    };

    const die = (reason: string): void => {
      if (state !== 'run') return;
      state = 'dead';
      deathReason = reason;
      flash = 0.12;
      trauma.add(0.7);
      audio.play('hurt');
      audio.play('gameover');
      haptics.heavy();
      const s = score();
      storage.maxStat(`${ID}:best`, s);
      if (glassRun) storage.addStat(`${ID}:glass`, glassRun);
      window.setTimeout(() => {
        callbacks.onGameOver({ score: s, label: reason, coins: Math.floor(s / 60) });
      }, 900);
    };

    const pressJump = (): void => {
      audio.unlock();
      if (state === 'ready') state = 'run';
      if (state !== 'run') return;
      jumpBuf = JUMP_BUFFER;
    };
    const pressSlide = (): void => {
      audio.unlock();
      if (state === 'ready') state = 'run';
      if (state !== 'run') return;
      if (!grounded) vy = Math.max(vy, 160);
      if (slideT <= 0) {
        audio.play('swish');
        haptics.light();
      }
      slideT = SLIDE_TIME;
      jumpBuf = 0;
    };

    const step = (dt: number): void => {
      time += dt;
      fx.update(dt);
      if (calloutT > 0) calloutT -= dt;
      if (flash > 0) flash -= dt;
      if (state === 'dead') {
        vy += GRAVITY * dt;
        py += vy * dt;
        return;
      }
      if (state !== 'run') {
        phase += dt * 2;
        return;
      }
      const target = Math.min(215, 120 + px * 0.012);
      speed += ((stumbleT > 0 ? target * 0.55 : target) - speed) * Math.min(1, dt * 4);
      stumbleT = Math.max(0, stumbleT - dt);
      gap = Math.min(80, gap + dt * 3.5);
      if (gap <= 6) {
        die('CAUGHT BY THE HUNTER');
        return;
      }
      const prevX = px;
      px += speed * dt;
      phase += dt * (speed / 14);
      slideT = Math.max(0, slideT - dt);
      jumpBuf = Math.max(0, jumpBuf - dt);
      coyote = grounded ? COYOTE : Math.max(0, coyote - dt);
      if (jumpBuf > 0 && coyote > 0) {
        vy = JUMP_V;
        grounded = false;
        coyote = 0;
        jumpBuf = 0;
        slideT = 0;
        audio.play('jump');
        haptics.light();
      }
      const g = slideT > 0 && !grounded ? FAST_FALL : GRAVITY;
      const prevY = py;
      if (!grounded) {
        vy += g * dt;
        py += vy * dt;
      }
      const roof = roofAt(px);
      if (grounded) {
        if (!roof) {
          grounded = false;
          vy = 0;
        } else if (roof.y < py - 0.5) {
          if (py - roof.y <= 6) py = roof.y;
          else {
            px = roof.x - 3;
            grounded = false;
            vy = 20;
          }
        } else py = roof.y;
      } else if (roof && vy >= 0) {
        if (prevY <= roof.y + 1 && py >= roof.y) {
          if (vy > 260) {
            trauma.add(0.25);
            fx.burst(screenX(), roof.y, 6, [sky.lip], 40, 0.3, 1.2, 100);
          }
          py = roof.y;
          vy = 0;
          grounded = true;
          audio.play('hop');
        } else if (py > roof.y + 4 && prevX < roof.x && px >= roof.x - 2) px = roof.x - 3;
      }
      const ahead = roofAt(px + 3);
      if (!grounded && ahead && py > ahead.y + 3 && px + 3 >= ahead.x && prevX + 3 < ahead.x + 1) px = ahead.x - 3;
      if (py > H + 40) {
        die('FELL BETWEEN ROOFS');
        return;
      }
      const hgt = slideT > 0 && grounded ? SLIDE_H : STAND_H;
      const pl = px - 3;
      const pr = px + 3;
      const pt = py - hgt;
      for (const o of obs) {
        if (o.fall > 0) o.fall = Math.min(1, o.fall + dt * 4);
        let ox0 = o.x;
        let ox1 = o.x + o.w;
        let oy0: number;
        let oy1: number;
        if (o.kind === 'hurdle') {
          oy0 = o.y - 12;
          oy1 = o.y;
        } else if (o.kind === 'pipe') {
          oy0 = o.y - 34;
          oy1 = o.y - 13;
        } else {
          oy0 = o.y - 40;
          oy1 = o.y;
          ox0 -= 1;
          ox1 += 1;
        }
        const overlap = pr > ox0 && pl < ox1 && py > oy0 && pt < oy1;
        if (overlap && !o.hit) {
          o.hit = true;
          if (o.kind === 'glass') {
            bonus += 75;
            glassRun++;
            fx.burst(o.x - px + screenX(), o.y - 20, 18, [HAZ.glass, '#ffffff'], 110, 0.6, 1.4, 260);
            callout('SMASH +75', HAZ.glass);
            audio.play('glassHit');
            haptics.medium();
            trauma.add(0.2);
          } else {
            o.fall = 0.01;
            stumbleT = 0.6;
            gap -= 26;
            trauma.add(0.45);
            flash = 0.06;
            callout(gap < 25 ? 'HE IS ON YOU!' : 'STUMBLE!', HAZ.red);
            audio.play('woodHit');
            haptics.medium();
          }
        }
        if (!o.passed && px - 3 > ox1) {
          o.passed = true;
          if (!o.hit && o.kind !== 'glass') {
            bonus += 40;
            callout(o.kind === 'hurdle' ? 'VAULT +40' : 'SLIDE +40', HAZ.yellow);
            audio.play('coin');
          }
        }
      }
      const camX = px - screenX();
      roofs = roofs.filter((r) => r.x + r.w > camX - 60);
      obs = obs.filter((o) => o.x + o.w > camX - 60);
      while (roofs[roofs.length - 1].x < camX + stage.w + 360) addRoof();
      if (Math.random() < 0.6) {
        const cols = trail.length ? trail : [fit.scarf];
        fx.add({ x: screenX() - 6, y: py - hgt + 5 + rand(-1.5, 1.5), vx: -speed * 0.6, vy: trail === TRAILS.smoke ? -12 : 0, life: 0.28, color: cols[Math.floor(Math.random() * cols.length)], size: 1.4 });
      }
      callbacks.onScore(score());
    };

    // ---------- Render ----------
    const render = (realDt: number): void => {
      const W = stage.w;
      const sh = trauma.update(realDt);
      const camX = px - screenX();
      const Y = yOff();
      const SH = stage.h;
      ctx.save();
      ctx.translate(sh.x, sh.y + Y);
      const gr = ctx.createLinearGradient(0, -Y, 0, H);
      sky.grad.forEach((c, i) => gr.addColorStop(i / (sky.grad.length - 1), c));
      ctx.fillStyle = gr;
      ctx.fillRect(-10, -Y - 10, W + 20, SH + 20);
      // sun / moon with horizon slats
      ctx.fillStyle = sky.sun;
      ctx.beginPath();
      ctx.arc(W * 0.72, 62, 22, 0, Math.PI * 2);
      ctx.fill();
      if (sky.moon) {
        ctx.fillStyle = sky.grad[1];
        ctx.beginPath();
        ctx.arc(W * 0.72 + 9, 56, 19, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = sky.slat;
        for (let i = 0; i < 4; i++) ctx.fillRect(W * 0.72 - 24, 67 + i * 5.5, 48, 1 + i * 0.6);
      }
      // flat poster clouds (slow parallax) fill the tall portrait sky
      ctx.fillStyle = sky.grad[0];
      for (let i = 0; i < 6; i++) {
        const cy = -Y + 20 + ((i * 53) % Math.max(60, Y + 40));
        const cw = 40 + ((i * 37) % 50);
        const cx = ((i * 97 - camX * (0.04 + i * 0.01)) % (W + 120) + W + 120) % (W + 120) - 60;
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.roundRect(cx, cy, cw, 6, 3);
        ctx.roundRect(cx + cw * 0.2, cy - 4, cw * 0.5, 6, 3);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.imageSmoothingEnabled = true;
      const fo = (camX * 0.15) % 512;
      ctx.drawImage(far, 0, 0, far.width, far.height, -fo, 0, 512, H);
      ctx.drawImage(far, 0, 0, far.width, far.height, 512 - fo, 0, 512, H);
      const mo = (camX * 0.4) % 512;
      ctx.drawImage(mid, 0, 0, mid.width, mid.height, -mo, 0, 512, H);
      ctx.drawImage(mid, 0, 0, mid.width, mid.height, 512 - mo, 0, 512, H);
      ctx.imageSmoothingEnabled = false;

      // alley depth below the skyline (portrait shows more ground)
      ctx.fillStyle = sky.mid;
      ctx.fillRect(-10, H - 2, W + 20, SH);
      // Roofs + set-back scenery (muted, sits behind a parapet line)
      for (const r of roofs) {
        const x = r.x - camX;
        if (x > W || x + r.w < 0) continue;
        r.props.forEach((p, i) => drawProp(ctx, x + p.x, r.y, p.kind, sky.prop, time, i));
        ctx.fillStyle = sky.roof;
        ctx.fillRect(x, r.y, r.w, SH - r.y + 10);
        ctx.fillStyle = sky.lip;
        ctx.fillRect(x, r.y, r.w, 1.5);
        ctx.fillStyle = sky.face;
        for (let wy = r.y + 9; wy < SH - Y; wy += 8) {
          for (let wx = x + 5; wx < x + r.w - 5; wx += 7) if (((Math.round(wx - x) * 7 + wy * 13 + r.seed) & 7) === 0) ctx.fillRect(wx, wy, 2.4, 3.5);
        }
        // edge markers so gaps read instantly
        ctx.fillStyle = sky.lip;
        ctx.fillRect(x, r.y, 1.5, 6);
        ctx.fillRect(x + r.w - 1.5, r.y, 1.5, 6);
      }

      // Hazards (always on top of scenery, fixed hazard palette)
      const sx = screenX();
      for (const o of obs) {
        const x = o.x - camX;
        if (x > W + 10 || x < -40) continue;
        if (o.kind === 'hurdle') drawHurdle(ctx, x, o.y, o.fall);
        else if (o.kind === 'pipe') drawPipe(ctx, x, o.y, time);
        else if (!o.hit) drawGlass(ctx, x, o.y);
        // badge telegraph for anything still ahead
        if (!o.hit && !o.passed && x > sx + 4 && state !== 'dead') {
          const a = clamp((W - x) / 60, 0, 1) * clamp((x - sx) / 30, 0.35, 1);
          const by = o.kind === 'pipe' ? o.y - 48 : o.kind === 'glass' ? o.y - 50 : o.y - 24;
          drawBadge(ctx, x + o.w / 2, by, o.kind, time, a);
        }
      }

      // Hunter + scan beam
      const hx = sx - gap - 10;
      const hRoof = roofAt(px - gap - 10);
      const hy = state === 'ready' ? py : hRoof ? hRoof.y : py;
      if (hx > -20) {
        drawFigure(ctx, hx, hy, { body: '#000000', scarf: '#000', shoe: HAZ.red }, phase + 1.4, hRoof ? 'run' : 'air', time, true);
        if (state !== 'dead') {
          ctx.fillStyle = 'rgba(255,46,58,0.16)';
          ctx.beginPath();
          ctx.moveTo(hx + 6, hy - 22);
          ctx.lineTo(hx + 50, hy - 34);
          ctx.lineTo(hx + 50, hy - 8);
          ctx.closePath();
          ctx.fill();
        }
      }

      fx.draw(ctx);
      const mode = slideT > 0 && grounded ? 'slide' : !grounded ? 'air' : stumbleT > 0 ? 'stumble' : 'run';
      // light rim so a dark runner never vanishes against dark roofs
      ctx.save();
      ctx.shadowColor = fit.body === OUTFITS.ghost.body ? '#000' : sky.lip;
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = -0.8;
      ctx.shadowOffsetY = -0.8;
      drawFigure(ctx, sx, py, fit, phase, mode, time);
      ctx.restore();
      ctx.restore();

      // ---------- HUD ----------
      ftext(ctx, String(score()), W - 8, 4, { font: F, size: 20, color: sky.text, align: 'right', stroke: '#0c0610', strokeWidth: 3 });
      const mw = 70;
      const mx = W - 8 - mw;
      ctx.fillStyle = '#0c0610';
      ctx.fillRect(mx - 1, 26, mw + 2, 5);
      const fill = clamp(gap / 80, 0, 1);
      ctx.fillStyle = fill < 0.35 ? HAZ.red : fit.scarf;
      ctx.fillRect(mx, 27, mw * fill, 3);
      ftext(ctx, 'HUNTER', mx - 4, 25, { font: F, size: 8, color: sky.text, align: 'right', stroke: '#0c0610', strokeWidth: 2 });
      if (calloutT > 0) ftext(ctx, calloutText, W / 2, Y + 44, { font: F, size: 14, color: calloutCol, align: 'center', stroke: '#0c0610', strokeWidth: 3 });

      if (state !== 'dead' && (state === 'ready' || time < 6)) {
        ftext(ctx, '▼ SLIDE', 8, SH - 16, { font: F, size: 12, color: HAZ.red, stroke: '#0c0610', strokeWidth: 3 });
        ftext(ctx, 'JUMP ▲', W - 8, SH - 16, { font: F, size: 12, color: HAZ.yellow, align: 'right', stroke: '#0c0610', strokeWidth: 3 });
      }
      if (state === 'ready') {
        if (Math.floor(time * 2) % 2 === 0) ftext(ctx, 'TAP TO RUN', W / 2, Y + 50, { font: F, size: 22, color: sky.text, align: 'center', stroke: '#0c0610', strokeWidth: 4 });
        ftext(ctx, portrait ? 'LEFT SLIDES  ·  RIGHT JUMPS' : 'LEFT SIDE SLIDES  ·  RIGHT SIDE JUMPS', W / 2, Y + 76, { font: F, size: 10, color: sky.text, align: 'center', stroke: '#0c0610', strokeWidth: 3 });
        // legend
        const lx = W / 2 - 66;
        const ly = Y + 100;
        drawBadge(ctx, lx, ly, 'hurdle', 0, 1);
        ftext(ctx, 'JUMP', lx + 9, ly - 5, { font: F, size: 10, color: HAZ.yellow, stroke: '#0c0610', strokeWidth: 3 });
        drawBadge(ctx, lx + 50, ly, 'pipe', 0, 1);
        ftext(ctx, 'SLIDE', lx + 59, ly - 5, { font: F, size: 10, color: HAZ.red, stroke: '#0c0610', strokeWidth: 3 });
        drawBadge(ctx, lx + 102, ly, 'glass', 0, 1);
        ftext(ctx, 'SMASH', lx + 111, ly - 5, { font: F, size: 10, color: HAZ.glass, stroke: '#0c0610', strokeWidth: 3 });
      }
      if (state === 'dead') ftext(ctx, deathReason, W / 2, Y + 52, { font: F, size: 18, color: HAZ.red, align: 'center', stroke: '#0c0610', strokeWidth: 4 });
      if (flash > 0 && !reduce()) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(0, 0, W, SH);
      }
    };

    // ---------- Input ----------
    let swipeY = 0;
    let swipeId = -1;
    let swiped = false;
    const unbindPointer = bindPointer(stage, {
      down: (x, y, id) => {
        swipeId = id;
        swipeY = y;
        swiped = false;
        if (x < stage.w * 0.4) pressSlide();
        else pressJump();
      },
      move: (_x, y, id) => {
        if (id !== swipeId || swiped) return;
        if (y - swipeY > 14) {
          swiped = true;
          pressSlide();
        } else if (swipeY - y > 14) {
          swiped = true;
          pressJump();
        }
      },
      up: (_x, _y, id) => {
        if (id === swipeId) swipeId = -1;
      },
    });
    const unbindKeys = bindKeys((code) => {
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') pressJump();
      else if (code === 'ArrowDown' || code === 'KeyS') pressSlide();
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
      applyCosmetics,
      destroy: () => {
        loop.stop();
        unbindPointer();
        unbindKeys();
        stage.destroy();
      },
    };
  },
};
