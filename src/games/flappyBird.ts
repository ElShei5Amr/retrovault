// CAVE FLUTTER — one-tap cave flight in a strict 4-shade handheld-LCD green palette (144 px wide).
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { haptics } from '../engine/haptics';
import {
  bindKeys,
  bindPointer,
  createStage,
  drawText,
  drawTextOutlined,
  Particles,
  pixelCircle,
  pixelLine,
  rand,
  rect,
  seeded,
  Shake,
} from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

// The only four colours this game is allowed to use
let C0 = '#0f380f'; // darkest
let C1 = '#306230';
let C2 = '#8bac0f';
let C3 = '#9bbc0f'; // lightest

// ---------- shop: every screen is still exactly four shades ----------
const ID = 'flappy-bird';
const SCREENS: [string, string, [string, string, string, string]][] = [
  ['pea', 'Pea Soup LCD', ['#0f380f', '#306230', '#8bac0f', '#9bbc0f']],
  ['pocket', 'Pocket Grey', ['#222222', '#5a5a5a', '#a8a8a0', '#d8d8d0']],
  ['amber', 'Amber Terminal', ['#2a1400', '#7a3a00', '#e08a10', '#ffc040']],
  ['ice', 'Ice Cave', ['#0a1a3a', '#1f4f8a', '#6aaee0', '#d8f0ff']],
  ['berry', 'Berry Glow', ['#2a0a2a', '#6a1a5a', '#d04a9a', '#ffc0e0']],
  ['night', 'Night Vision', ['#000a00', '#0a4a0a', '#20c020', '#a0ffa0']],
];
type Hat = 'none' | 'bow' | 'cap' | 'helmet' | 'crown';
const HATS: [Hat, string, number][] = [
  ['none', 'Bare Bat', 0],
  ['bow', 'Bow', 60],
  ['cap', 'Ball Cap', 90],
  ['helmet', 'Miner Helmet', 140],
  ['crown', 'Bat King', 0],
];
const screenDraw = (pal: string[]) => (g: CanvasRenderingContext2D, w: number, h: number): void => {
  g.fillStyle = pal[3];
  g.fillRect(0, 0, w, h);
  g.fillStyle = pal[2];
  g.fillRect(w * 0.1, h * 0.1, w * 0.2, h * 0.5);
  g.fillStyle = pal[1];
  g.fillRect(w * 0.62, 0, w * 0.18, h * 0.35);
  g.fillRect(w * 0.62, h * 0.65, w * 0.18, h * 0.35);
  g.fillStyle = pal[0];
  g.beginPath();
  g.arc(w * 0.4, h * 0.5, h * 0.1, 0, Math.PI * 2);
  g.fill();
};
export const flappyShop: ShopSpec = {
  currency: 'pebbles',
  categories: [
    { id: 'screen', label: 'Screens' },
    { id: 'hat', label: 'Hats' },
  ],
  items: [
    ...SCREENS.map(([id, name, pal], i): ShopItem => ({ id: `screen_${id}`, cat: 'screen', name, price: [0, 60, 90, 120, 150, 0][i], challenge: i === 5 ? { text: 'Pass 40 columns', stat: 'best', target: 40 } : undefined, draw: screenDraw(pal) })),
    ...HATS.map(([id, name, price]): ShopItem => ({ id: `hat_${id}`, cat: 'hat', name, price, challenge: id === 'crown' ? { text: 'Pass 80 columns', stat: 'best', target: 80 } : undefined, colors: id === 'bow' ? ['#d04a9a'] : id === 'crown' ? ['#f2c230'] : ['#306230', '#9bbc0f'] })),
  ],
  defaults: ['screen_pea', 'hat_none'],
  roulette: { price: 70 },
};

const W = 144;
const GRAV = 560;
const FLAP_V = -158;
const MAX_FALL = 240;
const COL_W = 22;
const SPACING = 84;

interface Column {
  x: number;
  gapY: number; // centre of the gap
  gap: number;
  seed: number;
  scored: boolean;
}

export const flappyBirdGame: GameModule = {
  shop: flappyShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    let hat: Hat = 'none';
    const applyCosmetics = (): void => {
      const sc = SCREENS.find(([id]) => `screen_${id}` === equippedItem(ID, flappyShop, 'screen').id) ?? SCREENS[0];
      [C0, C1, C2, C3] = sc[2];
      hat = equippedItem(ID, flappyShop, 'hat').id.slice(4) as Hat;
    };
    applyCosmetics();
    const stage = createStage(container, { width: W, height: 256, flex: 'height', flexMin: 220, flexMax: 320, border: C0 });
    const ctx = stage.ctx;
    const shake = new Shake(() => storage.getSettings().reduceMotion);
    const fx = new Particles();

    let state: 'ready' | 'fly' | 'dead' = 'ready';
    let by = 100;
    let vy = 0;
    let flapT = 0;
    let t = 0;
    let scroll = 0;
    let speed = 52;
    let cols: Column[] = [];
    let score = 0;
    let flash = 0;
    let best = storage.getHighScore('flappy-bird');

    const groundY = (): number => stage.h - 24;
    const BX = 40;

    const spawnCol = (x: number): void => {
      const gap = Math.max(46, 60 - score * 0.5);
      const top = 34 + gap / 2;
      const bottom = groundY() - 20 - gap / 2;
      const prev = cols.length ? cols[cols.length - 1].gapY : (top + bottom) / 2;
      // Limit how far consecutive gaps jump so every layout is fair
      const gy = Math.max(top, Math.min(bottom, prev + rand(-70, 70)));
      cols.push({ x, gapY: gy, gap, seed: Math.floor(Math.random() * 1e6), scored: false });
    };

    const reset = (): void => {
      state = 'ready';
      by = stage.h * 0.42;
      vy = 0;
      t = 0;
      score = 0;
      speed = 52;
      flash = 0;
      cols = [];
      fx.clear();
      shake.reset();
      best = storage.getHighScore('flappy-bird');
      for (let i = 0; i < 4; i++) spawnCol(W + 60 + i * SPACING);
      callbacks.onScore(0);
    };

    const flap = (): void => {
      audio.unlock();
      if (state === 'dead') return;
      if (state === 'ready') state = 'fly';
      vy = FLAP_V;
      flapT = 0.18;
      audio.play('flap');
      haptics.light();
      fx.add({ x: BX - 4, y: by + 3, vx: -20, vy: 30, life: 0.3, color: C2 });
    };

    const die = (): void => {
      if (state !== 'fly') return;
      state = 'dead';
      flash = 0.1;
      shake.add(3, 0.3);
      audio.play('hurt');
      haptics.heavy();
      fx.burst(BX, by, 12, [C1, C2, C3], 70, 0.6, 1, 200);
      window.setTimeout(() => {
        audio.play('gameover');
        const medal = score >= 80 ? 'Crystal' : score >= 40 ? 'Gold' : score >= 20 ? 'Silver' : score >= 10 ? 'Bronze' : undefined;
        shop.maxStat(ID, 'best', score);
        callbacks.onGameOver({ score, label: 'Columns Passed', medal, coins: score * 2 });
      }, 700);
    };

    const step = (dt: number): void => {
      t += dt;
      fx.update(dt);
      flapT = Math.max(0, flapT - dt);
      if (flash > 0) flash -= dt;
      if (state === 'ready') {
        by = stage.h * 0.42 + Math.sin(t * 4) * 4;
        scroll += speed * dt * 0.5;
        return;
      }
      vy = Math.min(MAX_FALL, vy + GRAV * dt);
      by += vy * dt;
      if (state === 'dead') {
        if (by > groundY() - 4) {
          by = groundY() - 4;
          vy = 0;
        }
        return;
      }
      speed = Math.min(66, 52 + score * 0.35);
      scroll += speed * dt;
      for (const c of cols) c.x -= speed * dt;
      if (cols[0].x < -COL_W - 4) {
        cols.shift();
        spawnCol(cols[cols.length - 1].x + SPACING);
      }
      // Ceiling clamps (not lethal), ground is lethal
      if (by < 8) {
        by = 8;
        vy = Math.max(vy, 0);
      }
      if (by > groundY() - 4) {
        by = groundY() - 4;
        die();
        return;
      }
      // Collision with a slightly forgiving hit circle
      const r = 3.5;
      for (const c of cols) {
        if (BX + r > c.x + 1 && BX - r < c.x + COL_W - 1) {
          if (by - r < c.gapY - c.gap / 2 || by + r > c.gapY + c.gap / 2) {
            die();
            return;
          }
        }
        if (!c.scored && c.x + COL_W < BX - r) {
          c.scored = true;
          score++;
          callbacks.onScore(score);
          audio.play('coin');
          if (score % 10 === 0) {
            audio.play('combo');
            fx.burst(BX, by, 10, [C3], 50, 0.5, 1, 0);
          }
        }
      }
    };

    const drawRock = (x: number, y0: number, y1: number, seed: number, tipDown: boolean): void => {
      // Jagged stone column with stepped edges, 4-colour shading
      const r = seeded(seed);
      const len = y1 - y0;
      for (let y = 0; y < len; y += 3) {
        const toTip = tipDown ? len - y : y;
        const taper = toTip < 14 ? Math.floor((14 - toTip) / 3) : 0;
        const jag = Math.floor(r() * 3);
        const xl = x + taper + jag;
        const xr = x + COL_W - taper - Math.floor(r() * 3);
        const yy = y0 + y;
        const hgt = Math.min(3, y1 - yy);
        rect(ctx, xl, yy, xr - xl, hgt, C0);
        rect(ctx, xl + 1, yy, xr - xl - 2, hgt, C1);
        rect(ctx, xl + 2, yy, 3, hgt, C2);
        if ((y / 3) % 5 === 2) rect(ctx, xl + 7, yy, 5, 1, C0);
      }
    };

    const drawBat = (x: number, y: number): void => {
      const up = flapT > 0.09 || (state === 'ready' && Math.floor(t * 6) % 2 === 0);
      const down = flapT > 0 && !up;
      const wy = up ? -6 : down ? 5 : 0;
      // wings
      pixelLine(ctx, x - 3, y, x - 10, y + wy, C0, 2);
      pixelLine(ctx, x - 10, y + wy, x - 7, y + wy / 2 + 2, C0, 1);
      pixelLine(ctx, x + 3, y, x + 10, y + wy, C0, 2);
      pixelLine(ctx, x + 10, y + wy, x + 7, y + wy / 2 + 2, C0, 1);
      // body
      pixelCircle(ctx, x, y, 4.4, C0);
      pixelCircle(ctx, x, y, 3.2, C1);
      // ears
      rect(ctx, x - 3, y - 6, 1, 2, C0);
      rect(ctx, x + 2, y - 6, 1, 2, C0);
      // eye looks where it's going
      const ey = vy < -40 ? -2 : vy > 120 ? 1 : -1;
      rect(ctx, x + 1, y + ey, 2, 2, C3);
      rect(ctx, x + 2, y + ey + (vy > 120 ? 1 : 0), 1, 1, C0);
      // fang
      rect(ctx, x + 2, y + 2, 1, 1, C3);
      // headgear (still in the four shades)
      if (hat === 'bow') {
        rect(ctx, x - 3, y - 7, 2, 2, C2);
        rect(ctx, x, y - 7, 2, 2, C2);
        rect(ctx, x - 1, y - 6, 1, 1, C0);
      } else if (hat === 'cap') {
        rect(ctx, x - 3, y - 7, 6, 2, C0);
        rect(ctx, x + 2, y - 6, 3, 1, C0);
      } else if (hat === 'helmet') {
        rect(ctx, x - 3, y - 8, 6, 3, C2);
        rect(ctx, x + 2, y - 8, 2, 2, C3);
      } else if (hat === 'crown') {
        rect(ctx, x - 3, y - 8, 6, 2, C2);
        rect(ctx, x - 3, y - 10, 1, 2, C2);
        rect(ctx, x, y - 10, 1, 2, C2);
        rect(ctx, x + 2, y - 10, 1, 2, C2);
      }
    };

    const render = (dt: number): void => {
      const h = stage.h;
      const sh = shake.update(dt);
      ctx.save();
      ctx.translate(sh.x, sh.y);
      // Cave backdrop: lightest shade with parallax rock silhouettes
      rect(ctx, -4, -4, W + 8, h + 8, C3);
      const bgR = seeded(42);
      const off1 = scroll * 0.2;
      for (let i = 0; i < 12; i++) {
        const bx = (((i * 37 - off1) % 444) + 444) % 444 - 30;
        const bh = 30 + bgR() * 50;
        rect(ctx, bx, 0, 18, bh * 0.6, C2);
        rect(ctx, bx + 4, bh * 0.6, 10, 8, C2);
        rect(ctx, bx + 2, h - 24 - bh, 22, bh, C2);
      }
      // twinkling crystals
      for (let i = 0; i < 9; i++) {
        const cx = (((i * 53 - scroll * 0.35) % 200) + 200) % 200 - 20;
        const cy = 40 + ((i * 71) % (h - 100));
        if ((Math.floor(t * 3) + i) % 4 !== 0) {
          rect(ctx, cx, cy, 1, 3, C1);
          rect(ctx, cx - 1, cy + 1, 3, 1, C1);
        }
      }

      for (const c of cols) {
        const top = c.gapY - c.gap / 2;
        const bot = c.gapY + c.gap / 2;
        drawRock(Math.round(c.x), -2, Math.round(top), c.seed, true);
        drawRock(Math.round(c.x), Math.round(bot), groundY(), c.seed + 1, false);
      }

      // Ground: rubble strip that scrolls
      const gy = groundY();
      rect(ctx, -4, gy, W + 8, h - gy + 4, C1);
      rect(ctx, -4, gy, W + 8, 2, C0);
      for (let x = -8; x < W + 8; x += 8) {
        const xx = Math.round(x - (scroll % 8));
        rect(ctx, xx, gy + 4, 4, 2, C0);
        rect(ctx, xx + 4, gy + 9, 3, 2, C2);
      }

      fx.draw(ctx);
      drawBat(BX, Math.round(by));
      ctx.restore();

      // HUD
      if (state !== 'ready') drawTextOutlined(ctx, String(score), W / 2, 14, C3, C0, 2, 'center');
      if (state === 'ready') {
        rect(ctx, 16, 46, W - 32, 52, C0);
        rect(ctx, 18, 48, W - 36, 48, C2);
        drawText(ctx, 'CAVE', W / 2, 54, { color: C0, scale: 2, align: 'center' });
        drawText(ctx, 'FLUTTER', W / 2, 72, { color: C0, scale: 2, align: 'center' });
        if (Math.floor(t * 2) % 2 === 0) drawTextOutlined(ctx, 'TAP TO FLAP', W / 2, h * 0.58, C3, C0, 1, 'center');
        drawText(ctx, `BEST ${best}`, W / 2, h * 0.58 + 14, { color: C0, align: 'center' });
      }
      if (flash > 0) rect(ctx, 0, 0, W, h, C3);
    };

    const unbindP = bindPointer(stage, { down: () => flap() }, container);
    const unbindK = bindKeys((code) => {
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') flap();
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
        unbindP();
        unbindK();
        stage.destroy();
      },
      applyCosmetics,
    };
  },
};
