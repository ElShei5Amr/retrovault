// MARBLE DRIFT — roll a critter-in-a-glass-orb across floating isometric dioramas before the clock runs out.
// Grounded model-railway look: real materials per course (turf over soil, packed snow and ice, banded sandstone,
// workshop planks, cobbled sky-fort), soft contact shadows and a distant landscape below.
// Every course is checked with a physics-exact bot (scratch tooling) so each can be finished with time to spare.
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { FONTS, loadFont } from '../engine/fonts';
import { haptics } from '../engine/haptics';
import { bindKeys, bindPointer, clamp, createStage, ftext, Particles, seeded } from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import type { GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const ID = 'hamster-ball';
const F = FONTS.marble;
const TW = 36; // iso tile width (px)
const TH = 18; // iso tile height
const SIDE = 14; // block thickness
const RAIL = 9; // rail blocks stand this much taller
const R = 0.3; // ball radius in tiles
const RES = 2;

// Legend: . floor  S start  G goal  * gem(+5s)  ~ ice  x crumble  > < v ^ boost pads  # rail block  c checkpoint  (space) void
interface CourseDef {
  name: string;
  time: number;
  map: string[];
}
const COURSES: CourseDef[] = [
  { name: 'MEADOW WARM-UP', time: 40, map: [
    'S...      ',
    '....      ',
    '..*.      ',
    ' ...      ',
    ' .........',
    ' ....  ...',
    '       ...',
    '       c..',
    '       ...',
    '  ....*...',
    '  ....    ',
    '  ..G.    ',
  ] },
  { name: 'THIN ICE', time: 45, map: [
    'S...~~~~...  ',
    '....~~~~...  ',
    '####~~~~.*.  ',
    '    ####...  ',
    '        .c.  ',
    ' ...~~~~...  ',
    ' ...~~~~~~.  ',
    ' ...######   ',
    ' ..~~~~~~~...',
    ' .*~~~~~~~...',
    ' ##########G.',
  ] },
  { name: 'CRUMBLE CANYON', time: 45, map: [
    'S..xxxxx..  ',
    '...xxxxx..  ',
    '.*.     xx  ',
    '        xx  ',
    '        .c  ',
    '  ..xxxx..  ',
    '  ..xxxx..  ',
    '  xx        ',
    '  xx   ..*. ',
    '  xxxxxx... ',
    '  xxxxxx.G. ',
  ] },
  { name: 'BOOST WORKS', time: 40, map: [
    'S..>>>>....#',
    '...>>>>....#',
    '.*       vv ',
    '         vv ',
    '         ..c',
    '         .. ',
    '  #....<<<< ',
    '  #....<<<< ',
    '   vv       ',
    '   vv  ...*.',
    '   .>>>>>..#',
    '   .>>>>>.G#',
  ] },
  { name: 'SKY GAUNTLET', time: 55, map: [
    'S..>>>...    ',
    '...>>>...    ',
    '      .xx    ',
    '      .xx *. ',
    '   ...~~~~c. ',
    '   ...~~~~.. ',
    '   vv######  ',
    '   vv  ..xx. ',
    '   ..  ..xx. ',
    '   ..>>..  . ',
    '   ......  . ',
    '   *.  .<<<. ',
    '   xx  .<<<. ',
    '   xx~~~~~.G ',
    '     ######  ',
  ] },
];

// ---------- materials ----------
interface Mat {
  id: string;
  topA: string;
  topB: string;
  sideL: string;
  sideR: string;
  band: string;
  rail: string;
  railTop: string;
  sky: [string, string];
  far: string;
  near: string;
  deco: 'tuft' | 'snow' | 'pebble' | 'plank' | 'cobble';
}
const MATS: Mat[] = [
  { id: 'meadow', topA: '#7cc35a', topB: '#71b651', sideL: '#8a5a36', sideR: '#6d4428', band: '#5a3820', rail: '#9a7b58', railTop: '#c9a77a', sky: ['#8fd0f2', '#d8f0fb'], far: '#9cc7a0', near: '#6fae6a', deco: 'tuft' },
  { id: 'glacier', topA: '#eef6fb', topB: '#e2eef6', sideL: '#86b7d6', sideR: '#6497bb', band: '#b5d8ec', rail: '#a7c3d6', railTop: '#ffffff', sky: ['#9ec4e3', '#eaf3fa'], far: '#c7dcea', near: '#a9c8de', deco: 'snow' },
  { id: 'canyon', topA: '#e3b47c', topB: '#d9a86f', sideL: '#c06a3e', sideR: '#9c4f2c', band: '#e08a56', rail: '#8f5a3a', railTop: '#b77a52', sky: ['#f0a86a', '#fbe0b0'], far: '#d79a6c', near: '#c27b4e', deco: 'pebble' },
  { id: 'workshop', topA: '#c99560', topB: '#bd8955', sideL: '#7a5232', sideR: '#5e3e24', band: '#4b311c', rail: '#7d8590', railTop: '#b6bec8', sky: ['#3b3f4a', '#5c6170'], far: '#4c515e', near: '#41454f', deco: 'plank' },
  { id: 'skyfort', topA: '#bdb7aa', topB: '#b2ac9f', sideL: '#857e72', sideR: '#6a6459', band: '#5a544a', rail: '#6c6a74', railTop: '#9a98a4', sky: ['#5a7fc0', '#c4d8f2'], far: '#e9f0fa', near: '#ffffff', deco: 'cobble' },
];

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

const diamond = (g: CanvasRenderingContext2D, y: number): void => {
  g.beginPath();
  g.moveTo(TW / 2, y);
  g.lineTo(TW, y + TH / 2);
  g.lineTo(TW / 2, y + TH);
  g.lineTo(0, y + TH / 2);
  g.closePath();
};

type Kind = 'floorA' | 'floorB' | 'ice' | 'crumble' | 'rail' | 'pad' | 'goal';
function bakeBlock(m: Mat, kind: Kind, seed: number): HTMLCanvasElement {
  const raise = kind === 'rail' ? RAIL : 0;
  const c = document.createElement('canvas');
  c.width = TW * RES;
  c.height = (TH + SIDE + RAIL) * RES;
  const g = c.getContext('2d')!;
  g.scale(RES, RES);
  const rnd = seeded(seed);
  const y0 = RAIL - raise; // top vertex y inside the canvas
  const depth = SIDE + raise;
  const isIce = kind === 'ice';
  const sideL = kind === 'rail' ? m.rail : isIce ? '#7fb8dc' : m.sideL;
  const sideR = kind === 'rail' ? mix(m.rail, '#000000', 0.25) : isIce ? '#5a96c2' : m.sideR;
  // left face
  g.fillStyle = sideL;
  g.beginPath();
  g.moveTo(0, y0 + TH / 2);
  g.lineTo(TW / 2, y0 + TH);
  g.lineTo(TW / 2, y0 + TH + depth);
  g.lineTo(0, y0 + TH / 2 + depth);
  g.closePath();
  g.fill();
  // right face
  g.fillStyle = sideR;
  g.beginPath();
  g.moveTo(TW, y0 + TH / 2);
  g.lineTo(TW / 2, y0 + TH);
  g.lineTo(TW / 2, y0 + TH + depth);
  g.lineTo(TW, y0 + TH / 2 + depth);
  g.closePath();
  g.fill();
  // strata / plank / brick lines on the sides
  g.save();
  g.beginPath();
  g.moveTo(0, y0 + TH / 2);
  g.lineTo(TW / 2, y0 + TH);
  g.lineTo(TW, y0 + TH / 2);
  g.lineTo(TW, y0 + TH / 2 + depth);
  g.lineTo(TW / 2, y0 + TH + depth);
  g.lineTo(0, y0 + TH / 2 + depth);
  g.closePath();
  g.clip();
  g.strokeStyle = isIce ? 'rgba(255,255,255,0.35)' : kind === 'rail' ? 'rgba(0,0,0,0.2)' : m.band;
  g.lineWidth = 0.8;
  for (let i = 1; i < 4; i++) {
    const yy = y0 + TH / 2 + (depth * i) / 4 + (rnd() - 0.5) * 1.5;
    g.globalAlpha = 0.55;
    g.beginPath();
    g.moveTo(0, yy);
    g.lineTo(TW / 2, yy + TH / 2);
    g.lineTo(TW, yy);
    g.stroke();
  }
  g.globalAlpha = 1;
  if (!isIce && kind !== 'rail' && (m.deco === 'tuft' || m.deco === 'pebble')) {
    for (let i = 0; i < 6; i++) {
      g.fillStyle = mix(m.sideL, '#000000', 0.25 + rnd() * 0.2);
      g.fillRect(rnd() * TW, y0 + TH / 2 + rnd() * depth + 4, 1.2, 1.2);
    }
  }
  g.restore();
  // edge highlight between faces
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(TW / 2, y0 + TH);
  g.lineTo(TW / 2, y0 + TH + depth);
  g.stroke();
  // top
  let top = kind === 'floorB' ? m.topB : m.topA;
  if (isIce) top = '#bfe6f7';
  if (kind === 'rail') top = m.railTop;
  if (kind === 'crumble') top = mix(m.topA, m.sideR, 0.35);
  if (kind === 'pad') top = '#5a5f68';
  g.fillStyle = top;
  diamond(g, y0);
  g.fill();
  g.save();
  diamond(g, y0);
  g.clip();
  if (isIce) {
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.beginPath();
    g.moveTo(TW * 0.3, y0 + TH * 0.25);
    g.lineTo(TW * 0.55, y0 + TH * 0.12);
    g.lineTo(TW * 0.62, y0 + TH * 0.2);
    g.lineTo(TW * 0.37, y0 + TH * 0.36);
    g.fill();
    g.strokeStyle = 'rgba(90,150,190,0.5)';
    g.lineWidth = 0.5;
    g.beginPath();
    g.moveTo(TW * 0.2, y0 + TH * 0.6);
    g.lineTo(TW * 0.45, y0 + TH * 0.55);
    g.lineTo(TW * 0.6, y0 + TH * 0.75);
    g.stroke();
  } else if (kind === 'crumble') {
    g.strokeStyle = mix(m.sideR, '#000000', 0.45);
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(TW * 0.2, y0 + TH * 0.5);
    g.lineTo(TW * 0.45, y0 + TH * 0.42);
    g.lineTo(TW * 0.55, y0 + TH * 0.62);
    g.lineTo(TW * 0.8, y0 + TH * 0.5);
    g.moveTo(TW * 0.45, y0 + TH * 0.42);
    g.lineTo(TW * 0.5, y0 + TH * 0.15);
    g.moveTo(TW * 0.55, y0 + TH * 0.62);
    g.lineTo(TW * 0.5, y0 + TH * 0.9);
    g.stroke();
  } else if (kind === 'pad') {
    g.fillStyle = '#464a52';
    for (let i = 0; i < 6; i++) {
      g.fillRect(0, y0 + i * 3.2, TW, 1);
    }
  } else if (kind === 'goal') {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        if ((i + j) % 2) continue;
        // checker in iso space
        const ax = (i - j) * (TW / 8) + TW / 2;
        const ay = (i + j) * (TH / 8) + y0;
        g.fillStyle = '#20242a';
        g.beginPath();
        g.moveTo(ax, ay);
        g.lineTo(ax + TW / 8, ay + TH / 8);
        g.lineTo(ax, ay + TH / 4);
        g.lineTo(ax - TW / 8, ay + TH / 8);
        g.fill();
      }
  } else if (kind !== 'rail') {
    // surface texture
    if (m.deco === 'tuft') {
      for (let i = 0; i < 7; i++) {
        g.strokeStyle = mix(m.topA, i % 2 ? '#ffffff' : '#2f6b2a', 0.3);
        g.lineWidth = 0.7;
        const x = 4 + rnd() * (TW - 8);
        const y = y0 + 3 + rnd() * (TH - 6);
        g.beginPath();
        g.moveTo(x, y + 1.5);
        g.lineTo(x - 0.8, y - 0.5);
        g.moveTo(x, y + 1.5);
        g.lineTo(x + 0.8, y - 0.5);
        g.stroke();
      }
      if (rnd() < 0.35) {
        g.fillStyle = rnd() < 0.5 ? '#ffe36a' : '#ffffff';
        g.beginPath();
        g.arc(6 + rnd() * (TW - 12), y0 + 5 + rnd() * (TH - 10), 1.1, 0, Math.PI * 2);
        g.fill();
      }
    } else if (m.deco === 'snow') {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = rnd() < 0.5 ? '#ffffff' : '#d4e4ee';
        g.fillRect(3 + rnd() * (TW - 6), y0 + 2 + rnd() * (TH - 4), 1, 1);
      }
    } else if (m.deco === 'pebble') {
      for (let i = 0; i < 6; i++) {
        g.fillStyle = mix(m.topA, '#7a4a2a', 0.3 + rnd() * 0.3);
        g.beginPath();
        g.ellipse(4 + rnd() * (TW - 8), y0 + 3 + rnd() * (TH - 6), 1 + rnd(), 0.6, 0, 0, Math.PI * 2);
        g.fill();
      }
    } else if (m.deco === 'plank') {
      g.strokeStyle = mix(m.topA, '#3a2412', 0.35);
      g.lineWidth = 0.6;
      for (let i = 1; i < 4; i++) {
        const t = i / 4;
        g.beginPath();
        g.moveTo(TW / 2 - (TW / 2) * t, y0 + (TH / 2) * t);
        g.lineTo(TW - (TW / 2) * t, y0 + TH / 2 + (TH / 2) * t);
        g.stroke();
      }
      g.fillStyle = '#6b6f78';
      g.fillRect(TW / 2 - 0.5, y0 + 3, 1, 1);
      g.fillRect(TW / 2 - 0.5, y0 + TH - 4, 1, 1);
    } else {
      g.strokeStyle = mix(m.topA, '#000000', 0.25);
      g.lineWidth = 0.5;
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.ellipse(5 + rnd() * (TW - 10), y0 + 3 + rnd() * (TH - 6), 3 + rnd() * 2, 1.6 + rnd(), 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
    if (m.deco === 'tuft') {
      // grass lip hanging over the soil
      g.restore();
      g.fillStyle = mix(m.topA, '#000000', 0.15);
      g.beginPath();
      g.moveTo(0, y0 + TH / 2);
      g.lineTo(TW / 2, y0 + TH);
      g.lineTo(TW, y0 + TH / 2);
      for (let i = 0; i <= 8; i++) {
        const x = TW - (TW / 2) * (i / 8);
        const y = y0 + TH / 2 + (TH / 2) * (i / 8) + (i % 2 ? 2.5 : 1.2);
        g.lineTo(x, y);
      }
      for (let i = 0; i <= 8; i++) {
        const x = TW / 2 - (TW / 2) * (i / 8);
        const y = y0 + TH - (TH / 2) * (i / 8) + (i % 2 ? 2.5 : 1.2);
        g.lineTo(x, y);
      }
      g.closePath();
      g.fill();
      g.save();
    }
  }
  g.restore();
  // top rim light
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(0, y0 + TH / 2);
  g.lineTo(TW / 2, y0);
  g.lineTo(TW, y0 + TH / 2);
  g.stroke();
  return c;
}

const blockCache = new Map<string, Record<Kind, HTMLCanvasElement[]>>();
function blocksFor(m: Mat): Record<Kind, HTMLCanvasElement[]> {
  const hit = blockCache.get(m.id);
  if (hit) return hit;
  const kinds: Kind[] = ['floorA', 'floorB', 'ice', 'crumble', 'rail', 'pad', 'goal'];
  const out = {} as Record<Kind, HTMLCanvasElement[]>;
  kinds.forEach((k, ki) => {
    out[k] = [0, 1, 2].map((v) => bakeBlock(m, k, 1000 + ki * 31 + v * 7 + m.id.length));
  });
  blockCache.set(m.id, out);
  return out;
}

// ---------- the orb & critters ----------
interface Orb {
  id: string;
  name: string;
  tint: string;
  rim: string;
}
const ORBS: Orb[] = [
  { id: 'clear', name: 'Clear Glass', tint: 'rgba(200,235,255,0.18)', rim: '#d6f1ff' },
  { id: 'amber', name: 'Amber', tint: 'rgba(255,170,60,0.28)', rim: '#ffcf86' },
  { id: 'mint', name: 'Sea Glass', tint: 'rgba(90,220,170,0.26)', rim: '#a8f0d4' },
  { id: 'smoke', name: 'Smoked', tint: 'rgba(40,40,60,0.42)', rim: '#8a8aa0' },
  { id: 'rose', name: 'Rose Quartz', tint: 'rgba(255,120,170,0.26)', rim: '#ffc0d8' },
  { id: 'gold', name: 'Gilded', tint: 'rgba(255,205,60,0.36)', rim: '#ffe27a' },
];
type Critter = 'hamster' | 'bunny' | 'frog' | 'chick' | 'panda' | 'fox';

function drawCritter(g: CanvasRenderingContext2D, k: Critter, x: number, y: number, s: number, run: number): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const leg = Math.sin(run) * 1.4;
  const body: Record<Critter, [string, string]> = {
    hamster: ['#e0954a', '#fbe6cc'],
    bunny: ['#f2f0ec', '#ffd6e0'],
    frog: ['#68b84a', '#d8f0a8'],
    chick: ['#ffd23a', '#fff1a8'],
    panda: ['#f6f6f4', '#2a2a2e'],
    fox: ['#e8722c', '#fff1e0'],
  };
  const [main, belly] = body[k];
  // feet
  g.fillStyle = k === 'chick' ? '#f08a1a' : k === 'panda' ? '#2a2a2e' : '#c97a3e';
  g.fillRect(-3 + leg, 4.2, 2.2, 1.3);
  g.fillRect(1 - leg, 4.2, 2.2, 1.3);
  // ears
  g.fillStyle = k === 'panda' ? '#2a2a2e' : main;
  if (k === 'bunny') {
    g.beginPath();
    g.ellipse(-2, -6.5, 1.1, 3, -0.2, 0, Math.PI * 2);
    g.ellipse(2, -6.5, 1.1, 3, 0.2, 0, Math.PI * 2);
    g.fill();
  } else if (k === 'fox') {
    g.beginPath();
    g.moveTo(-4, -2);
    g.lineTo(-3, -6.5);
    g.lineTo(-0.8, -3.6);
    g.moveTo(4, -2);
    g.lineTo(3, -6.5);
    g.lineTo(0.8, -3.6);
    g.fill();
  } else if (k !== 'chick' && k !== 'frog') {
    g.beginPath();
    g.arc(-3.2, -3.8, 1.5, 0, Math.PI * 2);
    g.arc(3.2, -3.8, 1.5, 0, Math.PI * 2);
    g.fill();
  }
  // body
  g.fillStyle = main;
  g.beginPath();
  g.ellipse(0, 0.5, 4.6, 4.4, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = k === 'panda' ? '#f6f6f4' : belly;
  g.beginPath();
  g.ellipse(0, 2, 2.8, 2.4, 0, 0, Math.PI * 2);
  g.fill();
  // face
  if (k === 'panda') {
    g.fillStyle = '#2a2a2e';
    g.beginPath();
    g.ellipse(-1.7, -1, 1.2, 1.4, 0.3, 0, Math.PI * 2);
    g.ellipse(1.7, -1, 1.2, 1.4, -0.3, 0, Math.PI * 2);
    g.fill();
  }
  if (k === 'frog') {
    g.fillStyle = main;
    g.beginPath();
    g.arc(-2, -3.6, 1.6, 0, Math.PI * 2);
    g.arc(2, -3.6, 1.6, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = k === 'panda' ? '#ffffff' : '#1a1a1a';
  const ey = k === 'frog' ? -3.6 : -1;
  g.beginPath();
  g.arc(-1.7, ey, 0.75, 0, Math.PI * 2);
  g.arc(1.7, ey, 0.75, 0, Math.PI * 2);
  g.fill();
  if (k === 'chick') {
    g.fillStyle = '#f08a1a';
    g.beginPath();
    g.moveTo(-1, 0.2);
    g.lineTo(1, 0.2);
    g.lineTo(0, 1.6);
    g.fill();
  } else {
    g.fillStyle = k === 'frog' ? '#3a6a2a' : '#e06a7a';
    g.beginPath();
    g.ellipse(0, 0.4, 0.8, 0.55, 0, 0, Math.PI * 2);
    g.fill();
  }
  if (k === 'hamster' || k === 'bunny' || k === 'fox') {
    g.fillStyle = 'rgba(255,120,140,0.45)';
    g.beginPath();
    g.arc(-3, 0.6, 0.9, 0, Math.PI * 2);
    g.arc(3, 0.6, 0.9, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawOrb(g: CanvasRenderingContext2D, x: number, y: number, rad: number, orb: Orb, critter: Critter, roll: number, run: number): void {
  // critter first, glass over it
  drawCritter(g, critter, x, y + rad * 0.12, rad / 8.5, run);
  g.fillStyle = orb.tint;
  g.beginPath();
  g.arc(x, y, rad, 0, Math.PI * 2);
  g.fill();
  // seam band rotating with the roll
  g.save();
  g.beginPath();
  g.arc(x, y, rad, 0, Math.PI * 2);
  g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 0.9;
  g.beginPath();
  g.ellipse(x, y, rad, Math.abs(Math.cos(roll)) * rad, 0, 0, Math.PI * 2);
  g.stroke();
  g.restore();
  g.strokeStyle = orb.rim;
  g.lineWidth = 1.3;
  g.beginPath();
  g.arc(x, y, rad, 0, Math.PI * 2);
  g.stroke();
  // speculars
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath();
  g.ellipse(x - rad * 0.42, y - rad * 0.48, rad * 0.26, rad * 0.14, -0.6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.45)';
  g.beginPath();
  g.arc(x + rad * 0.5, y + rad * 0.45, rad * 0.08, 0, Math.PI * 2);
  g.fill();
}

// ---------- shop ----------
const previewBg = (g: CanvasRenderingContext2D, w: number, h: number): void => {
  const m = MATS[0];
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, m.sky[0]);
  grd.addColorStop(1, m.sky[1]);
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  g.fillStyle = m.topA;
  g.beginPath();
  g.ellipse(w / 2, h * 0.86, w * 0.42, h * 0.14, 0, 0, Math.PI * 2);
  g.fill();
};
const orbItem = (o: Orb, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `orb_${o.id}`,
  cat: 'orb',
  name: o.name,
  price,
  challenge,
  draw: (g, w, h) => {
    previewBg(g, w, h);
    drawOrb(g, w / 2, h * 0.52, h * 0.3, o, 'hamster', 0.6, 0);
  },
});
const critterItem = (c: Critter, name: string, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `pet_${c}`,
  cat: 'pet',
  name,
  price,
  challenge,
  draw: (g, w, h) => {
    previewBg(g, w, h);
    drawOrb(g, w / 2, h * 0.52, h * 0.3, ORBS[0], c, 0.6, 0);
  },
});
type Trail = 'none' | 'dust' | 'sparkle' | 'bubbles';
const TRAIL_COLS: Record<Trail, string[]> = { none: [], dust: ['#c9b08a', '#a8906a'], sparkle: ['#ffffff', '#ffe36a', '#8fe8ff'], bubbles: ['#bfeaff', '#ffffff'] };
const trailItem = (tr: Trail, name: string, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `trail_${tr}`,
  cat: 'trail',
  name,
  price,
  challenge,
  draw: (g, w, h) => {
    previewBg(g, w, h);
    const cols = TRAIL_COLS[tr];
    for (let i = 0; i < 9 && cols.length; i++) {
      g.fillStyle = cols[i % cols.length];
      g.globalAlpha = 1 - i / 10;
      g.beginPath();
      g.arc(w * 0.62 - i * w * 0.05, h * 0.62 + Math.sin(i) * 3, 1.5 + (tr === 'bubbles' ? 1.5 : 0), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    drawOrb(g, w * 0.66, h * 0.5, h * 0.22, ORBS[0], 'hamster', 0.6, 0);
  },
});

export const hamsterBallShop: ShopSpec = {
  currency: 'marbles',
  categories: [
    { id: 'pet', label: 'Critters' },
    { id: 'orb', label: 'Orbs' },
    { id: 'trail', label: 'Trails' },
  ],
  items: [
    critterItem('hamster', 'Hamster', 0),
    critterItem('bunny', 'Bunny', 100),
    critterItem('frog', 'Frog', 120),
    critterItem('chick', 'Chick', 140),
    critterItem('panda', 'Panda', 220),
    critterItem('fox', 'Fox', 0, { text: 'Collect 15 gems', stat: 'gems', target: 15 }),
    orbItem(ORBS[0], 0),
    orbItem(ORBS[1], 90),
    orbItem(ORBS[2], 90),
    orbItem(ORBS[3], 130),
    orbItem(ORBS[4], 130),
    orbItem(ORBS[5], 0, { text: 'Finish all 5 courses', stat: 'course', target: 5 }),
    trailItem('none', 'No Trail', 0),
    trailItem('dust', 'Dust Puffs', 80),
    trailItem('sparkle', 'Sparkles', 160),
    trailItem('bubbles', 'Bubbles', 160),
  ],
  defaults: ['pet_hamster', 'orb_clear', 'trail_none'],
  roulette: { price: 90 },
};

// ---------- game ----------
export const hamsterBallGame: GameModule = {
  shop: hamsterBallShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const r0 = container.getBoundingClientRect();
    const portrait = r0.height > r0.width * 1.1;
    const stage = portrait
      ? createStage(container, { width: 240, height: 400, pixel: false, flex: 'height', flexMin: 320, flexMax: 520, border: '#000' })
      : createStage(container, { width: 340, height: 200, pixel: false, flex: 'width', flexMin: 280, flexMax: 440, border: '#000' });
    const ctx = stage.ctx;
    void loadFont(`16px ${F}`);
    const fx = new Particles();

    let orb = ORBS[0];
    let pet: Critter = 'hamster';
    let trail: Trail = 'none';
    const applyCosmetics = (): void => {
      orb = ORBS.find((o) => `orb_${o.id}` === equippedItem(ID, hamsterBallShop, 'orb').id) ?? ORBS[0];
      pet = equippedItem(ID, hamsterBallShop, 'pet').id.slice(4) as Critter;
      trail = equippedItem(ID, hamsterBallShop, 'trail').id.slice(6) as Trail;
    };
    applyCosmetics();

    let level = 0;
    let courseIdx = 0;
    let mat = MATS[0];
    let blocks = blocksFor(mat);
    let grid: string[][] = [];
    let crumble = new Map<string, number>();
    let bx = 0;
    let by = 0;
    let bz = 0;
    let vx = 0;
    let vy = 0;
    let vz = 0;
    let falling = false;
    let roll = 0;
    let time = 40;
    let score = 0;
    let gemsGot = 0;
    let check = { x: 0, y: 0 };
    let state: 'ready' | 'roll' | 'won' | 'over' = 'ready';
    let t = 0;
    let msg = '';
    let msgT = 0;
    let trailT = 0;
    let stick: { ox: number; oy: number; x: number; y: number } | null = null;
    const keys = new Set<string>();
    let camX = 0;
    let camY = 0;
    let snapCam = true;

    const tile = (x: number, y: number): string => {
      const r = Math.floor(y);
      const c = Math.floor(x);
      if (r < 0 || c < 0 || r >= grid.length || c >= grid[r].length) return ' ';
      return grid[r][c];
    };

    const load = (idx: number, keepScore: boolean): void => {
      level = idx;
      courseIdx = idx % COURSES.length;
      mat = MATS[courseIdx % MATS.length];
      blocks = blocksFor(mat);
      const co = COURSES[courseIdx];
      grid = co.map.map((r) => r.split(''));
      crumble = new Map();
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          if (grid[r][c] === 'S') {
            bx = c + 0.5;
            by = r + 0.5;
            grid[r][c] = '.';
          }
        }
      }
      check = { x: bx, y: by };
      vx = vy = vz = bz = 0;
      falling = false;
      time = co.time - Math.floor(idx / COURSES.length) * 6;
      if (!keepScore) score = 0;
      gemsGot = 0;
      state = 'ready';
      msg = `${idx + 1}. ${co.name}`;
      msgT = 2;
      snapCam = true;
      fx.clear();
      callbacks.onScore(score);
    };

    // point in tile space → screen offset (top surface)
    const iso = (x: number, y: number): { sx: number; sy: number } => ({ sx: (x - y) * (TW / 2) + TW / 2, sy: (x + y) * (TH / 2) });

    const inputDir = (): { x: number; y: number } => {
      let sx = 0;
      let sy = 0;
      if (stick) {
        sx = stick.x - stick.ox;
        sy = stick.y - stick.oy;
        const m = Math.hypot(sx, sy);
        const k = clamp(m / 22, 0, 1);
        if (m > 2) {
          sx = (sx / m) * k;
          sy = (sy / m) * k;
        } else sx = sy = 0;
      } else {
        if (keys.has('ArrowLeft') || keys.has('KeyA')) sx -= 1;
        if (keys.has('ArrowRight') || keys.has('KeyD')) sx += 1;
        if (keys.has('ArrowUp') || keys.has('KeyW')) sy -= 1;
        if (keys.has('ArrowDown') || keys.has('KeyS')) sy += 1;
        const m = Math.hypot(sx, sy);
        if (m > 0) {
          sx /= m;
          sy /= m;
        }
      }
      // invert the iso projection (TW = 2*TH)
      const wx = sx + sy * 2;
      const wy = sy * 2 - sx;
      const m = Math.hypot(wx, wy);
      const mag = Math.hypot(sx, sy);
      return m > 0 ? { x: (wx / m) * mag, y: (wy / m) * mag } : { x: 0, y: 0 };
    };

    const respawn = (): void => {
      bx = check.x;
      by = check.y;
      vx = vy = vz = bz = 0;
      falling = false;
      time = Math.max(1, time - 5);
      msg = '-5 SEC';
      msgT = 1;
    };

    const step = (dt: number): void => {
      t += dt;
      fx.update(dt);
      if (msgT > 0) msgT -= dt;
      for (const [k, v] of crumble) {
        const nv = v - dt;
        if (nv <= 0) {
          const [r, c] = k.split(',').map(Number);
          grid[r][c] = ' ';
          crumble.delete(k);
          const p = iso(c + 0.5, r + 0.5);
          fx.burst(p.sx - camX, p.sy - camY + 6, 10, [mat.sideL, mat.sideR, mat.topA], 30, 0.8, 2, 160);
        } else crumble.set(k, nv);
      }
      if (state === 'ready') {
        const d = inputDir();
        if (Math.hypot(d.x, d.y) > 0.2) state = 'roll';
        else return;
      }
      if (state !== 'roll') return;

      time -= dt;
      if (time <= 0) {
        time = 0;
        state = 'over';
        audio.play('gameover');
        haptics.heavy();
        callbacks.onGameOver({ score, label: `Time up on ${COURSES[courseIdx].name}`, coins: Math.floor(score / 100) + gemsGot * 2 });
        return;
      }

      if (falling) {
        vz -= 30 * dt;
        bz += vz * dt;
        bx += vx * dt;
        by += vy * dt;
        if (bz < -8) respawn();
        return;
      }

      const under = tile(bx, by);
      const ice = under === '~';
      const d = inputDir();
      const acc = ice ? 4 : 11;
      vx += d.x * acc * dt;
      vy += d.y * acc * dt;
      const fr = ice ? 0.15 : 1.8;
      vx *= Math.exp(-fr * dt);
      vy *= Math.exp(-fr * dt);
      const boost: Record<string, [number, number]> = { '>': [1, 0], '<': [-1, 0], v: [0, 1], '^': [0, -1] };
      if (boost[under]) {
        const [ux, uy] = boost[under];
        vx += ux * 22 * dt;
        vy += uy * 22 * dt;
        if (Math.random() < 0.2) audio.play('boost');
      }
      const sp = Math.hypot(vx, vy);
      const max = boost[under] ? 9 : 6;
      if (sp > max) {
        vx *= max / sp;
        vy *= max / sp;
      }
      const nx = bx + vx * dt;
      if (tile(nx + Math.sign(vx) * R, by) === '#') {
        vx = -vx * 0.5;
        audio.play('marbleClick');
      } else bx = nx;
      const ny = by + vy * dt;
      if (tile(bx, ny + Math.sign(vy) * R) === '#') {
        vy = -vy * 0.5;
        audio.play('marbleClick');
      } else by = ny;
      roll += sp * dt * 3;
      trailT += dt;
      if (trail !== 'none' && sp > 1 && trailT > 0.05) {
        trailT = 0;
        const p = iso(bx, by);
        const cols = TRAIL_COLS[trail];
        fx.add({ x: p.sx - camX, y: p.sy - camY - (trail === 'dust' ? 1 : 8), vx: (Math.random() - 0.5) * 10, vy: trail === 'bubbles' ? -14 : -4, life: 0.6, color: cols[Math.floor(Math.random() * cols.length)], size: trail === 'bubbles' ? 2.4 : 1.6 });
      }

      const now = tile(bx, by);
      const key = `${Math.floor(by)},${Math.floor(bx)}`;
      if (now === ' ') {
        falling = true;
        vz = 0;
        audio.play('hurt');
        haptics.medium();
        return;
      }
      if (now === 'x' && !crumble.has(key)) {
        crumble.set(key, 0.55);
        audio.play('crack');
      }
      if (now === '*') {
        grid[Math.floor(by)][Math.floor(bx)] = '.';
        time += 5;
        gemsGot++;
        shop.addStat(ID, 'gems');
        score += 50;
        msg = '+5 SEC';
        msgT = 1;
        const p = iso(bx, by);
        fx.burst(p.sx - camX, p.sy - camY - 10, 12, ['#4af0e0', '#ffffff', '#a8fff4'], 50, 0.5, 1.6, 0);
        audio.play('coin');
        haptics.light();
      }
      if (now === 'c' && (check.x !== Math.floor(bx) + 0.5 || check.y !== Math.floor(by) + 0.5)) {
        check = { x: Math.floor(bx) + 0.5, y: Math.floor(by) + 0.5 };
        msg = 'CHECKPOINT';
        msgT = 1;
        audio.play('powerPellet');
      }
      if (now === 'G') {
        state = 'won';
        const bonus = Math.floor(time) * 10;
        score += 200 + bonus;
        callbacks.onScore(score);
        audio.play('victory');
        haptics.success();
        shop.maxStat(ID, 'course', level + 1);
        const p = iso(bx, by);
        fx.burst(p.sx - camX, p.sy - camY - 10, 30, ['#ff5a5a', '#ffe36a', '#5ad0ff', '#ffffff'], 80, 1, 2, 60);
        window.setTimeout(() => {
          callbacks.onGameOver({
            score,
            won: true,
            coins: 10 + Math.floor(time / 2) + gemsGot * 3,
            label: `${COURSES[courseIdx].name} · ${Math.floor(time)}s left`,
            nextLevel: () => load(level + 1, true),
          });
        }, 800);
      }
      callbacks.onScore(score);
    };

    const drawTile = (c: number, r: number, ch: string): void => {
      const x0 = (c - r) * (TW / 2) - camX;
      const y0 = (c + r) * (TH / 2) - camY;
      const cr = crumble.get(`${r},${c}`);
      const jx = cr !== undefined ? Math.sin(t * 70) * 0.8 : 0;
      const v = (c * 7 + r * 13) % 3;
      const kind: Kind =
        ch === '~' ? 'ice' : ch === 'x' ? 'crumble' : ch === '#' ? 'rail' : '<>^v'.includes(ch) ? 'pad' : ch === 'G' ? 'goal' : (c + r) % 2 ? 'floorA' : 'floorB';
      ctx.drawImage(blocks[kind][v], x0 + jx, y0 - RAIL, TW, TH + SIDE + RAIL);
      const cx = x0 + TW / 2 + jx;
      const cy = y0 + TH / 2;
      if ('<>^v'.includes(ch)) {
        // conveyor chevrons sliding along the pad's direction
        const dirs: Record<string, [number, number]> = { '>': [1, 0], '<': [-1, 0], v: [0, 1], '^': [0, -1] };
        const [ux, uy] = dirs[ch];
        const ax = (ux - uy) * (TW / 2);
        const ay = (ux + uy) * (TH / 2);
        const px = -ay;
        const py = ax * 0.5;
        const pl = Math.hypot(px, py);
        for (let i = 0; i < 2; i++) {
          const k = ((t * 1.8 + i * 0.5) % 1) - 0.5;
          const mx = cx + ax * k * 0.6;
          const my = cy + ay * k * 0.6;
          ctx.fillStyle = i === 0 ? '#ffb02e' : '#ffd36a';
          ctx.beginPath();
          ctx.moveTo(mx + ax * 0.16, my + ay * 0.16);
          ctx.lineTo(mx + (px / pl) * 6 - ax * 0.05, my + (py / pl) * 6 - ay * 0.05);
          ctx.lineTo(mx - ax * 0.02, my - ay * 0.02);
          ctx.lineTo(mx - (px / pl) * 6 - ax * 0.05, my - (py / pl) * 6 - ay * 0.05);
          ctx.closePath();
          ctx.fill();
        }
      } else if (ch === '*') {
        const bob = Math.sin(t * 3 + c) * 1.6;
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 4, 2, 0, 0, Math.PI * 2);
        ctx.fill();
        const gy = cy - 12 + bob;
        ctx.fillStyle = '#21b8b0';
        ctx.beginPath();
        ctx.moveTo(cx, gy - 5);
        ctx.lineTo(cx + 4, gy);
        ctx.lineTo(cx, gy + 5);
        ctx.lineTo(cx - 4, gy);
        ctx.fill();
        ctx.fillStyle = '#8ff7ee';
        ctx.beginPath();
        ctx.moveTo(cx, gy - 5);
        ctx.lineTo(cx - 4, gy);
        ctx.lineTo(cx, gy);
        ctx.fill();
      } else if (ch === 'c') {
        const on = check.x === c + 0.5 && check.y === r + 0.5;
        ctx.fillStyle = '#5a4a3a';
        ctx.fillRect(cx - 0.75, cy - 18, 1.5, 18);
        ctx.fillStyle = on ? '#3ad06a' : '#9aa0a8';
        ctx.beginPath();
        ctx.moveTo(cx + 0.75, cy - 18);
        ctx.lineTo(cx + 9 + Math.sin(t * 6) * 0.8, cy - 15);
        ctx.lineTo(cx + 0.75, cy - 12);
        ctx.fill();
      } else if (ch === 'G') {
        ctx.fillStyle = '#e8e8e8';
        ctx.fillRect(cx - 1, cy - 26, 2, 26);
        const wv = Math.sin(t * 5);
        ctx.fillStyle = '#e8423a';
        ctx.beginPath();
        ctx.moveTo(cx + 1, cy - 26);
        ctx.quadraticCurveTo(cx + 7, cy - 24 + wv, cx + 13, cy - 25);
        ctx.lineTo(cx + 13, cy - 17);
        ctx.quadraticCurveTo(cx + 7, cy - 16 + wv, cx + 1, cy - 18);
        ctx.fill();
      }
    };

    const drawBall = (): void => {
      const p = iso(bx, by);
      const x = p.sx - camX;
      const ys = p.sy - camY;
      const rad = R * TW * 0.95;
      const y = ys - bz * TH - rad;
      if (!falling) {
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(x, ys, rad * 0.9, rad * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      drawOrb(ctx, x, y, rad, orb, pet, roll, roll * 2.2);
    };

    const render = (): void => {
      const W = stage.w;
      const H = stage.h;
      // sky and a distant landscape far below the floating course
      const grd = ctx.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, mat.sky[0]);
      grd.addColorStop(1, mat.sky[1]);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, W, H);
      const p = iso(bx, by);
      const tx = p.sx - W / 2;
      const ty = p.sy - H / 2;
      if (snapCam) {
        camX = tx;
        camY = ty;
        snapCam = false;
      }
      camX += (tx - camX) * 0.12;
      camY += (ty - camY) * 0.12;
      const layer = (col: string, base: number, amp: number, par: number, step: number): void => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, H);
        const off = camX * par;
        for (let x = 0; x <= W + step; x += step) {
          const wx = x + off;
          ctx.lineTo(x, H * base - camY * par * 0.5 + Math.sin(wx * 0.02) * amp + Math.sin(wx * 0.051) * amp * 0.5);
        }
        ctx.lineTo(W, H);
        ctx.fill();
      };
      if (mat.id === 'skyfort') {
        // cloud sea below
        ctx.fillStyle = mat.far;
        for (let i = 0; i < 9; i++) {
          const x = ((i * 67 - camX * 0.15) % (W + 80) + W + 80) % (W + 80) - 40;
          ctx.beginPath();
          ctx.ellipse(x, H * 0.82 + (i % 3) * 10 - camY * 0.05, 40, 14, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        layer(mat.near, 0.92, 4, 0.2, 10);
      } else if (mat.id === 'workshop') {
        // workshop wall: pegboard dots and a far workbench
        ctx.fillStyle = mat.far;
        for (let y = 10; y < H; y += 14) for (let x = ((-camX * 0.1) % 14) + 4; x < W; x += 14) ctx.fillRect(x, y - ((camY * 0.1) % 14), 1.5, 1.5);
        ctx.fillStyle = mat.near;
        ctx.fillRect(0, H * 0.86 - camY * 0.08, W, H);
      } else {
        layer(mat.far, 0.72, 10, 0.08, 8);
        layer(mat.near, 0.84, 7, 0.16, 8);
      }

      const ballDepth = Math.floor(bx) + Math.floor(by);
      let ballDrawn = false;
      const rows = grid.length;
      const cols = Math.max(...grid.map((r) => r.length));
      for (let s = 0; s <= rows + cols; s++) {
        if (falling && !ballDrawn && s >= ballDepth) {
          drawBall();
          ballDrawn = true;
        }
        for (let r = 0; r < rows; r++) {
          const c = s - r;
          if (c < 0 || c >= grid[r].length) continue;
          const ch = grid[r][c];
          if (ch === ' ') continue;
          drawTile(c, r, ch);
        }
        // the ball sits on top of its own row of tiles but under tiles further forward
        if (!falling && !ballDrawn && s === ballDepth + 1) {
          drawBall();
          ballDrawn = true;
        }
      }
      if (!ballDrawn) drawBall();
      fx.draw(ctx);

      // HUD
      const low = time < 10;
      const pillW = 62;
      ctx.fillStyle = 'rgba(20,24,36,0.55)';
      ctx.beginPath();
      ctx.roundRect(W / 2 - pillW / 2, 6, pillW, 26, 13);
      ctx.fill();
      ftext(ctx, `${Math.ceil(time)}`, W / 2, 8, { font: F, size: 20, weight: 600, align: 'center', color: low && Math.floor(t * 4) % 2 ? '#ff6a5a' : '#ffffff' });
      ftext(ctx, String(score), W - 10, 10, { font: F, size: 14, weight: 600, align: 'right', color: '#ffe36a', stroke: 'rgba(20,24,36,0.7)', strokeWidth: 3 });
      ftext(ctx, `${level + 1}/${COURSES.length}`, 10, 10, { font: F, size: 14, weight: 600, color: '#ffffff', stroke: 'rgba(20,24,36,0.7)', strokeWidth: 3 });
      if (msgT > 0) {
        ctx.globalAlpha = Math.min(1, msgT * 2);
        ftext(ctx, msg, W / 2, H * 0.22, { font: F, size: 17, weight: 600, align: 'center', color: '#ffffff', stroke: 'rgba(20,24,36,0.8)', strokeWidth: 4 });
        ctx.globalAlpha = 1;
      }
      if (state === 'ready') ftext(ctx, 'DRAG ANYWHERE TO ROLL', W / 2, H - 26, { font: F, size: 13, weight: 600, align: 'center', color: '#ffffff', stroke: 'rgba(20,24,36,0.8)', strokeWidth: 4 });
      if (stick) {
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(stick.ox, stick.oy, 22, 0, Math.PI * 2);
        ctx.stroke();
        const dx = stick.x - stick.ox;
        const dy = stick.y - stick.oy;
        const m = Math.hypot(dx, dy);
        const k = m > 22 ? 22 / m : 1;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(stick.ox + dx * k, stick.oy + dy * k, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const unbindP = bindPointer(
      stage,
      {
        down: (x, y) => {
          audio.unlock();
          stick = { ox: x, oy: y, x, y };
        },
        move: (x, y) => {
          if (stick) {
            stick.x = x;
            stick.y = y;
          }
        },
        up: () => {
          stick = null;
        },
      },
      container,
    );
    const unbindK = bindKeys(
      (c) => keys.add(c),
      (c) => keys.delete(c),
    );

    const loop = createFixedStepLoop(1 / 120, step, render);
    load(0, false);
    return {
      start: () => {
        load(0, false);
        loop.start();
      },
      pause: () => {
        stick = null;
        keys.clear();
        loop.pause();
      },
      resume: () => loop.resume(),
      restart: () => {
        load(level, false);
        loop.resume();
      },
      destroy: () => {
        loop.stop();
        unbindP();
        unbindK();
        stage.destroy();
      },
      applyCosmetics,
    };
  },
};
