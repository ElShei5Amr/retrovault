// INKBLADE — swipe-slicing in a flat woodblock-print style: washi paper, indigo ink, vermilion stamps.
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { haptics } from '../engine/haptics';
import { bindKeys, bindPointer, createStage, drawText, pick, rand, Shake } from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const INK = '#1f1b2e';
let PAPER = '#efe3c8';
let PAPER_DARK = '#e2d2b0';
let VERMILION = '#cf3b26';
let INDIGO = '#2c4a7a';
let INDIGO_LIGHT = '#5d7fb0';
let BLADE = INK;
let BLADE_W = 5;

// ---------- shop ----------
const ID = 'fruit-ninja';
const SCROLLS: [string, string, [string, string, string, string, string]][] = [
  ['washi', 'Washi Scroll', ['#efe3c8', '#e2d2b0', '#cf3b26', '#2c4a7a', '#5d7fb0']],
  ['sakura', 'Sakura Print', ['#f8e4e8', '#eecad2', '#d0386a', '#7a3a6a', '#c07aa8']],
  ['matcha', 'Matcha Print', ['#e8ecd0', '#d6dcb6', '#b8402a', '#3a5a32', '#7a9a5a']],
  ['dusk', 'Dusk Print', ['#e8d8c0', '#d8c0a0', '#e0602a', '#3a2a5a', '#7a5a9a']],
  ['snow', 'Snow Print', ['#f2f4f6', '#e0e4ea', '#c8303a', '#2a3a5a', '#7a8aa8']],
];
const BLADES: [string, string, string, number][] = [
  ['brush', 'Ink Brush', '#1f1b2e', 5],
  ['vermilion', 'Vermilion Brush', '#cf3b26', 5],
  ['gold', 'Gold Leaf', '#c89a2a', 6],
  ['wide', 'Great Brush', '#1f1b2e', 9],
  ['indigo', 'Indigo Wave', '#2c4a7a', 7],
];
export const fruitNinjaShop: ShopSpec = {
  currency: 'mon',
  categories: [
    { id: 'scroll', label: 'Prints' },
    { id: 'blade', label: 'Brushes' },
  ],
  items: [
    ...SCROLLS.map(([id, name, c], i): ShopItem => ({
      id: `scroll_${id}`,
      cat: 'scroll',
      name,
      price: [0, 120, 120, 160, 0][i],
      challenge: i === 4 ? { text: 'Score 300 in a round', stat: 'best', target: 300 } : undefined,
      draw: (g, w, h) => {
        g.fillStyle = c[0];
        g.fillRect(0, 0, w, h);
        g.fillStyle = c[3];
        for (let x = 0; x < w; x += 16) {
          g.beginPath();
          g.arc(x + 8, h, 10, Math.PI, 0);
          g.fill();
        }
        g.fillStyle = c[2];
        g.fillRect(w * 0.7, h * 0.15, h * 0.2, h * 0.2);
      },
    })),
    ...BLADES.map(([id, name, col, wd], i): ShopItem => ({
      id: `blade_${id}`,
      cat: 'blade',
      name,
      price: [0, 80, 0, 140, 110][i],
      challenge: i === 2 ? { text: 'Slice 500 fruit', stat: 'sliced', target: 500 } : undefined,
      draw: (g, w, h) => {
        g.fillStyle = '#efe3c8';
        g.fillRect(0, 0, w, h);
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(w * 0.15, h * 0.75);
        g.quadraticCurveTo(w * 0.5, h * 0.2 - wd, w * 0.85, h * 0.3);
        g.quadraticCurveTo(w * 0.5, h * 0.2 + wd * 2, w * 0.15, h * 0.75);
        g.fill();
      },
    })),
  ],
  defaults: ['scroll_washi', 'blade_brush'],
  roulette: { price: 90 },
};

interface FruitKind {
  name: string;
  skin: string;
  flesh: string;
  seed: string;
  r: number;
  leaf?: boolean;
  stripes?: string;
}
const KINDS: FruitKind[] = [
  { name: 'persimmon', skin: '#e2732a', flesh: '#f6b04a', seed: '#7a3a12', r: 23, leaf: true },
  { name: 'plum', skin: '#7a3268', flesh: '#e8b84c', seed: '#5a2a18', r: 19 },
  { name: 'melon', skin: '#3e7a3a', flesh: '#e04848', seed: INK, r: 32, stripes: '#24502a' },
  { name: 'peach', skin: '#f2a08a', flesh: '#fbe0a8', seed: '#a0502a', r: 23, leaf: true },
  { name: 'pear', skin: '#c8c04a', flesh: '#f5f0c0', seed: '#5a4018', r: 22, leaf: true },
  { name: 'yuzu', skin: '#f2c638', flesh: '#fbe88a', seed: '#d0a030', r: 18 },
];

interface Thing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  kind: FruitKind | null; // null = firecracker
  cut: boolean;
}
interface Half {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  kind: FruitKind;
  side: 1 | -1;
  cutAng: number;
  life: number;
}
interface Blot {
  x: number;
  y: number;
  r: number;
  color: string;
  life: number;
  seed: number;
}
interface Popup {
  x: number;
  y: number;
  text: string;
  life: number;
  color: string;
}

export const fruitNinjaGame: GameModule = {
  shop: fruitNinjaShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const applyCosmetics = (): void => {
      const sc = SCROLLS.find(([id]) => `scroll_${id}` === equippedItem(ID, fruitNinjaShop, 'scroll').id) ?? SCROLLS[0];
      [PAPER, PAPER_DARK, VERMILION, INDIGO, INDIGO_LIGHT] = sc[2];
      const bl = BLADES.find(([id]) => `blade_${id}` === equippedItem(ID, fruitNinjaShop, 'blade').id) ?? BLADES[0];
      BLADE = bl[2];
      BLADE_W = bl[3];
    };
    applyCosmetics();
    const stage = createStage(container, { width: 360, height: 360, pixel: false, flex: 'both', flexMax: 760, border: INK });
    const ctx = stage.ctx;
    const shake = new Shake(() => storage.getSettings().reduceMotion);

    let state: 'ready' | 'play' | 'over' = 'ready';
    let things: Thing[] = [];
    let halves: Half[] = [];
    let blots: Blot[] = [];
    let popups: Popup[] = [];
    let trail: { x: number; y: number; t: number }[] = [];
    let score = 0;
    let strikes = 0;
    let t = 0;
    let waveT = 0;
    let level = 0;
    let comboCount = 0;
    let comboT = 0;
    let slashing = false;
    let flash = 0;
    let overT = 0;
    let reason = '';
    let best = storage.getHighScore('fruit-ninja');

    const G = (): number => 420 * (stage.h / 640 + 0.45);

    const reset = (): void => {
      state = 'ready';
      things = [];
      halves = [];
      blots = [];
      popups = [];
      trail = [];
      score = 0;
      strikes = 0;
      waveT = 1;
      level = 0;
      comboCount = 0;
      comboT = 0;
      flash = 0;
      overT = 0;
      best = storage.getHighScore('fruit-ninja');
      shake.reset();
      callbacks.onScore(0);
    };

    const toss = (bomb: boolean): void => {
      const W = stage.w;
      const H = stage.h;
      const x = rand(W * 0.15, W * 0.85);
      const apex = rand(H * 0.12, H * 0.42);
      const vy = -Math.sqrt(2 * G() * (H + 30 - apex));
      const flight = (2 * -vy) / G();
      const targetX = rand(W * 0.25, W * 0.75);
      things.push({
        x,
        y: H + 30,
        vx: (targetX - x) / flight,
        vy,
        rot: rand(0, 6),
        vr: rand(-3, 3),
        kind: bomb ? null : pick(KINDS),
        cut: false,
      });
    };

    const wave = (): void => {
      level++;
      const n = Math.min(6, 1 + Math.floor(level / 3) + Math.floor(Math.random() * 2));
      const bombChance = level < 3 ? 0 : Math.min(0.28, 0.1 + level * 0.01);
      for (let i = 0; i < n; i++) {
        window.setTimeout(() => {
          if (state === 'play') toss(Math.random() < bombChance);
        }, i * rand(90, 220));
      }
      audio.play('swish');
    };

    const endGame = (why: string): void => {
      if (state !== 'play') return;
      state = 'over';
      reason = why;
      overT = 0;
      audio.play('gameover');
      haptics.heavy();
      shop.maxStat(ID, 'best', score);
      window.setTimeout(() => callbacks.onGameOver({ score, label: why, coins: Math.floor(score / 8) }), 1100);
    };

    const sliceThing = (th: Thing, ang: number): void => {
      th.cut = true;
      if (!th.kind) {
        flash = 0.35;
        shake.add(10, 0.5);
        audio.play('bomb');
        blots.push({ x: th.x, y: th.y, r: 60, color: INK, life: 4, seed: Math.random() * 1000 });
        endGame('Firecracker!');
        return;
      }
      const k = th.kind;
      for (const side of [1, -1] as const) {
        halves.push({
          x: th.x,
          y: th.y,
          vx: th.vx + Math.cos(ang + Math.PI / 2) * 60 * side,
          vy: th.vy * 0.4 + Math.sin(ang + Math.PI / 2) * 60 * side - 40,
          rot: 0,
          vr: rand(2, 5) * side,
          kind: k,
          side,
          cutAng: ang,
          life: 3,
        });
      }
      blots.push({ x: th.x, y: th.y, r: k.r * 1.6, color: k.flesh, life: 2.5, seed: Math.random() * 1000 });
      score += 1;
      shop.addStat(ID, 'sliced');
      comboCount++;
      comboT = 0.22;
      audio.play('slice');
      haptics.light();
    };

    const step = (dt: number): void => {
      t += dt;
      if (flash > 0) flash -= dt;
      for (const b of blots) b.life -= dt;
      blots = blots.filter((b) => b.life > 0);
      for (const p of popups) {
        p.life -= dt;
        p.y -= 30 * dt;
      }
      popups = popups.filter((p) => p.life > 0);
      const now = t;
      trail = trail.filter((p) => now - p.t < 0.14);

      const g = G();
      for (const h of halves) {
        h.vy += g * dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.rot += h.vr * dt;
        h.life -= dt;
      }
      halves = halves.filter((h) => h.life > 0 && h.y < stage.h + 80);

      if (state === 'over') {
        overT += dt;
        return;
      }
      if (state !== 'play') return;

      // Combo resolution
      if (comboT > 0) {
        comboT -= dt;
        if (comboT <= 0) {
          if (comboCount >= 3) {
            const bonus = comboCount;
            score += bonus;
            popups.push({ x: stage.w / 2, y: stage.h * 0.3, text: `${comboCount} COMBO +${bonus}`, life: 1.1, color: VERMILION });
            audio.play('combo');
            haptics.medium();
          }
          comboCount = 0;
        }
      }

      waveT -= dt;
      if (waveT <= 0 && things.length === 0) {
        wave();
        waveT = Math.max(0.6, 1.6 - level * 0.03);
      } else if (waveT < -2.5) {
        wave();
        waveT = 1.2;
      }

      for (const th of things) {
        th.vy += g * dt;
        th.x += th.vx * dt;
        th.y += th.vy * dt;
        th.rot += th.vr * dt;
      }
      for (const th of things) {
        if (!th.cut && th.vy > 0 && th.y > stage.h + 40) {
          th.cut = true;
          if (th.kind) {
            strikes++;
            audio.play('hurt');
            haptics.medium();
            shake.add(4, 0.2);
            popups.push({ x: Math.max(30, Math.min(stage.w - 30, th.x)), y: stage.h - 30, text: 'MISS', life: 1, color: VERMILION });
            if (strikes >= 3) endGame('Three fruits dropped');
          }
        }
      }
      things = things.filter((th) => !th.cut);
      callbacks.onScore(score);
    };

    // Segment-vs-circle test for the blade
    const segHits = (x0: number, y0: number, x1: number, y1: number, cx: number, cy: number, r: number): boolean => {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const l2 = dx * dx + dy * dy || 1;
      const tt = Math.max(0, Math.min(1, ((cx - x0) * dx + (cy - y0) * dy) / l2));
      return Math.hypot(x0 + dx * tt - cx, y0 + dy * tt - cy) < r;
    };

    const bladeTo = (x: number, y: number): void => {
      const last = trail[trail.length - 1];
      trail.push({ x, y, t });
      if (!last || state !== 'play') return;
      const d = Math.hypot(x - last.x, y - last.y);
      if (d < 3) return;
      const ang = Math.atan2(y - last.y, x - last.x);
      for (const th of things) {
        if (th.cut) continue;
        const r = th.kind ? th.kind.r + 4 : 13;
        if (segHits(last.x, last.y, x, y, th.x, th.y, r)) sliceThing(th, ang);
      }
      if (state === 'play') things = things.filter((th) => !th.cut);
    };

    // ---------- drawing ----------
    const blob = (x: number, y: number, r: number, seed: number): void => {
      ctx.beginPath();
      const n = 14;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rr = r * (0.75 + 0.3 * Math.abs(Math.sin(seed + i * 2.3)));
        const px = x + Math.cos(a) * rr;
        const py = y + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };

    const drawFruit = (x: number, y: number, rot: number, k: FruitKind): void => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.fillStyle = k.skin;
      ctx.beginPath();
      ctx.arc(0, 0, k.r, 0, Math.PI * 2);
      ctx.fill();
      if (k.stripes) {
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = k.stripes;
        ctx.lineWidth = 4;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.ellipse(i * 9, 0, 4, k.r, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
      }
      // flat woodblock highlight
      ctx.fillStyle = 'rgba(255,248,220,0.55)';
      ctx.beginPath();
      ctx.ellipse(-k.r * 0.35, -k.r * 0.4, k.r * 0.32, k.r * 0.18, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, k.r, 0, Math.PI * 2);
      ctx.stroke();
      if (k.leaf) {
        ctx.fillStyle = '#4a7a3a';
        ctx.beginPath();
        ctx.ellipse(5, -k.r - 2, 7, 3, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -k.r);
        ctx.lineTo(-1, -k.r - 6);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawHalf = (h: Half): void => {
      const k = h.kind;
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.cutAng + h.rot);
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      const a0 = h.side === 1 ? 0 : Math.PI;
      ctx.fillStyle = k.skin;
      ctx.beginPath();
      ctx.arc(0, 0, k.r, a0, a0 + Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = k.flesh;
      ctx.beginPath();
      ctx.arc(0, 0, k.r - 4, a0, a0 + Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = k.seed;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.ellipse(i * k.r * 0.28, h.side * k.r * 0.35, 1.6, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawCracker = (x: number, y: number, rot: number): void => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.fillStyle = '#2a2236';
      ctx.fillRect(-8, -15, 16, 30);
      ctx.strokeRect(-8, -15, 16, 30);
      ctx.fillStyle = VERMILION;
      ctx.fillRect(-8, -6, 16, 12);
      ctx.strokeRect(-8, -6, 16, 12);
      // oni face stamp
      ctx.fillStyle = PAPER;
      ctx.fillRect(-5, -3, 3, 3);
      ctx.fillRect(2, -3, 3, 3);
      ctx.fillRect(-4, 2, 8, 2);
      // fuse + spark (hard star, no glow)
      ctx.beginPath();
      ctx.moveTo(0, -15);
      ctx.quadraticCurveTo(6, -22, 3, -27);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = Math.floor(t * 20) % 2 ? '#f6d040' : '#ffffff';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rr = i % 2 ? 2.5 : 6;
        ctx.lineTo(3 + Math.cos(a) * rr, -28 + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawBackdrop = (): void => {
      const W = stage.w;
      const H = stage.h;
      ctx.fillStyle = PAPER;
      ctx.fillRect(-20, -20, W + 40, H + 40);
      // paper fibres (deterministic)
      ctx.fillStyle = PAPER_DARK;
      for (let i = 0; i < 90; i++) {
        const fx = (i * 97.3) % W;
        const fy = (i * 61.7) % H;
        ctx.fillRect(fx, fy, 6 + (i % 5) * 3, 1);
      }
      // rising sun
      ctx.fillStyle = VERMILION;
      ctx.beginPath();
      ctx.arc(W * 0.72, H * 0.28, Math.min(W, H) * 0.16, 0, Math.PI * 2);
      ctx.fill();
      // banded mountains
      const base = H * 0.84;
      ctx.fillStyle = INDIGO_LIGHT;
      ctx.beginPath();
      ctx.moveTo(-10, base);
      for (let x = -10; x <= W + 10; x += 20) ctx.lineTo(x, base - 50 - Math.abs(Math.sin(x * 0.012)) * 70);
      ctx.lineTo(W + 10, H + 10);
      ctx.lineTo(-10, H + 10);
      ctx.fill();
      ctx.fillStyle = INDIGO;
      ctx.beginPath();
      ctx.moveTo(-10, base + 10);
      for (let x = -10; x <= W + 10; x += 16) ctx.lineTo(x, base - 10 - Math.abs(Math.sin(x * 0.02 + 1)) * 40);
      ctx.lineTo(W + 10, H + 10);
      ctx.lineTo(-10, H + 10);
      ctx.fill();
      // stylised wave band with curled crests
      ctx.fillStyle = INDIGO;
      ctx.fillRect(-10, base + 18, W + 20, H - base);
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 2;
      const off = (t * 12) % 40;
      for (let row = 0; row < 3; row++) {
        for (let x = -40 + off - row * 13; x < W + 40; x += 40) {
          ctx.beginPath();
          ctx.arc(x, base + 30 + row * 16, 10, Math.PI, Math.PI * 1.9);
          ctx.stroke();
        }
      }
    };

    const render = (dt: number): void => {
      const W = stage.w;
      const H = stage.h;
      const sh = shake.update(dt);
      ctx.save();
      ctx.translate(sh.x, sh.y);
      drawBackdrop();

      for (const b of blots) {
        ctx.globalAlpha = Math.min(1, b.life) * 0.75;
        ctx.fillStyle = b.color;
        blob(b.x, b.y, b.r, b.seed);
      }
      ctx.globalAlpha = 1;

      for (const h of halves) drawHalf(h);
      for (const th of things) {
        if (th.kind) drawFruit(th.x, th.y, th.rot, th.kind);
        else drawCracker(th.x, th.y, th.rot);
      }

      // Blade: tapered ink brush stroke (solid polygon, no glow)
      if (trail.length > 1) {
        ctx.fillStyle = BLADE;
        ctx.beginPath();
        const n = trail.length;
        for (let i = 0; i < n; i++) {
          const p = trail[i];
          const q = trail[Math.min(n - 1, i + 1)];
          const a = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
          const w = (i / n) * BLADE_W;
          ctx.lineTo(p.x + Math.cos(a) * w, p.y + Math.sin(a) * w);
        }
        for (let i = n - 1; i >= 0; i--) {
          const p = trail[i];
          const q = trail[Math.min(n - 1, i + 1)];
          const a = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
          const w = (i / n) * BLADE_W;
          ctx.lineTo(p.x - Math.cos(a) * w, p.y - Math.sin(a) * w);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // HUD: vermilion hanko stamp with score
      const sw = 74;
      ctx.fillStyle = VERMILION;
      ctx.fillRect(W / 2 - sw / 2, 8, sw, 30);
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 2;
      ctx.strokeRect(W / 2 - sw / 2 + 3, 11, sw - 6, 24);
      drawText(ctx, String(score), W / 2, 14, { color: PAPER, scale: 3, align: 'center' });
      // strikes: brushed X marks
      for (let i = 0; i < 3; i++) {
        const x = W / 2 + 54 + i * 16;
        ctx.strokeStyle = i < strikes ? VERMILION : 'rgba(31,27,46,0.25)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - 5, 17);
        ctx.lineTo(x + 5, 29);
        ctx.moveTo(x + 5, 17);
        ctx.lineTo(x - 5, 29);
        ctx.stroke();
      }
      for (const p of popups) {
        ctx.globalAlpha = Math.min(1, p.life * 2);
        drawText(ctx, p.text, p.x, p.y, { color: p.color, scale: 2, align: 'center', shadow: PAPER });
      }
      ctx.globalAlpha = 1;

      if (state === 'ready') {
        ctx.fillStyle = INK;
        ctx.fillRect(W / 2 - 120, H * 0.36, 240, 92);
        ctx.fillStyle = PAPER;
        ctx.fillRect(W / 2 - 116, H * 0.36 + 4, 232, 84);
        drawText(ctx, 'INKBLADE', W / 2, H * 0.36 + 14, { color: INK, scale: 4, align: 'center' });
        drawText(ctx, 'SWIPE TO SLICE', W / 2, H * 0.36 + 50, { color: VERMILION, scale: 2, align: 'center' });
        drawText(ctx, `BEST ${best}  -  AVOID FIRECRACKERS`, W / 2, H * 0.36 + 72, { color: INK, align: 'center' });
      }
      if (state === 'over') {
        drawText(ctx, reason.toUpperCase(), W / 2, H * 0.45, { color: VERMILION, scale: 2, align: 'center', shadow: PAPER });
      }
      if (flash > 0) {
        ctx.fillStyle = flash > 0.2 ? '#ffffff' : PAPER;
        ctx.fillRect(0, 0, W, H);
      }
    };

    const unbindP = bindPointer(
      stage,
      {
        down: (x, y) => {
          audio.unlock();
          if (state === 'ready') {
            state = 'play';
            waveT = 0.4;
          }
          slashing = true;
          trail = [{ x, y, t }];
        },
        move: (x, y) => {
          if (slashing) bladeTo(x, y);
        },
        up: () => {
          slashing = false;
        },
      },
      container,
    );
    const unbindK = bindKeys((code) => {
      if (code === 'Space' && state === 'ready') {
        state = 'play';
        waveT = 0.4;
      }
    });

    const loop = createFixedStepLoop(1 / 60, step, render);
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
