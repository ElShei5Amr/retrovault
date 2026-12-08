// PEBBLE SIEGE — slingshot physics in a cut-paper craft style: flat card shapes, hard offset shadows.
import Matter from 'matter-js';
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { haptics } from '../engine/haptics';
import { bindKeys, bindPointer, createStage, drawText, rand, Shake, textWidth } from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { ShopItem, ShopSpec } from '../engine/types';
import type { GameCallbacks, GameController, GameModule } from '../engine/types';

type ShotKind = 'boulder' | 'dart' | 'blast';
type BlockMat = 'wood' | 'ice' | 'stone' | 'powder';

interface BlockDef {
  x: number;
  y: number;
  w: number;
  h: number;
  mat: BlockMat;
}
interface FoeDef {
  x: number;
  y: number;
  r: number;
  boss?: boolean;
}
interface LevelDef {
  name: string;
  shots: ShotKind[];
  blocks: BlockDef[];
  foes: FoeDef[];
}

const WORLD_W = 1280;
const GROUND_Y = 580;
const SLING_X = 205;
const SLING_Y = 472;
const MAX_PULL = 110;
const VIEW_H = 520;
const VIEW_TOP = 120;

const LEVELS: LevelDef[] = [
  {
    name: 'Timber Camp',
    shots: ['boulder', 'boulder', 'dart'],
    blocks: [
      { x: 760, y: GROUND_Y - 45, w: 22, h: 90, mat: 'wood' },
      { x: 870, y: GROUND_Y - 45, w: 22, h: 90, mat: 'wood' },
      { x: 815, y: GROUND_Y - 99, w: 145, h: 18, mat: 'wood' },
      { x: 815, y: GROUND_Y - 117, w: 74, h: 18, mat: 'ice' },
    ],
    foes: [{ x: 815, y: GROUND_Y - 22, r: 21 }],
  },
  {
    name: 'Ice Spire',
    shots: ['boulder', 'dart', 'dart'],
    blocks: [
      { x: 750, y: GROUND_Y - 40, w: 20, h: 80, mat: 'wood' },
      { x: 860, y: GROUND_Y - 40, w: 20, h: 80, mat: 'wood' },
      { x: 805, y: GROUND_Y - 89, w: 140, h: 18, mat: 'wood' },
      { x: 768, y: GROUND_Y - 134, w: 16, h: 72, mat: 'ice' },
      { x: 842, y: GROUND_Y - 134, w: 16, h: 72, mat: 'ice' },
      { x: 805, y: GROUND_Y - 178, w: 112, h: 16, mat: 'ice' },
    ],
    foes: [
      { x: 805, y: GROUND_Y - 20, r: 19 },
      { x: 805, y: GROUND_Y - 117, r: 18 },
    ],
  },
  {
    name: 'Powder Store',
    shots: ['boulder', 'dart', 'blast'],
    blocks: [
      { x: 720, y: GROUND_Y - 42, w: 22, h: 84, mat: 'wood' },
      { x: 800, y: GROUND_Y - 42, w: 22, h: 84, mat: 'wood' },
      { x: 760, y: GROUND_Y - 93, w: 115, h: 18, mat: 'wood' },
      { x: 840, y: GROUND_Y - 23, w: 46, h: 46, mat: 'powder' },
      { x: 890, y: GROUND_Y - 42, w: 22, h: 84, mat: 'stone' },
      { x: 980, y: GROUND_Y - 42, w: 22, h: 84, mat: 'stone' },
      { x: 935, y: GROUND_Y - 93, w: 120, h: 18, mat: 'wood' },
    ],
    foes: [
      { x: 760, y: GROUND_Y - 20, r: 19 },
      { x: 935, y: GROUND_Y - 20, r: 19 },
      { x: 935, y: GROUND_Y - 121, r: 17 },
    ],
  },
  {
    name: 'Granite Keep',
    shots: ['dart', 'blast', 'blast', 'boulder'],
    blocks: [
      { x: 730, y: GROUND_Y - 48, w: 24, h: 96, mat: 'stone' },
      { x: 855, y: GROUND_Y - 48, w: 24, h: 96, mat: 'stone' },
      { x: 792, y: GROUND_Y - 106, w: 162, h: 20, mat: 'stone' },
      { x: 755, y: GROUND_Y - 152, w: 18, h: 72, mat: 'wood' },
      { x: 830, y: GROUND_Y - 152, w: 18, h: 72, mat: 'wood' },
      { x: 792, y: GROUND_Y - 196, w: 112, h: 16, mat: 'ice' },
      { x: 925, y: GROUND_Y - 23, w: 46, h: 46, mat: 'powder' },
      { x: 985, y: GROUND_Y - 42, w: 20, h: 84, mat: 'wood' },
    ],
    foes: [
      { x: 792, y: GROUND_Y - 21, r: 21 },
      { x: 792, y: GROUND_Y - 135, r: 18 },
      { x: 955, y: GROUND_Y - 20, r: 18 },
    ],
  },
  {
    name: 'Goblin Citadel',
    shots: ['boulder', 'dart', 'blast', 'blast'],
    blocks: [
      { x: 700, y: GROUND_Y - 48, w: 22, h: 96, mat: 'stone' },
      { x: 800, y: GROUND_Y - 48, w: 22, h: 96, mat: 'wood' },
      { x: 750, y: GROUND_Y - 105, w: 132, h: 18, mat: 'wood' },
      { x: 848, y: GROUND_Y - 23, w: 46, h: 46, mat: 'powder' },
      { x: 900, y: GROUND_Y - 54, w: 24, h: 108, mat: 'stone' },
      { x: 1020, y: GROUND_Y - 54, w: 24, h: 108, mat: 'stone' },
      { x: 960, y: GROUND_Y - 118, w: 158, h: 20, mat: 'stone' },
      { x: 920, y: GROUND_Y - 166, w: 18, h: 76, mat: 'ice' },
      { x: 1000, y: GROUND_Y - 166, w: 18, h: 76, mat: 'ice' },
      { x: 960, y: GROUND_Y - 212, w: 120, h: 18, mat: 'wood' },
    ],
    foes: [
      { x: 750, y: GROUND_Y - 20, r: 19 },
      { x: 960, y: GROUND_Y - 26, r: 26, boss: true },
      { x: 960, y: GROUND_Y - 146, r: 18 },
    ],
  },
];

const MAT_HP: Record<BlockMat, number> = { ice: 14, wood: 32, stone: 62, powder: 10 };
const MAT_DENSITY: Record<BlockMat, number> = { ice: 0.0014, wood: 0.0022, stone: 0.0038, powder: 0.002 };
const MAT_COL: Record<BlockMat, { fill: string; edge: string; mark: string }> = {
  wood: { fill: '#dba15e', edge: '#9a6430', mark: '#b77c40' },
  ice: { fill: '#bfe7f2', edge: '#6fb0c8', mark: '#ffffff' },
  stone: { fill: '#a5a3ad', edge: '#66646e', mark: '#86848e' },
  powder: { fill: '#d8463a', edge: '#8a1e18', mark: '#f8e0b0' },
};
const SHOT_COL: Record<ShotKind, { fill: string; edge: string }> = {
  boulder: { fill: '#c8643c', edge: '#7a3218' },
  dart: { fill: '#f0c040', edge: '#a07010' },
  blast: { fill: '#3a3a48', edge: '#16161e' },
};
const SHADOW = 'rgba(40,30,20,0.28)';

// ---------- shop ----------
const ID = 'angry-birds';
interface Scene {
  id: string;
  name: string;
  sky: string;
  sun: [string, string];
  cloud: [string, string];
  hillA: [string, string];
  hillB: [string, string];
  ground: string;
  groundDark: string;
  grass: string;
}
const SCENES: Scene[] = [
  { id: 'meadow', name: 'Paper Meadow', sky: '#a9d8e8', sun: ['#f8d878', '#e0a838'], cloud: ['#fbfbf4', '#d8d8cc'], hillA: ['#8cc070', '#5e9048'], hillB: ['#6aa858', '#477a3a'], ground: '#7a5434', groundDark: '#5a3c24', grass: '#5c9a40' },
  { id: 'autumn', name: 'Autumn Fold', sky: '#f4d8b0', sun: ['#f8a858', '#d0782a'], cloud: ['#fff6e8', '#e0cdb0'], hillA: ['#d8843a', '#a8582a'], hillB: ['#b8562a', '#80381a'], ground: '#6a4228', groundDark: '#4a2c18', grass: '#c8742a' },
  { id: 'desert', name: 'Card Desert', sky: '#f8e8c0', sun: ['#fff4b0', '#f0c050'], cloud: ['#ffffff', '#e8e0c8'], hillA: ['#e8c080', '#c09050'], hillB: ['#d8a860', '#a87838'], ground: '#b8843e', groundDark: '#8a5a24', grass: '#9aa040' },
  { id: 'night', name: 'Felt Night', sky: '#1a2448', sun: ['#f0f0e0', '#c0c0b0'], cloud: ['#3a4470', '#2a3258'], hillA: ['#2a4a5a', '#1a3040'], hillB: ['#1e3a3a', '#122828'], ground: '#3a2a24', groundDark: '#241814', grass: '#2a5a3a' },
  { id: 'snow', name: 'Snow Craft', sky: '#d8ecf8', sun: ['#fff8e0', '#f0d8a0'], cloud: ['#ffffff', '#d0dce8'], hillA: ['#f0f6fa', '#b8c8d8'], hillB: ['#e0ecf4', '#a8b8c8'], ground: '#8a9aaa', groundDark: '#6a7888', grass: '#ffffff' },
];
const STONES: [string, string, Record<ShotKind, { fill: string; edge: string }>][] = [
  ['clay', 'Clay Pebbles', { boulder: { fill: '#c8643c', edge: '#7a3218' }, dart: { fill: '#f0c040', edge: '#a07010' }, blast: { fill: '#3a3a48', edge: '#16161e' } }],
  ['river', 'River Stones', { boulder: { fill: '#8a9aa8', edge: '#4a5a68' }, dart: { fill: '#c8d8e0', edge: '#7a8a98' }, blast: { fill: '#2a3a4a', edge: '#101820' } }],
  ['candy', 'Gumdrops', { boulder: { fill: '#ff5a8a', edge: '#a0284a' }, dart: { fill: '#5ad0ff', edge: '#2a7aa0' }, blast: { fill: '#8a5ad8', edge: '#4a2a80' } }],
  ['gold', 'Gold Nuggets', { boulder: { fill: '#f2c230', edge: '#9a6a0a' }, dart: { fill: '#fff0a0', edge: '#c8a030' }, blast: { fill: '#c89a2a', edge: '#6a4a0a' } }],
];
export const angryBirdsShop: ShopSpec = {
  currency: 'pebbles',
  categories: [
    { id: 'scene', label: 'Scenery' },
    { id: 'stone', label: 'Ammo' },
  ],
  items: [
    ...SCENES.map((sc, i): ShopItem => ({
      id: `scene_${sc.id}`,
      cat: 'scene',
      name: sc.name,
      price: [0, 120, 150, 200, 0][i],
      challenge: i === 4 ? { text: 'Clear 6 forts', stat: 'level', target: 6 } : undefined,
      colors: [sc.sky, sc.hillA[0], sc.hillB[0], sc.ground],
    })),
    ...STONES.map(([id, name, c], i): ShopItem => ({
      id: `stone_${id}`,
      cat: 'stone',
      name,
      price: [0, 100, 140, 0][i],
      challenge: i === 3 ? { text: 'Earn 3 stars 5 times', stat: 'stars3', target: 5 } : undefined,
      colors: [c.boulder.fill, c.dart.fill, c.blast.fill],
    })),
  ],
  defaults: ['scene_meadow', 'stone_clay'],
  roulette: { price: 100 },
};
let SC = SCENES[0];

interface Meta {
  kind: 'shot' | 'block' | 'foe' | 'ground';
  hp: number;
  maxHp: number;
  mat?: BlockMat;
  shot?: ShotKind;
  w?: number;
  h?: number;
  r?: number;
  boss?: boolean;
  used?: boolean;
  blink?: number;
}
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  s: number;
  col: string;
  life: number;
}

export const angryBirdsGame: GameModule = {
  shop: angryBirdsShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const applyCosmetics = (): void => {
      SC = SCENES.find((x) => `scene_${x.id}` === equippedItem(ID, angryBirdsShop, 'scene').id) ?? SCENES[0];
      const st = STONES.find(([id]) => `stone_${id}` === equippedItem(ID, angryBirdsShop, 'stone').id) ?? STONES[0];
      for (const k of Object.keys(SHOT_COL) as ShotKind[]) SHOT_COL[k] = { ...st[2][k] };
    };
    applyCosmetics();
    const r0 = container.getBoundingClientRect();
    const portrait = r0.height > r0.width * 1.1;
    const stage = portrait
      ? createStage(container, { width: 860, height: VIEW_H, pixel: false, flex: 'height', flexMin: VIEW_H, flexMax: 2200, border: '#3a2a1e' })
      : createStage(container, { width: 1000, height: VIEW_H, pixel: false, flex: 'width', flexMin: 640, flexMax: WORLD_W, border: '#3a2a1e' });
    // World y shown at the top of the screen; taller (portrait) views reveal more sky, ground stays put.
    const vTop = (): number => VIEW_TOP + VIEW_H - stage.h + Math.max(0, stage.h - VIEW_H) * 0.3;
    const ctx = stage.ctx;
    const shake = new Shake(() => storage.getSettings().reduceMotion);

    let engine: Matter.Engine | null = null;
    const meta = new Map<number, Meta>();
    let level = 0;
    let queue: ShotKind[] = [];
    let active: Matter.Body | null = null;
    let state: 'aim' | 'fly' | 'settle' | 'done' = 'aim';
    let pulling = false;
    let pull = { x: SLING_X, y: SLING_Y };
    let camX = 0;
    let camTarget = 0;
    let panning = false;
    let panLast = 0;
    let postShot = 0;
    let settleGrace = 0;
    let score = 0;
    let bits: Bit[] = [];
    let pops: { x: number; y: number; text: string; life: number }[] = [];
    let t = 0;
    let doneT = 0;
    let previewT = 0;

    const maxCam = (): number => Math.max(0, WORLD_W - stage.w);

    const addBits = (x: number, y: number, n: number, col: string, spd = 6): void => {
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2);
        const s = rand(1, spd);
        bits.push({ x, y, vx: Math.cos(a) * s * 60, vy: Math.sin(a) * s * 60 - 120, rot: rand(0, 6), vr: rand(-8, 8), s: rand(4, 9), col, life: rand(0.6, 1.2) });
      }
    };

    const destroy = (b: Matter.Body, m: Meta): void => {
      if (!engine || m.hp <= -900) return;
      m.hp = -999;
      Matter.Composite.remove(engine.world, b);
      if (m.kind === 'foe') {
        score += m.boss ? 10000 : 5000;
        pops.push({ x: b.position.x, y: b.position.y - 20, text: m.boss ? '10000' : '5000', life: 1.2 });
        addBits(b.position.x, b.position.y, 14, '#8a5ac8', 5);
        audio.play('pigPop');
        haptics.medium();
      } else if (m.kind === 'block') {
        score += 500;
        addBits(b.position.x, b.position.y, 8, MAT_COL[m.mat!].fill, 4);
        audio.play(m.mat === 'ice' ? 'glassHit' : m.mat === 'stone' ? 'crack' : 'woodHit');
        if (m.mat === 'powder') explode(b.position.x, b.position.y, 170, 0.22);
      }
    };

    const damage = (b: Matter.Body, m: Meta, dmg: number): void => {
      if (m.kind === 'ground' || m.kind === 'shot' || m.hp <= -900) return;
      m.hp -= dmg;
      m.blink = 0.15;
      if (m.hp <= 0) destroy(b, m);
    };

    const explode = (x: number, y: number, radius: number, power: number): void => {
      if (!engine) return;
      shake.add(9, 0.4);
      audio.play('bomb');
      haptics.heavy();
      addBits(x, y, 22, '#f8d040', 7);
      addBits(x, y, 12, '#3a3a48', 5);
      for (const b of Matter.Composite.allBodies(engine.world)) {
        const m = meta.get(b.id);
        if (!m || m.kind === 'ground') continue;
        const dx = b.position.x - x;
        const dy = b.position.y - y;
        const d = Math.hypot(dx, dy);
        if (d > radius || d < 1) continue;
        const fall = 1 - d / radius;
        Matter.Body.applyForce(b, b.position, { x: (dx / d) * power * fall * b.mass, y: (dy / d) * power * fall * b.mass - 0.05 * b.mass });
        damage(b, m, 82 * fall);
      }
    };

    const loadLevel = (idx: number): void => {
      level = idx % LEVELS.length;
      const def = LEVELS[level];
      if (engine) {
        Matter.World.clear(engine.world, false);
        Matter.Engine.clear(engine);
      }
      meta.clear();
      engine = Matter.Engine.create({ gravity: { x: 0, y: 1 } });
      const ground = Matter.Bodies.rectangle(WORLD_W / 2, GROUND_Y + 40, WORLD_W + 600, 80, { isStatic: true, friction: 0.85 });
      meta.set(ground.id, { kind: 'ground', hp: 1e9, maxHp: 1e9 });
      Matter.Composite.add(engine.world, ground);
      for (const blk of def.blocks) {
        const body = Matter.Bodies.rectangle(blk.x, blk.y, blk.w, blk.h, { density: MAT_DENSITY[blk.mat], friction: 0.65, restitution: 0.12 });
        meta.set(body.id, { kind: 'block', hp: MAT_HP[blk.mat], maxHp: MAT_HP[blk.mat], mat: blk.mat, w: blk.w, h: blk.h });
        Matter.Composite.add(engine.world, body);
      }
      for (const f of def.foes) {
        const hp = f.boss ? 28 : 13;
        const body = Matter.Bodies.circle(f.x, f.y, f.r, { density: 0.002, friction: 0.5, restitution: 0.25 });
        meta.set(body.id, { kind: 'foe', hp, maxHp: hp, r: f.r, boss: f.boss });
        Matter.Composite.add(engine.world, body);
      }
      Matter.Events.on(engine, 'collisionStart', (ev) => {
        if (settleGrace > 0) return;
        for (const pair of ev.pairs) {
          const { bodyA, bodyB } = pair;
          const mA = meta.get(bodyA.id);
          const mB = meta.get(bodyB.id);
          if (!mA || !mB) continue;
          const rel = Math.hypot(bodyA.velocity.x - bodyB.velocity.x, bodyA.velocity.y - bodyB.velocity.y);
          if (rel < 1.8) continue;
          const boost = mA.kind === 'shot' || mB.kind === 'shot' ? 3.5 : 1.7;
          const dmg = (rel - 1.5) * boost;
          if (dmg > 0.8) {
            damage(bodyA, mA, dmg);
            damage(bodyB, mB, dmg);
            if (rel > 4) audio.play('woodHit');
          }
          // blast shots detonate on a hard hit
          for (const [b, m] of [
            [bodyA, mA],
            [bodyB, mB],
          ] as const) {
            if (m.kind === 'shot' && m.shot === 'blast' && !m.used && rel > 5) {
              m.used = true;
              explode(b.position.x, b.position.y, 195, 0.28);
            }
          }
        }
      });
      queue = [...def.shots];
      active = null;
      state = 'aim';
      pulling = false;
      pull = { x: SLING_X, y: SLING_Y };
      settleGrace = 0.8;
      score = 0;
      bits = [];
      pops = [];
      doneT = 0;
      previewT = 2.2; // show the fort first, then swing back to the sling
      camX = maxCam();
      camTarget = maxCam();
      callbacks.onScore(0);
    };

    const foesLeft = (): number => {
      let n = 0;
      if (!engine) return 0;
      for (const b of Matter.Composite.allBodies(engine.world)) if (meta.get(b.id)?.kind === 'foe') n++;
      return n;
    };

    const finish = (won: boolean): void => {
      state = 'done';
      if (won) {
        const bonus = queue.length * 10000;
        score += bonus;
        const def = LEVELS[level];
        const stars = score >= 30000 ? 3 : score >= 18000 ? 2 : 1;
        audio.play('victory');
        haptics.success();
        window.setTimeout(() => {
          shop.maxStat(ID, 'level', level + 1);
          if (stars === 3) shop.addStat(ID, 'stars3');
          callbacks.onGameOver({
            score,
            won: true,
            coins: 15 + stars * 10,
            label: `${def.name} cleared`,
            medal: '★'.repeat(stars),
            nextLevel: () => loadLevel(level + 1),
          });
        }, 900);
      } else {
        audio.play('gameover');
        window.setTimeout(() => callbacks.onGameOver({ score, label: `${LEVELS[level].name} failed`, coins: Math.floor(score / 4000) }), 600);
      }
    };

    const step = (dt: number): void => {
      t += dt;
      for (const b of bits) {
        b.vy += 700 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.vr * dt;
        b.life -= dt;
      }
      bits = bits.filter((b) => b.life > 0);
      for (const p of pops) {
        p.life -= dt;
        p.y -= 30 * dt;
      }
      pops = pops.filter((p) => p.life > 0);
      if (!engine) return;
      settleGrace = Math.max(0, settleGrace - dt);
      Matter.Engine.update(engine, 1000 / 60);
      for (const b of Matter.Composite.allBodies(engine.world)) {
        const m = meta.get(b.id);
        if (!m) continue;
        if (m.blink) m.blink = Math.max(0, m.blink - dt);
        if (m.kind !== 'ground' && (b.position.y > GROUND_Y + 200 || b.position.x < -300 || b.position.x > WORLD_W + 300)) {
          if (m.kind === 'shot') Matter.Composite.remove(engine.world, b);
          else damage(b, m, 999);
        }
      }

      if (previewT > 0) {
        previewT -= dt;
        if (previewT <= 0) camTarget = 0;
      }

      if (state === 'fly' && active) {
        postShot += dt;
        camTarget = Math.max(0, Math.min(maxCam(), active.position.x - stage.w * 0.35));
        const sp = Math.hypot(active.velocity.x, active.velocity.y);
        const out = active.position.x > WORLD_W + 200 || active.position.x < -200 || active.position.y > GROUND_Y + 150;
        if ((postShot > 1.2 && sp < 0.5) || out || postShot > 6) {
          state = 'settle';
          postShot = 0;
        }
      } else if (state === 'settle') {
        postShot += dt;
        if (postShot > 1.0) {
          if (foesLeft() === 0) finish(true);
          else if (queue.length === 0) finish(false);
          else {
            state = 'aim';
            camTarget = 0;
            if (active && engine) {
              Matter.Composite.remove(engine.world, active);
              active = null;
            }
          }
        }
      } else if (state === 'aim' && foesLeft() === 0 && doneT === 0) {
        doneT = 1;
        finish(true);
      }
      if (!panning) camX += (camTarget - camX) * Math.min(1, dt * 4);
      callbacks.onScore(score);
    };

    // ---------- drawing ----------
    const card = (draw: () => void, fill: string, edge: string, shadow = true): void => {
      if (shadow) {
        ctx.save();
        ctx.translate(5, 5);
        draw();
        ctx.fillStyle = SHADOW;
        ctx.fill();
        ctx.restore();
      }
      draw();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = edge;
      ctx.stroke();
    };

    const drawFoe = (x: number, y: number, r: number, ang: number, m: Meta): void => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      const hurt = m.hp < m.maxHp * 0.55;
      // horn-ears
      card(() => {
        ctx.beginPath();
        ctx.moveTo(-r * 0.7, -r * 0.5);
        ctx.lineTo(-r * 1.05, -r * 1.25);
        ctx.lineTo(-r * 0.25, -r * 0.85);
        ctx.moveTo(r * 0.7, -r * 0.5);
        ctx.lineTo(r * 1.05, -r * 1.25);
        ctx.lineTo(r * 0.25, -r * 0.85);
      }, '#6a3ea8', '#3a1e68', false);
      card(() => {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
      }, m.blink ? '#ffffff' : '#9a6ad8', '#4a2a80');
      // belly patch
      ctx.fillStyle = '#c8a8f0';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.35, r * 0.55, r * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // eyes (one big cyclops eye for the boss)
      const blinkNow = Math.floor(t * 1.3 + x) % 5 === 0 && (t * 1.3 + x) % 1 < 0.15;
      const eyes = m.boss ? [0] : [-r * 0.35, r * 0.35];
      for (const ex of eyes) {
        ctx.fillStyle = '#fffbe8';
        ctx.beginPath();
        ctx.ellipse(ex, -r * 0.15, m.boss ? r * 0.35 : r * 0.22, blinkNow || hurt ? 2 : m.boss ? r * 0.3 : r * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1a1020';
        ctx.fillRect(ex - 2, -r * 0.2, 4, 4);
      }
      ctx.strokeStyle = '#2a1640';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.3, r * 0.5);
      ctx.lineTo(-r * 0.1, r * 0.38);
      ctx.lineTo(r * 0.1, r * 0.5);
      ctx.lineTo(r * 0.3, r * 0.38);
      ctx.stroke();
      if (m.boss) {
        ctx.fillStyle = '#f0c040';
        ctx.beginPath();
        ctx.moveTo(-r * 0.5, -r * 0.8);
        ctx.lineTo(-r * 0.3, -r * 1.25);
        ctx.lineTo(0, -r * 0.9);
        ctx.lineTo(r * 0.3, -r * 1.25);
        ctx.lineTo(r * 0.5, -r * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#a07010';
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawShot = (x: number, y: number, ang: number, kind: ShotKind, r: number): void => {
      const c = SHOT_COL[kind];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      if (kind === 'dart') {
        card(() => {
          ctx.beginPath();
          ctx.moveTo(r * 1.3, 0);
          ctx.lineTo(-r, -r * 0.95);
          ctx.lineTo(-r * 0.6, 0);
          ctx.lineTo(-r, r * 0.95);
          ctx.closePath();
        }, c.fill, c.edge);
      } else {
        card(() => {
          ctx.beginPath();
          const n = kind === 'boulder' ? 9 : 24;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2;
            const rr = kind === 'boulder' ? r * (0.9 + (i % 2) * 0.12) : r;
            ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
          }
          ctx.closePath();
        }, c.fill, c.edge);
        if (kind === 'blast') {
          ctx.strokeStyle = '#c8a060';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.quadraticCurveTo(6, -r - 8, 2, -r - 12);
          ctx.stroke();
          ctx.fillStyle = Math.floor(t * 16) % 2 ? '#f8d040' : '#ffffff';
          ctx.fillRect(-1, -r - 15, 5, 5);
        }
      }
      // determined face
      ctx.fillStyle = '#fffbe8';
      ctx.fillRect(r * 0.05, -r * 0.35, r * 0.32, r * 0.32);
      ctx.fillRect(r * 0.45, -r * 0.35, r * 0.28, r * 0.32);
      ctx.fillStyle = '#16161e';
      ctx.fillRect(r * 0.2, -r * 0.25, 3, 3);
      ctx.fillRect(r * 0.58, -r * 0.25, 3, 3);
      ctx.strokeStyle = '#16161e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(r * 0.75, -r * 0.4);
      ctx.stroke();
      ctx.restore();
    };

    const drawBlock = (b: Matter.Body, m: Meta): void => {
      const w = m.w!;
      const h = m.h!;
      const c = MAT_COL[m.mat!];
      ctx.save();
      ctx.translate(b.position.x, b.position.y);
      ctx.rotate(b.angle);
      card(() => {
        ctx.beginPath();
        ctx.rect(-w / 2, -h / 2, w, h);
      }, m.blink ? '#ffffff' : c.fill, c.edge);
      ctx.strokeStyle = c.mark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (m.mat === 'wood') {
        const long = w > h;
        for (let i = 1; i < 3; i++) {
          if (long) {
            ctx.moveTo(-w / 2 + 4, -h / 2 + (h * i) / 3);
            ctx.lineTo(w / 2 - 4, -h / 2 + (h * i) / 3);
          } else {
            ctx.moveTo(-w / 2 + (w * i) / 3, -h / 2 + 4);
            ctx.lineTo(-w / 2 + (w * i) / 3, h / 2 - 4);
          }
        }
      } else if (m.mat === 'ice') {
        ctx.moveTo(-w / 2 + 3, -h / 2 + 8);
        ctx.lineTo(-w / 2 + 8, -h / 2 + 3);
      } else if (m.mat === 'powder') {
        ctx.stroke();
        ctx.fillStyle = c.mark;
        ctx.fillRect(-w / 2 + 6, -6, w - 12, 12);
        drawText(ctx, 'BOOM', 0, -3, { color: '#8a1e18', align: 'center' });
        ctx.beginPath();
      }
      ctx.stroke();
      // cracks when damaged
      if (m.hp < m.maxHp * 0.6) {
        ctx.strokeStyle = '#2a2018';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-w * 0.3, -h / 2);
        ctx.lineTo(-w * 0.05, -h * 0.1);
        ctx.lineTo(-w * 0.2, h * 0.15);
        ctx.lineTo(w * 0.1, h / 2);
        ctx.stroke();
      }
      ctx.restore();
    };

    const drawWorldBackdrop = (): void => {
      // parallax-free paper scenery anchored in world space
      ctx.fillStyle = SC.sky;
      ctx.fillRect(-50, vTop() - 200, WORLD_W + 100, GROUND_Y + 200);
      // paper sun
      card(() => {
        ctx.beginPath();
        ctx.arc(1100, 210, 46, 0, Math.PI * 2);
      }, SC.sun[0], SC.sun[1]);
      // clouds
      for (const [cx, cy, s] of [
        [140, 190, 1],
        [520, 160, 1.3],
        [880, 230, 0.9],
      ] as const) {
        card(() => {
          ctx.beginPath();
          ctx.arc(cx, cy, 24 * s, Math.PI, 0);
          ctx.arc(cx + 34 * s, cy - 6 * s, 30 * s, Math.PI, 0);
          ctx.arc(cx + 70 * s, cy, 22 * s, Math.PI, 0);
          ctx.closePath();
        }, SC.cloud[0], SC.cloud[1]);
      }
      // layered hills
      card(() => {
        ctx.beginPath();
        ctx.moveTo(-50, GROUND_Y);
        for (let x = -50; x <= WORLD_W + 50; x += 40) ctx.lineTo(x, GROUND_Y - 120 - Math.sin(x * 0.006) * 50);
        ctx.lineTo(WORLD_W + 50, GROUND_Y);
        ctx.closePath();
      }, SC.hillA[0], SC.hillA[1]);
      card(() => {
        ctx.beginPath();
        ctx.moveTo(-50, GROUND_Y);
        for (let x = -50; x <= WORLD_W + 50; x += 30) ctx.lineTo(x, GROUND_Y - 50 - Math.sin(x * 0.011 + 2) * 30);
        ctx.lineTo(WORLD_W + 50, GROUND_Y);
        ctx.closePath();
      }, SC.hillB[0], SC.hillB[1]);
      // ground
      ctx.fillStyle = SC.ground;
      ctx.fillRect(-50, GROUND_Y, WORLD_W + 100, 900);
      ctx.fillStyle = SC.groundDark;
      for (let x = -40; x < WORLD_W + 50; x += 46) ctx.fillRect(x, GROUND_Y + 24 + (x % 3) * 8, 18, 6);
      ctx.fillStyle = SC.grass;
      ctx.beginPath();
      ctx.moveTo(-50, GROUND_Y + 8);
      for (let x = -50; x <= WORLD_W + 50; x += 12) ctx.lineTo(x, x % 24 === 0 ? GROUND_Y - 6 : GROUND_Y + 2);
      ctx.lineTo(WORLD_W + 50, GROUND_Y + 8);
      ctx.closePath();
      ctx.fill();
    };

    const drawSlingBack = (): void => {
      card(() => {
        ctx.beginPath();
        ctx.moveTo(SLING_X - 6, GROUND_Y);
        ctx.lineTo(SLING_X - 6, SLING_Y + 30);
        ctx.lineTo(SLING_X - 28, SLING_Y - 14);
        ctx.lineTo(SLING_X - 16, SLING_Y - 18);
        ctx.lineTo(SLING_X, SLING_Y + 12);
        ctx.lineTo(SLING_X + 16, SLING_Y - 18);
        ctx.lineTo(SLING_X + 28, SLING_Y - 14);
        ctx.lineTo(SLING_X + 6, SLING_Y + 30);
        ctx.lineTo(SLING_X + 6, GROUND_Y);
        ctx.closePath();
      }, '#8a5a30', '#4a2e14');
    };

    const render = (dt: number): void => {
      const W = stage.w;
      const H = stage.h;
      const sh = shake.update(dt);
      ctx.fillStyle = SC.sky;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.translate(-Math.round(camX) + sh.x, -vTop() + sh.y);
      drawWorldBackdrop();
      drawSlingBack();

      // aiming band + loaded shot
      const loaded = state === 'aim' && queue.length > 0 ? queue[0] : null;
      if (loaded) {
        const px = pulling ? pull.x : SLING_X;
        const py = pulling ? pull.y : SLING_Y - 8;
        ctx.strokeStyle = '#3a2010';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(SLING_X - 22, SLING_Y - 14);
        ctx.lineTo(px, py);
        ctx.lineTo(SLING_X + 22, SLING_Y - 14);
        ctx.stroke();
        if (pulling) {
          // dotted trajectory preview (paper confetti dots)
          let vx = (SLING_X - pull.x) * 0.255;
          let vy = (SLING_Y - pull.y) * 0.255;
          let x = pull.x;
          let y = pull.y;
          ctx.fillStyle = '#fffbe8';
          for (let i = 0; i < 40; i++) {
            x += vx;
            vy += 0.2778;
            y += vy;
            vx *= 0.996;
            vy *= 0.996;
            if (i % 3 === 0) ctx.fillRect(x - 2, y - 2, 4, 4);
            if (y > GROUND_Y) break;
          }
        }
        drawShot(px, py, 0, loaded, loaded === 'blast' ? 20 : 17);
      }
      // waiting queue on the ground
      queue.slice(loaded ? 1 : 0).forEach((k, i) => drawShot(SLING_X - 50 - i * 34, GROUND_Y - 15, 0, k, 13));

      if (engine) {
        for (const b of Matter.Composite.allBodies(engine.world)) {
          const m = meta.get(b.id);
          if (!m) continue;
          if (m.kind === 'block') drawBlock(b, m);
          else if (m.kind === 'foe') drawFoe(b.position.x, b.position.y, m.r!, b.angle, m);
          else if (m.kind === 'shot') drawShot(b.position.x, b.position.y, b.angle, m.shot!, m.r!);
        }
      }
      // front fork arm over the band
      ctx.strokeStyle = '#3a2010';
      ctx.lineWidth = 5;
      if (loaded && pulling) {
        ctx.beginPath();
        ctx.moveTo(SLING_X + 22, SLING_Y - 14);
        ctx.lineTo(pull.x, pull.y);
        ctx.stroke();
      }

      for (const b of bits) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        ctx.fillStyle = b.col;
        ctx.fillRect(-b.s / 2, -b.s / 2, b.s, b.s * 0.6);
        ctx.restore();
      }
      for (const p of pops) drawText(ctx, p.text, p.x, p.y, { color: '#ffffff', scale: 3, align: 'center', shadow: '#4a2a80' });
      ctx.restore();

      // HUD — torn paper labels
      const label = (x: number, y: number, w: number, txt: string, align: 'left' | 'right' | 'center'): void => {
        ctx.fillStyle = SHADOW;
        ctx.fillRect(x + 4, y + 4, w, 34);
        ctx.fillStyle = '#fbf6e8';
        ctx.fillRect(x, y, w, 34);
        drawText(ctx, txt, align === 'center' ? x + w / 2 : align === 'left' ? x + 10 : x + w - 10, y + 10, { color: '#3a2a1e', scale: 2, align });
      };
      label(W / 2 - 90, 10, 180, `${score}`, 'center');
      const lvlTxt = `${level + 1}/5 ${LEVELS[level].name}`.toUpperCase();
      label(70, 10, textWidth(lvlTxt, 2) + 20, lvlTxt, 'left');
      if (previewT > 0) {
        drawText(ctx, 'DRAG THE STONE BACK & RELEASE', W / 2, H - 50, { color: '#3a2a1e', scale: 2, align: 'center', shadow: '#fbf6e8' });
        drawText(ctx, 'TAP MID-AIR FOR SPECIAL POWER', W / 2, H - 28, { color: '#3a2a1e', scale: 2, align: 'center', shadow: '#fbf6e8' });
      }
    };

    // ---------- input ----------
    const unbindP = bindPointer(stage, {
      down: (x, y) => {
        audio.unlock();
        if (loop.isPaused()) return;
        const wx = x + camX;
        const wy = y + vTop();
        if (state === 'aim' && queue.length > 0 && Math.hypot(wx - SLING_X, wy - SLING_Y) < 90) {
          pulling = true;
          previewT = 0;
          camTarget = 0;
          pull = { x: SLING_X, y: SLING_Y };
          audio.play('slingshotPull');
          return;
        }
        if (state === 'fly' && active) {
          const m = meta.get(active.id);
          if (m && !m.used) {
            m.used = true;
            if (m.shot === 'dart') {
              Matter.Body.setVelocity(active, { x: active.velocity.x * 2.1 + 7, y: active.velocity.y * 0.7 });
              addBits(active.position.x, active.position.y, 10, '#f0c040', 4);
              audio.play('boost');
              haptics.medium();
            } else if (m.shot === 'blast') {
              explode(active.position.x, active.position.y, 195, 0.28);
            }
          }
          return;
        }
        panning = true;
        panLast = x;
      },
      move: (x, y) => {
        if (pulling) {
          let dx = x + camX - SLING_X;
          let dy = y + vTop() - SLING_Y;
          const d = Math.hypot(dx, dy);
          if (d > MAX_PULL) {
            dx = (dx / d) * MAX_PULL;
            dy = (dy / d) * MAX_PULL;
          }
          pull = { x: SLING_X + dx, y: Math.min(GROUND_Y - 18, SLING_Y + dy) };
        } else if (panning) {
          camX = Math.max(0, Math.min(maxCam(), camX - (x - panLast)));
          camTarget = camX;
          panLast = x;
        }
      },
      up: () => {
        panning = false;
        if (!pulling || !engine || state !== 'aim') return;
        pulling = false;
        const dx = SLING_X - pull.x;
        const dy = SLING_Y - pull.y;
        if (Math.hypot(dx, dy) < 18) {
          pull = { x: SLING_X, y: SLING_Y };
          return;
        }
        const kind = queue.shift()!;
        const r = kind === 'blast' ? 20 : 17;
        const body = Matter.Bodies.circle(pull.x, pull.y, r, { density: kind === 'blast' ? 0.0046 : 0.0034, restitution: 0.42, friction: 0.55, frictionAir: 0.004 });
        meta.set(body.id, { kind: 'shot', hp: 1e9, maxHp: 1e9, shot: kind, r, used: kind === 'boulder' });
        Matter.Composite.add(engine.world, body);
        Matter.Body.setVelocity(body, { x: dx * 0.255, y: dy * 0.255 });
        active = body;
        state = 'fly';
        postShot = 0;
        audio.play('launch');
        haptics.medium();
      },
    });
    const unbindK = bindKeys(() => {});

    const loop = createFixedStepLoop(1 / 60, step, render);
    loadLevel(0);
    return {
      start: () => {
        loadLevel(level);
        loop.start();
      },
      pause: () => loop.pause(),
      resume: () => loop.resume(),
      restart: () => {
        loadLevel(level);
        loop.resume();
      },
      destroy: () => {
        loop.stop();
        unbindP();
        unbindK();
        if (engine) {
          Matter.World.clear(engine.world, false);
          Matter.Engine.clear(engine);
        }
        stage.destroy();
      },
      applyCosmetics,
    };
  },
};
