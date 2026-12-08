// MOLE MINE — boulder-dig puzzle with a grounded, hand-painted mine look: layered soil strata,
// dry-stone walls braced with timber, shaded boulders, cut crystals and a lamp-lit miner mole.
// Every cavern here is checked with a rules-exact solver (scratch tooling) so each one can be cleared.
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { FONTS, loadFont } from '../engine/fonts';
import { haptics } from '../engine/haptics';
import { bindKeys, bindSwipe, createStage, ftext, keyToDir, Particles, seeded, type Dir } from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { ControlMode, GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const ID = 'digging-jim';
const F = FONTS.mole;
const NAMES = ['TOPSOIL', 'BEETLE DEN', 'THE SHAFT', 'GEM VAULT', 'CRUMBLE CREEK', 'MOTHER LODE'];
const ROWS = 15;
const COLS = 17;
const T = 14;
const OX = 4;
const W = COLS * T + OX * 2;
const HUD = 26;
const FOOT = 24;
const BASE_H = HUD + ROWS * T + FOOT;
const RES = 3;

// ---------- colour helpers ----------
const hex = (c: string): [number, number, number] => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: string, b: string, t: number): string => {
  const A = hex(a);
  const B = hex(b);
  const m = (i: number): string => Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, '0');
  return `#${m(0)}${m(1)}${m(2)}`;
};
const lite = (c: string, t: number): string => mix(c, '#ffffff', t);
const dark = (c: string, t: number): string => mix(c, '#000000', t);
const hh = (r: number, c: number, s = 0): number => (((r * 73856093) ^ (c * 19349663) ^ (s * 83492791)) >>> 0);

// ---------- cosmetics ----------
interface Mine {
  id: string;
  name: string;
  soilTop: string;
  soilBot: string;
  fleck: string;
  tunnel: string;
  stone: string;
  mortar: string;
  timber: string;
  rock: string;
  glow?: string;
}
const MINES: Mine[] = [
  { id: 'loam', name: 'Loam Diggings', soilTop: '#8a5d38', soilBot: '#4b2f1d', fleck: '#b98a5c', tunnel: '#1d140e', stone: '#7b746a', mortar: '#2e2a25', timber: '#8a5a2b', rock: '#8f877b' },
  { id: 'clay', name: 'Red Clay Pit', soilTop: '#b45a32', soilBot: '#6d2c18', fleck: '#e09a6a', tunnel: '#24100a', stone: '#8a6c5c', mortar: '#311d15', timber: '#6e4423', rock: '#a38672' },
  { id: 'chalk', name: 'Chalk Quarry', soilTop: '#d8c9a5', soilBot: '#9d8a66', fleck: '#f3ead2', tunnel: '#2b241b', stone: '#c3bcae', mortar: '#4d463b', timber: '#7b5632', rock: '#e1dbcd' },
  { id: 'coal', name: 'Coal Seam', soilTop: '#45403b', soilBot: '#1f1c1a', fleck: '#121110', tunnel: '#0b0a09', stone: '#5c5852', mortar: '#181614', timber: '#6a4a2c', rock: '#6f6a63' },
  { id: 'frost', name: 'Permafrost', soilTop: '#7f8f96', soilBot: '#46565f', fleck: '#d9eef5', tunnel: '#121b21', stone: '#a6b9c2', mortar: '#2c3940', timber: '#6d5a48', rock: '#c6d7de' },
  { id: 'magma', name: 'Magma Depths', soilTop: '#4d2b22', soilBot: '#2a120d', fleck: '#ff7a2a', tunnel: '#110504', stone: '#3e3331', mortar: '#140b09', timber: '#3a2517', rock: '#4f4441', glow: '#ff6a1a' },
];
interface Gem {
  id: string;
  name: string;
  c: string;
}
const GEMS: Gem[] = [
  { id: 'emerald', name: 'Emerald', c: '#1faa5c' },
  { id: 'ruby', name: 'Ruby', c: '#d3203c' },
  { id: 'sapphire', name: 'Sapphire', c: '#2a5fd8' },
  { id: 'amethyst', name: 'Amethyst', c: '#8f4fd4' },
  { id: 'topaz', name: 'Topaz', c: '#e7a21b' },
  { id: 'diamond', name: 'Diamond', c: '#cfeefa' },
];
type Hat = 'miner' | 'hard' | 'cap' | 'bandana' | 'goggles' | 'crown';

// ---------- baked tile art ----------
const bake = (fn: (g: CanvasRenderingContext2D) => void, w = T, h = T): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = w * RES;
  c.height = h * RES;
  const g = c.getContext('2d')!;
  g.scale(RES, RES);
  fn(g);
  return c;
};

const soilAt = (m: Mine, r: number): string => mix(m.soilTop, m.soilBot, Math.min(1, Math.max(0, (r - 1) / (ROWS - 3))));

function paintDirt(g: CanvasRenderingContext2D, m: Mine, base: string, rnd: () => number, top: boolean): void {
  g.fillStyle = base;
  g.fillRect(0, 0, T, T);
  // horizontal strata streaks
  for (let i = 0; i < 3; i++) {
    g.fillStyle = rnd() < 0.5 ? dark(base, 0.12) : lite(base, 0.07);
    g.fillRect(0, rnd() * T, T, 0.8 + rnd() * 1.2);
  }
  // grains
  for (let i = 0; i < 16; i++) {
    g.fillStyle = rnd() < 0.55 ? dark(base, 0.25 + rnd() * 0.2) : mix(base, m.fleck, 0.45 + rnd() * 0.3);
    const s = 0.5 + rnd() * 0.9;
    g.fillRect(rnd() * T, rnd() * T, s, s);
  }
  // a pebble or two
  const pebbles = rnd() < 0.6 ? 1 + Math.floor(rnd() * 2) : 0;
  for (let i = 0; i < pebbles; i++) {
    const x = 2 + rnd() * (T - 4);
    const y = 2 + rnd() * (T - 4);
    const rw = 1 + rnd() * 1.4;
    g.fillStyle = dark(m.stone, 0.1);
    g.beginPath();
    g.ellipse(x, y, rw, rw * 0.7, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = lite(m.stone, 0.25);
    g.fillRect(x - rw * 0.5, y - rw * 0.45, rw * 0.6, 0.5);
  }
  if (m.glow && rnd() < 0.3) {
    g.strokeStyle = m.glow;
    g.lineWidth = 0.6;
    g.beginPath();
    let x = rnd() * T;
    g.moveTo(x, 0);
    for (let y = 3; y <= T; y += 3) g.lineTo((x += (rnd() - 0.5) * 4), y);
    g.stroke();
  }
  if (top) {
    // grass roots dangling from the surface
    g.strokeStyle = dark(m.timber, 0.2);
    g.lineWidth = 0.5;
    for (let i = 0; i < 2; i++) {
      let x = rnd() * T;
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 2; y < T * 0.7; y += 2) g.lineTo((x += (rnd() - 0.5) * 2), y);
      g.stroke();
    }
  }
}

function paintWall(g: CanvasRenderingContext2D, m: Mine, rnd: () => number, timber: boolean): void {
  g.fillStyle = m.mortar;
  g.fillRect(0, 0, T, T);
  // dry-stone: two courses of irregular stones
  const course = (y0: number, h: number, off: number): void => {
    let x = -off;
    while (x < T) {
      const w = 5 + rnd() * 5;
      const s = mix(m.stone, rnd() < 0.5 ? '#000000' : '#ffffff', rnd() * 0.15);
      g.fillStyle = s;
      g.beginPath();
      g.roundRect(x + 0.5, y0 + 0.5, w - 1, h - 1, 1.6);
      g.fill();
      g.fillStyle = lite(s, 0.28);
      g.fillRect(x + 1.4, y0 + 1, w - 3, 0.8);
      g.fillStyle = dark(s, 0.3);
      g.fillRect(x + 1, y0 + h - 1.6, w - 2, 0.9);
      x += w;
    }
  };
  course(0, 7, rnd() * 4);
  course(7, 7, rnd() * 4 + 2);
  if (timber) {
    // vertical prop with a cap
    g.fillStyle = dark(m.timber, 0.35);
    g.fillRect(4.2, 0, 6, T);
    g.fillStyle = m.timber;
    g.fillRect(4.7, 0, 5, T);
    g.strokeStyle = dark(m.timber, 0.25);
    g.lineWidth = 0.4;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.moveTo(5.5 + i * 1.4, 0);
      g.lineTo(5.8 + i * 1.4, T);
      g.stroke();
    }
    g.fillStyle = '#9a9a9a';
    g.fillRect(6.5, 3, 1, 1);
    g.fillRect(6.5, 10, 1, 1);
  }
}

function paintRock(g: CanvasRenderingContext2D, m: Mine, rnd: () => number): void {
  const cx = T / 2;
  const cy = T / 2 + 0.6;
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.ellipse(cx, T - 1.2, 5.5, 1.3, 0, 0, Math.PI * 2);
  g.fill();
  const pts: [number, number][] = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.3;
    const rr = 5.6 + (rnd() - 0.5) * 1.4;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.92]);
  }
  const grd = g.createRadialGradient(cx - 2.2, cy - 2.6, 0.5, cx, cy, 7);
  grd.addColorStop(0, lite(m.rock, 0.35));
  grd.addColorStop(0.55, m.rock);
  grd.addColorStop(1, dark(m.rock, 0.5));
  g.fillStyle = grd;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
  g.strokeStyle = dark(m.rock, 0.6);
  g.lineWidth = 0.7;
  g.stroke();
  // crack
  g.strokeStyle = dark(m.rock, 0.45);
  g.lineWidth = 0.5;
  g.beginPath();
  g.moveTo(cx + 1 + rnd(), cy - 4);
  g.lineTo(cx + rnd() * 2 - 1, cy - 1);
  g.lineTo(cx + 2 + rnd(), cy + 1.5);
  g.stroke();
  // speckles
  for (let i = 0; i < 6; i++) {
    g.fillStyle = rnd() < 0.5 ? dark(m.rock, 0.3) : lite(m.rock, 0.3);
    g.fillRect(cx - 4 + rnd() * 8, cy - 3 + rnd() * 7, 0.6, 0.6);
  }
}

function paintGem(g: CanvasRenderingContext2D, col: string, cx = T / 2, cy = T / 2, s = 1): void {
  // brilliant-style cut seen from the side: crown + pavilion facets
  g.save();
  g.translate(cx, cy);
  g.scale(s, s);
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath();
  g.ellipse(0, 5.6, 4, 0.9, 0, 0, Math.PI * 2);
  g.fill();
  const facets: [string, number[]][] = [
    [lite(col, 0.45), [-5, -1.5, -2.6, -4.5, 0, -1.5]],
    [lite(col, 0.2), [-2.6, -4.5, 2.6, -4.5, 0, -1.5]],
    [col, [2.6, -4.5, 5, -1.5, 0, -1.5]],
    [dark(col, 0.05), [-5, -1.5, 0, -1.5, 0, 5.2]],
    [dark(col, 0.35), [0, -1.5, 5, -1.5, 0, 5.2]],
  ];
  for (const [c, p] of facets) {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.closePath();
    g.fill();
  }
  g.strokeStyle = dark(col, 0.55);
  g.lineWidth = 0.55;
  g.beginPath();
  g.moveTo(-5, -1.5);
  g.lineTo(-2.6, -4.5);
  g.lineTo(2.6, -4.5);
  g.lineTo(5, -1.5);
  g.lineTo(0, 5.2);
  g.closePath();
  g.moveTo(-5, -1.5);
  g.lineTo(5, -1.5);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillRect(-2.2, -3.8, 1.6, 0.7);
  g.restore();
}

function drawHat(g: CanvasRenderingContext2D, hat: Hat, lampOn: boolean): void {
  // drawn in mole-local space, facing right, head centred near (2.5,-3)
  if (hat === 'miner' || hat === 'hard') {
    const c = hat === 'miner' ? '#e8b21c' : '#ef6c1a';
    g.fillStyle = dark(c, 0.3);
    g.fillRect(-2, -5.2, 9.5, 1.2);
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(2.6, -5.4, 4.2, 3.2, 0, Math.PI, 0);
    g.fill();
    g.fillStyle = lite(c, 0.4);
    g.fillRect(0.6, -8, 2, 0.8);
    if (hat === 'miner') {
      g.fillStyle = '#555';
      g.fillRect(5.4, -7.6, 2, 2.2);
      g.fillStyle = lampOn ? '#fff6c8' : '#aaa';
      g.fillRect(6.7, -7.3, 0.9, 1.6);
    }
  } else if (hat === 'cap') {
    g.fillStyle = '#5c5246';
    g.beginPath();
    g.ellipse(2.4, -5.6, 4, 2.4, 0, Math.PI, 0);
    g.fill();
    g.fillStyle = '#463e35';
    g.fillRect(2.4, -5.8, 5.4, 1.2);
  } else if (hat === 'bandana') {
    g.fillStyle = '#b8262c';
    g.beginPath();
    g.ellipse(2.4, -5.2, 4, 2.6, 0, Math.PI, 0);
    g.fill();
    g.fillRect(-2.6, -5.4, 2, 1);
    g.fillRect(-3.2, -4.6, 1.6, 1.8);
    g.fillStyle = '#fff';
    g.fillRect(1, -6.6, 0.7, 0.7);
    g.fillRect(3.6, -6.2, 0.7, 0.7);
  } else if (hat === 'goggles') {
    g.fillStyle = '#3a2a1c';
    g.fillRect(-1.6, -5.6, 8.4, 1.2);
    for (const gx of [2.6, 5.4]) {
      g.fillStyle = '#7a5c33';
      g.beginPath();
      g.arc(gx, -5.4, 1.6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#8fd8ea';
      g.beginPath();
      g.arc(gx, -5.4, 1, 0, Math.PI * 2);
      g.fill();
    }
  } else if (hat === 'crown') {
    g.fillStyle = '#e9b827';
    g.beginPath();
    g.moveTo(-0.6, -5);
    g.lineTo(-0.6, -8.6);
    g.lineTo(1.2, -6.8);
    g.lineTo(2.6, -9.4);
    g.lineTo(4, -6.8);
    g.lineTo(5.8, -8.6);
    g.lineTo(5.8, -5);
    g.closePath();
    g.fill();
    g.fillStyle = '#d3203c';
    g.fillRect(2.2, -6.4, 0.9, 0.9);
  }
}

function drawMole(g: CanvasRenderingContext2D, x: number, y: number, face: number, dig: number, t: number, hat: Hat, s = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(face * s, s);
  const bob = Math.sin(t * 10) * 0.3;
  // shadow
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath();
  g.ellipse(0, 6, 5.5, 1.1, 0, 0, Math.PI * 2);
  g.fill();
  // body
  const fur = '#5a3b2a';
  const grd = g.createLinearGradient(0, -5, 0, 6);
  grd.addColorStop(0, '#76513a');
  grd.addColorStop(1, '#3e271b');
  g.fillStyle = grd;
  g.beginPath();
  g.ellipse(-0.6, 1.6 + bob, 5.4, 4.4, 0, 0, Math.PI * 2);
  g.fill();
  // head
  g.fillStyle = fur;
  g.beginPath();
  g.ellipse(2.8, -1.4 + bob, 3.6, 3.2, 0, 0, Math.PI * 2);
  g.fill();
  // belly
  g.fillStyle = '#8a6650';
  g.beginPath();
  g.ellipse(0.6, 3.6 + bob, 3, 1.8, 0, 0, Math.PI * 2);
  g.fill();
  // snout & nose
  g.fillStyle = '#d7908c';
  g.beginPath();
  g.ellipse(6.4, -0.4 + bob, 1.7, 1.1, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f0b2ad';
  g.fillRect(7, -1.1 + bob, 0.9, 0.6);
  // whiskers
  g.strokeStyle = 'rgba(230,210,190,0.7)';
  g.lineWidth = 0.3;
  g.beginPath();
  g.moveTo(5.6, 0 + bob);
  g.lineTo(8.4, 0.8 + bob);
  g.moveTo(5.6, -0.6 + bob);
  g.lineTo(8.6, -0.8 + bob);
  g.stroke();
  // tiny eye
  g.fillStyle = '#111';
  g.fillRect(4, -2.4 + bob, 0.9, 0.8);
  // digging claws: big pink paddles
  const reach = dig > 0 ? Math.sin((1 - dig / 0.15) * Math.PI) * 2.4 : 0;
  g.fillStyle = '#e6a3a0';
  g.beginPath();
  g.ellipse(4.2 + reach, 3.6 + bob, 1.8, 1.3, -0.3, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#f7e6d6';
  g.lineWidth = 0.4;
  g.beginPath();
  for (let i = 0; i < 3; i++) {
    g.moveTo(5.4 + reach, 2.8 + i * 0.7 + bob);
    g.lineTo(6.6 + reach, 2.6 + i * 0.8 + bob);
  }
  g.stroke();
  g.fillStyle = '#d68f8c';
  g.fillRect(-4.6, 5 + bob, 2.4, 1.2);
  g.translate(0, bob);
  drawHat(g, hat, true);
  g.restore();
}

function drawBeetle(g: CanvasRenderingContext2D, x: number, y: number, dir: Dir, t: number): void {
  g.save();
  g.translate(x, y);
  const ang = dir === 'up' ? -Math.PI / 2 : dir === 'down' ? Math.PI / 2 : dir === 'left' ? Math.PI : 0;
  g.rotate(ang);
  const leg = Math.sin(t * 16) * 0.9;
  g.strokeStyle = '#141414';
  g.lineWidth = 0.7;
  g.beginPath();
  for (let i = -1; i <= 1; i++) {
    const o = i % 2 === 0 ? leg : -leg;
    g.moveTo(i * 2, -2.5);
    g.lineTo(i * 2 + o, -5.6);
    g.moveTo(i * 2, 2.5);
    g.lineTo(i * 2 - o, 5.6);
  }
  g.stroke();
  // carapace
  const grd = g.createLinearGradient(-4, -4, 3, 4);
  grd.addColorStop(0, '#3c6a52');
  grd.addColorStop(0.45, '#1b2a3d');
  grd.addColorStop(1, '#0d0f16');
  g.fillStyle = grd;
  g.beginPath();
  g.ellipse(-0.8, 0, 4.6, 3.8, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#06070a';
  g.lineWidth = 0.5;
  g.beginPath();
  g.moveTo(-5.2, 0);
  g.lineTo(3.4, 0);
  g.stroke();
  // sheen
  g.fillStyle = 'rgba(190,255,220,0.55)';
  g.beginPath();
  g.ellipse(-2, -1.9, 1.8, 0.6, -0.2, 0, Math.PI * 2);
  g.fill();
  // head + mandibles
  g.fillStyle = '#0f1218';
  g.beginPath();
  g.ellipse(4.2, 0, 1.8, 1.9, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#6b4a2a';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(5.4, -1);
  g.lineTo(6.8, -0.3);
  g.moveTo(5.4, 1);
  g.lineTo(6.8, 0.3);
  g.stroke();
  g.fillStyle = '#ff4433';
  g.fillRect(4.6, -1.2, 0.7, 0.7);
  g.fillRect(4.6, 0.5, 0.7, 0.7);
  g.restore();
}

interface Tiles {
  dirt: HTMLCanvasElement[][];
  wall: HTMLCanvasElement[];
  timber: HTMLCanvasElement;
  rock: HTMLCanvasElement[];
  gem: HTMLCanvasElement;
}
const tileCache = new Map<string, Tiles>();
function tilesFor(m: Mine, gem: Gem): Tiles {
  const k = `${m.id}/${gem.id}`;
  const hit = tileCache.get(k);
  if (hit) return hit;
  const rnd = seeded(hh(m.id.length, m.id.charCodeAt(0)));
  const dirt: HTMLCanvasElement[][] = [];
  for (let r = 0; r < ROWS; r++) {
    const base = soilAt(m, r);
    dirt.push([0, 1, 2].map(() => bake((g) => paintDirt(g, m, base, rnd, r <= 1))));
  }
  const t: Tiles = {
    dirt,
    wall: [0, 1, 2, 3].map(() => bake((g) => paintWall(g, m, rnd, false))),
    timber: bake((g) => paintWall(g, m, rnd, true)),
    rock: [0, 1, 2].map(() => bake((g) => paintRock(g, m, rnd))),
    gem: bake((g) => paintGem(g, gem.c)),
  };
  tileCache.set(k, t);
  return t;
}

// ---------- levels (all solver-verified) ----------
const STAGES: string[][] = [
  [
    '#################',
    '#P....*....O...*#',
    '#.###.###.###.#.#',
    '#..*.....O.....*#',
    '#.#####.###.###.#',
    '#*..O..*...*....#',
    '#.###.#####.###.#',
    '#...*.....O...*.#',
    '#.##.####.####..#',
    '#..O..*.....*...#',
    '#.####.###.####.#',
    '#.*..O....*..O.*#',
    '#.###.#.#.#.###.#',
    '#...*..*..*....E#',
    '#################',
  ],
  [
    '#################',
    '#P...*...O...*..#',
    '#.##.###.###.##.#',
    '#.*..#..*..#..*.#',
    '#.##.#.###.#.##.#',
    '#....#..O..#....#',
    '##.#######.####.#',
    '#O.#..*..*.#..O.#',
    '#B.#.#####.#..B.#',
    '####.#.*.#.######',
    '#..*.#...#..*...#',
    '#.##.##.##.###.##',
    '#.*....*.....*..#',
    '#..O..*..O..*..E#',
    '#################',
  ],
  [
    '#################',
    '#P.O.*.O.*.O.*..#',
    '#.#.#.#.#.#.#.#.#',
    '#.*.....*.....*.#',
    '#.###.#####.###.#',
    '#...O..*.*..O...#',
    '##.###.###.###.##',
    '#*..*.......*..*#',
    '#.#####.#.#####.#',
    '#..O.*..#..*.O..#',
    '#.###.#####.###.#',
    '#.*.B.#.*.#.B.*.#',
    '#.###.#.#.#.###.#',
    '#E....*...*....*#',
    '#################',
  ],
  [
    '#################',
    '#P..O.O.O.O.O...#',
    '#...*.*.*.*.*...#',
    '#.#############.#',
    '#.*...O...O...*.#',
    '#.#.#.*.#.*.#.#.#',
    '#...#...#...#...#',
    '###.#.#####.#.###',
    '#...*..O.O..*...#',
    '#.#####...#####.#',
    '#.*.O.......O.*.#',
    '#.#.###.#.###.#.#',
    '#B#..*..#..*..#B#',
    '###..O..E..O..###',
    '#################',
  ],
  [
    '#################',
    '#P.*..#...*..O..#',
    '#.##..#.##.##.#.#',
    '#..O..#..*..#.*.#',
    '##.##.###.#.#.#.#',
    '#*.#...O..#...#.#',
    '#..#.#####.####.#',
    '#.*..*..*......*#',
    '####.#.####.##.##',
    '#..O.#..*.#..*..#',
    '#.##.###.##.##.##',
    '#.*....O.....O..#',
    '#.#####.###.###.#',
    '#*..B...E....*..#',
    '#################',
  ],
  [
    '#################',
    '#P..*..O..*..O.*#',
    '#.#.#.###.#.###.#',
    '#.*...*.O.*...*.#',
    '#.###.#...#.###.#',
    '#..O..#.*.#..O..#',
    '##.##.##.##.##.##',
    '#*..*.......*..*#',
    '#.#O#.#####.#O#.#',
    '#.#B#..*.*..#B#.#',
    '#.###.##.##.###.#',
    '#..*.O.....O.*..#',
    '#.####.#.#.####.#',
    '#*...*..E..*...*#',
    '#################',
  ],
];

// ---------- shop ----------
const previewBg = (g: CanvasRenderingContext2D, w: number, h: number, m: Mine): void => {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, m.soilTop);
  grd.addColorStop(1, m.soilBot);
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  g.fillStyle = m.tunnel;
  g.fillRect(0, h * 0.3, w, h * 0.5);
};
const mineItem = (m: Mine, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `mine_${m.id}`,
  cat: 'mine',
  name: m.name,
  price,
  challenge,
  draw: (g, w, h) => {
    const tl = tilesFor(m, GEMS[0]);
    const n = Math.ceil(w / T) + 1;
    const s = h / (T * 3);
    g.save();
    g.scale(s, s);
    for (let c = 0; c < n / s; c++) {
      g.drawImage(c % 4 === 0 ? tl.timber : tl.wall[c % 4], c * T, 0, T, T);
      g.drawImage(tl.dirt[6][c % 3], c * T, T, T, T);
      g.drawImage(tl.dirt[12][c % 3], c * T, T * 2, T, T);
    }
    g.drawImage(tl.rock[0], T * 1, T, T, T);
    g.restore();
  },
});
const gemItem = (gem: Gem, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `gem_${gem.id}`,
  cat: 'gem',
  name: gem.name,
  price,
  challenge,
  draw: (g, w, h) => {
    previewBg(g, w, h, MINES[0]);
    paintGem(g, gem.c, w / 2, h / 2, h / 16);
  },
});
const hatItem = (hat: Hat, name: string, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `hat_${hat}`,
  cat: 'hat',
  name,
  price,
  challenge,
  draw: (g, w, h) => {
    previewBg(g, w, h, MINES[0]);
    drawMole(g, w / 2 - h * 0.05, h * 0.6, 1, 0, 0, hat, h / 18);
  },
});

export const diggingJimShop: ShopSpec = {
  currency: 'nuggets',
  categories: [
    { id: 'hat', label: 'Headgear' },
    { id: 'mine', label: 'Mines' },
    { id: 'gem', label: 'Gems' },
  ],
  items: [
    hatItem('miner', 'Miner Lamp', 0),
    hatItem('hard', 'Hard Hat', 90),
    hatItem('cap', 'Flat Cap', 120),
    hatItem('bandana', 'Bandana', 150),
    hatItem('goggles', 'Aviator Goggles', 220),
    hatItem('crown', 'Mole King', 0, { text: 'Clear the Mother Lode', stat: 'cavern', target: 6 }),
    mineItem(MINES[0], 0),
    mineItem(MINES[1], 160),
    mineItem(MINES[2], 200),
    mineItem(MINES[3], 240),
    mineItem(MINES[4], 280),
    mineItem(MINES[5], 0, { text: 'Squash 10 beetles', stat: 'beetles', target: 10 }),
    gemItem(GEMS[0], 0),
    gemItem(GEMS[1], 80),
    gemItem(GEMS[2], 80),
    gemItem(GEMS[3], 120),
    gemItem(GEMS[4], 120),
    gemItem(GEMS[5], 0, { text: 'Reach cavern 4', stat: 'cavern', target: 3 }),
  ],
  defaults: ['hat_miner', 'mine_loam', 'gem_emerald'],
  roulette: { price: 100 },
};

// ---------- game ----------
interface Bug {
  r: number;
  c: number;
  dir: Dir;
}
const VEC: Record<Dir, [number, number]> = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
const LEFT_OF: Record<Dir, Dir> = { up: 'left', left: 'down', down: 'right', right: 'up' };
const RIGHT_OF: Record<Dir, Dir> = { up: 'right', right: 'down', down: 'left', left: 'up' };

export const diggingJimGame: GameModule = {
  shop: diggingJimShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const stage = createStage(container, { width: W, height: BASE_H, pixel: false, flex: 'height', flexMin: BASE_H, flexMax: 430, border: '#120c08' });
    const ctx = stage.ctx;
    void loadFont(`16px ${F}`);
    const fx = new Particles();

    let mine = MINES[0];
    let gemC = GEMS[0];
    let hat: Hat = 'miner';
    let tiles = tilesFor(mine, gemC);
    const applyCosmetics = (): void => {
      mine = MINES.find((m) => `mine_${m.id}` === equippedItem(ID, diggingJimShop, 'mine').id) ?? MINES[0];
      gemC = GEMS.find((m) => `gem_${m.id}` === equippedItem(ID, diggingJimShop, 'gem').id) ?? GEMS[0];
      hat = equippedItem(ID, diggingJimShop, 'hat').id.slice(4) as Hat;
      tiles = tilesFor(mine, gemC);
    };
    applyCosmetics();

    let level = 0;
    let stageIdx = 0;
    let grid: string[][] = [];
    let pr = 1;
    let pc = 1;
    let dr = 1;
    let dc = 1;
    let face = 1;
    let digT = 0;
    let bugs: Bug[] = [];
    let falling = new Set<string>();
    let gems = 0;
    let gemsNeed = 0;
    let score = 0;
    let lives = 3;
    let time = 150;
    let alive = true;
    let deadT = 0;
    let physT = 0;
    let bugT = 0;
    let moveT = 0;
    let queue: Dir[] = [];
    let held: Dir | null = null;
    let t = 0;
    let hurt = 0;
    let msg = '';
    let sub = '';
    let msgT = 0;
    let squashed = 0;
    let controlMode: ControlMode = storage.getSettings().controlMode;
    let clearing = false;
    let ended = false;

    const key = (r: number, c: number): string => `${r},${c}`;
    const oy = (): number => HUD + Math.max(0, Math.floor((stage.h - BASE_H) / 2));
    const cx = (c: number): number => OX + c * T + T / 2;
    const cy = (r: number): number => oy() + r * T + T / 2;

    const loadStage = (idx: number, keepScore: boolean): void => {
      level = idx;
      stageIdx = idx % STAGES.length;
      const loop = Math.floor(idx / STAGES.length);
      grid = STAGES[stageIdx].map((row) => row.split(''));
      bugs = [];
      let total = 0;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = grid[r][c];
          if (ch === 'P') {
            pr = r;
            pc = c;
            grid[r][c] = ' ';
          } else if (ch === 'B') {
            bugs.push({ r, c, dir: 'left' });
            grid[r][c] = ' ';
          } else if (ch === '*') total++;
        }
      }
      dr = pr;
      dc = pc;
      gems = 0;
      gemsNeed = Math.ceil(total * 0.75);
      falling = new Set();
      if (!keepScore) {
        score = 0;
        lives = 3;
        squashed = 0;
      }
      time = Math.max(90, 150 - loop * 20);
      alive = true;
      deadT = 0;
      queue = [];
      held = null;
      clearing = false;
      ended = false;
      msg = `CAVERN ${idx + 1}`;
      sub = NAMES[stageIdx];
      msgT = 1.8;
      fx.clear();
      callbacks.onScore(score);
    };

    const die = (why: string): void => {
      if (!alive) return;
      alive = false;
      deadT = 0;
      hurt = 0.5;
      msg = why;
      sub = lives > 1 ? `${lives - 1} LAMP${lives - 1 === 1 ? '' : 'S'} LEFT` : 'LAST LAMP OUT';
      msgT = 2;
      lives--;
      audio.play('hurt');
      haptics.heavy();
      fx.burst(cx(pc), cy(pr), 22, ['#76513a', '#e6a3a0', '#e8b21c', soilAt(mine, pr)], 60, 0.8, 1.6, 90);
    };

    const tryMove = (d: Dir): void => {
      if (!alive || clearing) return;
      const [vr, vc] = VEC[d];
      if (vc) face = vc;
      const nr = pr + vr;
      const nc = pc + vc;
      const tile = grid[nr]?.[nc];
      if (!tile || tile === '#') return;
      if (tile === 'O') {
        if (vr === 0 && grid[nr][nc + vc] === ' ' && !bugs.some((b) => b.r === nr && b.c === nc + vc)) {
          grid[nr][nc + vc] = 'O';
          grid[nr][nc] = ' ';
          pr = nr;
          pc = nc;
          digT = 0.15;
          audio.play('woodHit');
          haptics.light();
        }
        return;
      }
      if (tile === 'E') {
        if (gems >= gemsNeed) {
          clearing = true;
          const bonus = 300 + Math.floor(time) * 5;
          score += bonus;
          callbacks.onScore(score);
          audio.play('victory');
          haptics.success();
          pr = nr;
          pc = nc;
          shop.maxStat(ID, 'cavern', level + 1);
          const coins = gems * 2 + 10 + Math.floor(time / 10);
          msg = 'CAVERN CLEARED';
          sub = `TIME BONUS ${bonus}`;
          msgT = 2;
          window.setTimeout(() => {
            if (ended) return;
            ended = true;
            callbacks.onGameOver({
              score,
              won: true,
              coins,
              label: `${NAMES[stageIdx]} cleared · time bonus ${bonus}`,
              nextLevel: () => loadStage(level + 1, true),
            });
          }, 900);
        } else {
          msg = `${gemsNeed - gems} MORE GEMS`;
          sub = 'THE LIFT IS LOCKED';
          msgT = 1.3;
          audio.play('tap');
        }
        return;
      }
      if (tile === '*') {
        gems++;
        score += 100;
        fx.burst(cx(nc), cy(nr), 10, [gemC.c, lite(gemC.c, 0.6), '#ffffff'], 45, 0.45, 1.2, 0);
        audio.play('coin');
        haptics.light();
        if (gems === gemsNeed) {
          msg = 'LIFT UNLOCKED';
          sub = 'HEAD FOR THE CAGE';
          msgT = 1.6;
          audio.play('combo');
        }
      } else if (tile === '.') {
        score += 5;
        digT = 0.15;
        fx.burst(cx(nc), cy(nr), 5, [soilAt(mine, nr), mine.fleck, dark(soilAt(mine, nr), 0.3)], 32, 0.35, 1.3, 70);
      }
      grid[nr][nc] = ' ';
      pr = nr;
      pc = nc;
      callbacks.onScore(score);
      if (bugs.some((b) => b.r === pr && b.c === pc)) die('BITTEN BY A BEETLE');
    };

    const stepPhysics = (): void => {
      const next = new Set<string>();
      const moved = new Set<string>();
      for (let r = ROWS - 2; r >= 1; r--) {
        for (let c = 1; c < COLS - 1; c++) {
          const tile = grid[r][c];
          if ((tile !== 'O' && tile !== '*') || moved.has(key(r, c))) continue;
          const below = grid[r + 1][c];
          const wasFalling = falling.has(key(r, c));
          const playerBelow = r + 1 === pr && c === pc && alive;
          const bugBelow = bugs.findIndex((b) => b.r === r + 1 && b.c === c);
          if (wasFalling && playerBelow) {
            die(tile === 'O' ? 'FLATTENED BY A BOULDER' : 'BONKED BY A GEM');
            return;
          }
          if (wasFalling && bugBelow >= 0) {
            bugs.splice(bugBelow, 1);
            grid[r + 1][c] = '*';
            score += 200;
            squashed++;
            shop.addStat(ID, 'beetles');
            fx.burst(cx(c), cy(r + 1), 16, ['#3c6a52', '#1b2a3d', gemC.c, '#ffffff'], 60, 0.55, 1.4, 40);
            audio.play('pigPop');
            haptics.medium();
            continue;
          }
          if (below === ' ' && !playerBelow && bugBelow < 0) {
            grid[r + 1][c] = tile;
            grid[r][c] = ' ';
            next.add(key(r + 1, c));
            moved.add(key(r + 1, c));
            continue;
          }
          if (wasFalling && below !== ' ') {
            audio.play(tile === 'O' ? 'woodHit' : 'marbleClick');
            if (tile === 'O') fx.burst(cx(c), cy(r) + T / 2, 4, [mine.rock, soilAt(mine, r)], 25, 0.3, 1.2, 60);
          }
          if (below === 'O' || below === '*') {
            for (const sc of [-1, 1]) {
              const nc = c + sc;
              if (grid[r][nc] === ' ' && grid[r + 1][nc] === ' ' && !(r === pr && nc === pc) && !(r + 1 === pr && nc === pc)) {
                grid[r][nc] = tile;
                grid[r][c] = ' ';
                next.add(key(r, nc));
                moved.add(key(r, nc));
                break;
              }
            }
          }
        }
      }
      falling = next;
    };

    const stepBugs = (): void => {
      for (const b of bugs) {
        const order = [LEFT_OF[b.dir], b.dir, RIGHT_OF[b.dir], RIGHT_OF[RIGHT_OF[b.dir]]];
        for (const d of order) {
          const [vr, vc] = VEC[d];
          const nr = b.r + vr;
          const nc = b.c + vc;
          if (grid[nr]?.[nc] === ' ' && !bugs.some((o) => o !== b && o.r === nr && o.c === nc)) {
            b.r = nr;
            b.c = nc;
            b.dir = d;
            break;
          }
        }
        if (b.r === pr && b.c === pc && alive) die('BITTEN BY A BEETLE');
      }
    };

    const step = (dt: number): void => {
      t += dt;
      fx.update(dt);
      if (msgT > 0) msgT -= dt;
      if (hurt > 0) hurt -= dt;
      digT = Math.max(0, digT - dt);
      const k = Math.min(1, dt * 22);
      dr += (pr - dr) * k;
      dc += (pc - dc) * k;
      if (!alive) {
        deadT += dt;
        if (deadT > 1.8) {
          if (lives <= 0) {
            alive = true;
            clearing = true;
            if (!ended) {
              ended = true;
              audio.play('gameover');
              callbacks.onGameOver({ score, label: `Out of lamps in ${NAMES[stageIdx]}`, coins: Math.floor(score / 250) + squashed * 3 });
            }
          } else {
            const keep = score;
            const l = lives;
            loadStage(level, true);
            score = keep;
            lives = l;
            callbacks.onScore(score);
          }
        }
        return;
      }
      if (clearing) return;
      time -= dt;
      if (time <= 0) {
        time = 0;
        die('LAMP OIL RAN OUT');
        return;
      }
      moveT -= dt;
      if (moveT <= 0) {
        const d = queue.shift() ?? held;
        if (d) {
          tryMove(d);
          moveT = 0.13;
        }
      }
      physT += dt;
      if (physT >= 0.14) {
        physT = 0;
        stepPhysics();
      }
      bugT += dt;
      if (bugT >= 0.32) {
        bugT = 0;
        stepBugs();
      }
    };

    const isSolid = (r: number, c: number): boolean => {
      const ch = grid[r]?.[c];
      return ch === '.' || ch === '#';
    };

    const drawExit = (x: number, y: number, open: boolean): void => {
      const tb = mine.timber;
      ctx.fillStyle = mine.tunnel;
      ctx.fillRect(x, y, T, T);
      if (open) {
        const p = 0.6 + Math.sin(t * 4) * 0.2;
        const grd = ctx.createRadialGradient(x + T / 2, y + T / 2, 1, x + T / 2, y + T / 2, T);
        grd.addColorStop(0, `rgba(255,214,120,${p})`);
        grd.addColorStop(1, 'rgba(255,214,120,0)');
        ctx.fillStyle = grd;
        ctx.fillRect(x - T / 2, y - T / 2, T * 2, T * 2);
        // cage bars
        ctx.strokeStyle = '#3a3a3a';
        ctx.lineWidth = 0.8;
        for (let i = 1; i < 4; i++) {
          ctx.beginPath();
          ctx.moveTo(x + i * 3.5, y + 2);
          ctx.lineTo(x + i * 3.5, y + T - 1);
          ctx.stroke();
        }
        ctx.fillStyle = '#fff2c4';
        ctx.beginPath();
        const ay = y + 5 + Math.sin(t * 6) * 1;
        ctx.moveTo(x + T / 2, ay - 3);
        ctx.lineTo(x + T / 2 + 3, ay + 1);
        ctx.lineTo(x + T / 2 - 3, ay + 1);
        ctx.fill();
      } else {
        // boarded-up shaft
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i % 2 ? dark(tb, 0.15) : tb;
          ctx.fillRect(x + 1, y + 2 + i * 4, T - 2, 3.2);
        }
        ctx.strokeStyle = dark(tb, 0.45);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 1, y + 2);
        ctx.lineTo(x + T - 1, y + T - 1);
        ctx.stroke();
        ctx.fillStyle = '#8e8e8e';
        ctx.fillRect(x + T / 2 - 1.6, y + T / 2 - 0.5, 3.2, 3);
        ctx.strokeStyle = '#8e8e8e';
        ctx.beginPath();
        ctx.arc(x + T / 2, y + T / 2 - 0.5, 1.2, Math.PI, 0);
        ctx.stroke();
      }
      // timber frame
      ctx.fillStyle = dark(tb, 0.3);
      ctx.fillRect(x, y, 1.6, T);
      ctx.fillRect(x + T - 1.6, y, 1.6, T);
      ctx.fillStyle = tb;
      ctx.fillRect(x - 1, y, T + 2, 2);
    };

    const render = (): void => {
      const H = stage.h;
      const Y = oy();
      // backdrop: deep earth
      ctx.fillStyle = '#120c08';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = dark(mine.soilBot, 0.55);
      ctx.fillRect(OX - 2, Y - 2, COLS * T + 4, ROWS * T + 4);
      const open = gems >= gemsNeed;
      const sparkleOn = (r: number, c: number): boolean => (Math.floor(t * 1.5) + hh(r, c)) % 7 === 0;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = grid[r][c];
          const x = OX + c * T;
          const y = Y + r * T;
          const h = hh(r, c);
          if (ch === '.') ctx.drawImage(tiles.dirt[r][h % 3], x, y, T, T);
          else if (ch === '#') {
            const interior = r > 0 && r < ROWS - 1 && c > 0 && c < COLS - 1;
            ctx.drawImage(interior && h % 5 === 0 ? tiles.timber : tiles.wall[h % 4], x, y, T, T);
          } else if (ch === 'E') drawExit(x, y, open);
          else {
            // dug tunnel with crumbly edges where it meets solid ground
            ctx.fillStyle = mine.tunnel;
            ctx.fillRect(x, y, T, T);
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            if (isSolid(r - 1, c)) ctx.fillRect(x, y, T, 2.2);
            if (isSolid(r, c - 1)) ctx.fillRect(x, y, 1.4, T);
            ctx.fillStyle = 'rgba(255,255,255,0.05)';
            if (isSolid(r + 1, c)) ctx.fillRect(x, y + T - 1.2, T, 1.2);
            if (ch === 'O') ctx.drawImage(tiles.rock[h % 3], x, y, T, T);
            else if (ch === '*') {
              const bob = Math.sin(t * 3 + c) * 0.5;
              ctx.drawImage(tiles.gem, x, y + bob, T, T);
              if (sparkleOn(r, c)) {
                ctx.fillStyle = '#ffffff';
                const sx = x + 4 + (h % 5);
                const sy = y + 3 + bob;
                ctx.fillRect(sx - 1.5, sy - 0.25, 3, 0.5);
                ctx.fillRect(sx - 0.25, sy - 1.5, 0.5, 3);
              }
            }
          }
        }
      }
      for (const b of bugs) drawBeetle(ctx, cx(b.c), cy(b.r), b.dir, t);
      if (alive || Math.floor(deadT * 8) % 2 === 0) {
        if (alive || deadT < 1.2) drawMole(ctx, OX + dc * T + T / 2, Y + dr * T + T / 2 - 0.5, face, digT, t, hat);
      }
      fx.draw(ctx);

      // lamplight: everything far from the mole sinks into shadow (gems keep a glint)
      const lx = OX + dc * T + T / 2;
      const ly = Y + dr * T + T / 2;
      const lamp = ctx.createRadialGradient(lx, ly, 26, lx, ly, 150);
      lamp.addColorStop(0, 'rgba(10,6,3,0)');
      lamp.addColorStop(1, 'rgba(10,6,3,0.55)');
      ctx.fillStyle = lamp;
      ctx.fillRect(OX, Y, COLS * T, ROWS * T);
      if (mine.glow) {
        ctx.fillStyle = `rgba(255,90,20,${0.05 + Math.sin(t * 1.3) * 0.02})`;
        ctx.fillRect(OX, Y, COLS * T, ROWS * T);
      }
      if (hurt > 0) {
        ctx.fillStyle = `rgba(160,20,10,${hurt * 0.5})`;
        ctx.fillRect(0, 0, W, H);
      }

      // ---------- HUD: timber header plank ----------
      const hy = Y - HUD;
      const plank = (py: number, ph: number): void => {
        ctx.fillStyle = '#5a3a1e';
        ctx.fillRect(0, py, W, ph);
        ctx.fillStyle = '#6d4724';
        ctx.fillRect(0, py + 1, W, ph * 0.45);
        ctx.fillStyle = '#2d1c0e';
        ctx.fillRect(0, py + ph - 1.5, W, 1.5);
        ctx.fillStyle = '#b5b0a5';
        for (const nx of [4, W - 6]) ctx.fillRect(nx, py + ph / 2 - 1, 2, 2);
      };
      plank(hy + 2, HUD - 6);
      paintGem(ctx, gemC.c, 18, hy + 12, 0.95);
      ftext(ctx, `${gems}/${gemsNeed}`, 28, hy + 6, { font: F, size: 13, color: open ? '#ffe08a' : '#f3e6cf', stroke: '#1a0f06', strokeWidth: 3 });
      const low = time < 20;
      ftext(ctx, `${Math.ceil(time)}`, W / 2, hy + 6, { font: F, size: 13, align: 'center', color: low ? '#ff7a5a' : '#f3e6cf', stroke: '#1a0f06', strokeWidth: 3 });
      // oil-lamp gauge beside the timer
      const gx = W / 2 + 18;
      ctx.fillStyle = '#2d1c0e';
      ctx.fillRect(gx, hy + 9, 26, 5);
      ctx.fillStyle = low ? '#ff7a5a' : '#e8b21c';
      ctx.fillRect(gx + 1, hy + 10, 24 * Math.max(0, time / 150), 3);
      ftext(ctx, String(score), W - 10, hy + 6, { font: F, size: 13, align: 'right', color: '#f3e6cf', stroke: '#1a0f06', strokeWidth: 3 });

      // ---------- footer ----------
      const fy = Y + ROWS * T + 3;
      plank(fy, FOOT - 6);
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = i < lives ? 1 : 0.25;
        ctx.save();
        ctx.translate(12 + i * 15, fy + 13);
        drawHat(ctx, 'miner', i < lives);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      ftext(ctx, `${level + 1}. ${NAMES[stageIdx]}`, W - 10, fy + 4, { font: F, size: 11, align: 'right', color: '#e6d3b0', stroke: '#1a0f06', strokeWidth: 3 });
      if (controlMode === 'swipe' && H > BASE_H + 20) ftext(ctx, 'SWIPE TO DIG', W / 2, fy + FOOT + 2, { font: F, size: 10, align: 'center', color: '#7a5a3a' });

      // ---------- message plate ----------
      if (msgT > 0) {
        const a = Math.min(1, msgT * 3);
        ctx.globalAlpha = a;
        const pw = 170;
        const ph = sub ? 42 : 28;
        const px = W / 2 - pw / 2;
        const py = Y + ROWS * T * 0.42 - ph / 2;
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(px + 3, py + 3, pw, ph);
        ctx.fillStyle = '#e9dcbc';
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = '#6d4724';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);
        ftext(ctx, msg, W / 2, py + 6, { font: F, size: 15, align: 'center', color: '#3a2412' });
        if (sub) ftext(ctx, sub, W / 2, py + 25, { font: F, size: 10, align: 'center', color: '#7a4a22' });
        ctx.globalAlpha = 1;
      }
    };

    const press = (d: Dir): void => {
      audio.unlock();
      if (queue.length < 2) queue.push(d);
    };
    const unbindS = bindSwipe(container, press, undefined, 18);
    const unbindK = bindKeys(
      (code) => {
        const d = keyToDir(code);
        if (d) {
          press(d);
          held = d;
        }
      },
      (code) => {
        if (keyToDir(code) === held) held = null;
      },
    );

    const loop = createFixedStepLoop(1 / 60, step, render);
    loadStage(0, false);
    return {
      start: () => {
        loadStage(0, false);
        loop.start();
      },
      pause: () => loop.pause(),
      resume: () => loop.resume(),
      restart: () => {
        loadStage(level, false);
        loop.resume();
      },
      destroy: () => {
        loop.stop();
        unbindS();
        unbindK();
        stage.destroy();
      },
      sendDirection: press,
      onControlModeChange: (m) => {
        controlMode = m;
      },
      applyCosmetics,
    };
  },
};
