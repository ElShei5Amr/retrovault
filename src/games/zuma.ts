// BEAD SERPENT — a jungle-temple marble shooter. A stone idol spits beads into a rolling chain; match 3+ before the
// serpent reaches its carved mouth. Sunlit sandstone, glossy rolling spheres with carved symbols, Macondo lettering.
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { FONTS, loadFont } from '../engine/fonts';
import { haptics } from '../engine/haptics';
import { bindPointer, clamp, createStage, ftext, Particles, seeded, Shake } from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const ID = 'zuma';
const FT = FONTS.bead;
const D = 10; // bead diameter (field units)
const FIELD = 200;
const HUDH = 30;

// ---------- cosmetics ----------
interface BeadSet {
  id: string;
  name: string;
  cols: string[];
  finish: 'polished' | 'glass' | 'stone' | 'candy';
}
const BEADSETS: BeadSet[] = [
  { id: 'polished', name: 'Temple Gems', cols: ['#e5352b', '#2f86e0', '#35b84a', '#f2c41a', '#9a46d8', '#f0ece0'], finish: 'polished' },
  { id: 'glass', name: 'Sea Glass', cols: ['#ff6a6a', '#5ab8ff', '#6ae08a', '#ffe06a', '#c08aff', '#ffffff'], finish: 'glass' },
  { id: 'stone', name: 'River Stones', cols: ['#b8503a', '#4a6a9a', '#5a8a4a', '#c8a03a', '#7a4a8a', '#d8d0c0'], finish: 'stone' },
  { id: 'candy', name: 'Sugar Pearls', cols: ['#ff5a8a', '#5ad0ff', '#8aff6a', '#ffd23a', '#d08aff', '#ffffff'], finish: 'candy' },
];
interface Idol {
  id: string;
  name: string;
  face: string;
  dark: string;
  eye: string;
}
const IDOLS: Idol[] = [
  { id: 'sun', name: 'Sun Mask', face: '#d9b27a', dark: '#8a6a3a', eye: '#3ac8f0' },
  { id: 'jade', name: 'Jade Jaguar', face: '#4aa878', dark: '#1e5a3e', eye: '#ffd23a' },
  { id: 'obsidian', name: 'Obsidian', face: '#3a3440', dark: '#16121a', eye: '#ff3a3a' },
  { id: 'gold', name: 'Golden Idol', face: '#f2c230', dark: '#9a6a0a', eye: '#ffffff' },
];
interface Temple {
  id: string;
  name: string;
  stone: string;
  grout: string;
  moss: string;
  groove: string;
  light: string;
}
const TEMPLES: Temple[] = [
  { id: 'sand', name: 'Sun Court', stone: '#d6b98a', grout: '#a88a5a', moss: '#6a8a3a', groove: '#5a4026', light: '#fff2c8' },
  { id: 'jungle', name: 'Overgrown Hall', stone: '#9aa078', grout: '#6a7050', moss: '#3a7a2a', groove: '#2e3420', light: '#e8f8c8' },
  { id: 'moon', name: 'Moon Crypt', stone: '#6a7088', grout: '#464a60', moss: '#3a6a6a', groove: '#1a1c2a', light: '#c8d8ff' },
  { id: 'magma', name: 'Fire Altar', stone: '#6a4038', grout: '#3a201a', moss: '#e8541a', groove: '#1a0806', light: '#ffc08a' },
];
const SYMBOLS = ['circle', 'tri', 'square', 'diamond', 'star', 'cross'] as const;

function mixHex(a: string, b: string, t: number): string {
  const p = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const A = p(a);
  const B = p(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

function drawBead(g: CanvasRenderingContext2D, x: number, y: number, r: number, set: BeadSet, c: number, rot: number, pw?: Power): void {
  const col = set.cols[c % set.cols.length];
  const grd = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  if (set.finish === 'glass') {
    grd.addColorStop(0, '#ffffff');
    grd.addColorStop(0.35, mixHex(col, '#ffffff', 0.3));
    grd.addColorStop(1, mixHex(col, '#000000', 0.25));
  } else if (set.finish === 'stone') {
    grd.addColorStop(0, mixHex(col, '#ffffff', 0.25));
    grd.addColorStop(1, mixHex(col, '#000000', 0.45));
  } else {
    grd.addColorStop(0, mixHex(col, '#ffffff', 0.55));
    grd.addColorStop(0.45, col);
    grd.addColorStop(1, mixHex(col, '#000000', 0.55));
  }
  g.fillStyle = grd;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  if (set.finish === 'candy') {
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.clip();
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = r * 0.28;
    for (let k = -2; k <= 2; k++) {
      const a = rot + k * 0.9;
      g.beginPath();
      g.moveTo(x + Math.cos(a) * r * 2, y + Math.sin(a) * r * 2);
      g.lineTo(x - Math.cos(a + 0.6) * r * 2, y - Math.sin(a + 0.6) * r * 2);
      g.stroke();
    }
    g.restore();
  }
  // carved symbol rolls with the bead (also tells colours apart without relying on hue)
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = 'rgba(0,0,0,0.32)';
  g.strokeStyle = 'rgba(0,0,0,0.32)';
  g.lineWidth = r * 0.16;
  const s = r * 0.42;
  const sym = SYMBOLS[c % SYMBOLS.length];
  g.beginPath();
  if (sym === 'circle') g.arc(0, 0, s * 0.8, 0, Math.PI * 2);
  else if (sym === 'tri') {
    g.moveTo(0, -s);
    g.lineTo(s * 0.9, s * 0.7);
    g.lineTo(-s * 0.9, s * 0.7);
    g.closePath();
  } else if (sym === 'square') g.rect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4);
  else if (sym === 'diamond') {
    g.moveTo(0, -s);
    g.lineTo(s * 0.8, 0);
    g.lineTo(0, s);
    g.lineTo(-s * 0.8, 0);
    g.closePath();
  } else if (sym === 'star') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = i % 2 ? s * 0.45 : s;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
  } else {
    g.rect(-s * 0.25, -s, s * 0.5, s * 2);
    g.rect(-s, -s * 0.25, s * 2, s * 0.5);
  }
  if (sym === 'circle') g.stroke();
  else g.fill();
  g.restore();
  if (pw) {
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(x, y, r + 1.4, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#ffffff';
    const lbl = pw === 'slow' ? 'S' : pw === 'back' ? 'R' : 'B';
    g.font = `bold ${r * 1.1}px ${FT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(lbl, x, y + 0.5);
  }
  // specular
  g.fillStyle = set.finish === 'stone' ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.8)';
  g.beginPath();
  g.ellipse(x - r * 0.38, y - r * 0.42, r * 0.3, r * 0.18, -0.6, 0, Math.PI * 2);
  g.fill();
}

function drawIdol(g: CanvasRenderingContext2D, x: number, y: number, aim: number, idol: Idol, scale: number): void {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.rotate(aim + Math.PI / 2);
  // stone disc base
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath();
  g.ellipse(1.5, 2.5, 15, 15, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = idol.dark;
  g.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rr = i % 2 ? 13.5 : 15.5;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.fill();
  const grd = g.createRadialGradient(-4, -4, 2, 0, 0, 13);
  grd.addColorStop(0, mixHex(idol.face, '#ffffff', 0.3));
  grd.addColorStop(1, idol.face);
  g.fillStyle = grd;
  g.beginPath();
  g.arc(0, 0, 12, 0, Math.PI * 2);
  g.fill();
  // brow and eyes (facing "up" = aim direction)
  g.fillStyle = idol.dark;
  g.fillRect(-9, -5, 18, 2.5);
  g.fillStyle = idol.eye;
  g.beginPath();
  g.ellipse(-4.5, -1.5, 2.4, 1.6, 0, 0, Math.PI * 2);
  g.ellipse(4.5, -1.5, 2.4, 1.6, 0, 0, Math.PI * 2);
  g.fill();
  // carved cheek lines
  g.strokeStyle = idol.dark;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(-8, 3);
  g.lineTo(-5, 6);
  g.moveTo(8, 3);
  g.lineTo(5, 6);
  g.stroke();
  // open mouth at the front where the bead sits
  g.fillStyle = idol.dark;
  g.beginPath();
  g.ellipse(0, -10, 6.5, 5, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

// ---------- shop ----------
const templeBg = (g: CanvasRenderingContext2D, w: number, h: number, tp: Temple): void => {
  g.fillStyle = tp.stone;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = tp.grout;
  g.lineWidth = 1;
  for (let y = 0; y < h; y += 14) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
    for (let x = (y / 14) % 2 ? 0 : 12; x < w; x += 24) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + 14);
      g.stroke();
    }
  }
};
const setItem = (s: BeadSet, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `beads_${s.id}`,
  cat: 'beads',
  name: s.name,
  price,
  challenge,
  draw: (g, w, h) => {
    templeBg(g, w, h, TEMPLES[0]);
    const r = h * 0.13;
    for (let i = 0; i < 6; i++) drawBead(g, w * 0.12 + ((i % 3) * w * 0.38) + (i > 2 ? w * 0.19 : 0) - (i > 2 ? w * 0.0 : 0), h * (i > 2 ? 0.68 : 0.34), r, s, i, 0);
  },
});
const idolItem = (d: Idol, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `idol_${d.id}`,
  cat: 'idol',
  name: d.name,
  price,
  challenge,
  draw: (g, w, h) => {
    templeBg(g, w, h, TEMPLES[0]);
    drawIdol(g, w / 2, h / 2, -Math.PI / 2, d, h / 40);
  },
});
const templeItem = (tp: Temple, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `temple_${tp.id}`,
  cat: 'temple',
  name: tp.name,
  price,
  challenge,
  draw: (g, w, h) => {
    templeBg(g, w, h, tp);
    g.strokeStyle = tp.groove;
    g.lineWidth = h * 0.16;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(w / 2, h / 2, h * 0.3, 0.3, Math.PI * 1.7);
    g.stroke();
    g.fillStyle = tp.moss;
    g.beginPath();
    g.arc(w * 0.12, h * 0.15, h * 0.14, 0, Math.PI * 2);
    g.fill();
  },
});

export const zumaShop: ShopSpec = {
  currency: 'gold',
  categories: [
    { id: 'beads', label: 'Beads' },
    { id: 'idol', label: 'Idols' },
    { id: 'temple', label: 'Temples' },
  ],
  items: [
    setItem(BEADSETS[0], 0),
    setItem(BEADSETS[1], 120),
    setItem(BEADSETS[2], 150),
    setItem(BEADSETS[3], 0, { text: 'Make a x4 chain', stat: 'chain', target: 4 }),
    idolItem(IDOLS[0], 0),
    idolItem(IDOLS[1], 140),
    idolItem(IDOLS[2], 200),
    idolItem(IDOLS[3], 0, { text: 'Clear 5 temples', stat: 'temple', target: 5 }),
    templeItem(TEMPLES[0], 0),
    templeItem(TEMPLES[1], 150),
    templeItem(TEMPLES[2], 180),
    templeItem(TEMPLES[3], 240),
  ],
  defaults: ['beads_polished', 'idol_sun', 'temple_sand'],
  roulette: { price: 100 },
};

type Power = 'slow' | 'back' | 'blast';

interface Level {
  name: string;
  beads: number;
  colours: number;
  speed: number;
  shooter: [number, number];
  path: (u: number) => [number, number];
}

const spiral = (turns: number, r0: number, r1: number, a0: number, dir: 1 | -1, wob = 0, lobes = 0, sq = 0) => (u: number): [number, number] => {
  const th = a0 + dir * u * turns * Math.PI * 2;
  let r = r0 + (r1 - r0) * u;
  r *= 1 + wob * Math.sin(lobes * th);
  let c = Math.cos(th);
  let s = Math.sin(th);
  if (sq > 0) {
    // superellipse — squarish spiral
    const p = 2 / (2 + sq * 4);
    c = Math.sign(c) * Math.abs(c) ** p;
    s = Math.sign(s) * Math.abs(s) ** p;
  }
  return [100 + c * r, 100 + s * r];
};

const LEVELS: Level[] = [
  { name: 'OUTER COURT', beads: 40, colours: 4, speed: 16, shooter: [100, 100], path: spiral(1.55, 92, 38, Math.PI * 0.5, 1) },
  { name: 'LOTUS HALL', beads: 50, colours: 4, speed: 18, shooter: [100, 100], path: spiral(1.6, 86, 36, 0, -1, 0.1, 5) },
  { name: 'SQUARE CRYPT', beads: 56, colours: 5, speed: 19, shooter: [100, 100], path: spiral(1.5, 84, 36, Math.PI * 0.75, 1, 0, 0, 0.6) },
  { name: 'SERPENT WELL', beads: 64, colours: 5, speed: 21, shooter: [100, 100], path: spiral(1.85, 93, 34, Math.PI, -1, 0.06, 3) },
  { name: 'SKULL ALTAR', beads: 72, colours: 6, speed: 22, shooter: [100, 100], path: spiral(1.7, 90, 35, -Math.PI * 0.5, 1, 0.08, 4, 0.3) },
];

function buildPath(fn: (u: number) => [number, number]): [number, number][] {
  const raw: [number, number][] = [];
  for (let i = 0; i <= 2000; i++) raw.push(fn(i / 2000));
  const out: [number, number][] = [raw[0]];
  let acc = 0;
  for (let i = 1; i < raw.length; i++) {
    const [x0, y0] = raw[i - 1];
    const [x1, y1] = raw[i];
    const seg = Math.hypot(x1 - x0, y1 - y0);
    acc += seg;
    while (acc >= 1) {
      acc -= 1;
      const k = 1 - acc / Math.max(seg, 1e-6);
      out.push([x0 + (x1 - x0) * k, y0 + (y1 - y0) * k]);
    }
  }
  return out;
}

interface Bead {
  s: number;
  c: number;
  pop: number;
  pw?: Power;
}
interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  c: number;
}

export const zumaGame: GameModule = {
  shop: zumaShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const stage = createStage(container, { width: 220, height: 290, pixel: false, flex: 'height', flexMin: 270, flexMax: 470, border: '#2a1a08' });
    void loadFont(`16px ${FT}`);
    let set = BEADSETS[0];
    let idol = IDOLS[0];
    let temple = TEMPLES[0];
    const applyCosmetics = (): void => {
      set = BEADSETS.find((b) => `beads_${b.id}` === equippedItem(ID, zumaShop, 'beads').id) ?? BEADSETS[0];
      idol = IDOLS.find((b) => `idol_${b.id}` === equippedItem(ID, zumaShop, 'idol').id) ?? IDOLS[0];
      temple = TEMPLES.find((b) => `temple_${b.id}` === equippedItem(ID, zumaShop, 'temple').id) ?? TEMPLES[0];
      bg = null;
    };
    let slowT = 0;
    let aspect = 1;
    let backT = 0;
    const ctx = stage.ctx;
    const fx = new Particles();
    const shake = new Shake(() => storage.getSettings().reduceMotion);

    let levelIdx = 0;
    let lvl = LEVELS[0];
    let path: [number, number][] = [];
    let beads: Bead[] = [];
    let toSpawn = 0;
    let shots: Shot[] = [];
    let cur = 0;
    let nxt = 1;
    let aim = -Math.PI / 2;
    let cool = 0;
    let score = 0;
    let lives = 3;
    let combo = 0;
    let state: 'ready' | 'play' | 'lost' | 'won' | 'over' = 'ready';
    let lostT = 0;
    let t = 0;
    let msg = '';
    let msgT = 0;
    let downOnShooter = false;
    let aiming = false;

    const ox = (): number => (stage.w - FIELD * scale()) / 2;
    const oy = (): number => HUDH + (stage.h - HUDH * 2 - FIELD * aspect * scale()) / 2;
    const len = (): number => path.length - 1;
    const pt = (s: number): [number, number] => {
      const i = clamp(Math.round(s), 0, len());
      return path[i];
    };

    const bakeGroove = (): void => {
      bg = null;
    };

    const palette = (): number[] => {
      const present = new Set(beads.map((b) => b.c));
      const arr = [...present];
      return arr.length ? arr : Array.from({ length: lvl.colours }, (_, i) => i);
    };
    const randColour = (): number => {
      const p = palette();
      return p[(Math.random() * p.length) | 0];
    };

    const loadLevel = (idx: number, keepScore: boolean): void => {
      levelIdx = idx;
      const base = LEVELS[idx % LEVELS.length];
      const loopN = Math.floor(idx / LEVELS.length);
      aspect = clamp((stage.h - HUDH * 2) / (stage.w - 8), 1, 1.5);
      const asp = aspect;
      lvl = { ...base, speed: base.speed * (1 + loopN * 0.2), beads: base.beads + loopN * 10, shooter: [100, 100 * asp] };
      path = buildPath((u) => {
        const [x, y] = base.path(u);
        return [x, 100 * asp + (y - 100) * asp];
      });
      bakeGroove();
      beads = [];
      shots = [];
      toSpawn = lvl.beads;
      cur = (Math.random() * lvl.colours) | 0;
      nxt = (Math.random() * lvl.colours) | 0;
      if (!keepScore) {
        score = 0;
        lives = 3;
      }
      combo = 0;
      state = 'ready';
      msg = `TEMPLE ${idx + 1}: ${lvl.name}`;
      msgT = 99;
      fx.clear();
      callbacks.onScore(score);
    };

    let lastSpawnC = -1;
    let runLen = 0;
    const spawnColour = (): number => {
      // chains come in short runs so matches are possible
      if (lastSpawnC >= 0 && runLen < 2 && Math.random() < 0.55) {
        runLen++;
        return lastSpawnC;
      }
      let c = (Math.random() * lvl.colours) | 0;
      if (c === lastSpawnC) c = (c + 1) % lvl.colours;
      lastSpawnC = c;
      runLen = 1;
      return c;
    };

    const matchAt = (i: number, chainCombo: boolean): boolean => {
      if (i < 0 || i >= beads.length) return false;
      const c = beads[i].c;
      let a = i;
      let b = i;
      while (a > 0 && beads[a - 1].c === c && beads[a].s - beads[a - 1].s <= D + 1) a--;
      while (b < beads.length - 1 && beads[b + 1].c === c && beads[b + 1].s - beads[b].s <= D + 1) b++;
      const n = b - a + 1;
      if (n < 3) return false;
      combo = chainCombo ? combo + 1 : 1;
      const pts = n * 10 * combo + (n > 3 ? (n - 3) * 20 : 0);
      score += pts;
      for (let k = a; k <= b; k++) {
        const [x, y] = pt(beads[k].s);
        fx.burst(ox() + x * scale(), oy() + y * scale(), 5, [set.cols[c], '#ffffff'], 60, 0.45, 2, 60);
      }
      const pws = beads.slice(a, b + 1).map((bd) => bd.pw).filter(Boolean) as Power[];
      const mid = beads[Math.floor((a + b) / 2)].s;
      beads.splice(a, n);
      shop.maxStat(ID, 'chain', combo);
      for (const p of pws) {
        if (p === 'slow') slowT = 6;
        else if (p === 'back') backT = 1.8;
        else {
          const before = beads.length;
          beads = beads.filter((bd) => {
            const hit = Math.abs(bd.s - mid) < D * 4;
            if (hit) {
              const [x2, y2] = pt(bd.s);
              fx.burst(ox() + x2 * scale(), oy() + y2 * scale(), 6, ['#ffb02e', '#ffffff', '#ff4a2a'], 90, 0.5, 2, 30);
            }
            return !hit;
          });
          score += (before - beads.length) * 15;
          shake.add(5);
        }
        msg = p === 'slow' ? 'SLOW DOWN!' : p === 'back' ? 'REVERSE!' : 'BLAST!';
        msgT = 1.2;
      }
      audio.play(combo > 1 ? 'combo' : 'marblePop');
      haptics.medium();
      if (combo > 1) {
        msg = `CHAIN x${combo}  +${pts}`;
        msgT = 1.1;
        shake.add(2 + combo);
      }
      callbacks.onScore(score);
      return true;
    };

    const insert = (shot: Shot, k: number): void => {
      const b = beads[k];
      const [ax, ay] = pt(b.s + D / 2);
      const [bx, by] = pt(b.s - D / 2);
      const ahead = Math.hypot(shot.x - ax, shot.y - ay) < Math.hypot(shot.x - bx, shot.y - by);
      const idx = ahead ? k + 1 : k;
      const s = ahead ? b.s + D : b.s;
      beads.splice(idx, 0, { s, c: shot.c, pop: 0.2 });
      for (let i = idx + 1; i < beads.length; i++) if (beads[i].s < beads[i - 1].s + D) beads[i].s = beads[i - 1].s + D;
      audio.play('marbleClick');
      if (!matchAt(idx, false)) combo = 0;
    };

    const fire = (): void => {
      if (state === 'ready') {
        state = 'play';
        msgT = 0;
      }
      if (state !== 'play' || cool > 0) return;
      const [sx, sy] = lvl.shooter;
      shots.push({ x: sx, y: sy, vx: Math.cos(aim) * 260, vy: Math.sin(aim) * 260, c: cur });
      cur = nxt;
      const p = palette();
      nxt = p.includes(nxt) && Math.random() < 0.3 ? nxt : randColour();
      if (!p.includes(cur)) cur = randColour();
      cool = 0.22;
      audio.play('shoot');
      haptics.light();
    };

    const swap = (): void => {
      if (state === 'over' || state === 'won' || state === 'lost') return;
      [cur, nxt] = [nxt, cur];
      audio.play('tap');
    };

    const step = (dt: number): void => {
      t += dt;
      fx.update(dt);
      if (msgT > 0 && msgT < 50) msgT -= dt;
      cool = Math.max(0, cool - dt);
      for (const b of beads) b.pop = Math.max(0, b.pop - dt);

      if (state === 'lost') {
        lostT -= dt;
        for (const b of beads) b.s += 320 * dt;
        beads = beads.filter((b) => b.s < len());
        if (lostT <= 0) {
          lives--;
          if (lives <= 0) {
            state = 'over';
            audio.play('gameover');
            callbacks.onGameOver({ score, label: `Fell at temple ${levelIdx + 1}`, coins: Math.floor(score / 120) });
          } else loadLevel(levelIdx, true);
        }
        return;
      }
      if (state !== 'play') return;

      // spawn at the entrance
      if (toSpawn > 0 && (beads.length === 0 || beads[0].s >= 0)) {
        const s = beads.length ? beads[0].s - D : 0;
        beads.unshift({ s, c: spawnColour(), pop: 0, pw: Math.random() < 0.035 ? (['slow', 'back', 'blast'] as Power[])[(Math.random() * 3) | 0] : undefined });
        toSpawn--;
      }
      // tail pushes the chain
      const head = beads.length ? beads[beads.length - 1].s : 0;
      const intro = head < len() * 0.22 && toSpawn > 0 ? 6 : 1;
      const danger = head > len() * 0.85 ? 0.55 : 1;
      slowT = Math.max(0, slowT - dt);
      backT = Math.max(0, backT - dt);
      if (beads.length && backT > 0) for (const bd of beads) bd.s -= 45 * dt;
      else if (beads.length && toSpawn >= 0) beads[0].s += lvl.speed * intro * danger * (slowT > 0 ? 0.35 : 1) * dt;
      for (let i = 1; i < beads.length; i++) if (beads[i].s < beads[i - 1].s + D) beads[i].s = beads[i - 1].s + D;
      // magnetic retraction: a front group whose rear bead matches the bead behind the gap slides back
      for (let i = beads.length - 1; i >= 1; i--) {
        const gap = beads[i].s - beads[i - 1].s;
        if (gap > D + 0.5 && beads[i].c === beads[i - 1].c) {
          let j = i;
          while (j < beads.length) {
            beads[j].s -= 140 * dt;
            if (j + 1 < beads.length && beads[j + 1].s - beads[j].s > D + 0.5) break;
            j++;
          }
          if (beads[i].s - beads[i - 1].s <= D) {
            const diff = beads[i - 1].s + D - beads[i].s;
            for (let k = i; k <= Math.min(j, beads.length - 1); k++) beads[k].s += diff;
            audio.play('marbleClick');
            matchAt(i, true);
            break;
          }
        }
      }

      // shots
      for (const sh of shots) {
        const n = 4;
        for (let k = 0; k < n; k++) {
          sh.x += (sh.vx * dt) / n;
          sh.y += (sh.vy * dt) / n;
          let hit = -1;
          for (let i = 0; i < beads.length; i++) {
            if (beads[i].s < 0) continue;
            const [x, y] = pt(beads[i].s);
            if (Math.hypot(sh.x - x, sh.y - y) < D - 1) {
              hit = i;
              break;
            }
          }
          if (hit >= 0) {
            insert(sh, hit);
            sh.c = -1;
            break;
          }
        }
      }
      shots = shots.filter((s) => s.c >= 0 && s.x > -20 && s.x < FIELD + 20 && s.y > -60 && s.y < FIELD + 60);

      // keep shooter colours valid
      const p = palette();
      if (beads.length && !p.includes(cur)) cur = randColour();
      if (beads.length && !p.includes(nxt)) nxt = randColour();

      const headNow = beads.length ? beads[beads.length - 1].s : 0;
      if (headNow >= len() - 2) {
        state = 'lost';
        lostT = 1.4;
        audio.play('hurt');
        haptics.heavy();
        shake.add(6);
        msg = 'THE SERPENT FEEDS';
        msgT = 1.4;
      } else if (toSpawn <= 0 && beads.length === 0) {
        state = 'won';
        score += 500 + lives * 100;
        callbacks.onScore(score);
        audio.play('victory');
        haptics.success();
        msg = 'TEMPLE CLEARED';
        msgT = 99;
        window.setTimeout(() => {
          shop.maxStat(ID, 'temple', levelIdx + 1);
          callbacks.onGameOver({ score, won: true, coins: 20 + Math.floor(score / 150), label: `${lvl.name} cleared`, nextLevel: () => loadLevel(levelIdx + 1, true) });
        }, 900);
      }
    };

    let bg: HTMLCanvasElement | null = null;
    let bgKey = '';
    const bakeBg = (): HTMLCanvasElement => {
      const W = stage.w;
      const H = stage.h;
      const k = scale();
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const c = document.createElement('canvas');
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      const g = c.getContext('2d')!;
      g.scale(dpr, dpr);
      const tp = temple;
      const rnd = seeded(levelIdx * 31 + 7);
      // flagstones with worn edges
      g.fillStyle = tp.grout;
      g.fillRect(0, 0, W, H);
      const tile = 22;
      for (let y = -tile; y < H + tile; y += tile) {
        const off = (Math.floor(y / tile) % 2) * (tile / 2);
        for (let x = -tile + off; x < W + tile; x += tile) {
          g.fillStyle = mixHex(tp.stone, rnd() < 0.5 ? '#000000' : '#ffffff', rnd() * 0.08);
          g.beginPath();
          g.roundRect(x + 1, y + 1, tile - 2, tile - 2, 3);
          g.fill();
          g.fillStyle = 'rgba(255,255,255,0.12)';
          g.fillRect(x + 2, y + 2, tile - 5, 1.2);
          if (rnd() < 0.12) {
            // carved spiral glyph
            g.strokeStyle = 'rgba(0,0,0,0.18)';
            g.lineWidth = 1;
            g.beginPath();
            for (let a = 0; a < Math.PI * 4; a += 0.3) g.lineTo(x + tile / 2 + Math.cos(a) * a * 0.6, y + tile / 2 + Math.sin(a) * a * 0.6);
            g.stroke();
          }
        }
      }
      // moss / embers creeping from the corners
      for (let i = 0; i < 40; i++) {
        const corner = i % 4;
        const cx = corner % 2 ? W : 0;
        const cy = corner > 1 ? H : 0;
        g.fillStyle = tp.moss;
        g.globalAlpha = 0.35 + rnd() * 0.4;
        g.beginPath();
        g.arc(cx + (corner % 2 ? -1 : 1) * rnd() * 50, cy + (corner > 1 ? -1 : 1) * rnd() * 50, 3 + rnd() * 7, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      // the carved channel the serpent rolls along
      g.save();
      g.translate(ox(), oy());
      g.scale(k, k);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const stroke = (w: number, col: string, dx = 0, dy = 0): void => {
        g.strokeStyle = col;
        g.lineWidth = w;
        g.beginPath();
        for (let i = 0; i < path.length; i += 2) {
          const [x, y] = path[i];
          if (i === 0) g.moveTo(x + dx, y + dy);
          else g.lineTo(x + dx, y + dy);
        }
        g.stroke();
      };
      stroke(D + 5, 'rgba(255,255,255,0.25)', 0.6, 0.8);
      stroke(D + 4, mixHex(tp.grout, '#000000', 0.2));
      stroke(D + 1, tp.groove);
      stroke(2, 'rgba(255,255,255,0.08)', -1.5, -1.5);
      // the serpent's carved head swallowing the end of the path
      const [hx, hy] = path[path.length - 1];
      const [px2, py2] = path[path.length - 12];
      const ang = Math.atan2(hy - py2, hx - px2);
      g.translate(hx, hy);
      g.rotate(ang);
      g.fillStyle = mixHex(tp.stone, '#000000', 0.25);
      g.beginPath();
      g.ellipse(4, 0, 13, 11, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = mixHex(tp.stone, '#ffffff', 0.1);
      g.beginPath();
      g.ellipse(5, 0, 11, 9, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#120806';
      g.beginPath();
      g.ellipse(0, 0, 7, 6.5, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f0e8d0';
      for (const sgn of [-1, 1]) {
        g.beginPath();
        g.moveTo(-3, sgn * 6);
        g.lineTo(-1, sgn * 2.5);
        g.lineTo(1, sgn * 6);
        g.fill();
      }
      g.restore();
      // entrance tunnel
      const [ex, ey] = path[0];
      g.fillStyle = '#120806';
      g.beginPath();
      g.arc(ox() + ex * k, oy() + ey * k, (D / 2 + 3) * k, 0, Math.PI * 2);
      g.fill();
      return c;
    };

    const render = (): void => {
      const W = stage.w;
      const H = stage.h;
      const k = scale();
      const sh = shake.update(1 / 60);
      const key = `${W}x${H}/${levelIdx}/${temple.id}`;
      if (!bg || bgKey !== key) {
        bg = bakeBg();
        bgKey = key;
      }
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.drawImage(bg, 0, 0, W, H);
      const danger = beads.length ? beads[beads.length - 1].s / len() : 0;
      ctx.translate(ox(), oy());
      ctx.scale(k, k);
      // danger glow in the serpent's mouth
      if (danger > 0.75) {
        const [hx, hy] = path[len()];
        ctx.fillStyle = `rgba(255,60,30,${0.25 + Math.sin(t * 10) * 0.15})`;
        ctx.beginPath();
        ctx.arc(hx, hy, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      // beads
      for (const b of beads) {
        if (b.s < 0) continue;
        const [x, y] = pt(b.s);
        const r = D / 2 + b.pop * 6;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.arc(x + 0.8, y + 1.2, D / 2, 0, Math.PI * 2);
        ctx.fill();
        drawBead(ctx, x, y, r - 0.2, set, b.c, b.s / (D / 2), b.pw);
      }
      // aim guide: dotted line to the first bead it would hit
      const [sx, sy] = lvl.shooter;
      if (state === 'play' || state === 'ready') {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        let gx = sx;
        let gy = sy;
        for (let i = 0; i < 70; i++) {
          gx += Math.cos(aim) * 3;
          gy += Math.sin(aim) * 3;
          if (gx < -10 || gx > FIELD + 10 || gy < -10 || gy > FIELD + 10) break;
          if (beads.some((b) => b.s >= 0 && Math.hypot(pt(b.s)[0] - gx, pt(b.s)[1] - gy) < D * 0.7)) break;
          if (i > 5 && i % 2 === 0) {
            ctx.beginPath();
            ctx.arc(gx, gy, 0.7, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      for (const s2 of shots) drawBead(ctx, s2.x, s2.y, D / 2, set, s2.c, t * 10);
      drawIdol(ctx, sx, sy, aim, idol, 0.62);
      // loaded bead in the mouth, next bead on the back
      const mx = sx + Math.cos(aim) * 6.5;
      const my = sy + Math.sin(aim) * 6.5;
      if (state !== 'over') {
        drawBead(ctx, mx, my, D / 2 - 0.5, set, cur, 0);
        drawBead(ctx, sx - Math.cos(aim) * 5.5, sy - Math.sin(aim) * 5.5, 2.6, set, nxt, 0);
      }
      ctx.restore();
      fx.draw(ctx);

      // HUD
      const txt = (s: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'left'): void =>
        ftext(ctx, s, x, y, { font: FT, size, align, color: col, stroke: '#2a1a08', strokeWidth: 3.5 });
      txt(String(score), W - 10, 6, 18, '#ffe9a8', 'right');
      txt(`${levelIdx + 1}. ${lvl.name}`, 10, 8, 13, '#fff6e0');
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = i < lives ? 1 : 0.25;
        drawBead(ctx, 14 + i * 14, H - 14, 5, set, 3, 0);
      }
      ctx.globalAlpha = 1;
      const bw = W * 0.4;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(W - bw - 10, H - 18, bw, 6);
      ctx.fillStyle = danger > 0.75 ? '#ff4a2a' : '#ffd23a';
      ctx.fillRect(W - bw - 10, H - 18, bw * clamp(danger, 0, 1), 6);
      if (slowT > 0) txt('SLOW', W / 2, H - 22, 13, '#8ad8ff', 'center');
      if (backT > 0) txt('REVERSE', W / 2, H - 22, 13, '#ffd23a', 'center');
      if (msgT > 0) {
        ctx.globalAlpha = Math.min(1, msgT * 2);
        txt(msg, W / 2, H * 0.44, 17, '#ffffff', 'center');
        ctx.globalAlpha = 1;
      }
      if (state === 'ready') txt('TAP TO SHOOT · TAP THE IDOL TO SWAP', W / 2, H * 0.44 + 24, 11, '#fff6e0', 'center');
    };

    const scale = (): number => Math.min((stage.w - 8) / FIELD, (stage.h - HUDH * 2) / (FIELD * aspect));
    const toField = (x: number, y: number): [number, number] => [(x - ox()) / scale(), (y - oy()) / scale()];
    const setAim = (x: number, y: number): void => {
      const [fx2, fy2] = toField(x, y);
      const [sx, sy] = lvl.shooter;
      if (Math.hypot(fx2 - sx, fy2 - sy) > 4) aim = Math.atan2(fy2 - sy, fx2 - sx);
    };

    const unbind = bindPointer(
      stage,
      {
        down: (x, y) => {
          audio.unlock();
          const [fx2, fy2] = toField(x, y);
          const [sx, sy] = lvl.shooter;
          downOnShooter = Math.hypot(fx2 - sx, fy2 - sy) < 14;
          aiming = !downOnShooter;
          if (aiming) setAim(x, y);
        },
        move: (x, y) => {
          if (aiming) setAim(x, y);
        },
        up: (x, y) => {
          if (downOnShooter) {
            const [fx2, fy2] = toField(x, y);
            const [sx, sy] = lvl.shooter;
            if (Math.hypot(fx2 - sx, fy2 - sy) < 16) swap();
          } else if (aiming) {
            setAim(x, y);
            fire();
          }
          aiming = false;
          downOnShooter = false;
        },
      },
      container,
    );

    const loop = createFixedStepLoop(1 / 120, step, render);
    applyCosmetics();
    loadLevel(0, false);
    return {
      start: () => {
        loadLevel(0, false);
        loop.start();
      },
      pause: () => loop.pause(),
      resume: () => loop.resume(),
      restart: () => {
        loadLevel(levelIdx, false);
        loop.resume();
      },
      destroy: () => {
        loop.stop();
        unbind();
        stage.destroy();
      },
      applyCosmetics,
    };
  },
};
