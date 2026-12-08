// SLIME COURIER — a cosmic mail snail races a floating road through space, third-person, against the clock.
// Pseudo-3D track with curves, hills, ramps over open gaps, asteroids and checkpoint gates. Neon-on-space look,
// Righteous lettering. Everything here (snail, routes, art) is original.
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { FONTS, loadFont } from '../engine/fonts';
import { haptics } from '../engine/haptics';
import { bindKeys, bindPointer, clamp, createStage, ftext, Particles, seeded, Trauma } from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const ID = 'snail-mail';
const FT = FONTS.slime;
const SL = 2; // segment length
const RW = 1.8; // road half width
const DRAW = 110; // segments drawn
const D_S = 3; // snail depth in front of the camera
const THICK = 0.5; // road slab thickness

// ---------- routes ----------
interface Route {
  name: string;
  sky: [string, string, string];
  roadA: string;
  roadB: string;
  edge: string;
  slab: string;
  glow: string;
  planet: [string, string];
  nebula: string;
  partialRamps: boolean;
  rocks: number; // density 0..1
  time: number;
  len: number; // segments
}
const ROUTES: Route[] = [
  { name: 'MOON POST', sky: ['#05060f', '#141a3a', '#2a2f5e'], roadA: '#3c4466', roadB: '#353c5c', edge: '#8fe3ff', slab: '#1a1f38', glow: '#8fe3ff', planet: ['#c9ccd6', '#8a8ea0'], nebula: '#3a4f9a', partialRamps: false, rocks: 0.35, time: 42, len: 700 },
  { name: 'NEBULA EXPRESS', sky: ['#0b0314', '#2c0b3d', '#5a1a5e'], roadA: '#4a2a5e', roadB: '#422553', edge: '#ff6ad5', slab: '#1e0d2a', glow: '#ff6ad5', planet: ['#ffb36a', '#d0602a'], nebula: '#9a2a8a', partialRamps: true, rocks: 0.5, time: 44, len: 760 },
  { name: 'SOLAR LOOP', sky: ['#120404', '#3d0f0a', '#7a2a10'], roadA: '#4a3430', roadB: '#41302b', edge: '#ffc23a', slab: '#200e0a', glow: '#ffc23a', planet: ['#ffe18a', '#ff8a2a'], nebula: '#a8401a', partialRamps: true, rocks: 0.65, time: 46, len: 820 },
];

type ItemKind = 'rock' | 'salt' | 'stamp' | 'turbo' | 'clock' | 'ramp' | 'gate' | 'finish';
interface Item {
  kind: ItemKind;
  x: number;
  w: number;
  taken: boolean;
}
interface Seg {
  curve: number;
  y: number;
  gap: boolean;
  items: Item[];
}

function buildRoute(idx: number): Seg[] {
  const ro = ROUTES[idx % ROUTES.length];
  const loop = Math.floor(idx / ROUTES.length);
  const rnd = seeded(1234 + idx * 977);
  const segs: Seg[] = [];
  let y = 0;
  const push = (n: number, curve: number, rise: number): void => {
    const y0 = y;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) / n;
      y = y0 + rise * (1 - Math.cos(Math.PI * k)) * 0.5;
      // ease curves in/out
      const ce = Math.sin(Math.PI * k);
      segs.push({ curve: curve * ce, y, gap: false, items: [] });
    }
  };
  push(30, 0, 0);
  const gateAt = [Math.floor(ro.len / 3), Math.floor((ro.len * 2) / 3)];
  while (segs.length < ro.len) {
    const r = rnd();
    const n = 30 + Math.floor(rnd() * 40);
    const curve = (rnd() < 0.5 ? -1 : 1) * (0.0012 + rnd() * (0.0022 + loop * 0.0005));
    const rise = (rnd() - 0.5) * 14;
    const start = segs.length;
    if (r < 0.22 && segs.length > 60) {
      // ramp over a gap
      push(16, 0, 0);
      const rs = segs.length - 6;
      const w = ro.partialRamps ? RW * 0.62 : RW;
      const cx = ro.partialRamps ? (Math.floor(rnd() * 3) - 1) * (RW - w) : 0;
      for (let i = rs; i < rs + 3; i++) segs[i].items.push({ kind: 'ramp', x: cx, w, taken: false });
      const gl = 4 + Math.floor(rnd() * 2) + Math.min(2, loop);
      for (let i = 0; i < gl; i++) segs.push({ curve: 0, y, gap: true, items: [] });
      push(14, 0, 0);
      continue;
    }
    if (r < 0.55) push(n, curve, rise * 0.4);
    else if (r < 0.8) push(n, curve * 0.4, rise);
    else push(n, 0, rise * 0.6);
    // scatter content on what was just laid
    for (let i = start + 4; i < segs.length - 2; i += 3) {
      const q = rnd();
      if (q < ro.rocks * 0.18) segs[i].items.push({ kind: rnd() < 0.75 ? 'rock' : 'salt', x: (rnd() * 2 - 1) * (RW - 0.4), w: 0.42, taken: false });
      else if (q < 0.34) {
        const x = (rnd() * 2 - 1) * (RW - 0.5);
        for (let k = 0; k < 4 && i + k * 2 < segs.length; k++) segs[i + k * 2].items.push({ kind: 'stamp', x, w: 0.4, taken: false });
        i += 8;
      } else if (q < 0.37) segs[i].items.push({ kind: 'turbo', x: (rnd() * 2 - 1) * (RW - 0.5), w: 0.45, taken: false });
      else if (q < 0.385) segs[i].items.push({ kind: 'clock', x: (rnd() * 2 - 1) * (RW - 0.5), w: 0.45, taken: false });
    }
  }
  for (const g of gateAt) {
    let k = g;
    while (k < segs.length && segs[k].gap) k++;
    if (k < segs.length) segs[k].items = [{ kind: 'gate', x: 0, w: RW, taken: false }];
  }
  push(40, 0, 0);
  segs[segs.length - 30].items = [{ kind: 'finish', x: 0, w: RW, taken: false }];
  // keep hazards off the approach to ramps and the first stretch
  for (let i = 0; i < segs.length; i++) {
    if (i < 40 || segs.slice(i, i + 14).some((s) => s.gap || s.items.some((it) => it.kind === 'ramp'))) segs[i].items = segs[i].items.filter((it) => it.kind !== 'rock' && it.kind !== 'salt');
  }
  return segs;
}

// ---------- cosmetics ----------
interface Shell {
  id: string;
  name: string;
  a: string;
  b: string;
  spiral: string;
  pattern?: 'dots' | 'stars' | 'chrome';
}
const SHELLS: Shell[] = [
  { id: 'classic', name: 'Post Orange', a: '#ff8a2a', b: '#c45612', spiral: '#ffd08a' },
  { id: 'mint', name: 'Mint Swirl', a: '#5fe0b0', b: '#2a9a78', spiral: '#d8fff0' },
  { id: 'polka', name: 'Polka Pop', a: '#ff5a8a', b: '#c02a5a', spiral: '#ffd0e0', pattern: 'dots' },
  { id: 'galaxy', name: 'Galaxy', a: '#4a3aa8', b: '#1e1650', spiral: '#c8a8ff', pattern: 'stars' },
  { id: 'chrome', name: 'Chrome', a: '#d8dee8', b: '#7a8494', spiral: '#ffffff', pattern: 'chrome' },
  { id: 'golden', name: 'Golden Route', a: '#ffd23a', b: '#c48a0a', spiral: '#fff2b0' },
];
type Hat = 'postcap' | 'none' | 'bubble' | 'antenna' | 'crown';
interface Slime {
  id: string;
  name: string;
  c: string;
}
const SLIMES: Slime[] = [
  { id: 'green', name: 'Classic Slime', c: '#8aff6a' },
  { id: 'pink', name: 'Bubblegum', c: '#ff7ad8' },
  { id: 'blue', name: 'Comet Blue', c: '#6ad8ff' },
  { id: 'gold', name: 'Liquid Gold', c: '#ffd23a' },
  { id: 'rainbow', name: 'Rainbow', c: 'rainbow' },
];

function drawSnail(g: CanvasRenderingContext2D, x: number, y: number, u: number, t: number, sh: Shell, hat: Hat, lean: number, squash: number): void {
  // seen from behind; u = px per world unit; feet at (x,y)
  g.save();
  g.translate(x, y);
  g.scale(u, u);
  g.rotate(lean * 0.25);
  // body (foot) peeking out at the sides and the head in front
  g.fillStyle = '#b8f07a';
  g.beginPath();
  g.ellipse(0, -0.12, 0.46, 0.14, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#86c84a';
  g.fillRect(-0.44, -0.12, 0.88, 0.06);
  // eye stalks above the shell
  const wob = Math.sin(t * 7) * 0.04;
  g.strokeStyle = '#b8f07a';
  g.lineWidth = 0.08;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-0.12, -0.7);
  g.lineTo(-0.2 + wob, -1.12);
  g.moveTo(0.12, -0.7);
  g.lineTo(0.2 - wob, -1.12);
  g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(-0.2 + wob, -1.14, 0.08, 0, Math.PI * 2);
  g.arc(0.2 - wob, -1.14, 0.08, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#1a1a1a';
  g.beginPath();
  g.arc(-0.2 + wob, -1.16, 0.04, 0, Math.PI * 2);
  g.arc(0.2 - wob, -1.16, 0.04, 0, Math.PI * 2);
  g.fill();
  // hat sits between the stalks
  if (hat === 'postcap') {
    g.fillStyle = '#2a4aa8';
    g.beginPath();
    g.ellipse(0, -0.86, 0.2, 0.09, 0, Math.PI, 0);
    g.fill();
    g.fillRect(-0.2, -0.88, 0.4, 0.06);
    g.fillStyle = '#ffd23a';
    g.fillRect(-0.04, -0.94, 0.08, 0.05);
  } else if (hat === 'bubble') {
    g.strokeStyle = 'rgba(200,240,255,0.9)';
    g.lineWidth = 0.03;
    g.fillStyle = 'rgba(160,220,255,0.18)';
    g.beginPath();
    g.arc(0, -1.02, 0.34, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.beginPath();
    g.ellipse(-0.14, -1.18, 0.08, 0.04, -0.6, 0, Math.PI * 2);
    g.fill();
  } else if (hat === 'antenna') {
    g.strokeStyle = '#d8dee8';
    g.lineWidth = 0.03;
    g.beginPath();
    g.moveTo(0, -0.8);
    g.lineTo(0, -1.3);
    g.stroke();
    g.fillStyle = Math.floor(t * 4) % 2 ? '#ff3a3a' : '#ff9a9a';
    g.beginPath();
    g.arc(0, -1.32, 0.06, 0, Math.PI * 2);
    g.fill();
  } else if (hat === 'crown') {
    g.fillStyle = '#ffd23a';
    g.beginPath();
    g.moveTo(-0.16, -0.82);
    g.lineTo(-0.16, -1);
    g.lineTo(-0.08, -0.92);
    g.lineTo(0, -1.04);
    g.lineTo(0.08, -0.92);
    g.lineTo(0.16, -1);
    g.lineTo(0.16, -0.82);
    g.fill();
  }
  // shell (back view): a round shell with a spiral
  g.scale(1 + squash * 0.12, 1 - squash * 0.12);
  const grd = g.createRadialGradient(-0.14, -0.62, 0.05, 0, -0.46, 0.48);
  grd.addColorStop(0, sh.pattern === 'chrome' ? '#ffffff' : sh.a);
  grd.addColorStop(1, sh.b);
  g.fillStyle = grd;
  g.beginPath();
  g.arc(0, -0.46, 0.42, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = sh.spiral;
  g.lineWidth = 0.05;
  g.beginPath();
  for (let a = 0; a < Math.PI * 5; a += 0.15) {
    const rr = 0.02 + a * 0.024;
    const px = Math.cos(a + t * 0.0) * rr;
    const py = -0.46 + Math.sin(a) * rr;
    if (a === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.stroke();
  if (sh.pattern === 'dots') {
    g.fillStyle = '#ffffff';
    for (const [dx, dy] of [[-0.25, -0.62], [0.27, -0.3], [-0.2, -0.22], [0.2, -0.7]]) {
      g.beginPath();
      g.arc(dx, dy, 0.045, 0, Math.PI * 2);
      g.fill();
    }
  } else if (sh.pattern === 'stars') {
    g.fillStyle = '#ffffff';
    for (const [dx, dy] of [[-0.28, -0.6], [0.25, -0.28], [-0.12, -0.2], [0.18, -0.72], [0.32, -0.5]]) g.fillRect(dx, dy, 0.035, 0.035);
  }
  g.strokeStyle = sh.b;
  g.lineWidth = 0.04;
  g.beginPath();
  g.arc(0, -0.46, 0.42, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.45)';
  g.beginPath();
  g.ellipse(-0.18, -0.72, 0.12, 0.06, -0.5, 0, Math.PI * 2);
  g.fill();
  // mail bag strapped to the shell
  g.fillStyle = '#d8b878';
  g.beginPath();
  g.roundRect(0.18, -0.34, 0.26, 0.2, 0.04);
  g.fill();
  g.fillStyle = '#c02a2a';
  g.fillRect(0.27, -0.3, 0.08, 0.05);
  g.restore();
}

// ---------- shop ----------
const spacePreview = (g: CanvasRenderingContext2D, w: number, h: number): void => {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#05060f');
  grd.addColorStop(1, '#2a2f5e');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  const rnd = seeded(7);
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 20; i++) g.fillRect(rnd() * w, rnd() * h * 0.6, 1, 1);
  g.fillStyle = '#3c4466';
  g.beginPath();
  g.moveTo(w * 0.42, h * 0.55);
  g.lineTo(w * 0.58, h * 0.55);
  g.lineTo(w, h);
  g.lineTo(0, h);
  g.fill();
};
const shellItem = (s: Shell, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `shell_${s.id}`,
  cat: 'shell',
  name: s.name,
  price,
  challenge,
  draw: (g, w, h) => {
    spacePreview(g, w, h);
    drawSnail(g, w / 2, h * 0.9, h * 0.66, 0, s, 'postcap', 0, 0);
  },
});
const hatItem = (hat: Hat, name: string, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `hat_${hat}`,
  cat: 'hat',
  name,
  price,
  challenge,
  draw: (g, w, h) => {
    spacePreview(g, w, h);
    drawSnail(g, w / 2, h * 0.96, h * 0.6, 0, SHELLS[0], hat, 0, 0);
  },
});
const slimeItem = (s: Slime, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `slime_${s.id}`,
  cat: 'slime',
  name: s.name,
  price,
  challenge,
  draw: (g, w, h) => {
    spacePreview(g, w, h);
    const cols = s.c === 'rainbow' ? ['#ff5a5a', '#ffd23a', '#8aff6a', '#6ad8ff', '#c08aff'] : [s.c];
    cols.forEach((c, i) => {
      g.fillStyle = c;
      g.globalAlpha = 0.75;
      const k = cols.length;
      g.beginPath();
      g.moveTo(w * 0.47 + (i / k) * w * 0.06, h * 0.7);
      g.lineTo(w * 0.47 + ((i + 1) / k) * w * 0.06, h * 0.7);
      g.lineTo(w * 0.35 + ((i + 1) / k) * w * 0.3, h);
      g.lineTo(w * 0.35 + (i / k) * w * 0.3, h);
      g.fill();
    });
    g.globalAlpha = 1;
    drawSnail(g, w / 2, h * 0.74, h * 0.42, 0, SHELLS[0], 'postcap', 0, 0);
  },
});

export const snailMailShop: ShopSpec = {
  currency: 'stamps',
  categories: [
    { id: 'shell', label: 'Shells' },
    { id: 'slime', label: 'Slime' },
    { id: 'hat', label: 'Hats' },
  ],
  items: [
    shellItem(SHELLS[0], 0),
    shellItem(SHELLS[1], 120),
    shellItem(SHELLS[2], 160),
    shellItem(SHELLS[3], 240),
    shellItem(SHELLS[4], 300),
    shellItem(SHELLS[5], 0, { text: 'Deliver on all 3 routes', stat: 'route', target: 3 }),
    slimeItem(SLIMES[0], 0),
    slimeItem(SLIMES[1], 90),
    slimeItem(SLIMES[2], 90),
    slimeItem(SLIMES[3], 160),
    slimeItem(SLIMES[4], 0, { text: 'Collect 200 stamps', stat: 'stamps', target: 200 }),
    hatItem('postcap', 'Post Cap', 0),
    hatItem('none', 'Bare Stalks', 0),
    hatItem('bubble', 'Space Bubble', 150),
    hatItem('antenna', 'Antenna', 110),
    hatItem('crown', 'Crown', 280),
  ],
  defaults: ['shell_classic', 'slime_green', 'hat_postcap', 'hat_none'],
  roulette: { price: 100 },
};

// ---------- game ----------
export const snailMailGame: GameModule = {
  shop: snailMailShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const r0 = container.getBoundingClientRect();
    const portrait = r0.height > r0.width * 1.1;
    const stage = portrait
      ? createStage(container, { width: 220, height: 380, pixel: false, flex: 'height', flexMin: 320, flexMax: 500, border: '#05060f' })
      : createStage(container, { width: 320, height: 180, pixel: false, flex: 'width', flexMin: 260, flexMax: 420, border: '#05060f' });
    const ctx = stage.ctx;
    void loadFont(`16px ${FT}`);
    const trauma = new Trauma(() => storage.getSettings().reduceMotion, 4);
    const fx = new Particles();

    let shell = SHELLS[0];
    let slime = SLIMES[0];
    let hat: Hat = 'postcap';
    const applyCosmetics = (): void => {
      shell = SHELLS.find((s) => `shell_${s.id}` === equippedItem(ID, snailMailShop, 'shell').id) ?? SHELLS[0];
      slime = SLIMES.find((s) => `slime_${s.id}` === equippedItem(ID, snailMailShop, 'slime').id) ?? SLIMES[0];
      hat = equippedItem(ID, snailMailShop, 'hat').id.slice(4) as Hat;
    };
    applyCosmetics();

    let level = 0;
    let route = ROUTES[0];
    let segs: Seg[] = [];
    let z = 0;
    let px = 0; // lateral position on the road
    let pvx = 0;
    let h = 0; // jump height
    let vh = 0;
    let speed = 0;
    let turbo = 0; // 0..1 meter
    let boostT = 0;
    let time = 40;
    let stamps = 0;
    let score = 0;
    let falling = false;
    let fallT = 0;
    let checkZ = 0;
    let state: 'ready' | 'race' | 'done' = 'ready';
    let t = 0;
    let msg = '';
    let msgT = 0;
    let squash = 0;
    let steer = 0; // -1..1 from input
    let drag: { id: number; x0: number; px0: number } | null = null;
    const keys = new Set<string>();
    let stars: { x: number; y: number; s: number }[] = [];

    const W = (): number => stage.w;
    const H = (): number => stage.h;
    const FOC = (): number => Math.min(W(), H() * 1.2) * 0.62;
    const horizon = (): number => H() * (portrait ? 0.4 : 0.36);
    const snailY = (): number => H() * (portrait ? 0.84 : 0.86);
    const camH = (): number => ((snailY() - horizon()) * D_S) / FOC();
    const segAt = (zz: number): Seg => segs[clamp(Math.floor(zz / SL), 0, segs.length - 1)];
    const roadY = (zz: number): number => {
      const i = clamp(Math.floor(zz / SL), 0, segs.length - 2);
      const f = zz / SL - i;
      return segs[i].y + (segs[i + 1].y - segs[i].y) * f;
    };
    const boostBtn = (): { x: number; y: number; r: number } => ({ x: W() - 30, y: H() - 30, r: 22 });

    const load = (idx: number, keep: boolean): void => {
      level = idx;
      route = ROUTES[idx % ROUTES.length];
      segs = buildRoute(idx);
      z = 0;
      px = 0;
      pvx = 0;
      h = 0;
      vh = 0;
      speed = 0;
      turbo = 0.5;
      boostT = 0;
      time = route.time - Math.floor(idx / ROUTES.length) * 4;
      if (!keep) score = 0;
      stamps = 0;
      falling = false;
      checkZ = 0;
      state = 'ready';
      msg = route.name;
      msgT = 2;
      const rnd = seeded(99 + idx);
      stars = Array.from({ length: 90 }, () => ({ x: rnd(), y: rnd(), s: rnd() < 0.15 ? 1.6 : 0.9 }));
      fx.clear();
      trauma.reset();
      callbacks.onScore(score);
    };

    const startRace = (): void => {
      if (state !== 'ready') return;
      state = 'race';
      audio.play('whistle');
    };

    const doBoost = (): void => {
      audio.unlock();
      startRace();
      if (state !== 'race' || turbo < 0.34 || boostT > 0) return;
      turbo -= 0.34;
      boostT = 1.6;
      audio.play('boost');
      haptics.medium();
    };

    const finish = (won: boolean): void => {
      if (state === 'done') return;
      state = 'done';
      if (won) {
        const bonus = Math.floor(time) * 20;
        score += 500 + bonus;
        shop.maxStat(ID, 'route', level + 1);
        audio.play('victory');
        haptics.success();
        msg = 'DELIVERED!';
        msgT = 3;
        callbacks.onScore(score);
        window.setTimeout(() => {
          callbacks.onGameOver({ score, won: true, coins: stamps + 15, label: `${route.name} delivered · ${Math.floor(time)}s spare`, nextLevel: () => load(level + 1, true) });
        }, 1100);
      } else {
        audio.play('gameover');
        haptics.heavy();
        msg = 'MAIL LATE!';
        msgT = 3;
        window.setTimeout(() => {
          callbacks.onGameOver({ score, coins: stamps + Math.floor(z / SL / 80), label: `Ran out of time on ${route.name}` });
        }, 900);
      }
    };

    const step = (dt: number): void => {
      t += dt;
      fx.update(dt);
      if (msgT > 0) msgT -= dt;
      squash = Math.max(0, squash - dt * 4);
      if (state !== 'race') return;
      time -= dt;
      if (time <= 0) {
        time = 0;
        finish(false);
        return;
      }
      if (falling) {
        fallT += dt;
        vh -= 22 * dt;
        h += vh * dt;
        z += speed * 0.5 * dt;
        if (fallT > 1.1) {
          falling = false;
          z = checkZ;
          px = 0;
          pvx = 0;
          h = 0;
          vh = 0;
          speed = 8;
          time = Math.max(0.5, time - 3);
          msg = '-3 SEC';
          msgT = 1;
        }
        return;
      }
      // input
      let s = steer;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) s = -1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) s = 1;
      if (boostT > 0) boostT -= dt;
      const top = boostT > 0 ? 38 : 27;
      const accel = boostT > 0 ? 30 : 9;
      speed += (top - speed) * Math.min(1, (accel / top) * dt * 3);
      const seg = segAt(z);
      // steering + centrifugal drift on curves
      pvx += (s * 3.6 - pvx) * Math.min(1, dt * 10);
      px += pvx * dt - seg.curve * speed * speed * dt * 0.9;
      z += speed * dt;
      if (h > 0 || vh > 0) {
        vh -= 18 * dt;
        h += vh * dt;
        if (h <= 0) {
          h = 0;
          vh = 0;
          squash = 1;
          audio.play('marbleClick');
          const cur = segAt(z);
          if (cur.gap || Math.abs(px) > RW + 0.1) {
            falling = true;
            fallT = 0;
            vh = -2;
            audio.play('hurt');
          }
        }
      }
      const cur = segAt(z);
      if (h === 0 && !falling) {
        if (cur.gap || Math.abs(px) > RW + 0.12) {
          falling = true;
          fallT = 0;
          vh = 0;
          audio.play('hurt');
          haptics.medium();
          return;
        }
      }
      // items within reach
      const i0 = Math.floor(z / SL);
      for (let i = i0 - 1; i <= i0 + 1; i++) {
        const sg = segs[i];
        if (!sg) continue;
        for (const it of sg.items) {
          if (it.taken) continue;
          const dz = i * SL + SL / 2 - z;
          if (Math.abs(dz) > 1.1) continue;
          const dx = Math.abs(it.x - px);
          switch (it.kind) {
            case 'ramp':
              if (dx < it.w && h === 0) {
                it.taken = true;
                vh = 7.2;
                h = 0.01;
                speed = Math.max(speed, 24);
                audio.play('jump');
              }
              break;
            case 'gate':
              if (dz < 0.3) {
                it.taken = true;
                time += 14;
                checkZ = i * SL + SL;
                msg = '+14 SEC  CHECKPOINT';
                msgT = 1.5;
                audio.play('powerPellet');
                haptics.light();
              }
              break;
            case 'finish':
              if (dz < 0.3) {
                it.taken = true;
                finish(true);
              }
              break;
            case 'stamp':
              if (dx < 0.55 && h < 0.8) {
                it.taken = true;
                stamps++;
                score += 25;
                shop.addStat(ID, 'stamps');
                audio.play('coin');
              }
              break;
            case 'turbo':
              if (dx < 0.6 && h < 0.8) {
                it.taken = true;
                turbo = Math.min(1, turbo + 0.34);
                audio.play('powerPellet');
              }
              break;
            case 'clock':
              if (dx < 0.6 && h < 0.8) {
                it.taken = true;
                time += 4;
                msg = '+4 SEC';
                msgT = 1;
                audio.play('coin');
              }
              break;
            case 'rock':
            case 'salt':
              if (dx < 0.62 && h < 0.5) {
                it.taken = true;
                speed *= it.kind === 'salt' ? 0.3 : 0.45;
                boostT = 0;
                trauma.add(0.7);
                squash = 1;
                msg = it.kind === 'salt' ? 'SALT! OUCH' : 'BONK!';
                msgT = 0.8;
                audio.play('woodHit');
                haptics.heavy();
              }
              break;
          }
        }
      }
      if (i0 % 40 === 0 && !segs[i0]?.gap) checkZ = Math.max(checkZ, i0 * SL);
      callbacks.onScore(score + stamps * 0);
    };

    // ---------- rendering ----------
    const render = (dt: number): void => {
      const w = W();
      const hh = H();
      const sh = trauma.update(dt);
      ctx.save();
      ctx.translate(sh.x, sh.y);
      const hz = horizon();
      const base = Math.max(0, Math.floor(z / SL) - 2);
      const camY = roadY(z) + camH() + Math.max(0, h) * 0.35;
      const camZ = z - D_S;
      // background: deep space, nebula rings, a planet and stars that slide on curves
      const grd = ctx.createLinearGradient(0, 0, 0, hh);
      grd.addColorStop(0, route.sky[0]);
      grd.addColorStop(0.55, route.sky[1]);
      grd.addColorStop(1, route.sky[2]);
      ctx.fillStyle = grd;
      ctx.fillRect(-6, -6, w + 12, hh + 12);
      let curveAcc = 0;
      for (let i = 0; i < 30; i++) curveAcc += segs[base + i]?.curve ?? 0;
      const pan = (z * 0.0 + curveAcc * 900) % (w * 2);
      ctx.fillStyle = route.nebula;
      for (let i = 0; i < 4; i++) {
        ctx.globalAlpha = 0.08;
        ctx.beginPath();
        ctx.ellipse(w * 0.3 - pan * 0.3, hz * 0.6, w * (0.35 + i * 0.1), hz * (0.2 + i * 0.06), -0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (const st of stars) {
        const sx = (((st.x * w * 2 - pan * (0.2 + st.s * 0.2)) % (w * 2)) + w * 2) % (w * 2) - w * 0.5;
        ctx.fillStyle = st.s > 1 ? '#ffffff' : 'rgba(255,255,255,0.65)';
        ctx.fillRect(sx, st.y * hh, st.s, st.s);
      }
      const plx = w * 0.78 - pan * 0.15;
      const ply = hz * 0.55;
      const pr = Math.min(w, hh) * 0.16;
      const pg = ctx.createRadialGradient(plx - pr * 0.4, ply - pr * 0.4, pr * 0.1, plx, ply, pr);
      pg.addColorStop(0, route.planet[0]);
      pg.addColorStop(1, route.planet[1]);
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(plx, ply, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(plx, ply, pr * 1.6, pr * 0.35, -0.25, 0, Math.PI * 2);
      ctx.stroke();

      // project road segments (near→far for offsets) then draw far→near
      const n = Math.min(DRAW, segs.length - base - 1);
      const P: { x: number; y: number; s: number; d: number }[] = [];
      let x = 0;
      let dx = 0;
      dx = 0;
      const foc = FOC();
      for (let i = 0; i <= n; i++) {
        const sg = segs[base + i];
        const wz = (base + i) * SL;
        const d = wz - camZ;
        const s = foc / Math.max(0.1, d);
        P.push({ x: w / 2 + (x - px * 0.8) * s, y: hz - (sg.y - camY) * s, s, d });
        x += dx;
        dx += sg.curve;
      }
      const slabCol = route.slab;
      const drawSnailNow = (): void => {
        const sp = { x: w / 2 + (-px * 0.8 + px) * (foc / D_S), y: hz - (roadY(z) - camY) * (foc / D_S) };
        const u = foc / D_S;
        // slime trail from the snail back to the camera
        if (!falling) {
          const cols = slime.c === 'rainbow' ? ['#ff5a5a', '#ffd23a', '#8aff6a', '#6ad8ff', '#c08aff'] : [slime.c];
          const near = foc / 0.9;
          const nearX = w / 2 + (-px * 0.8 + px) * near;
          const nearY = hz - (roadY(z) - camY) * near;
          cols.forEach((c, i) => {
            const k = cols.length;
            const a0 = -0.3 + (i / k) * 0.6;
            const a1 = -0.3 + ((i + 1) / k) * 0.6;
            ctx.fillStyle = c;
            ctx.globalAlpha = 0.45;
            ctx.beginPath();
            ctx.moveTo(sp.x + a0 * u, sp.y);
            ctx.lineTo(sp.x + a1 * u, sp.y);
            ctx.lineTo(nearX + a1 * near, nearY);
            ctx.lineTo(nearX + a0 * near, nearY);
            ctx.fill();
          });
          ctx.globalAlpha = 1;
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath();
          ctx.ellipse(sp.x, sp.y, 0.46 * u * (1 - Math.min(0.5, h * 0.2)), 0.12 * u, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        const lean = clamp(pvx / 3.6, -1, 1);
        if (!falling || fallT < 0.9) drawSnail(ctx, sp.x, sp.y - h * u, u, t, shell, hat, lean, squash);
        if (boostT > 0 && !falling) {
          for (let i = 0; i < 3; i++) fx.add({ x: sp.x + (Math.random() - 0.5) * u * 0.6, y: sp.y - h * u - u * 0.3, vx: (Math.random() - 0.5) * 30, vy: 40 + Math.random() * 30, life: 0.25, color: i ? route.glow : '#ffffff', size: 1.8 });
        }
      };
      let snailDrawn = false;
      for (let i = n - 1; i >= 0; i--) {
        const a = P[i];
        const b = P[i + 1];
        const sg = segs[base + i];
        if (a.d <= 0.2) continue;
        if (!sg.gap && b.y < a.y) {
          const stripe = (base + i) % 2 === 0;
          // slab underside (visible thickness)
          ctx.fillStyle = slabCol;
          ctx.beginPath();
          ctx.moveTo(a.x - RW * a.s, a.y);
          ctx.lineTo(a.x + RW * a.s, a.y);
          ctx.lineTo(a.x + RW * a.s, a.y + THICK * a.s);
          ctx.lineTo(a.x - RW * a.s, a.y + THICK * a.s);
          ctx.fill();
          ctx.fillStyle = stripe ? route.roadA : route.roadB;
          ctx.beginPath();
          ctx.moveTo(a.x - RW * a.s, a.y + 0.5);
          ctx.lineTo(b.x - RW * b.s, b.y);
          ctx.lineTo(b.x + RW * b.s, b.y);
          ctx.lineTo(a.x + RW * a.s, a.y + 0.5);
          ctx.fill();
          // glowing edge strips + centre dashes
          ctx.fillStyle = route.edge;
          for (const side of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(a.x + side * RW * a.s, a.y + 0.5);
            ctx.lineTo(b.x + side * RW * b.s, b.y);
            ctx.lineTo(b.x + side * (RW - 0.12) * b.s, b.y);
            ctx.lineTo(a.x + side * (RW - 0.12) * a.s, a.y + 0.5);
            ctx.fill();
          }
          if ((base + i) % 4 < 2) {
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.beginPath();
            ctx.moveTo(a.x - 0.05 * a.s, a.y + 0.5);
            ctx.lineTo(b.x - 0.05 * b.s, b.y);
            ctx.lineTo(b.x + 0.05 * b.s, b.y);
            ctx.lineTo(a.x + 0.05 * a.s, a.y + 0.5);
            ctx.fill();
          }
          // edge beacons
          if ((base + i) % 6 === 0) {
            ctx.fillStyle = Math.floor(t * 4 + i) % 2 ? route.glow : '#ffffff';
            for (const side of [-1, 1]) {
              ctx.beginPath();
              ctx.arc(a.x + side * (RW + 0.08) * a.s, a.y - 0.08 * a.s, Math.max(0.8, 0.08 * a.s), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        // the snail is drawn as part of the segment it stands on
        if (!snailDrawn && a.d <= D_S) {
          drawItems(sg, a);
          drawSnailNow();
          snailDrawn = true;
          continue;
        }
        drawItems(sg, a);
      }
      if (!snailDrawn) drawSnailNow();
      fx.draw(ctx);
      ctx.restore();
      drawHud();
    };

    const drawItems = (sg: Seg, a: { x: number; y: number; s: number; d: number }): void => {
      if (a.d < D_S - 0.6) return;
      const s = a.s;
      for (const it of sg.items) {
        if (it.taken && it.kind !== 'gate' && it.kind !== 'finish') continue;
        const ix = a.x + it.x * s;
        const iy = a.y;
        switch (it.kind) {
          case 'ramp': {
            ctx.fillStyle = '#ffd23a';
            ctx.beginPath();
            ctx.moveTo(ix - it.w * s, iy);
            ctx.lineTo(ix + it.w * s, iy);
            ctx.lineTo(ix + it.w * s * 0.9, iy - 0.45 * s);
            ctx.lineTo(ix - it.w * s * 0.9, iy - 0.45 * s);
            ctx.fill();
            ctx.fillStyle = '#2a2a2a';
            for (let k = -2; k <= 2; k++) {
              ctx.beginPath();
              ctx.moveTo(ix + k * it.w * 0.36 * s - 0.12 * s, iy - 0.1 * s);
              ctx.lineTo(ix + k * it.w * 0.36 * s, iy - 0.36 * s);
              ctx.lineTo(ix + k * it.w * 0.36 * s + 0.12 * s, iy - 0.1 * s);
              ctx.fill();
            }
            break;
          }
          case 'rock': {
            ctx.fillStyle = '#6a6070';
            ctx.beginPath();
            ctx.ellipse(ix, iy - 0.32 * s, 0.44 * s, 0.36 * s, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#8f8598';
            ctx.beginPath();
            ctx.ellipse(ix - 0.12 * s, iy - 0.42 * s, 0.2 * s, 0.14 * s, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#4a4252';
            ctx.beginPath();
            ctx.arc(ix + 0.14 * s, iy - 0.24 * s, 0.07 * s, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          case 'salt': {
            // a giant salt shaker — every snail's nightmare
            ctx.fillStyle = '#e8eef4';
            ctx.beginPath();
            ctx.roundRect(ix - 0.26 * s, iy - 0.8 * s, 0.52 * s, 0.8 * s, 0.08 * s);
            ctx.fill();
            ctx.fillStyle = '#b8c0cc';
            ctx.fillRect(ix - 0.28 * s, iy - 0.92 * s, 0.56 * s, 0.16 * s);
            ctx.fillStyle = '#d23a3a';
            ctx.fillRect(ix - 0.18 * s, iy - 0.52 * s, 0.36 * s, 0.14 * s);
            break;
          }
          case 'stamp': {
            const bob = Math.sin(t * 4 + ix) * 0.05;
            const y = iy - (0.55 + bob) * s;
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(ix - 0.22 * s, y - 0.26 * s, 0.44 * s, 0.52 * s);
            ctx.fillStyle = '#e24a3a';
            ctx.fillRect(ix - 0.16 * s, y - 0.2 * s, 0.32 * s, 0.4 * s);
            ctx.fillStyle = '#ffd23a';
            ctx.beginPath();
            ctx.arc(ix, y, 0.08 * s, 0, Math.PI * 2);
            ctx.fill();
            break;
          }
          case 'turbo': {
            const y = iy - 0.55 * s;
            ctx.fillStyle = route.glow;
            ctx.beginPath();
            ctx.moveTo(ix - 0.08 * s, y - 0.32 * s);
            ctx.lineTo(ix + 0.18 * s, y - 0.32 * s);
            ctx.lineTo(ix + 0.02 * s, y - 0.02 * s);
            ctx.lineTo(ix + 0.2 * s, y - 0.02 * s);
            ctx.lineTo(ix - 0.14 * s, y + 0.34 * s);
            ctx.lineTo(ix - 0.02 * s, y + 0.06 * s);
            ctx.lineTo(ix - 0.2 * s, y + 0.06 * s);
            ctx.fill();
            break;
          }
          case 'clock': {
            const y = iy - 0.55 * s;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(ix, y, 0.26 * s, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#2a2a2a';
            ctx.lineWidth = Math.max(0.6, 0.04 * s);
            ctx.beginPath();
            ctx.moveTo(ix, y);
            ctx.lineTo(ix, y - 0.18 * s);
            ctx.moveTo(ix, y);
            ctx.lineTo(ix + 0.12 * s, y);
            ctx.stroke();
            break;
          }
          case 'gate':
          case 'finish': {
            const top = iy - 2.4 * s;
            const col = it.kind === 'finish' ? '#ffffff' : route.glow;
            ctx.fillStyle = col;
            ctx.fillRect(ix - (RW + 0.25) * s, top, 0.18 * s, 2.4 * s);
            ctx.fillRect(ix + (RW + 0.07) * s, top, 0.18 * s, 2.4 * s);
            ctx.fillRect(ix - (RW + 0.25) * s, top, (RW + 0.25) * 2 * s, 0.4 * s);
            if (it.kind === 'finish') {
              for (let k = 0; k < 12; k++) {
                ctx.fillStyle = k % 2 ? '#1a1a1a' : '#ffffff';
                ctx.fillRect(ix - (RW + 0.25) * s + k * ((RW + 0.25) * 2 * s) / 12, top + 0.4 * s, ((RW + 0.25) * 2 * s) / 12, 0.2 * s);
              }
              // the destination mailbox
              ctx.fillStyle = '#2a4aa8';
              ctx.beginPath();
              ctx.roundRect(ix + (RW + 0.5) * s, iy - 1.3 * s, 0.6 * s, 0.5 * s, 0.2 * s);
              ctx.fill();
              ctx.fillStyle = '#7a5a3a';
              ctx.fillRect(ix + (RW + 0.75) * s, iy - 0.8 * s, 0.1 * s, 0.8 * s);
              ctx.fillStyle = '#e24a3a';
              ctx.fillRect(ix + (RW + 1.05) * s, iy - 1.5 * s, 0.06 * s, 0.3 * s);
            }
            if (s > 6) ftext(ctx, it.kind === 'finish' ? 'DELIVERY' : 'CHECKPOINT', ix, top + 0.04 * s, { font: FT, size: Math.min(24, Math.max(6, 0.3 * s)), align: 'center', color: '#1a1030' });
            break;
          }
        }
      }
    };

    const drawHud = (): void => {
      const w = W();
      const hh = H();
      const txt = (s: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'center'): void =>
        ftext(ctx, s, x, y, { font: FT, size, align, color: col, stroke: '#05060f', strokeWidth: 3.5 });
      const low = time < 8 && Math.floor(t * 4) % 2 === 0;
      txt(`${Math.ceil(time)}`, w / 2, 6, 22, low ? '#ff5a5a' : '#ffffff');
      // stamp counter
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(w - 50, 9, 10, 12);
      ctx.fillStyle = '#e24a3a';
      ctx.fillRect(w - 48.5, 10.5, 7, 9);
      txt(String(stamps), w - 8, 8, 15, '#ffffff', 'right');
      // progress along the route
      const prog = clamp(z / ((segs.length - 30) * SL), 0, 1);
      const bw = Math.min(110, w * 0.32);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(10, 14, bw, 5);
      ctx.fillStyle = route.glow;
      ctx.fillRect(10, 14, bw * prog, 5);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(10 + bw * prog, 16.5, 3.5, 0, Math.PI * 2);
      ctx.fill();
      // boost button (bottom-right corner, clear of the road centre)
      const b = boostBtn();
      ctx.fillStyle = 'rgba(5,6,15,0.55)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r - 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = turbo >= 0.34 ? route.glow : 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r - 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * turbo);
      ctx.stroke();
      txt('BOOST', b.x, b.y - 6, 10, turbo >= 0.34 ? '#ffffff' : 'rgba(255,255,255,0.5)');
      if (msgT > 0) {
        ctx.globalAlpha = Math.min(1, msgT * 2);
        txt(msg, w / 2, hh * 0.26, 18, '#ffffff');
        ctx.globalAlpha = 1;
      }
      if (state === 'ready') {
        txt(route.name, w / 2, hh * 0.18, 22, route.glow);
        txt('DRAG LEFT / RIGHT TO STEER', w / 2, hh * 0.3, 11, '#ffffff');
        txt('RAMPS JUMP THE GAPS', w / 2, hh * 0.3 + 16, 11, '#ffffff');
        txt('TOUCH TO GO', w / 2, hh * 0.3 + 36, 14, '#ffd23a');
      }
    };

    const unbindP = bindPointer(
      stage,
      {
        down: (x, y, id) => {
          audio.unlock();
          const b = boostBtn();
          if (Math.hypot(x - b.x, y - b.y) < b.r + 8) {
            doBoost();
            return;
          }
          startRace();
          if (!drag) drag = { id, x0: x, px0: 0 };
        },
        move: (x, _y, id) => {
          if (!drag || drag.id !== id) return;
          steer = clamp((x - drag.x0) / 26, -1, 1);
        },
        up: (_x, _y, id) => {
          if (drag && drag.id === id) {
            drag = null;
            steer = 0;
          }
        },
      },
      container,
    );
    const unbindK = bindKeys(
      (c) => {
        keys.add(c);
        if (c === 'Space' || c === 'ArrowUp' || c === 'KeyW') doBoost();
        else if (c === 'ArrowLeft' || c === 'ArrowRight' || c === 'KeyA' || c === 'KeyD') startRace();
      },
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
        drag = null;
        steer = 0;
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
