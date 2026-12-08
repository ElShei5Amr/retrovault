// UDDER CHAOS — vertical shooter as a comic book: thick ink outlines, flat colours, halftone skies, KAPOW bursts.
// You fly a rocket milk-truck against cosmic cows in saucers. Cows drop stinky space-patties (dodge) and
// cheese (collect — it's the shop currency). Every 5th wave: the MEGA MOO mothership and her udder cannon.
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { FONTS, loadFont } from '../engine/fonts';
import { haptics } from '../engine/haptics';
import { bindKeys, bindPointer, clamp, createStage, ftext, pick, rand, seeded, Trauma } from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const ID = 'chicken-invaders';
const F = FONTS.swarm;
const W = 360;
const INK = '#14101c';

type CowKind = 0 | 1 | 2;
interface Cow {
  kind: CowKind;
  hx: number;
  hy: number;
  x: number;
  y: number;
  hp: number;
  dive: number;
  diveX: number;
  phase: number;
  hit: number;
  moo: number;
  mooTxt: string;
}
interface Boss {
  x: number;
  y: number;
  hp: number;
  max: number;
  t: number;
  hit: number;
}
interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind?: 'patty' | 'milk';
}
interface Pickup {
  x: number;
  y: number;
  vy: number;
  vx: number;
  kind: 'power' | 'shield' | 'cheese';
  rot: number;
}
interface Burst {
  x: number;
  y: number;
  t: number;
  word: string;
  big: boolean;
  col: string;
}
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  col: string;
  r: number;
}

// ---------- cosmetics ----------
interface Sky {
  top: string;
  bottom: string;
  dots: string;
  planet: [string, string];
  star: string;
}
const SKIES: Record<string, Sky> = {
  space: { top: '#1a1a5e', bottom: '#3a1a6e', dots: 'rgba(255,255,255,0.07)', planet: ['#ff7a5a', '#ffb08a'], star: '#ffe14a' },
  sunset: { top: '#ff7a3a', bottom: '#7a2a8a', dots: 'rgba(255,240,200,0.12)', planet: ['#ffe14a', '#fff2a0'], star: '#ffffff' },
  nebula: { top: '#ff5aa8', bottom: '#3a1a8a', dots: 'rgba(255,255,255,0.1)', planet: ['#5affd8', '#b0fff0'], star: '#fff27a' },
  moon: { top: '#0e3a2a', bottom: '#1a6a3a', dots: 'rgba(200,255,200,0.09)', planet: ['#f2f2d0', '#ffffff'], star: '#b8ff5a' },
};
type ShipSkin = 'truck' | 'icecream' | 'tractor' | 'barn' | 'tub';
type Ammo = 'corn' | 'carrot' | 'bubble' | 'zap';

const ink = (g: CanvasRenderingContext2D, fill: string, w = 2.5): void => {
  g.fillStyle = fill;
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = w;
  g.lineJoin = 'round';
  g.stroke();
};

function cheeseWedge(g: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number): void {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(s, s);
  g.beginPath();
  g.moveTo(-8, 5);
  g.lineTo(8, 5);
  g.lineTo(8, -1);
  g.lineTo(-8, -6);
  g.closePath();
  ink(g, '#ffd23a', 2 / s);
  g.fillStyle = '#e8a81a';
  for (const [hx, hy, r] of [
    [-3, 1, 1.6],
    [3, 2, 1.2],
    [4, -1, 0.9],
  ]) {
    g.beginPath();
    g.arc(hx, hy, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawCow(g: CanvasRenderingContext2D, kind: CowKind, x: number, y: number, t: number, hit: boolean, lookX: number): void {
  const sc = kind === 2 ? '#e8503a' : kind === 1 ? '#8aa0c8' : '#b0b8c8';
  g.beginPath();
  g.ellipse(x, y + 7, 17, 6, 0, 0, Math.PI * 2);
  ink(g, hit ? '#ffffff' : sc);
  for (let i = -1; i <= 1; i++) {
    g.beginPath();
    g.arc(x + i * 9, y + 8, 1.8, 0, Math.PI * 2);
    g.fillStyle = Math.floor(t * 4 + i) % 2 ? '#ffe14a' : '#fff8d0';
    g.fill();
  }
  const head = kind === 0 ? '#b8764a' : kind === 1 ? '#ffffff' : '#e8883a';
  if (kind !== 0) {
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(x + s * 7, y - 9);
      g.quadraticCurveTo(x + s * (kind === 2 ? 17 : 13), y - 12, x + s * (kind === 2 ? 15 : 11), y - 18);
      g.quadraticCurveTo(x + s * 10, y - 12, x + s * 5, y - 7);
      ink(g, '#fff2d0', 2);
    }
  }
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(x + s * 11, y - 3, 5, 2.6, s * 0.4, 0, Math.PI * 2);
    ink(g, hit ? '#ffffff' : head, 2);
  }
  g.beginPath();
  g.ellipse(x, y - 3, 9.5, 10, 0, 0, Math.PI * 2);
  ink(g, hit ? '#ffffff' : head);
  if (kind === 1 && !hit) {
    g.fillStyle = INK;
    g.beginPath();
    g.ellipse(x - 5, y - 8, 3.5, 2.6, 0.4, 0, Math.PI * 2);
    g.ellipse(x + 6, y - 1, 2.4, 3, -0.3, 0, Math.PI * 2);
    g.fill();
  }
  g.beginPath();
  g.ellipse(x, y + 3, 7, 4.5, 0, 0, Math.PI * 2);
  ink(g, '#ffa0b4', 2);
  g.fillStyle = INK;
  g.fillRect(x - 3.5, y + 2, 1.6, 2);
  g.fillRect(x + 2, y + 2, 1.6, 2);
  const lx = clamp(lookX, -1, 1) * 1.3;
  if (kind === 2) {
    g.beginPath();
    g.moveTo(x - 9, y - 6);
    for (let i = 0; i <= 6; i++) g.lineTo(x - 9 + i * 3, y - 11 + (i % 2) * 6);
    g.lineTo(x + 9, y - 12);
    g.lineTo(x - 9, y - 12);
    ink(g, '#c8601a', 2);
    g.fillStyle = INK;
    g.fillRect(x - 8, y - 6, 16, 3.4);
  } else {
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(x + s * 4, y - 5, 2.8, 0, Math.PI * 2);
      ink(g, '#ffffff', 1.5);
      g.fillStyle = INK;
      g.beginPath();
      g.arc(x + s * 4 + lx, y - 4.4, 1.3, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.strokeStyle = 'rgba(180,230,255,0.85)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(x, y + 2, 13, Math.PI * 1.08, Math.PI * 1.92);
  g.stroke();
}

function drawShip(g: CanvasRenderingContext2D, skin: ShipSkin, x: number, y: number, t: number, hot: boolean): void {
  const fl = 8 + Math.sin(t * 40) * 3;
  g.beginPath();
  g.moveTo(x - 6, y + 14);
  g.quadraticCurveTo(x, y + 14 + fl * 2, x + 6, y + 14);
  ink(g, '#ff8a2a', 2);
  g.beginPath();
  g.moveTo(x - 3, y + 14);
  g.quadraticCurveTo(x, y + 14 + fl, x + 3, y + 14);
  g.fillStyle = '#ffe14a';
  g.fill();
  const body = hot ? '#ff9a7a' : '#ffffff';
  switch (skin) {
    case 'truck':
    case 'icecream': {
      const ice = skin === 'icecream';
      for (const s of [-1, 1]) {
        g.beginPath();
        g.roundRect(x + s * 15 - 3, y + 2, 6, 10, 2);
        ink(g, '#3a3a48', 2);
      }
      g.beginPath();
      g.roundRect(x - 14, y - 16, 28, 30, 5);
      ink(g, ice && !hot ? '#ffd0e8' : body);
      g.beginPath();
      g.roundRect(x - 10, y - 13, 20, 8, 3);
      ink(g, '#8ad8ff', 2);
      g.fillStyle = ice ? '#ff6aa8' : '#3a7ae8';
      g.fillRect(x - 13, y + 1, 26, 5);
      ftext(g, ice ? 'YUM' : 'MILK', x, y - 4.5, { font: F, size: 7, color: ice ? '#ff3a8a' : '#3a7ae8', align: 'center' });
      if (ice) {
        g.beginPath();
        g.moveTo(x - 4, y - 16);
        g.lineTo(x, y - 27);
        g.lineTo(x + 4, y - 16);
        ink(g, '#e8b060', 2);
        g.beginPath();
        g.arc(x, y - 27, 5, 0, Math.PI * 2);
        ink(g, '#ff9ad0', 2);
      }
      break;
    }
    case 'tractor':
      for (const s of [-1, 1]) {
        g.beginPath();
        g.arc(x + s * 13, y + 6, 7, 0, Math.PI * 2);
        ink(g, '#3a3a48', 2);
      }
      g.beginPath();
      g.roundRect(x - 10, y - 14, 20, 26, 4);
      ink(g, hot ? '#ff9a7a' : '#3ab04a');
      g.beginPath();
      g.roundRect(x - 7, y - 11, 14, 8, 2);
      ink(g, '#8ad8ff', 2);
      g.beginPath();
      g.roundRect(x + 4, y - 22, 3, 9, 1);
      ink(g, '#3a3a48', 1.5);
      break;
    case 'barn':
      g.beginPath();
      g.moveTo(x - 15, y + 13);
      g.lineTo(x - 15, y - 6);
      g.lineTo(x, y - 20);
      g.lineTo(x + 15, y - 6);
      g.lineTo(x + 15, y + 13);
      g.closePath();
      ink(g, hot ? '#ff9a7a' : '#d83a2a');
      g.beginPath();
      g.rect(x - 6, y + 1, 12, 12);
      ink(g, '#ffffff', 2);
      g.strokeStyle = INK;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x - 6, y + 1);
      g.lineTo(x + 6, y + 13);
      g.moveTo(x + 6, y + 1);
      g.lineTo(x - 6, y + 13);
      g.stroke();
      break;
    case 'tub':
      g.beginPath();
      g.ellipse(x, y + 2, 17, 11, 0, 0, Math.PI * 2);
      ink(g, body);
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.arc(x - 10 + i * 5, y - 6 - (i % 2) * 2, 4, 0, Math.PI * 2);
        ink(g, '#d8f4ff', 1.5);
      }
      g.beginPath();
      g.ellipse(x + 6, y - 9, 4, 3, 0, 0, Math.PI * 2);
      ink(g, '#ffd23a', 1.5);
      break;
  }
}

function drawAmmo(g: CanvasRenderingContext2D, a: Ammo, x: number, y: number): void {
  switch (a) {
    case 'corn':
      g.beginPath();
      g.ellipse(x, y, 3, 6, 0, 0, Math.PI * 2);
      ink(g, '#ffd23a', 1.5);
      break;
    case 'carrot':
      g.beginPath();
      g.moveTo(x - 3, y - 4);
      g.lineTo(x + 3, y - 4);
      g.lineTo(x, y + 7);
      g.closePath();
      ink(g, '#ff8a2a', 1.5);
      g.fillStyle = '#3ab04a';
      g.fillRect(x - 2, y - 8, 4, 4);
      break;
    case 'bubble':
      g.beginPath();
      g.arc(x, y, 4.5, 0, Math.PI * 2);
      ink(g, '#ff9ad0', 1.5);
      g.fillStyle = '#ffffff';
      g.fillRect(x - 2, y - 2.5, 1.6, 1.6);
      break;
    case 'zap':
      g.beginPath();
      g.moveTo(x + 2, y - 8);
      g.lineTo(x - 3, y);
      g.lineTo(x + 1, y);
      g.lineTo(x - 2, y + 8);
      g.lineTo(x + 4, y - 2);
      g.lineTo(x, y - 2);
      g.closePath();
      ink(g, '#7af0ff', 1.5);
      break;
  }
}

function bakeSky(sk: Sky, h: number, k: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W * k;
  c.height = h * k;
  const g = c.getContext('2d')!;
  g.scale(k, k);
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, sk.top);
  gr.addColorStop(1, sk.bottom);
  g.fillStyle = gr;
  g.fillRect(0, 0, W, h);
  g.fillStyle = sk.dots;
  for (let y = 0; y < h; y += 9) {
    for (let x = (y / 9) % 2 ? 4.5 : 0; x < W; x += 9) {
      g.beginPath();
      g.arc(x, y, 1 + (y / h) * 2.6, 0, Math.PI * 2);
      g.fill();
    }
  }
  return c;
}

// ---------- shop ----------
const previewSky = (g: CanvasRenderingContext2D, sk: Sky, w: number, h: number): void => {
  g.drawImage(bakeSky(sk, 120, 1), 0, 0, w, h);
};
const shipItem = (id: ShipSkin, name: string, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `ship_${id}`,
  cat: 'ship',
  name,
  price,
  challenge,
  draw: (g, w, h) => {
    previewSky(g, SKIES.space, w, h);
    g.save();
    g.translate(w / 2, h * 0.45);
    g.scale(1.8, 1.8);
    drawShip(g, id, 0, 0, 0.2, false);
    g.restore();
  },
});
const ammoItem = (id: Ammo, name: string, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `ammo_${id}`,
  cat: 'ammo',
  name,
  price,
  challenge,
  draw: (g, w, h) => {
    previewSky(g, SKIES.space, w, h);
    g.save();
    g.translate(w / 2, h / 2);
    g.scale(2.2, 2.2);
    for (let i = -1; i <= 1; i++) drawAmmo(g, id, i * 12, Math.abs(i) * 6);
    g.restore();
  },
});
const skyItem = (id: string, name: string, price: number): ShopItem => ({
  id: `sky_${id}`,
  cat: 'sky',
  name,
  price,
  draw: (g, w, h) => {
    const sk = SKIES[id];
    previewSky(g, sk, w, h);
    g.beginPath();
    g.arc(w * 0.75, h * 0.35, h * 0.2, 0, Math.PI * 2);
    ink(g, sk.planet[0], 2);
    g.save();
    g.translate(w * 0.35, h * 0.6);
    g.scale(1.3, 1.3);
    drawCow(g, 1, 0, 0, 0, false, 0);
    g.restore();
  },
});

export const chickenInvadersShop: ShopSpec = {
  currency: 'cheese',
  categories: [
    { id: 'ship', label: 'Rides' },
    { id: 'ammo', label: 'Ammo' },
    { id: 'sky', label: 'Skies' },
  ],
  items: [
    shipItem('truck', 'Milk Truck', 0),
    shipItem('icecream', 'Ice Cream Van', 150),
    shipItem('tractor', 'Turbo Tractor', 220),
    shipItem('barn', 'Rocket Barn', 320),
    shipItem('tub', 'Flying Bathtub', 0, { text: 'Reach wave 10', stat: 'wave', target: 10 }),
    ammoItem('corn', 'Popcorn', 0),
    ammoItem('carrot', 'Carrots', 120),
    ammoItem('bubble', 'Bubblegum', 180),
    ammoItem('zap', 'Zap Bolts', 0, { text: 'Defeat the Mega Moo', stat: 'boss', target: 1 }),
    skyItem('space', 'Deep Space', 0),
    skyItem('sunset', 'Sunset Galaxy', 160),
    skyItem('nebula', 'Bubblegum Nebula', 200),
    skyItem('moon', 'Green Moo-n', 260),
  ],
  defaults: ['ship_truck', 'ammo_corn', 'sky_space'],
  roulette: { price: 120 },
};

const KILL_WORDS = ['MOO!', 'POW!', 'KAPOW!', 'SPLAT!', 'BONK!', 'ZAP!', 'MOOO!'];
const MOOS = ['MOO!', 'MOOO?', 'MOO!!', 'HEY!', 'RUDE!'];

export const chickenInvadersGame: GameModule = {
  shop: chickenInvadersShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const stage = createStage(container, { width: W, height: 640, pixel: false, flex: 'height', flexMin: 520, flexMax: 800, border: INK });
    const ctx = stage.ctx;
    void loadFont(`20px ${F}`);
    const trauma = new Trauma(() => storage.getSettings().reduceMotion, 7);

    let sky = SKIES.space;
    let shipSkin: ShipSkin = 'truck';
    let ammo: Ammo = 'corn';
    let skyCanvas: HTMLCanvasElement | null = null;
    let skyH = 0;
    const applyCosmetics = (): void => {
      sky = SKIES[equippedItem(ID, chickenInvadersShop, 'sky').id.slice(4)] ?? SKIES.space;
      shipSkin = equippedItem(ID, chickenInvadersShop, 'ship').id.slice(5) as ShipSkin;
      ammo = equippedItem(ID, chickenInvadersShop, 'ammo').id.slice(5) as Ammo;
      skyCanvas = null;
    };
    applyCosmetics();

    const r0 = seeded(3);
    const stars = Array.from({ length: 26 }, () => ({ x: r0() * W, y: r0() * 800, s: 20 + r0() * 60, r: 2 + r0() * 3 }));
    let planetY = 120;
    let cows: Cow[] = [];
    let boss: Boss | null = null;
    let shots: Bullet[] = [];
    let bombs: Bullet[] = [];
    let pickups: Pickup[] = [];
    let bursts: Burst[] = [];
    let bits: Bit[] = [];
    let sx = W / 2;
    let sy = 560;
    let targetX = W / 2;
    let targetY = 560;
    let firing = false;
    let fireT = 0;
    let heat = 0;
    let overheated = 0;
    let power = 1;
    let shield = 0;
    let lives = 3;
    let invuln = 0;
    let wave = 0;
    let score = 0;
    let cheese = 0;
    let t = 0;
    let waveBanner = 0;
    let state: 'play' | 'dead' = 'play';
    let swayT = 0;
    let mooT = 2;

    const H = (): number => stage.h;

    const splash = (x: number, y: number, cols: string[], n = 10, spd = 160): void => {
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2);
        const s = rand(spd * 0.3, spd);
        bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.6), col: pick(cols), r: rand(2, 4.5) });
      }
    };
    const burst = (x: number, y: number, word: string, big = false, col = '#ff3a3a'): void => {
      bursts.push({ x, y, t: 0, word, big, col });
      if (bursts.length > 8) bursts.shift();
    };

    const startWave = (): void => {
      wave++;
      waveBanner = 2;
      cows = [];
      boss = null;
      if (wave % 5 === 0) {
        const hp = 60 + wave * 12;
        boss = { x: W / 2, y: -100, hp, max: hp, t: 0, hit: 0 };
        audio.play('mech');
        return;
      }
      const rows = Math.min(5, 3 + Math.floor(wave / 3));
      const cols = 7;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const kind = (r === 0 ? 2 : r < 2 ? 1 : 0) as CowKind;
          const hx = W / 2 + (c - (cols - 1) / 2) * 44;
          const hy = 100 + r * 44;
          cows.push({ kind, hx, hy, x: hx + (c - 3) * 80, y: hy - 400 - r * 40, hp: kind + 1 + Math.floor(wave / 6), dive: 0, diveX: 0, phase: rand(0, 6), hit: 0, moo: 0, mooTxt: 'MOO!' });
        }
      }
    };

    const reset = (): void => {
      cows = [];
      boss = null;
      shots = [];
      bombs = [];
      pickups = [];
      bursts = [];
      bits = [];
      sx = W / 2;
      sy = H() - 100;
      targetX = sx;
      targetY = sy;
      firing = false;
      heat = 0;
      overheated = 0;
      power = 1;
      shield = 0;
      lives = 3;
      invuln = 0;
      wave = 0;
      score = 0;
      cheese = 0;
      state = 'play';
      trauma.reset();
      startWave();
      callbacks.onScore(0);
    };

    const hurtShip = (): void => {
      if (invuln > 0 || state !== 'play') return;
      if (shield > 0) {
        shield = 0;
        invuln = 1;
        burst(sx, sy - 10, 'BLOCKED!', false, '#3ab0ff');
        audio.play('glassHit');
        return;
      }
      lives--;
      power = Math.max(1, power - 1);
      invuln = 2.2;
      burst(sx, sy - 10, 'OUCH!', true, '#ff3a3a');
      splash(sx, sy, ['#ffffff', '#ffd23a', '#ff8a2a'], 16, 200);
      trauma.add(0.6);
      audio.play('hurt');
      haptics.heavy();
      if (lives <= 0) {
        state = 'dead';
        shop.maxStat(ID, 'wave', wave);
        window.setTimeout(() => {
          audio.play('gameover');
          callbacks.onGameOver({ score, label: `Wave ${wave} · ${cheese} cheese`, coins: cheese + Math.floor(score / 600) });
        }, 1100);
      }
    };

    const killCow = (a: Cow): void => {
      score += 100 * (a.kind + 1);
      burst(a.x, a.y, pick(KILL_WORDS));
      splash(a.x, a.y, ['#ffffff', a.kind === 0 ? '#b8764a' : a.kind === 1 ? INK : '#e8883a', '#ffa0b4'], 10, 150);
      audio.play('pigPop');
      const r = Math.random();
      if (r < 0.06) pickups.push({ x: a.x, y: a.y, vy: 90, vx: 0, kind: Math.random() < 0.75 ? 'power' : 'shield', rot: 0 });
      else if (r < 0.42) pickups.push({ x: a.x, y: a.y, vy: rand(70, 120), vx: rand(-30, 30), kind: 'cheese', rot: rand(0, 6) });
    };

    const step = (dt: number): void => {
      t += dt;
      swayT += dt;
      for (const s of stars) {
        s.y += s.s * dt;
        if (s.y > H() + 10) {
          s.y = -10;
          s.x = rand(0, W);
        }
      }
      planetY += 8 * dt;
      if (planetY > H() + 80) planetY = -80;
      for (const p of bits) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.95;
        p.vy *= 0.95;
        p.life -= dt;
      }
      bits = bits.filter((p) => p.life > 0);
      for (const b of bursts) b.t += dt;
      bursts = bursts.filter((b) => b.t < (b.big ? 0.8 : 0.5));
      waveBanner = Math.max(0, waveBanner - dt);
      if (state !== 'play') return;

      sx += (targetX - sx) * Math.min(1, dt * 18);
      sy += (targetY - sy) * Math.min(1, dt * 18);
      sx = clamp(sx, 18, W - 18);
      sy = clamp(sy, H() * 0.45, H() - 34);
      invuln = Math.max(0, invuln - dt);

      overheated = Math.max(0, overheated - dt);
      heat = Math.max(0, heat - dt * (overheated > 0 ? 0.6 : 0.35));
      fireT -= dt;
      if (firing && overheated <= 0 && fireT <= 0) {
        fireT = 0.14;
        const n = power;
        for (let i = 0; i < n; i++) {
          const spread = (i - (n - 1) / 2) * 0.12;
          shots.push({ x: sx + (i - (n - 1) / 2) * 7, y: sy - 20, vx: Math.sin(spread) * 620, vy: -Math.cos(spread) * 620 });
        }
        heat += 0.045 + power * 0.008;
        if (heat >= 1) {
          heat = 1;
          overheated = 1.6;
          audio.play('freeze');
        }
        audio.play('laser');
      }
      for (const b of shots) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
      shots = shots.filter((b) => b.y > -20 && b.x > -20 && b.x < W + 20);

      const sway = Math.sin(swayT * 0.8) * 30;
      const diveRate = 0.25 + wave * 0.05;
      mooT -= dt;
      if (mooT <= 0 && cows.length) {
        mooT = rand(1.5, 3.5);
        const c = pick(cows);
        c.moo = 1.1;
        c.mooTxt = pick(MOOS);
      }
      for (const a of cows) {
        a.hit = Math.max(0, a.hit - dt);
        a.moo = Math.max(0, a.moo - dt);
        a.phase += dt;
        if (a.dive > 0) {
          a.dive += dt;
          a.x += (a.diveX - a.x) * dt * 1.2 + Math.sin(a.dive * 5) * 60 * dt;
          a.y += (160 + wave * 6) * dt;
          if (a.y > H() + 30) {
            a.y = -30;
            a.dive = 0;
          }
        } else {
          const tx = a.hx + sway;
          const ty = a.hy + Math.sin(a.phase * 2) * 3;
          a.x += (tx - a.x) * Math.min(1, dt * 3);
          a.y += (ty - a.y) * Math.min(1, dt * 3);
          if (Math.random() < diveRate * dt * 0.08 && cows.filter((q) => q.dive > 0).length < 2 + wave / 4) {
            a.dive = 0.01;
            a.diveX = sx;
            a.moo = 0.8;
            a.mooTxt = 'MOOOO!';
            audio.play('swish');
          }
          if (Math.random() < (0.04 + wave * 0.012) * dt * 0.8) bombs.push({ x: a.x, y: a.y + 12, vx: 0, vy: 150 + wave * 6, kind: 'patty' });
        }
        if (Math.abs(a.x - sx) < 20 && Math.abs(a.y - sy) < 18) {
          a.hp = 0;
          killCow(a);
          hurtShip();
        }
      }
      for (const b of shots) {
        for (const a of cows) {
          if (a.hp > 0 && Math.abs(b.x - a.x) < 16 && Math.abs(b.y - a.y) < 15) {
            a.hp--;
            a.hit = 0.08;
            b.y = -999;
            if (a.hp <= 0) killCow(a);
            break;
          }
        }
        if (boss && Math.abs(b.x - boss.x) < 72 && Math.abs(b.y - boss.y) < 40 && b.y > -900) {
          boss.hp--;
          boss.hit = 0.06;
          b.y = -999;
          score += 5;
          if (boss.hp <= 0) {
            score += 5000;
            burst(boss.x, boss.y, 'KA-MOOOM!', true, '#ff3a3a');
            splash(boss.x, boss.y, ['#ffffff', '#ffd23a', '#ff8a2a', INK], 50, 300);
            trauma.add(1);
            audio.play('bomb');
            haptics.success();
            shop.addStat(ID, 'boss');
            for (let i = 0; i < 8; i++) pickups.push({ x: boss.x + rand(-40, 40), y: boss.y, vy: rand(60, 130), vx: rand(-60, 60), kind: 'cheese', rot: rand(0, 6) });
            pickups.push({ x: boss.x, y: boss.y, vy: 80, vx: 0, kind: 'power', rot: 0 });
            boss = null;
          }
        }
      }
      cows = cows.filter((a) => a.hp > 0);

      if (boss) {
        boss.t += dt;
        boss.hit = Math.max(0, boss.hit - dt);
        boss.y += (120 - boss.y) * dt * 1.5;
        boss.x = W / 2 + Math.sin(boss.t * 0.7) * (W / 2 - 84);
        const phase = boss.hp < boss.max / 2 ? 2 : 1;
        const rate = phase === 2 ? 2.2 : 1.4;
        if (Math.floor(boss.t * rate) !== Math.floor((boss.t - dt) * rate)) {
          const n = phase === 2 ? 7 : 5;
          for (let i = 0; i < n; i++) {
            const a = Math.PI / 2 + (i - (n - 1) / 2) * 0.22;
            bombs.push({ x: boss.x, y: boss.y + 48, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, kind: 'milk' });
          }
          audio.play('shoot');
        }
      }

      for (const b of bombs) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (Math.abs(b.x - sx) < 9 && Math.abs(b.y - sy) < 11) {
          b.y = 9999;
          hurtShip();
        }
      }
      bombs = bombs.filter((b) => b.y < H() + 20 && b.y > -40);

      for (const p of pickups) {
        p.y += p.vy * dt;
        p.x += p.vx * dt;
        p.vx *= 0.98;
        p.rot += dt * 3;
        if (Math.abs(p.x - sx) < 22 && Math.abs(p.y - sy) < 22) {
          p.y = 9999;
          if (p.kind === 'cheese') {
            cheese++;
            score += 50;
            audio.play('coin');
          } else {
            if (p.kind === 'power') power = Math.min(5, power + 1);
            else shield = 1;
            score += 250;
            burst(sx, sy - 30, p.kind === 'power' ? 'POWER UP!' : 'SHIELD!', false, '#3ab04a');
            audio.play('boost');
            haptics.success();
          }
        }
      }
      pickups = pickups.filter((p) => p.y < H() + 20);

      if (cows.length === 0 && !boss) {
        score += 500 * wave;
        startWave();
        audio.play('victory');
      }
      callbacks.onScore(score);
    };

    // ---------- drawing ----------
    const comicStar = (x: number, y: number, r: number, col: string): void => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 - Math.PI / 2;
        const rr = i % 2 ? r * 0.4 : r;
        ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath();
      ink(ctx, col, 1.5);
    };

    const render = (dt: number): void => {
      const h = H();
      const sh = trauma.update(dt);
      if (!skyCanvas || skyH !== h) {
        skyCanvas = bakeSky(sky, h, 2);
        skyH = h;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(skyCanvas, 0, 0, W, h);
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.beginPath();
      ctx.arc(W * 0.78, planetY, 46, 0, Math.PI * 2);
      ink(ctx, sky.planet[0], 3);
      ctx.fillStyle = sky.planet[1];
      ctx.beginPath();
      ctx.arc(W * 0.78 - 14, planetY - 14, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(W * 0.78, planetY, 70, 12, -0.25, 0.15, Math.PI - 0.15);
      ctx.stroke();
      for (const s of stars) comicStar(s.x, s.y, s.r, sky.star);

      for (const a of cows) {
        drawCow(ctx, a.kind, a.x, a.y, a.phase, a.hit > 0, (sx - a.x) / 80);
        if (a.moo > 0) {
          const bx = clamp(a.x + 14, 4, W - 52);
          const by = a.y - 28;
          ctx.beginPath();
          ctx.roundRect(bx - 4, by - 9, 50, 18, 8);
          ink(ctx, '#ffffff', 2);
          ctx.beginPath();
          ctx.moveTo(bx + 2, by + 8);
          ctx.lineTo(bx - 4, by + 15);
          ctx.lineTo(bx + 9, by + 8);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ftext(ctx, a.mooTxt, bx + 21, by, { font: F, size: 12, color: INK, align: 'center', baseline: 'middle' });
        }
      }
      if (boss) {
        const b = boss;
        const hit = b.hit > 0;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 14, 80, 22, 0, 0, Math.PI * 2);
        ink(ctx, hit ? '#ffffff' : '#8a3ad8', 3.5);
        for (let i = -3; i <= 3; i++) {
          ctx.beginPath();
          ctx.arc(b.x + i * 20, b.y + 18, 4, 0, Math.PI * 2);
          ink(ctx, Math.floor(b.t * 5 + i) % 2 ? '#ffe14a' : '#ff6aa8', 1.5);
        }
        ctx.save();
        ctx.translate(b.x, b.y - 10);
        ctx.scale(2.6, 2.6);
        drawCow(ctx, 1, 0, 0, b.t, hit, (sx - b.x) / 120);
        ctx.restore();
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 36, 18, 10, 0, 0, Math.PI * 2);
        ink(ctx, '#ffa0b4', 3);
        for (const dx of [-10, -3.5, 3.5, 10]) {
          ctx.beginPath();
          ctx.roundRect(b.x + dx - 2.5, b.y + 40, 5, 9 + Math.sin(b.t * 8 + dx) * 2, 2.5);
          ink(ctx, '#ff8aa4', 2);
        }
        ctx.beginPath();
        ctx.rect(W / 2 - 110, 62, 220, 14);
        ink(ctx, '#ffffff', 3);
        ctx.fillStyle = '#d83a8a';
        ctx.fillRect(W / 2 - 107, 65, (214 * b.hp) / b.max, 8);
        ftext(ctx, 'MEGA MOO', W / 2, 46, { font: F, size: 14, color: '#ffe14a', align: 'center', stroke: INK, strokeWidth: 4 });
      }

      for (const b of shots) drawAmmo(ctx, ammo, b.x, b.y);
      for (const b of bombs) {
        if (b.kind === 'milk') {
          ctx.beginPath();
          ctx.moveTo(b.x, b.y - 7);
          ctx.quadraticCurveTo(b.x + 6, b.y + 2, b.x, b.y + 5);
          ctx.quadraticCurveTo(b.x - 6, b.y + 2, b.x, b.y - 7);
          ink(ctx, '#ffffff', 2);
        } else {
          ctx.beginPath();
          ctx.ellipse(b.x, b.y, 7, 5, 0, 0, Math.PI * 2);
          ink(ctx, '#7a4a2a', 2);
          ctx.beginPath();
          ctx.ellipse(b.x, b.y - 3, 4, 2.6, 0, 0, Math.PI * 2);
          ink(ctx, '#9a623a', 1.5);
          ctx.strokeStyle = '#7ae84a';
          ctx.lineWidth = 1.5;
          for (const dx of [-4, 3]) {
            ctx.beginPath();
            for (let k = 0; k < 4; k++) ctx.lineTo(b.x + dx + Math.sin(t * 10 + k + dx) * 2, b.y - 8 - k * 3);
            ctx.stroke();
          }
        }
      }
      for (const p of pickups) {
        if (p.kind === 'cheese') cheeseWedge(ctx, p.x, p.y, 1, Math.sin(p.rot) * 0.5);
        else {
          ctx.beginPath();
          ctx.roundRect(p.x - 11, p.y - 11, 22, 22, 4);
          ink(ctx, p.kind === 'power' ? '#ff3a3a' : '#3ab0ff', 2.5);
          ctx.fillStyle = '#ffe14a';
          ctx.fillRect(p.x - 2, p.y - 10, 4, 20);
          ftext(ctx, p.kind === 'power' ? 'P' : 'S', p.x, p.y, { font: F, size: 14, color: '#ffffff', align: 'center', baseline: 'middle', stroke: INK, strokeWidth: 3 });
        }
      }
      for (const s of bits) {
        ctx.globalAlpha = Math.min(1, s.life * 3);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ink(ctx, s.col, 1.2);
      }
      ctx.globalAlpha = 1;

      if (state === 'play' && (invuln <= 0 || Math.floor(t * 10) % 2 === 0)) {
        drawShip(ctx, shipSkin, sx, sy, t, overheated > 0);
        if (shield > 0) {
          ctx.strokeStyle = '#3ab0ff';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 5]);
          ctx.lineDashOffset = -t * 30;
          ctx.beginPath();
          ctx.arc(sx, sy, 27, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      for (const b of bursts) {
        const life = b.big ? 0.8 : 0.5;
        const k = b.t / life;
        const sc = (k < 0.2 ? 0.4 + (k / 0.2) * 0.6 : 1) * (b.big ? 1.6 : 1);
        ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
        ctx.beginPath();
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * Math.PI * 2;
          const r = (i % 2 ? 13 : 24) * sc;
          ctx.lineTo(b.x + Math.cos(a) * r * 1.3, b.y + Math.sin(a) * r);
        }
        ctx.closePath();
        ink(ctx, '#ffe14a', 2.5);
        ftext(ctx, b.word, b.x, b.y, { font: F, size: 14 * sc, color: b.col, align: 'center', baseline: 'middle', stroke: INK, strokeWidth: 3 });
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      // HUD
      ftext(ctx, String(score), W / 2, 8, { font: F, size: 30, color: '#ffffff', align: 'center', stroke: INK, strokeWidth: 6 });
      ftext(ctx, `WAVE ${wave}`, 12, 12, { font: F, size: 18, color: '#ffe14a', stroke: INK, strokeWidth: 5 });
      cheeseWedge(ctx, W - 58, 24, 1.1, 0);
      ftext(ctx, String(cheese), W - 12, 12, { font: F, size: 20, color: '#ffd23a', align: 'right', stroke: INK, strokeWidth: 5 });
      for (let i = 0; i < lives; i++) {
        ctx.save();
        ctx.translate(22 + i * 26, h - 24);
        ctx.scale(0.55, 0.55);
        drawShip(ctx, shipSkin, 0, 0, 0, false);
        ctx.restore();
      }
      const gx = W - 132;
      const gy = h - 30;
      ctx.beginPath();
      ctx.roundRect(gx, gy, 120, 14, 4);
      ink(ctx, '#ffffff', 3);
      ctx.fillStyle = overheated > 0 ? '#ff3a3a' : heat > 0.75 ? '#ff8a2a' : '#3ab04a';
      ctx.fillRect(gx + 3, gy + 3, 114 * heat, 8);
      ftext(ctx, overheated > 0 ? 'ENGINE STEAMING!' : `HEAT · POWER ${power}`, gx + 60, gy - 18, { font: F, size: 13, color: overheated > 0 ? '#ff3a3a' : '#ffffff', align: 'center', stroke: INK, strokeWidth: 4 });
      if (waveBanner > 0) {
        const boss5 = wave % 5 === 0;
        ctx.save();
        ctx.translate(W / 2, h * 0.42);
        ctx.rotate(-0.06);
        ctx.beginPath();
        ctx.rect(-130, -26, 260, 52);
        ink(ctx, boss5 ? '#ff3a3a' : '#ffe14a', 4);
        ftext(ctx, boss5 ? 'MEGA MOO INCOMING!' : `WAVE ${wave}!`, 0, 0, { font: F, size: 30, color: boss5 ? '#ffffff' : INK, align: 'center', baseline: 'middle' });
        ctx.restore();
        if (wave === 1) ftext(ctx, 'DRAG TO STEER · AUTO FIRE · GRAB THE CHEESE', W / 2, h * 0.42 + 44, { font: F, size: 15, color: '#ffffff', align: 'center', stroke: INK, strokeWidth: 4 });
      }
    };

    let dragOff = { x: 0, y: 0 };
    const unbindP = bindPointer(
      stage,
      {
        down: (x, y) => {
          audio.unlock();
          firing = true;
          dragOff = { x: sx - x, y: sy - y };
          if (Math.hypot(dragOff.x, dragOff.y) > 120) dragOff = { x: 0, y: -70 };
          targetX = x + dragOff.x;
          targetY = y + dragOff.y;
        },
        move: (x, y) => {
          if (!firing) return;
          targetX = x + dragOff.x;
          targetY = y + dragOff.y;
        },
        up: () => {
          firing = false;
        },
      },
      container,
    );
    const keys = new Set<string>();
    const unbindK = bindKeys(
      (c) => {
        keys.add(c);
        firing = keys.has('Space') || firing;
      },
      (c) => {
        keys.delete(c);
        if (c === 'Space') firing = false;
      },
    );
    const keyTimer = window.setInterval(() => {
      if (keys.has('ArrowLeft') || keys.has('KeyA')) targetX = sx - 18;
      if (keys.has('ArrowRight') || keys.has('KeyD')) targetX = sx + 18;
      if (keys.has('ArrowUp') || keys.has('KeyW')) targetY = sy - 18;
      if (keys.has('ArrowDown') || keys.has('KeyS')) targetY = sy + 18;
    }, 30);

    const loop = createFixedStepLoop(1 / 120, step, render);
    reset();
    return {
      start: () => {
        reset();
        loop.start();
      },
      pause: () => {
        firing = false;
        loop.pause();
      },
      resume: () => loop.resume(),
      restart: () => {
        reset();
        loop.resume();
      },
      applyCosmetics,
      destroy: () => {
        loop.stop();
        window.clearInterval(keyTimer);
        unbindP();
        unbindK();
        stage.destroy();
      },
    };
  },
};
