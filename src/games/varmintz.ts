// SCAMPER — cartoon critter crossing: hop a busy street and a log-jammed river to reach the hedge dens.
// Saturday-morning cartoon look in a tilted 3/4 view: thick ink outlines, squash-and-stretch hops, cars with faces,
// smooth-flowing lanes, Luckiest Guy lettering.
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { FONTS, loadFont } from '../engine/fonts';
import { haptics } from '../engine/haptics';
import { bindKeys, bindSwipe, createStage, ftext, keyToDir, Particles, Trauma, type Dir } from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const ID = 'varmintz';
const F = FONTS.scamper;
const COLS = 9;
const ROWS = 13;
const C = 26;
const HUD = 30;
const W = COLS * C;
const BASE_H = HUD + ROWS * C + 22;
const INK = '#2a1a10';
const DENS = [1, 3, 5, 7];

// ---------- worlds ----------
interface World {
  id: string;
  name: string;
  grass: string;
  grass2: string;
  road: string;
  roadLine: string;
  curb: string;
  water: string;
  water2: string;
  hedge: string;
  log: string;
  logEnd: string;
  sky: string;
  floe?: boolean;
}
const WORLDS: World[] = [
  { id: 'suburb', name: 'Maple Street', grass: '#7ccf4a', grass2: '#6cbf3e', road: '#5a5e6a', roadLine: '#ffe27a', curb: '#d8d2c0', water: '#3aa8e8', water2: '#64c4f4', hedge: '#2f8a3a', log: '#a8683a', logEnd: '#e8b878', sky: '#2f8a3a' },
  { id: 'bayou', name: 'Bayou Bend', grass: '#9aa84a', grass2: '#8a983e', road: '#6e5a48', roadLine: '#f0e0a0', curb: '#b8a078', water: '#4a7a5a', water2: '#6a9a72', hedge: '#4a6a2a', log: '#6a4a2a', logEnd: '#c89a6a', sky: '#4a6a2a' },
  { id: 'neon', name: 'Neon Night', grass: '#2a3a5a', grass2: '#24324f', road: '#1a1a2a', roadLine: '#ff4ad8', curb: '#4ae8ff', water: '#3a1a6a', water2: '#5a2a9a', hedge: '#1a6a5a', log: '#8a4a2a', logEnd: '#ffb86a', sky: '#0a0a1a' },
  { id: 'frost', name: 'Frosty Lane', grass: '#eef6fb', grass2: '#e0ecf4', road: '#7a8494', roadLine: '#ffffff', curb: '#b8c8d8', water: '#2a5a9a', water2: '#4a7ab8', hedge: '#2a6a5a', log: '#d8eefa', logEnd: '#ffffff', sky: '#2a6a5a', floe: true },
];

// ---------- critters ----------
interface Critter {
  id: string;
  name: string;
  fur: string;
  belly: string;
  ear: 'round' | 'pointy' | 'tall' | 'none';
  mask?: string;
  tail: string;
  stripe?: string;
  spikes?: boolean;
}
const CRITTERS: Critter[] = [
  { id: 'raccoon', name: 'Raccoon', fur: '#8a8a96', belly: '#d8d8e0', ear: 'round', mask: '#2a2a32', tail: '#5a5a66' },
  { id: 'fox', name: 'Red Fox', fur: '#f07a2a', belly: '#fff0e0', ear: 'pointy', tail: '#f07a2a' },
  { id: 'armadillo', name: 'Armadillo', fur: '#c8a07a', belly: '#e8d0b0', ear: 'round', tail: '#a8805a', stripe: '#8a6a4a' },
  { id: 'squirrel', name: 'Squirrel', fur: '#b8693a', belly: '#f0d8b0', ear: 'tall', tail: '#d88a4a' },
  { id: 'possum', name: 'Possum', fur: '#c8c0c8', belly: '#ffffff', ear: 'round', tail: '#f0b8c0' },
  { id: 'hedgehog', name: 'Hedgehog', fur: '#8a6a4a', belly: '#f0d8b8', ear: 'none', tail: '#8a6a4a', spikes: true },
  { id: 'skunk', name: 'Skunk', fur: '#2a2a32', belly: '#2a2a32', ear: 'round', tail: '#2a2a32', stripe: '#ffffff' },
];

function drawCritter(g: CanvasRenderingContext2D, cr: Critter, x: number, y: number, s: number, sq: number, face: number, t: number): void {
  // feet at (x,y); sq > 0 stretches tall (mid-hop), < 0 squashes
  g.save();
  g.translate(x, y);
  g.scale(s * (1 - sq * 0.25) * face, s * (1 + sq * 0.3));
  g.lineWidth = 1.6;
  g.strokeStyle = INK;
  g.lineJoin = 'round';
  g.fillStyle = cr.tail;
  g.beginPath();
  g.ellipse(-6.5, -7 + Math.sin(t * 8) * 0.8, 3.2, 5.5, -0.6, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  if (cr.id === 'raccoon') {
    g.strokeStyle = '#2a2a32';
    g.lineWidth = 1.2;
    for (const k of [-2, 1]) {
      g.beginPath();
      g.moveTo(-9, -7 + k);
      g.lineTo(-4, -9 + k);
      g.stroke();
    }
    g.strokeStyle = INK;
    g.lineWidth = 1.6;
  }
  if (cr.id === 'skunk') {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(-6.5, -7, 1.2, 4.5, -0.6, 0, Math.PI * 2);
    g.fill();
  }
  if (cr.spikes) {
    g.fillStyle = '#5a4030';
    g.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      g.lineTo(Math.cos(a) * 9.5, -6 + Math.sin(a) * 8.5);
      const a2 = a + Math.PI / 16;
      g.lineTo(Math.cos(a2) * 6.5, -6 + Math.sin(a2) * 5.8);
    }
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.fillStyle = cr.fur;
  g.beginPath();
  g.ellipse(0, -6, 6.5, 6, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  if (cr.id === 'armadillo' && cr.stripe) {
    g.strokeStyle = cr.stripe;
    g.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(i * 2.2, -11.5);
      g.lineTo(i * 2.2, -1);
      g.stroke();
    }
    g.strokeStyle = INK;
    g.lineWidth = 1.6;
  }
  g.fillStyle = cr.belly;
  g.beginPath();
  g.ellipse(1.2, -4.2, 3.6, 3.4, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = cr.fur;
  for (const fx of [-3, 3]) {
    g.beginPath();
    g.ellipse(fx, -0.6, 2.3, 1.3, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  const hy = -14;
  if (cr.ear !== 'none') {
    g.fillStyle = cr.fur;
    for (const ex of [-3.6, 3.6]) {
      g.beginPath();
      if (cr.ear === 'round') g.arc(ex, hy - 4.5, 2.4, 0, Math.PI * 2);
      else if (cr.ear === 'pointy') {
        g.moveTo(ex - 2.4, hy - 2);
        g.lineTo(ex, hy - 8.5);
        g.lineTo(ex + 2.4, hy - 2);
      } else g.ellipse(ex, hy - 5.5, 1.6, 3.6, ex * 0.05, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  }
  g.fillStyle = cr.fur;
  g.beginPath();
  g.ellipse(0, hy, 6, 5.2, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  if (cr.id === 'skunk') {
    g.fillStyle = '#ffffff';
    g.fillRect(-0.8, hy - 5, 1.6, 4);
  }
  if (cr.mask) {
    g.fillStyle = cr.mask;
    g.beginPath();
    g.ellipse(0, hy - 0.5, 5.6, 2.2, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = cr.belly === cr.fur ? '#ffffff' : cr.belly;
  g.beginPath();
  g.ellipse(3, hy + 1.6, 2.6, 2, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.ellipse(-1.2, hy - 0.8, 1.7, 2, 0, 0, Math.PI * 2);
  g.ellipse(2.6, hy - 0.8, 1.7, 2, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = INK;
  g.beginPath();
  g.arc(-0.7, hy - 0.6, 0.9, 0, Math.PI * 2);
  g.arc(3.1, hy - 0.6, 0.9, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e8506a';
  g.beginPath();
  g.arc(5.2, hy + 1, 1.1, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

// ---------- lanes ----------
type ObKind = 'car' | 'truck' | 'bike' | 'log' | 'turtles';
interface Ob {
  x: number; // left edge in cells
  len: number;
  kind: ObKind;
  col: string;
}
interface Lane {
  kind: 'road' | 'river' | 'safe' | 'goal' | 'start';
  dir: 1 | -1;
  speed: number; // cells / s
  obs: Ob[];
  dive: number; // turtles: dive cycle seconds (0 = never)
}
const CAR_COLS = ['#ff5a4a', '#4a8aff', '#ffd23a', '#5ad06a', '#c86aff', '#ff8ac8'];
const LOOP = COLS + 6;
const wrapX = (x: number): number => ((((x + 3) % LOOP) + LOOP) % LOOP) - 3;

function makeLanes(stageNo: number): Lane[] {
  const sp = 1 + (stageNo - 1) * 0.14;
  const lane = (kind: Lane['kind'], dir: 1 | -1, speed: number, layout: [ObKind, number, number][], dive = 0): Lane => ({
    kind,
    dir,
    speed: speed * sp,
    dive,
    obs: layout.map(([k, x, len], i) => ({ kind: k, x, len, col: CAR_COLS[(i * 3 + Math.floor(x) + speed * 10) % CAR_COLS.length | 0] })),
  });
  return [
    lane('goal', 1, 0, []),
    lane('river', 1, 1.3, [['log', 0, 3], ['log', 6, 3], ['log', 11, 2]]),
    lane('river', -1, 1.1, [['turtles', 1, 2], ['turtles', 6, 3], ['turtles', 11, 2]], stageNo > 1 ? 4.5 : 0),
    lane('river', 1, 1.9, [['log', 2, 4], ['log', 10, 4]]),
    lane('river', -1, 1.2, [['turtles', 0, 3], ['turtles', 7, 3]], 5.5),
    lane('river', 1, 1.0, [['log', 1, 2], ['log', 5, 3], ['log', 11, 2]]),
    lane('safe', 1, 0, []),
    lane('road', -1, 1.2, [['truck', 0, 2], ['truck', 8, 2]]),
    lane('road', 1, 2.4, [['bike', 1, 1], ['bike', 9, 1]]),
    lane('road', -1, 1.6, [['car', 0, 1], ['car', 5, 1], ['car', 10, 1]]),
    lane('road', 1, 1.1, [['car', 2, 1], ['truck', 8, 2]]),
    lane('road', -1, 1.9, [['car', 1, 1], ['car', 7, 1]]),
    lane('start', 1, 0, []),
  ];
}

// ---------- shop ----------
const critterItem = (cr: Critter, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `pet_${cr.id}`,
  cat: 'pet',
  name: cr.name,
  price,
  challenge,
  draw: (g, w, h) => {
    g.fillStyle = WORLDS[0].grass;
    g.fillRect(0, 0, w, h);
    g.fillStyle = WORLDS[0].grass2;
    g.fillRect(0, h * 0.7, w, h * 0.3);
    drawCritter(g, cr, w / 2, h * 0.86, h / 26, 0, 1, 0);
  },
});
const worldItem = (wd: World, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `world_${wd.id}`,
  cat: 'world',
  name: wd.name,
  price,
  challenge,
  draw: (g, w, h) => {
    const bands: string[] = [wd.hedge, wd.water, wd.water2, wd.grass, wd.road, wd.road, wd.curb];
    bands.forEach((c, i) => {
      g.fillStyle = c;
      g.fillRect(0, (i * h) / bands.length, w, h / bands.length + 1);
    });
    g.fillStyle = wd.log;
    g.fillRect(w * 0.15, h * 0.17, w * 0.35, h * 0.1);
    g.fillStyle = wd.roadLine;
    for (let x = 0; x < w; x += 12) g.fillRect(x, h * 0.71, 6, 1.5);
    g.fillStyle = CAR_COLS[0];
    g.fillRect(w * 0.6, h * 0.6, w * 0.18, h * 0.1);
  },
});

export const varmintzShop: ShopSpec = {
  currency: 'acorns',
  categories: [
    { id: 'pet', label: 'Critters' },
    { id: 'world', label: 'Streets' },
  ],
  items: [
    critterItem(CRITTERS[0], 0),
    critterItem(CRITTERS[1], 0),
    critterItem(CRITTERS[2], 0),
    critterItem(CRITTERS[3], 0),
    critterItem(CRITTERS[4], 150),
    critterItem(CRITTERS[5], 220),
    critterItem(CRITTERS[6], 0, { text: 'Reach stage 4', stat: 'stage', target: 4 }),
    worldItem(WORLDS[0], 0),
    worldItem(WORLDS[1], 160),
    worldItem(WORLDS[2], 220),
    worldItem(WORLDS[3], 0, { text: 'Fill 30 dens', stat: 'dens', target: 30 }),
  ],
  defaults: ['pet_raccoon', 'pet_fox', 'pet_armadillo', 'pet_squirrel', 'world_suburb'],
  roulette: { price: 90 },
};

// ---------- game ----------
export const varmintzGame: GameModule = {
  shop: varmintzShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const stage = createStage(container, { width: W, height: BASE_H, pixel: false, flex: 'height', flexMin: BASE_H, flexMax: 520, border: INK });
    const ctx = stage.ctx;
    void loadFont(`16px ${F}`);
    const fx = new Particles();
    const trauma = new Trauma(() => storage.getSettings().reduceMotion, 3);

    // carry the old critter choice over into the shop
    const legacy = storage.getEquipped('vm_critter', '');
    if (legacy && storage.getEquipped(`${ID}:pet`, '') === '') shop.equip(ID, 'pet', `pet_${legacy}`);
    let critter = CRITTERS[0];
    let world = WORLDS[0];
    const applyCosmetics = (): void => {
      critter = CRITTERS.find((c) => `pet_${c.id}` === equippedItem(ID, varmintzShop, 'pet').id) ?? CRITTERS[0];
      world = WORLDS.find((w) => `world_${w.id}` === equippedItem(ID, varmintzShop, 'world').id) ?? WORLDS[0];
    };
    applyCosmetics();

    let stageNo = 1;
    let lanes = makeLanes(1);
    let px = 4;
    let py = ROWS - 1;
    let fromX = 4;
    let fromY = ROWS - 1;
    let hopT = 1;
    let face = 1;
    let lives = 3;
    let score = 0;
    let acorns = 0;
    let bestRow = ROWS - 1;
    let filled = new Set<number>();
    let lifeTime = 30;
    let dying = 0;
    let deathCause = '';
    let state: 'ready' | 'play' | 'over' = 'ready';
    let t = 0;
    let banner = '';
    let bannerT = 0;
    let queued: Dir | null = null;

    const oy = (): number => HUD + Math.max(0, Math.floor((stage.h - BASE_H) / 2));
    const rowY = (r: number): number => oy() + r * C;

    const resetPlayer = (): void => {
      px = 4;
      py = ROWS - 1;
      fromX = px;
      fromY = py;
      hopT = 1;
      bestRow = ROWS - 1;
      lifeTime = 30;
    };

    const newGame = (): void => {
      stageNo = 1;
      lanes = makeLanes(1);
      lives = 3;
      score = 0;
      acorns = 0;
      filled = new Set();
      dying = 0;
      state = 'ready';
      banner = 'STAGE 1';
      bannerT = 2;
      resetPlayer();
      fx.clear();
      callbacks.onScore(0);
    };

    const die = (cause: string): void => {
      if (dying > 0 || state !== 'play') return;
      dying = 1.3;
      deathCause = cause;
      trauma.add(cause === 'road' ? 0.7 : 0.3);
      audio.play(cause === 'water' ? 'splash' : 'hurt');
      haptics.heavy();
      const x = px * C + C / 2;
      const y = rowY(py) + C * 0.7;
      if (cause === 'water') fx.burst(x, y, 16, [world.water2, '#ffffff'], 60, 0.6, 2, 120);
      else fx.burst(x, y, 12, ['#ffffff', '#ffe27a'], 70, 0.5, 2, 0);
    };

    const afterDeath = (): void => {
      lives--;
      if (lives <= 0) {
        state = 'over';
        audio.play('gameover');
        callbacks.onGameOver({ score, label: `Stage ${stageNo} · ${filled.size} dens filled`, coins: acorns + Math.floor(score / 200) });
        return;
      }
      resetPlayer();
    };

    const turtlePhase = (l: Lane, ob: Ob): number => ((t + ob.len * 0.7) % l.dive) / l.dive;
    const turtleUp = (l: Lane, ob: Ob): boolean => ob.kind !== 'turtles' || l.dive <= 0 || turtlePhase(l, ob) < 0.72;
    const turtleSink = (l: Lane, ob: Ob): number => {
      if (ob.kind !== 'turtles' || l.dive <= 0) return 0;
      const ph = turtlePhase(l, ob);
      if (ph < 0.62) return 0;
      if (ph < 0.72) return (ph - 0.62) / 0.1;
      if (ph < 0.92) return 1;
      return 1 - (ph - 0.92) / 0.08;
    };

    const land = (): void => {
      const l = lanes[py];
      if (l.kind !== 'goal') return;
      const c = Math.round(px);
      if (!DENS.includes(c) || filled.has(c) || Math.abs(px - c) > 0.45) {
        die('hedge');
        return;
      }
      filled.add(c);
      acorns += 2;
      shop.addStat(ID, 'dens');
      score += 200 + Math.floor(lifeTime) * 10;
      audio.play('yahoo');
      haptics.success();
      fx.burst(c * C + C / 2, rowY(0) + C / 2, 18, ['#ffe27a', '#ff8ac8', '#ffffff'], 70, 0.7, 2, 40);
      if (filled.size === DENS.length) {
        score += 1000;
        acorns += 5;
        stageNo++;
        shop.maxStat(ID, 'stage', stageNo);
        lanes = makeLanes(stageNo);
        filled = new Set();
        banner = `STAGE ${stageNo}`;
        bannerT = 2.2;
        audio.play('victory');
      } else {
        banner = 'HOME SAFE!';
        bannerT = 1;
      }
      callbacks.onScore(score);
      resetPlayer();
    };

    const hop = (d: Dir): void => {
      audio.unlock();
      if (state === 'over') return;
      if (state === 'ready') state = 'play';
      if (dying > 0) return;
      if (hopT < 1) {
        queued = d;
        return;
      }
      const nx = Math.round(px) + (d === 'left' ? -1 : d === 'right' ? 1 : 0);
      const ny = py + (d === 'up' ? -1 : d === 'down' ? 1 : 0);
      if (d === 'left') face = -1;
      if (d === 'right') face = 1;
      if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return;
      fromX = px;
      fromY = py;
      // vertical hops keep the sub-cell offset you drifted on a log; snap only when landing on solid ground
      px = d === 'up' || d === 'down' ? (lanes[ny].kind === 'river' ? px : Math.round(px)) : nx;
      py = ny;
      hopT = 0;
      audio.play('hop');
      haptics.light();
      if (py < bestRow) {
        bestRow = py;
        score += 10;
        callbacks.onScore(score);
      }
    };

    const step = (dt: number): void => {
      t += dt;
      fx.update(dt);
      if (bannerT > 0) bannerT -= dt;
      if (state === 'over') return;
      for (const l of lanes) for (const o of l.obs) o.x = wrapX(o.x + l.dir * l.speed * dt);
      if (dying > 0) {
        dying -= dt;
        if (dying <= 0) afterDeath();
        return;
      }
      if (hopT < 1) {
        hopT = Math.min(1, hopT + dt / 0.13);
        if (hopT >= 1) {
          land();
          if (queued) {
            const q = queued;
            queued = null;
            hop(q);
          }
        }
      }
      if (state !== 'play') return;
      const l = lanes[py];
      if (l.kind === 'river' && hopT >= 1) {
        const on = l.obs.find((o) => px + 0.5 > o.x + 0.1 && px + 0.5 < o.x + o.len - 0.1 && turtleUp(l, o));
        if (!on) die('water');
        else {
          px += l.dir * l.speed * dt;
          fromX = px;
          if (px < -0.4 || px > COLS - 0.6) die('water');
        }
      }
      if (l.kind === 'road') {
        const hit = l.obs.some((o) => px + 0.8 > o.x + 0.05 && px + 0.2 < o.x + o.len - 0.05);
        if (hit) die('road');
      }
      lifeTime -= dt;
      if (lifeTime <= 0) die('time');
    };

    // ---------- drawing ----------
    const ink = (): void => {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.stroke();
    };
    const drawVehicle = (o: Ob, l: Lane, y: number): void => {
      const x = o.x * C;
      const len = o.len * C;
      const dir = l.dir;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(x + len / 2, y + C - 3, len / 2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      if (o.kind === 'bike') {
        ctx.fillStyle = INK;
        for (const wx of [x + 5, x + len - 5]) {
          ctx.beginPath();
          ctx.arc(wx, y + C - 6, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = o.col;
        ctx.beginPath();
        ctx.roundRect(x + 3, y + C - 13, len - 6, 6, 3);
        ctx.fill();
        ink();
        ctx.fillStyle = '#ffe0b8';
        ctx.beginPath();
        ctx.arc(x + len / 2, y + C - 19, 4, 0, Math.PI * 2);
        ctx.fill();
        ink();
        ctx.fillStyle = o.col;
        ctx.beginPath();
        ctx.arc(x + len / 2, y + C - 20.5, 4.2, Math.PI, 0);
        ctx.fill();
        ink();
        return;
      }
      const bodyH = o.kind === 'truck' ? C - 6 : C - 10;
      const by = y + C - 4 - bodyH;
      ctx.fillStyle = o.kind === 'truck' ? '#f4f0e8' : o.col;
      ctx.beginPath();
      ctx.roundRect(x + 1, by, len - 2, bodyH, 5);
      ctx.fill();
      ink();
      if (o.kind === 'truck') {
        const cx = dir > 0 ? x + len - 16 : x + 1;
        ctx.fillStyle = o.col;
        ctx.beginPath();
        ctx.roundRect(cx, by + 3, 15, bodyH - 3, 4);
        ctx.fill();
        ink();
        ctx.fillStyle = '#bfe8ff';
        ctx.fillRect(dir > 0 ? cx + 7 : cx + 2, by + 6, 6, 5);
      } else {
        ctx.fillStyle = '#bfe8ff';
        ctx.beginPath();
        ctx.roundRect(x + 5, by - 4, len - 10, 8, 4);
        ctx.fill();
        ink();
      }
      // headlight eyes + grin on the front
      const fx0 = dir > 0 ? x + len - 7 : x + 7;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fx0, by + 6, 3, 0, Math.PI * 2);
      ctx.fill();
      ink();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(fx0 + dir, by + 6, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(fx0 - dir, by + bodyH - 6, 2.4, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = INK;
      for (const wx of [x + 6, x + len - 6]) {
        ctx.beginPath();
        ctx.arc(wx, y + C - 4, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    const drawFloat = (o: Ob, l: Lane, y: number): void => {
      const x = o.x * C;
      const len = o.len * C;
      if (o.kind === 'log') {
        ctx.fillStyle = world.log;
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 6, len - 2, C - 10, 7);
        ctx.fill();
        ink();
        ctx.strokeStyle = 'rgba(0,0,0,0.2)';
        ctx.lineWidth = 1;
        for (let i = 8; i < len - 8; i += 9) {
          ctx.beginPath();
          ctx.moveTo(x + i, y + 9);
          ctx.lineTo(x + i + 4, y + 9);
          ctx.stroke();
        }
        if (!world.floe) {
          ctx.fillStyle = world.logEnd;
          ctx.beginPath();
          ctx.ellipse(x + len - 5, y + C / 2 - 1, 3.6, (C - 12) / 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ink();
        }
      } else {
        const sink = turtleSink(l, o);
        for (let i = 0; i < o.len; i++) {
          const cx = x + i * C + C / 2;
          const cy = y + C / 2 + sink * 3;
          ctx.globalAlpha = 1 - sink * 0.75;
          ctx.fillStyle = '#5ab84a';
          ctx.beginPath();
          ctx.arc(cx + l.dir * 9, cy, 3.4, 0, Math.PI * 2);
          ctx.fill();
          ink();
          ctx.fillStyle = '#3a8a3a';
          ctx.beginPath();
          ctx.ellipse(cx, cy, 9, 7.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ink();
          ctx.fillStyle = '#6ad05a';
          ctx.beginPath();
          ctx.ellipse(cx - 1, cy - 1.5, 4.5, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    };

    const drawPlayer = (r: number): void => {
      if (state === 'over') return;
      const k = hopT;
      const fy = fromY + (py - fromY) * k;
      if (Math.round(fy) !== r) return;
      const fxp = fromX + (px - fromX) * k;
      const lift = Math.sin(k * Math.PI) * 8;
      const x = fxp * C + C / 2;
      const y = oy() + fy * C + C - 3;
      if (dying > 0) {
        if (deathCause === 'water') return;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1.6, 0.35);
        drawCritter(ctx, critter, 0, 0, 1, 0, face, t);
        ctx.restore();
        ftext(ctx, deathCause === 'time' ? 'ZZZ' : 'OOF!', x, y - 30, { font: F, size: 12, align: 'center', color: '#ffffff', stroke: INK, strokeWidth: 3 });
        return;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(x, y, 7 - lift * 0.3, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      const sq = hopT < 1 ? Math.sin(k * Math.PI) * 0.8 : -Math.abs(Math.sin(t * 3)) * 0.06;
      drawCritter(ctx, critter, x, y - lift, 1, sq, face, t);
    };

    const render = (dt: number): void => {
      const Hh = stage.h;
      const sh = trauma.update(dt);
      ctx.fillStyle = world.sky;
      ctx.fillRect(0, 0, W, Hh);
      ctx.save();
      ctx.translate(sh.x, sh.y);
      for (let r = 0; r < ROWS; r++) {
        const l = lanes[r];
        const y = rowY(r);
        if (l.kind === 'river') {
          ctx.fillStyle = r % 2 ? world.water : world.water2;
          ctx.fillRect(0, y, W, C);
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 1.2;
          for (let i = 0; i < 5; i++) {
            const wx = ((((i * 53 + t * 14 * l.dir) % (W + 30)) + W + 30) % (W + 30)) - 15;
            ctx.beginPath();
            ctx.arc(wx, y + C / 2 + (i % 2) * 5, 4, Math.PI * 1.1, Math.PI * 1.9);
            ctx.stroke();
          }
        } else if (l.kind === 'road') {
          ctx.fillStyle = world.road;
          ctx.fillRect(0, y, W, C);
          if (lanes[r + 1]?.kind === 'road') {
            ctx.fillStyle = world.roadLine;
            for (let x = 4; x < W; x += 20) ctx.fillRect(x, y + C - 1, 10, 2);
          }
        } else if (l.kind === 'goal') {
          ctx.fillStyle = world.hedge;
          ctx.fillRect(0, y - HUD, W, C + HUD);
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          for (let x = 0; x < W; x += 9) {
            ctx.beginPath();
            ctx.arc(x + 4, y + 4 + (x % 2) * 3, 5, 0, Math.PI * 2);
            ctx.fill();
          }
          for (const c of DENS) {
            ctx.fillStyle = '#3a2410';
            ctx.beginPath();
            ctx.ellipse(c * C + C / 2, y + C / 2 + 2, 10, 9, 0, 0, Math.PI * 2);
            ctx.fill();
            ink();
            if (filled.has(c)) drawCritter(ctx, critter, c * C + C / 2, y + C - 3, 0.9, 0, 1, t);
          }
        } else {
          ctx.fillStyle = l.kind === 'start' ? world.curb : r % 2 ? world.grass : world.grass2;
          ctx.fillRect(0, y, W, C);
          if (l.kind === 'safe') {
            ctx.fillStyle = 'rgba(255,255,255,0.25)';
            for (let i = 0; i < 6; i++) ctx.fillRect(((i * 41) % W) + 6, y + 6 + (i % 3) * 6, 2, 4);
          } else {
            ctx.fillStyle = 'rgba(0,0,0,0.12)';
            for (let x = 0; x < W; x += C) ctx.fillRect(x, y, 1, C);
          }
        }
      }
      for (let r = 0; r < ROWS; r++) {
        const l = lanes[r];
        const y = rowY(r);
        if (l.kind === 'river') for (const o of l.obs) drawFloat(o, l, y);
        if (l.kind === 'road') for (const o of l.obs) drawVehicle(o, l, y);
        drawPlayer(r);
      }
      fx.draw(ctx);
      ctx.restore();

      // HUD
      const txt = (s: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'left'): void =>
        ftext(ctx, s, x, y, { font: F, size, align, color: col, stroke: INK, strokeWidth: 4 });
      const hy = oy() - HUD + 6;
      txt(String(score), W - 8, hy, 16, '#ffffff', 'right');
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = i < lives ? 1 : 0.3;
        drawCritter(ctx, critter, 14 + i * 18, hy + 18, 0.62, 0, 1, 0);
      }
      ctx.globalAlpha = 1;
      const by = rowY(ROWS) + 6;
      const tw = Math.max(0, lifeTime / 30) * (W - 64);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.roundRect(54, by, W - 64, 9, 4.5);
      ctx.fill();
      ctx.fillStyle = lifeTime < 8 ? '#ff5a4a' : '#ffd23a';
      ctx.beginPath();
      ctx.roundRect(54, by, tw, 9, 4.5);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(54, by, W - 64, 9, 4.5);
      ctx.stroke();
      txt('TIME', 8, by - 3, 13, '#ffffff');
      if (bannerT > 0 || state === 'ready') {
        const msg = state === 'ready' ? 'SWIPE TO HOP!' : banner;
        txt(msg, W / 2, rowY(6) + 2, 20, '#ffe27a', 'center');
        if (state === 'ready') txt(world.name.toUpperCase(), W / 2, rowY(6) - 20, 12, '#ffffff', 'center');
      }
    };

    const unbindS = bindSwipe(container, (d) => hop(d), () => hop('up'), 16);
    const unbindK = bindKeys(
      (code) => {
        const d = keyToDir(code);
        if (d) hop(d);
      },
      () => {},
    );

    const loop = createFixedStepLoop(1 / 60, step, render);
    newGame();
    return {
      start: () => {
        newGame();
        loop.start();
      },
      pause: () => loop.pause(),
      resume: () => loop.resume(),
      restart: () => {
        newGame();
        loop.resume();
      },
      destroy: () => {
        loop.stop();
        unbindS();
        unbindK();
        stage.destroy();
      },
      sendDirection: hop,
      onControlModeChange: () => {},
      applyCosmetics,
    };
  },
};
