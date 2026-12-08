// ROCKET LAB — 16-bit sprite-art corridor flyer. Hold to thrust, dodge zappers, missiles & laser grids.
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { haptics } from '../engine/haptics';
import {
  bindKeys,
  bindPointer,
  blit,
  clamp,
  createStage,
  drawPanel,
  drawText,
  drawTextOutlined,
  Particles,
  pick,
  pixelCircle,
  pixelLine,
  rand,
  rect,
  Shake,
  sprite,
  type Palette,
} from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const H = 180;
const CEIL = 22;
const FLOOR = 156;
const PX = 70;

interface Suit {
  id: string;
  name: string;
  cost: number;
  suit: string;
  trim: string;
  hair: string;
  skin: string;
}
interface Pack {
  id: string;
  name: string;
  cost: number;
  body: string;
  accent: string;
  exhaust: string[];
}

const SUITS: Suit[] = [
  { id: 'lab', name: 'LAB COAT', cost: 0, suit: '#e8ecf4', trim: '#3c7ad8', hair: '#5a3620', skin: '#f2b98a' },
  { id: 'track', name: 'TRACKSUIT', cost: 60, suit: '#d8323c', trim: '#ffffff', hair: '#1c1c28', skin: '#c98a5a' },
  { id: 'astro', name: 'ASTRONAUT', cost: 120, suit: '#f08a24', trim: '#2c2c3c', hair: '#f0e0a0', skin: '#f2c8a0' },
  { id: 'night', name: 'NIGHT OPS', cost: 200, suit: '#30304a', trim: '#b04cff', hair: '#101018', skin: '#8a6040' },
  { id: 'gold', name: 'GOLD RUSH', cost: 320, suit: '#f8c838', trim: '#a86010', hair: '#ffffff', skin: '#f2b98a' },
];
const PACKS: Pack[] = [
  { id: 'rocket', name: 'ROCKET', cost: 0, body: '#8890a8', accent: '#d8323c', exhaust: ['#fff4a0', '#f8a030', '#e04020'] },
  { id: 'steam', name: 'STEAM', cost: 50, body: '#b08840', accent: '#704818', exhaust: ['#ffffff', '#d8dce8', '#a8b0c0'] },
  { id: 'bubble', name: 'BUBBLE', cost: 100, body: '#40b8e8', accent: '#e8f8ff', exhaust: ['#a8ecff', '#ffffff', '#60c8f0'] },
  { id: 'plasma', name: 'PLASMA', cost: 180, body: '#5030a0', accent: '#40f0e0', exhaust: ['#40f0e0', '#b080ff', '#ffffff'] },
  { id: 'party', name: 'CONFETTI', cost: 260, body: '#f060b0', accent: '#f8e040', exhaust: ['#f8e040', '#40e080', '#f060b0', '#60a0ff'] },
];

const HERO_BASE = [
  '....oooo....',
  '...ohhhhoo..',
  '..ohhhhhhho.',
  '..ohsssswso.',
  '..ossssssso.',
  '...ossssso..',
  '.ppoouuuuo..',
  'oapouttuuuo.',
  'oapouuuuusso',
  'oapouuuuuoo.',
  'oppoouuuuo..',
  '.oo.ouuuuo..',
];
const LEGS = {
  fly: ['....ouo.ouo.', '....ouo.ouo.', '....ooo.ooo.'],
  runA: ['...ouo..ouo.', '..oouo..ouoo', '..ooo....ooo'],
  runB: ['....ouoouo..', '....ouoouo..', '....oooooo..'],
  dead: ['....ouuuuo..', '....oooooo..', '............'],
};

type ZapKind = 'zapper';
interface Zapper {
  kind: ZapKind;
  x: number;
  y: number;
  len: number;
  ang: number;
  spin: number;
}
interface Missile {
  y: number;
  x: number;
  warn: number; // seconds of warning left
  vy: number;
}
interface Laser {
  y: number;
  warn: number;
  fire: number;
}
interface Coin {
  x: number;
  y: number;
  got: boolean;
}
interface Pickup {
  x: number;
  y: number;
}
interface Scientist {
  x: number;
  dir: number;
  panic: number;
  col: string;
}

const ID = 'jetpack-joyride';
export const jetpackShop: ShopSpec = {
  currency: 'coins',
  categories: [
    { id: 'suit', label: 'Suits' },
    { id: 'pack', label: 'Jetpacks' },
  ],
  items: [
    ...SUITS.map((su): ShopItem => ({ id: `suit_${su.id}`, cat: 'suit', name: su.name, price: su.cost * 2, colors: [su.suit, su.trim, su.hair] })),
    ...PACKS.map((pk): ShopItem => ({ id: `pack_${pk.id}`, cat: 'pack', name: pk.name, price: pk.cost * 2, colors: [pk.body, pk.accent, ...pk.exhaust] })),
  ],
  defaults: ['suit_lab', 'pack_rocket'],
  roulette: { price: 150 },
};

export const jetpackJoyrideGame: GameModule = {
  shop: jetpackShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const stage = createStage(container, { width: 320, height: H, flex: 'width', flexMin: 260, flexMax: 400, border: '#0c0d1c' });
    const ctx = stage.ctx;
    const shake = new Shake(() => storage.getSettings().reduceMotion);
    const fx = new Particles();

    // one-time migration of the old in-game wardrobe + coin bank into the shared shop
    for (const id of storage.getUnlocks('jj_char')) shop.grant(ID, `suit_${id}`);
    for (const id of storage.getUnlocks('jj_pack')) shop.grant(ID, `pack_${id}`);
    const bank = storage.getCoinsBank();
    if (bank > 0) {
      shop.earn(ID, bank);
      storage.addCoinsBank(-bank);
    }
    if (storage.getEquipped(`${ID}:suit`, '') === '') shop.equip(ID, 'suit', `suit_${storage.getEquipped('jj_char', 'lab')}`);
    if (storage.getEquipped(`${ID}:pack`, '') === '') shop.equip(ID, 'pack', `pack_${storage.getEquipped('jj_pack', 'rocket')}`);
    let suitIdx = 0;
    let packIdx = 0;
    const applyCosmetics = (): void => {
      suitIdx = Math.max(0, SUITS.findIndex((x) => `suit_${x.id}` === equippedItem(ID, jetpackShop, 'suit').id));
      packIdx = Math.max(0, PACKS.findIndex((x) => `pack_${x.id}` === equippedItem(ID, jetpackShop, 'pack').id));
    };
    applyCosmetics();

    const heroCache = new Map<string, Record<string, HTMLCanvasElement>>();
    const heroSprites = (): Record<string, HTMLCanvasElement> => {
      const s = SUITS[suitIdx];
      const p = PACKS[packIdx];
      const key = `${s.id}:${p.id}`;
      let set = heroCache.get(key);
      if (!set) {
        const pal: Palette = { o: '#14121e', h: s.hair, s: s.skin, w: '#ffffff', u: s.suit, t: s.trim, p: p.body, a: p.accent };
        set = {
          fly: sprite([...HERO_BASE, ...LEGS.fly], pal),
          runA: sprite([...HERO_BASE, ...LEGS.runA], pal),
          runB: sprite([...HERO_BASE, ...LEGS.runB], pal),
          dead: sprite([...HERO_BASE, ...LEGS.dead], pal),
        };
        heroCache.set(key, set);
      }
      return set;
    };

    const coinSprites = [
      sprite(['.ooo.', 'oyyyo', 'oywyo', 'oyyyo', '.ooo.'], { o: '#a05a10', y: '#f8c830', w: '#fff8c0' }),
      sprite(['.oo.', 'oyyo', 'owyo', 'oyyo', '.oo.'], { o: '#a05a10', y: '#f8c830', w: '#fff8c0' }),
      sprite(['.o.', 'oyo', 'oyo', 'oyo', '.o.'], { o: '#a05a10', y: '#f8c830' }),
    ];
    const missileSpr = sprite(
      ['..oo........', '.orrooooooo.', 'owwrrrrrrrro', '.orrooooooo.', '..oo........'],
      { o: '#2a2030', r: '#d83838', w: '#f0f0f0' },
    );
    const gadgetSpr = sprite(
      ['oooooooo', 'oggggggo', 'og?gg?go', 'oggggggo', 'og?gg?go', 'oggggggo', 'oooooooo'].map((r) => r.replace(/\?/g, 'w')),
      { o: '#1a3a20', g: '#40d070', w: '#e8fff0' },
    );

    // Pre-render a tileable lab wall backdrop (128 px wide segment)
    const wall = document.createElement('canvas');
    wall.width = 128;
    wall.height = H;
    {
      const g = wall.getContext('2d')!;
      const r = (x: number, y: number, w: number, h: number, c: string): void => {
        g.fillStyle = c;
        g.fillRect(x, y, w, h);
      };
      r(0, 0, 128, H, '#1b1e3a');
      // panels with rivets
      for (let px = 0; px < 128; px += 32) {
        r(px + 1, CEIL + 2, 30, FLOOR - CEIL - 4, '#232750');
        r(px + 1, CEIL + 2, 30, 1, '#2f3466');
        r(px + 1, CEIL + 2, 1, FLOOR - CEIL - 4, '#2f3466');
        for (const ry of [CEIL + 5, FLOOR - 6]) {
          r(px + 4, ry, 1, 1, '#4a5090');
          r(px + 27, ry, 1, 1, '#4a5090');
        }
      }
      // big window into a lab bay with bubbling vats
      r(40, 46, 52, 50, '#0e1028');
      r(42, 48, 48, 46, '#1a3c5a');
      for (const vx of [48, 66]) {
        r(vx, 62, 12, 30, '#2a7a5a');
        r(vx + 1, 66, 10, 26, '#40c088');
        r(vx + 2, 68, 2, 18, '#90f0c0');
        r(vx - 1, 60, 14, 3, '#5a6080');
        r(vx - 1, 92, 14, 2, '#5a6080');
      }
      r(42, 48, 48, 2, '#5a90b0');
      // warning sign
      r(104, 60, 14, 12, '#f8c830');
      r(110, 62, 2, 5, '#1b1e3a');
      r(110, 69, 2, 1, '#1b1e3a');
      // ceiling pipes
      r(0, CEIL, 128, 5, '#3a3f6a');
      r(0, CEIL + 1, 128, 1, '#5a6090');
      for (let x = 6; x < 128; x += 24) r(x, CEIL - 1, 4, 7, '#6a70a0');
      r(0, 0, 128, CEIL, '#11122a');
      // floor
      r(0, FLOOR, 128, H - FLOOR, '#2b2f55');
      for (let x = 0; x < 128; x += 16) {
        r(x, FLOOR + 6, 15, 8, '#353a68');
        r(x + 8, FLOOR + 15, 15, 8, '#353a68');
      }
      for (let x = 0; x < 128; x += 8) {
        r(x, FLOOR, 4, 3, '#f8c830');
        r(x + 4, FLOOR, 4, 3, '#1b1e3a');
      }
    }

    let state: 'ready' | 'fly' | 'dead' = 'ready';
    let py = FLOOR - 14;
    let vy = 0;
    let thrust = false;
    let dist = 0;
    let speed = 110;
    let t = 0;
    let coinsRun = 0;
    let shield = false;
    let invuln = 0;
    let deadT = 0;
    let deadX = 0;
    let deadVx = 0;
    let gameOverSent = false;
    let nextChunk = 0;
    let zappers: Zapper[] = [];
    let missiles: Missile[] = [];
    let lasers: Laser[] = [];
    let coins: Coin[] = [];
    let pickups: Pickup[] = [];
    let scientists: Scientist[] = [];
    let msg = '';
    let msgT = 0;

    const grounded = (): boolean => py >= FLOOR - 14;

    const reset = (): void => {
      state = 'ready';
      py = FLOOR - 14;
      vy = 0;
      thrust = false;
      dist = 0;
      speed = 110;
      coinsRun = 0;
      shield = false;
      invuln = 0;
      deadT = 0;
      gameOverSent = false;
      nextChunk = 260;
      zappers = [];
      missiles = [];
      lasers = [];
      coins = [];
      pickups = [];
      scientists = [];
      fx.clear();
      shake.reset();
      for (let i = 0; i < 5; i++) {
        scientists.push({ x: rand(140, 600), dir: Math.random() < 0.5 ? -1 : 1, panic: 0, col: pick(['#e8ecf4', '#80c0f0', '#f0d080']) });
      }
      callbacks.onScore(0);
    };

    // World chunks: each is a hand-tuned pattern placed ahead of the player
    const spawnChunk = (x0: number): number => {
      const W = stage.w;
      const diff = clamp(dist / 2500, 0, 1);
      const roll = Math.random();
      if (roll < 0.42) {
        // zapper set
        const n = 1 + Math.floor(Math.random() * (1 + diff * 2));
        let x = x0;
        for (let i = 0; i < n; i++) {
          const len = rand(26, 44 + diff * 20);
          const kind = Math.random();
          const ang = kind < 0.35 ? Math.PI / 2 : kind < 0.6 ? 0 : kind < 0.8 ? Math.PI / 4 : -Math.PI / 4;
          const spin = Math.random() < 0.15 + diff * 0.25 ? rand(1, 2.2) * (Math.random() < 0.5 ? -1 : 1) : 0;
          const y = rand(CEIL + 10 + len / 2, FLOOR - 10 - len / 2);
          zappers.push({ kind: 'zapper', x, y, len, ang, spin });
          x += rand(70, 110);
        }
        return x - x0 + 40;
      }
      if (roll < 0.7) {
        // coin pattern
        const rows = 3 + Math.floor(Math.random() * 3);
        const colsN = 6 + Math.floor(Math.random() * 6);
        const y0 = rand(CEIL + 16, FLOOR - 16 - rows * 8);
        const wave = Math.random() < 0.5;
        for (let c = 0; c < colsN; c++) {
          for (let r = 0; r < rows; r++) {
            coins.push({ x: x0 + c * 8, y: y0 + r * 8 + (wave ? Math.sin(c * 0.7) * 10 : 0), got: false });
          }
        }
        if (Math.random() < 0.2) pickups.push({ x: x0 + colsN * 8 + 30, y: rand(CEIL + 20, FLOOR - 20) });
        return colsN * 8 + 50;
      }
      if (roll < 0.85) {
        missiles.push({ y: py, x: W + 20, warn: 1.1, vy: 0 });
        if (diff > 0.4 && Math.random() < 0.5) missiles.push({ y: rand(CEIL + 10, FLOOR - 10), x: W + 20, warn: 1.5, vy: 0 });
        return 120;
      }
      // laser grid (horizontal beams across the whole corridor)
      const free = Math.floor(Math.random() * 3);
      const ys = [CEIL + 22, (CEIL + FLOOR) / 2, FLOOR - 22];
      ys.forEach((y, i) => {
        if (i !== free) lasers.push({ y, warn: 1.4, fire: 0.7 });
      });
      return 150;
    };

    const hurt = (cause: string): void => {
      if (invuln > 0 || state !== 'fly') return;
      if (shield) {
        shield = false;
        invuln = 1.2;
        shake.add(3, 0.25);
        audio.play('glassHit');
        haptics.medium();
        fx.burst(PX, py, 16, ['#40d070', '#e8fff0'], 90, 0.5, 2, 0);
        msg = 'SHIELD BROKEN';
        msgT = 1;
        return;
      }
      state = 'dead';
      msg = cause;
      msgT = 2;
      deadT = 0;
      deadX = PX;
      deadVx = speed * 0.6;
      vy = -120;
      shake.add(4, 0.4);
      audio.play('hurt');
      haptics.heavy();
      fx.burst(PX, py, 14, ['#fff4a0', '#f8a030', '#ffffff'], 100, 0.5, 2, 100);
    };

    const segDist = (z: Zapper, cx: number, cy: number): number => {
      const dx = Math.cos(z.ang) * z.len * 0.5;
      const dy = Math.sin(z.ang) * z.len * 0.5;
      const ax = z.x - dx;
      const ay = z.y - dy;
      const bx = z.x + dx;
      const by = z.y + dy;
      const abx = bx - ax;
      const aby = by - ay;
      const tt = clamp(((cx - ax) * abx + (cy - ay) * aby) / (abx * abx + aby * aby), 0, 1);
      return Math.hypot(ax + abx * tt - cx, ay + aby * tt - cy);
    };

    const step = (dt: number): void => {
      t += dt;
      fx.update(dt);
      if (msgT > 0) msgT -= dt;
      const W = stage.w;
      if (state === 'ready') return;

      if (state === 'dead') {
        deadT += dt;
        vy += 600 * dt;
        py += vy * dt;
        if (py > FLOOR - 7) {
          py = FLOOR - 7;
          vy = -Math.abs(vy) * 0.4;
          deadVx *= 0.7;
          if (Math.abs(vy) > 30) audio.play('woodHit');
        }
        dist += (deadVx * dt) / 10;
        for (const s of scientists) s.x -= deadVx * dt;
        if (deadT > 1.4 && !gameOverSent) {
          gameOverSent = true;
          audio.play('gameover');
          callbacks.onGameOver({ score: Math.floor(dist), label: `Meters · ${coinsRun} coins grabbed`, coins: coinsRun });
        }
        return;
      }

      speed = Math.min(250, 110 + dist * 0.045);
      const dx = speed * dt;
      dist += dx / 10;
      invuln = Math.max(0, invuln - dt);

      // Flight physics: strong thrust, quick fall — snappy, readable
      if (thrust) {
        vy -= 820 * dt;
        if (Math.random() < 0.8) {
          const ex = PACKS[packIdx].exhaust;
          fx.add({ x: PX - 7, y: py + 5, vx: rand(-20, 10) - 30, vy: rand(90, 150), life: 0.35, color: pick(ex), size: 2 });
        }
        if (Math.floor(t * 12) % 2 === 0) audio.play('jetpackTick');
      }
      vy += 520 * dt;
      vy = clamp(vy, -190, 230);
      py += vy * dt;
      if (py < CEIL + 9) {
        py = CEIL + 9;
        vy = Math.max(0, vy);
      }
      if (py > FLOOR - 14) {
        py = FLOOR - 14;
        vy = 0;
      }

      // Spawn
      nextChunk -= dx;
      if (nextChunk <= 0) nextChunk = spawnChunk(W + 30);

      // Move & collide
      for (const z of zappers) {
        z.x -= dx;
        z.ang += z.spin * dt;
        if (segDist(z, PX, py) < 6) hurt('ZAPPED');
      }
      zappers = zappers.filter((z) => z.x > -60);

      for (const m of missiles) {
        if (m.warn > 0) {
          m.warn -= dt;
          m.y += clamp(py - m.y, -60 * dt, 60 * dt); // tracks you while warning
          if (m.warn <= 0) audio.play('launch');
        } else {
          m.x -= (speed + 160) * dt;
          if (Math.random() < 0.7) fx.add({ x: m.x + 7, y: m.y + rand(-1, 1), vx: 40, life: 0.3, color: pick(['#a8a8b8', '#f8a030']), size: 2 });
          if (Math.abs(m.x - PX) < 9 && Math.abs(m.y - py) < 7) {
            m.x = -100;
            fx.burst(PX, py, 20, ['#fff4a0', '#f8a030', '#e04020'], 120, 0.5, 2, 0);
            audio.play('bomb');
            hurt('BLASTED');
          }
        }
      }
      missiles = missiles.filter((m) => m.x > -40);

      for (const l of lasers) {
        if (l.warn > 0) {
          l.warn -= dt;
          if (l.warn <= 0) audio.play('laser');
        } else {
          l.fire -= dt;
          if (Math.abs(l.y - py) < 6) hurt('LASERED');
        }
      }
      lasers = lasers.filter((l) => l.warn > 0 || l.fire > 0);

      for (const c of coins) {
        c.x -= dx;
        if (!c.got && Math.abs(c.x - PX) < 8 && Math.abs(c.y - py) < 10) {
          c.got = true;
          coinsRun++;
          audio.play('coin');
          fx.add({ x: c.x, y: c.y, vy: -30, life: 0.25, color: '#fff8c0' });
        }
      }
      coins = coins.filter((c) => c.x > -10 && !c.got);

      for (const p of pickups) {
        p.x -= dx;
        if (Math.abs(p.x - PX) < 10 && Math.abs(p.y - py) < 10) {
          p.x = -100;
          shield = true;
          msg = 'SHIELD ON';
          msgT = 1;
          audio.play('boost');
          haptics.success();
        }
      }
      pickups = pickups.filter((p) => p.x > -20);

      for (const s of scientists) {
        s.x -= dx;
        if (Math.abs(s.x - PX) < 40) s.panic = 1;
        s.x += s.dir * (s.panic > 0 ? 50 : 14) * dt;
        if (s.x < -20) {
          s.x = W + rand(40, 300);
          s.panic = 0;
          s.dir = Math.random() < 0.5 ? -1 : 1;
        }
      }
      callbacks.onScore(Math.floor(dist));
    };

    // ---------- render ----------
    const drawZapper = (z: Zapper, camShake: number): void => {
      const dx = Math.cos(z.ang) * z.len * 0.5;
      const dy = Math.sin(z.ang) * z.len * 0.5;
      const ax = z.x - dx;
      const ay = z.y - dy;
      const bx = z.x + dx;
      const by = z.y + dy;
      // jagged electric bolt, re-randomised each frame
      const segs = 6;
      let lx = ax;
      let ly = ay;
      for (let i = 1; i <= segs; i++) {
        const tt = i / segs;
        const jx = i === segs ? 0 : rand(-3, 3);
        const jy = i === segs ? 0 : rand(-3, 3);
        const nx = ax + (bx - ax) * tt + jx;
        const ny = ay + (by - ay) * tt + jy;
        pixelLine(ctx, lx, ly, nx, ny, '#f8e040', 2);
        pixelLine(ctx, lx, ly, nx, ny, '#ffffff', 1);
        lx = nx;
        ly = ny;
      }
      for (const [ox, oy] of [
        [ax, ay],
        [bx, by],
      ]) {
        pixelCircle(ctx, ox, oy, 4, '#2a2a40');
        pixelCircle(ctx, ox, oy, 3, '#8890a8');
        rect(ctx, ox - 1, oy - 1, 2, 2, camShake % 2 ? '#f8e040' : '#ffffff');
      }
    };

    const render = (dt: number): void => {
      const W = stage.w;
      const sh = shake.update(dt);
      ctx.save();
      ctx.translate(sh.x, sh.y);
      const scroll = Math.floor(dist * 10);
      for (let x = -(scroll % 128) - 128; x < W + 128; x += 128) ctx.drawImage(wall, x, 0);

      // scientists on the floor
      for (const s of scientists) {
        const x = Math.round(s.x);
        const leg = Math.floor(t * (s.panic ? 14 : 6)) % 2;
        rect(ctx, x - 2, FLOOR - 12, 5, 7, s.col);
        rect(ctx, x - 1, FLOOR - 16, 3, 4, '#f2b98a');
        rect(ctx, x - 2, FLOOR - 17, 5, 2, '#5a3620');
        rect(ctx, x - 2 + leg, FLOOR - 5, 1, 5, '#2a2a40');
        rect(ctx, x + 1 - leg, FLOOR - 5, 1, 5, '#2a2a40');
        if (s.panic) {
          rect(ctx, x - 4, FLOOR - 14 - leg, 1, 3, '#f2b98a');
          rect(ctx, x + 4, FLOOR - 14 + leg - 1, 1, 3, '#f2b98a');
        }
      }

      for (const l of lasers) {
        if (l.warn > 0) {
          if (Math.floor(t * 10) % 2 === 0) {
            for (let x = 0; x < W; x += 6) rect(ctx, x, l.y, 3, 1, '#f04060');
          }
          rect(ctx, 0, l.y - 3, 6, 7, '#3a3f6a');
          rect(ctx, W - 6, l.y - 3, 6, 7, '#3a3f6a');
        } else {
          rect(ctx, 0, l.y - 3, W, 7, '#f04060');
          rect(ctx, 0, l.y - 1, W, 3, '#ffd0e0');
        }
      }

      for (const c of coins) {
        const fr = [0, 1, 2, 1][Math.floor(t * 8 + c.x * 0.05) % 4];
        blit(ctx, coinSprites[fr], c.x, c.y);
      }
      for (const p of pickups) blit(ctx, gadgetSpr, p.x, p.y + Math.sin(t * 5) * 2);
      for (const z of zappers) drawZapper(z, Math.floor(t * 20));

      for (const m of missiles) {
        if (m.warn > 0) {
          const on = Math.floor(t * (m.warn < 0.5 ? 16 : 8)) % 2 === 0;
          if (on) {
            rect(ctx, W - 14, m.y - 6, 10, 12, '#f04060');
            drawText(ctx, '!', W - 11, m.y - 3, { color: '#ffffff' });
          }
        } else {
          blit(ctx, missileSpr, m.x, m.y);
        }
      }

      fx.draw(ctx);

      // hero
      const set = heroSprites();
      if (state === 'dead') {
        ctx.save();
        ctx.translate(Math.round(deadX), Math.round(py));
        ctx.rotate(Math.min(Math.PI / 2, deadT * 6));
        ctx.drawImage(set.dead, -6, -7);
        ctx.restore();
      } else if (invuln <= 0 || Math.floor(t * 20) % 2 === 0) {
        const fr = grounded() && !thrust ? (Math.floor(t * 10) % 2 ? set.runA : set.runB) : set.fly;
        blit(ctx, fr, PX, Math.round(py));
        if (thrust) {
          const ex = PACKS[packIdx].exhaust;
          rect(ctx, PX - 9, py + 7, 3, 3 + Math.floor(Math.random() * 4), ex[0]);
          rect(ctx, PX - 8, py + 7, 1, 2, '#ffffff');
        }
        if (shield) {
          const r = 11 + (Math.floor(t * 6) % 2);
          for (let a = 0; a < 24; a++) {
            const ang = (a / 24) * Math.PI * 2 + t;
            rect(ctx, PX + Math.cos(ang) * r, py + Math.sin(ang) * r, 1, 1, '#40d070');
          }
        }
      }
      ctx.restore();

      // HUD
      drawTextOutlined(ctx, `${Math.floor(dist)}M`, W / 2, 5, '#ffffff', '#0c0d1c', 2, 'center');
      blit(ctx, coinSprites[0], W / 2 - 18, 25);
      drawTextOutlined(ctx, `${coinsRun}`, W / 2 - 12, 22, '#f8c830', '#0c0d1c', 1, 'left');
      if (msgT > 0) drawTextOutlined(ctx, msg, W / 2, 40, '#f8e040', '#0c0d1c', 1, 'center');

      if (state === 'ready') drawShop(W);
    };

    // ---------- Ready screen ----------
    const drawShop = (W: number): void => {
      drawPanel(ctx, W / 2 - 90, 48, 180, 92, '#14163a', '#f8c830', '#05050f');
      drawText(ctx, 'ROCKET LAB', W / 2, 56, { color: '#f8c830', scale: 2, align: 'center' });
      drawText(ctx, `${SUITS[suitIdx].name} + ${PACKS[packIdx].name}`, W / 2, 76, { color: '#ffffff', align: 'center' });
      blit(ctx, heroSprites().fly, W / 2, 104, false, 2);
      if (Math.floor(t * 2) % 2 === 0) drawText(ctx, 'TAP & HOLD TO FLY', W / 2, 128, { color: '#ffffff', align: 'center' });
    };
    const shopTap = (_x: number, _y: number): boolean => false;

    const startRun = (): void => {
      state = 'fly';
    };

    const unbindP = bindPointer(
      stage,
      {
        down: (x, y) => {
          audio.unlock();
          if (state === 'ready') {
            if (shopTap(x, y)) return;
            startRun();
          }
          thrust = true;
        },
        up: () => {
          thrust = false;
        },
      },
      container,
    );
    const unbindK = bindKeys(
      (code) => {
        if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
          audio.unlock();
          if (state === 'ready') startRun();
          thrust = true;
        }
      },
      (code) => {
        if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') thrust = false;
      },
    );

    const loop = createFixedStepLoop(1 / 120, step, render);
    reset();
    return {
      start: () => {
        reset();
        loop.start();
      },
      pause: () => {
        thrust = false;
        loop.pause();
      },
      resume: () => loop.resume(),
      restart: () => {
        reset();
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
