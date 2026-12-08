// SCRIBBLE SEAS — turn-based raft artillery drawn in the margins of a school notebook.
// Look: ruled paper, red margin, graphite strokes that "boil" (redrawn with jitter), marker-blue water, hatched fills.
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { haptics } from '../engine/haptics';
import { bindPointer, clamp, createStage, drawText, rand, seeded, Shake } from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const H = 180;
const G = 220;
let PAPER = '#f6f1e1';
let RULE = '#b8cde6';
let MARGIN = '#e48a8a';
let INK = '#2b2b33';
let BLUE = '#2f6fd0';
let FLAG = '#f2c230';
let BALLC = '#c8e83a';
const RED = '#d83a3a';
const YELLOW = '#f2c230';
const GREEN = '#3c9a48';

type Role = 'kid' | 'pirate' | 'viking' | 'captain';
type Weapon = 'tennis' | 'grenade' | 'rocket';

interface Figure {
  role: Role;
  side: 0 | 1;
  name: string;
  x: number; // offset on raft
  hp: number;
  max: number;
  dunk: number; // >0 = falling into the water
  dead: boolean;
  flash: number;
}

interface Shot {
  w: Weapon;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounces: number;
  fuse: number;
  side: 0 | 1;
  trail: { x: number; y: number }[];
}

interface Boom {
  x: number;
  y: number;
  r: number;
  t: number;
}

interface StageSpec {
  name: string;
  enemies: { role: Role; hp: number }[];
  wind: number;
}

const STAGES: StageSpec[] = [
  { name: 'Coconut Lagoon', enemies: [{ role: 'pirate', hp: 70 }, { role: 'pirate', hp: 70 }], wind: 0 },
  { name: 'Pirate Cove', enemies: [{ role: 'pirate', hp: 80 }, { role: 'viking', hp: 95 }, { role: 'pirate', hp: 80 }], wind: 15 },
  { name: 'Shark Bay', enemies: [{ role: 'viking', hp: 100 }, { role: 'captain', hp: 130 }], wind: 25 },
  { name: 'Viking Harbor', enemies: [{ role: 'viking', hp: 105 }, { role: 'viking', hp: 105 }, { role: 'captain', hp: 145 }], wind: 30 },
  { name: "Captain's Fortress", enemies: [{ role: 'pirate', hp: 90 }, { role: 'viking', hp: 115 }, { role: 'captain', hp: 145 }], wind: 40 },
];

const WEAPONS: Record<Weapon, { label: string; dmg: number; splash: number; grav: number; ammo: number }> = {
  tennis: { label: 'BALL', dmg: 20, splash: 0, grav: 1, ammo: Infinity },
  grenade: { label: 'BOMB', dmg: 45, splash: 26, grav: 1, ammo: 3 },
  rocket: { label: 'ROCKET', dmg: 60, splash: 16, grav: 0.35, ammo: 2 },
};

// ---------- shop ----------
const ID = 'raft-wars';
interface Paper {
  id: string;
  name: string;
  paper: string;
  rule: string;
  margin: string;
  ink: string;
  blue: string;
}
const PAPERS: Paper[] = [
  { id: 'notebook', name: 'Notebook', paper: '#f6f1e1', rule: '#b8cde6', margin: '#e48a8a', ink: '#2b2b33', blue: '#2f6fd0' },
  { id: 'graph', name: 'Graph Paper', paper: '#f8f8f4', rule: '#bfe0c8', margin: '#8ac89a', ink: '#24303a', blue: '#2a8ac0' },
  { id: 'legal', name: 'Legal Pad', paper: '#fbf08a', rule: '#a8c0d8', margin: '#e05a5a', ink: '#2b2b33', blue: '#2f5ad0' },
  { id: 'blueprint', name: 'Blueprint', paper: '#1f4f8f', rule: '#3a6aa8', margin: '#8ab8ff', ink: '#ffffff', blue: '#bfe0ff' },
  { id: 'chalk', name: 'Chalkboard', paper: '#2a3a32', rule: '#3a4a42', margin: '#7a6a4a', ink: '#f0f0e8', blue: '#8ac8ff' },
];
const FLAGS: [string, string, string][] = [
  ['yellow', 'Sunny Flag', '#f2c230'],
  ['pink', 'Bubblegum Flag', '#ff7ab8'],
  ['green', 'Lime Flag', '#6ad04a'],
  ['purple', 'Grape Flag', '#9a5ad8'],
];
const BALLS: [string, string, string][] = [
  ['tennis', 'Tennis Ball', '#c8e83a'],
  ['orange', 'Orange', '#ff9a2a'],
  ['melon', 'Watermelon', '#ff5a7a'],
  ['snow', 'Snowball', '#ffffff'],
];
const paperDraw = (pp: Paper) => (g: CanvasRenderingContext2D, w: number, h: number): void => {
  g.fillStyle = pp.paper;
  g.fillRect(0, 0, w, h);
  g.fillStyle = pp.rule;
  for (let y = 8; y < h; y += 9) g.fillRect(0, y, w, 1);
  g.fillStyle = pp.margin;
  g.fillRect(w * 0.18, 0, 1.5, h);
  g.strokeStyle = pp.ink;
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(w * 0.3, h * 0.7);
  g.lineTo(w * 0.7, h * 0.7);
  g.lineTo(w * 0.62, h * 0.8);
  g.lineTo(w * 0.38, h * 0.8);
  g.closePath();
  g.stroke();
  g.strokeStyle = pp.blue;
  g.beginPath();
  for (let x = 0; x < w; x += 8) g.arc(x + 4, h * 0.88, 4, Math.PI, 0);
  g.stroke();
};
export const raftWarsShop: ShopSpec = {
  currency: 'doubloons',
  categories: [
    { id: 'paper', label: 'Paper' },
    { id: 'flag', label: 'Flags' },
    { id: 'ball', label: 'Balls' },
  ],
  items: [
    ...PAPERS.map((pp, i): ShopItem => ({
      id: `paper_${pp.id}`,
      cat: 'paper',
      name: pp.name,
      price: [0, 120, 140, 220, 0][i],
      challenge: i === 4 ? { text: 'Clear Captain\'s Fortress', stat: 'stage', target: 5 } : undefined,
      draw: paperDraw(pp),
    })),
    ...FLAGS.map(([id, name, col], i): ShopItem => ({ id: `flag_${id}`, cat: 'flag', name, price: [0, 80, 80, 120][i], colors: [col, '#2b2b33'] })),
    ...BALLS.map(([id, name, col], i): ShopItem => ({
      id: `ball_${id}`,
      cat: 'ball',
      name,
      price: [0, 90, 130, 0][i],
      challenge: i === 3 ? { text: 'Win 10 battles', stat: 'wins', target: 10 } : undefined,
      colors: [col, '#2b2b33'],
    })),
  ],
  defaults: ['paper_notebook', 'flag_yellow', 'ball_tennis'],
  roulette: { price: 90 },
};

export const raftWarsGame: GameModule = {
  shop: raftWarsShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const applyCosmetics = (): void => {
      const pp = PAPERS.find((p) => `paper_${p.id}` === equippedItem(ID, raftWarsShop, 'paper').id) ?? PAPERS[0];
      PAPER = pp.paper;
      RULE = pp.rule;
      MARGIN = pp.margin;
      INK = pp.ink;
      BLUE = pp.blue;
      FLAG = FLAGS.find((f) => `flag_${f[0]}` === equippedItem(ID, raftWarsShop, 'flag').id)?.[2] ?? FLAGS[0][2];
      BALLC = BALLS.find((f) => `ball_${f[0]}` === equippedItem(ID, raftWarsShop, 'ball').id)?.[2] ?? BALLS[0][2];
    };
    applyCosmetics();
    const stage = createStage(container, { width: 320, height: H, pixel: false, flex: 'width', flexMin: 280, flexMax: 400, border: PAPER });
    const ctx = stage.ctx;
    const shake = new Shake(() => storage.getSettings().reduceMotion);

    let stageIdx = 0;
    let figs: Figure[] = [];
    let shots: Shot[] = [];
    let booms: Boom[] = [];
    let splashes: { x: number; t: number }[] = [];
    let popups: { x: number; y: number; text: string; t: number; col: string }[] = [];
    let turn: 0 | 1 = 0;
    let phase: 'aim' | 'flight' | 'settle' | 'enemyAim' | 'done' = 'aim';
    let phaseT = 0;
    let active = 0; // index into figs of the shooter
    let weapon: Weapon = 'tennis';
    let ammo: Record<Weapon, number> = { tennis: Infinity, grenade: 3, rocket: 2 };
    let drag: { x0: number; y0: number; x: number; y: number } | null = null;
    let wind = 0;
    let score = 0;
    let t = 0;
    let boil = 0;
    let banner = '';
    let bannerT = 0;
    let enemyCursor = 0;

    const waterY = (): number => H - 34;
    const W = (): number => stage.w;
    const raftSpan = (side: 0 | 1): [number, number] => {
      const n = figs.filter((f) => f.side === side).length;
      const width = Math.max(64, n * 28 + 20);
      return side === 0 ? [18, 18 + width] : [W() - 18 - width, W() - 18];
    };
    const bob = (side: number): number => Math.sin(t * 1.6 + side * 2) * 1.5;
    const figPos = (f: Figure): { x: number; y: number } => {
      const [a] = raftSpan(f.side);
      const y = waterY() - 6 + bob(f.side);
      if (f.dunk > 0) return { x: a + f.x, y: y + (1 - f.dunk) * 26 };
      return { x: a + f.x, y };
    };

    // ---- hand-drawn primitives (seeded jitter, re-seeded ~8 times a second so strokes "boil") ----
    let rng = seeded(1);
    const j = (amt = 0.7): number => (rng() - 0.5) * 2 * amt;
    const line = (x0: number, y0: number, x1: number, y1: number, col = INK, w = 1.2): void => {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0 + j(), y0 + j());
      const mx = (x0 + x1) / 2 + j(1);
      const my = (y0 + y1) / 2 + j(1);
      ctx.quadraticCurveTo(mx, my, x1 + j(), y1 + j());
      ctx.stroke();
    };
    const circle = (x: number, y: number, r: number, col = INK, w = 1.2, fill?: string): void => {
      ctx.beginPath();
      const start = rng() * Math.PI * 2;
      for (let i = 0; i <= 14; i++) {
        const a = start + (i / 13) * Math.PI * 2;
        const rr = r + j(0.5);
        const px = x + Math.cos(a) * rr;
        const py = y + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.stroke();
    };
    const box = (x: number, y: number, w: number, h: number, col = INK, lw = 1.2): void => {
      line(x, y, x + w, y, col, lw);
      line(x + w, y, x + w, y + h, col, lw);
      line(x + w, y + h, x, y + h, col, lw);
      line(x, y + h, x, y, col, lw);
    };
    const hatch = (x: number, y: number, w: number, h: number, col: string, gap = 2.5): void => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      for (let k = -h; k < w; k += gap) line(x + k, y + h, x + k + h, y, col, 1);
      ctx.restore();
    };

    const loadStage = (idx: number, fresh: boolean): void => {
      stageIdx = idx % STAGES.length;
      const loopN = Math.floor(idx / STAGES.length);
      const spec = STAGES[stageIdx];
      figs = [
        { role: 'kid', side: 0, name: 'PIP', x: 20, hp: 100, max: 100, dunk: 0, dead: false, flash: 0 },
        { role: 'kid', side: 0, name: 'BOOTS', x: 46, hp: 100, max: 100, dunk: 0, dead: false, flash: 0 },
      ];
      spec.enemies.forEach((e, i) => {
        const hp = Math.round(e.hp * 1.3 * (1 + loopN * 0.25));
        figs.push({ role: e.role, side: 1, name: e.role.toUpperCase(), x: 18 + i * 28, hp, max: hp, dunk: 0, dead: false, flash: 0 });
      });
      shots = [];
      booms = [];
      splashes = [];
      popups = [];
      ammo = { tennis: Infinity, grenade: 3, rocket: 2 };
      weapon = 'tennis';
      if (fresh) score = 0;
      turn = 0;
      active = 0;
      enemyCursor = 0;
      wind = 0;
      phase = 'aim';
      newWind();
      banner = `${stageIdx + 1}. ${spec.name.toUpperCase()}`;
      bannerT = 2.2;
      callbacks.onScore(score);
    };

    const newWind = (): void => {
      const max = STAGES[stageIdx].wind + Math.floor(stageIdx / STAGES.length) * 10;
      wind = max ? Math.round(rand(-max, max)) : 0;
    };

    const living = (side: 0 | 1): Figure[] => figs.filter((f) => f.side === side && !f.dead && f.dunk <= 0);

    const launch = (side: 0 | 1, w: Weapon, vx: number, vy: number, from: Figure): void => {
      const p = figPos(from);
      shots.push({ w, x: p.x + (side === 0 ? 6 : -6), y: p.y - 16, vx, vy, bounces: 0, fuse: w === 'grenade' ? 2.2 : 99, side, trail: [] });
      audio.play(w === 'rocket' ? 'launch' : w === 'grenade' ? 'slingshotPull' : 'kick');
      phase = 'flight';
    };

    const damage = (f: Figure, amt: number, push: number): void => {
      if (f.dead || f.dunk > 0) return;
      f.hp = Math.max(0, f.hp - amt);
      f.flash = 0.4;
      f.x += push;
      const p = figPos(f);
      popups.push({ x: p.x, y: p.y - 30, text: `-${amt}`, t: 1, col: RED });
      if (f.side === 1) {
        score += amt * 5;
        callbacks.onScore(score);
      }
      const [a, b] = raftSpan(f.side);
      if (f.hp <= 0 || f.x < 2 || f.x > b - a - 2) {
        f.dunk = 1;
        audio.play('splash');
        if (f.side === 1) {
          score += 150;
          callbacks.onScore(score);
        }
      } else audio.play('woodHit');
      haptics.medium();
    };

    const explode = (x: number, y: number, w: Weapon, side: 0 | 1, direct: Figure | null): void => {
      const spec = WEAPONS[w];
      if (direct) damage(direct, spec.dmg, side === 0 ? 6 : -6);
      if (spec.splash > 0) {
        booms.push({ x, y, r: spec.splash, t: 0.5 });
        shake.add(w === 'rocket' ? 6 : 4);
        audio.play('bomb');
        haptics.heavy();
        for (const f of figs) {
          if (f === direct || f.dead || f.dunk > 0) continue;
          const p = figPos(f);
          const d = Math.hypot(p.x - x, p.y - 12 - y);
          if (d < spec.splash + 8) damage(f, Math.round(spec.dmg * 0.6 * (1 - d / (spec.splash + 8)) + 6), Math.sign(p.x - x || 1) * 8);
        }
      }
    };

    // enemy AI: search a launch speed for a fixed angle, then add stage-scaled error
    const enemyFire = (): void => {
      const shooters = living(1);
      const targets = living(0);
      if (!shooters.length || !targets.length) return;
      const shooter = shooters[enemyCursor % shooters.length];
      enemyCursor++;
      active = figs.indexOf(shooter);
      // focus fire on the weakest kid most of the time
      const target = Math.random() < 0.7 ? targets.reduce((a, b) => (b.hp < a.hp ? b : a)) : targets[(Math.random() * targets.length) | 0];
      const s = figPos(shooter);
      const tp = figPos(target);
      const lvl = Math.min(stageIdx + Math.floor(stageIdx / STAGES.length), 6);
      const w: Weapon = lvl >= 1 && Math.random() < 0.3 ? 'grenade' : lvl >= 2 && Math.random() < 0.22 ? 'rocket' : 'tennis';
      const grav = G * WEAPONS[w].grav;
      const ang = rand(0.65, 0.95);
      let best = 160;
      let bestErr = 1e9;
      for (let v = 60; v <= 320; v += 2) {
        let x = s.x - 6;
        let y = s.y - 16;
        let vx = -Math.cos(ang) * v;
        let vy = -Math.sin(ang) * v;
        for (let k = 0; k < 400; k++) {
          vx += (wind * 0.6) / 60;
          vy += grav / 60;
          x += vx / 60;
          y += vy / 60;
          if (vy > 0 && y >= tp.y - 10) break;
        }
        const err = Math.abs(x - tp.x);
        if (err < bestErr) {
          bestErr = err;
          best = v;
        }
      }
      const miss = Math.max(0.012, 0.05 - lvl * 0.008) * (Math.random() * 2 - 1);
      const v = best * (1 + miss);
      launch(1, w, -Math.cos(ang) * v, -Math.sin(ang) * v, shooter);
    };

    const nextTurn = (): void => {
      if (!living(1).length) {
        phase = 'done';
        const bonus = living(0).reduce((s, f) => s + f.hp, 0) * 3 + 300;
        score += bonus;
        callbacks.onScore(score);
        audio.play('victory');
        haptics.success();
        banner = 'VICTORY!';
        bannerT = 9;
        window.setTimeout(() => {
          shop.maxStat(ID, 'stage', stageIdx + 1);
          shop.addStat(ID, 'wins');
          callbacks.onGameOver({
            score,
            won: true,
            coins: 25 + Math.floor(score / 100),
            label: `${STAGES[stageIdx].name} cleared!`,
            nextLevel: () => loadStage(stageIdx + 1, false),
          });
        }, 900);
        return;
      }
      if (!living(0).length) {
        phase = 'done';
        audio.play('gameover');
        haptics.error();
        banner = 'SUNK!';
        bannerT = 9;
        window.setTimeout(() => callbacks.onGameOver({ score, won: false, label: 'Treasure lost at sea!', coins: Math.floor(score / 150) }), 900);
        return;
      }
      newWind();
      if (turn === 0) {
        turn = 1;
        phase = 'enemyAim';
        phaseT = 0.9;
        banner = 'THEIR TURN';
        bannerT = 0.9;
      } else {
        turn = 0;
        phase = 'aim';
        const mine = living(0);
        const cur = figs[active];
        const idx = cur && cur.side === 0 ? mine.indexOf(cur) : -1;
        active = figs.indexOf(mine[(idx + 1) % mine.length] ?? mine[0]);
        banner = 'YOUR TURN';
        bannerT = 0.9;
        if (ammo[weapon] <= 0) weapon = 'tennis';
      }
    };

    const shooterFig = (): Figure | undefined => {
      const f = figs[active];
      if (f && f.side === 0 && !f.dead && f.dunk <= 0) return f;
      const l = living(0)[0];
      if (l) active = figs.indexOf(l);
      return l;
    };

    const aimVec = (): { vx: number; vy: number; power: number } | null => {
      if (!drag) return null;
      const dx = drag.x0 - drag.x;
      const dy = drag.y0 - drag.y;
      const len = Math.hypot(dx, dy);
      if (len < 6) return null;
      const power = clamp(len / 70, 0.15, 1);
      const sp = 70 + power * 240;
      return { vx: (dx / len) * sp, vy: (dy / len) * sp, power };
    };

    const step = (dt: number): void => {
      t += dt;
      shake.update(dt);
      if (bannerT > 0) bannerT -= dt;
      for (const f of figs) {
        f.flash = Math.max(0, f.flash - dt);
        if (f.dunk > 0) {
          f.dunk -= dt * 1.2;
          if (f.dunk <= 0) {
            f.dunk = 0;
            f.dead = true;
            splashes.push({ x: figPos(f).x, t: 0.8 });
          }
        }
      }
      booms = booms.filter((b) => (b.t -= dt) > 0);
      splashes = splashes.filter((s) => (s.t -= dt) > 0);
      popups = popups.filter((p) => {
        p.t -= dt;
        p.y -= 14 * dt;
        return p.t > 0;
      });

      if (phase === 'enemyAim') {
        phaseT -= dt;
        if (phaseT <= 0) enemyFire();
      }
      if (phase === 'settle') {
        phaseT -= dt;
        if (phaseT <= 0 && figs.every((f) => f.dunk <= 0)) nextTurn();
      }

      for (const s of shots) {
        const spec = WEAPONS[s.w];
        s.vy += G * spec.grav * dt;
        s.vx += wind * 0.6 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.fuse -= dt;
        if (Math.floor(t * 40) % 2 === 0) s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 18) s.trail.shift();
        let done = false;
        // hit figures
        for (const f of figs) {
          if (f.dead || f.dunk > 0 || f.side === s.side) continue;
          const p = figPos(f);
          if (Math.hypot(p.x - s.x, p.y - 13 - s.y) < 9) {
            explode(s.x, s.y, s.w, s.side, f);
            done = true;
            break;
          }
        }
        if (!done) {
          // rafts
          for (const side of [0, 1] as const) {
            const [a, b] = raftSpan(side);
            const ry = waterY() - 5 + bob(side);
            if (s.x > a && s.x < b && s.y > ry && s.y < ry + 8 && s.vy > 0) {
              if (s.w === 'tennis' && s.bounces < 1) {
                s.vy = -s.vy * 0.45;
                s.vx *= 0.7;
                s.y = ry;
                s.bounces++;
                audio.play('woodHit');
              } else if (s.w === 'grenade' && s.bounces < 2 && s.fuse > 0) {
                s.vy = -s.vy * 0.35;
                s.vx *= 0.5;
                s.y = ry;
                s.bounces++;
                audio.play('woodHit');
              } else {
                explode(s.x, s.y, s.w, s.side, null);
                done = true;
              }
            }
          }
        }
        if (!done && s.w === 'grenade' && s.fuse <= 0) {
          explode(s.x, s.y, s.w, s.side, null);
          done = true;
        }
        if (!done && s.y > waterY() + 2) {
          splashes.push({ x: s.x, t: 0.7 });
          audio.play('splash');
          if (s.w !== 'tennis') explode(s.x, waterY(), s.w, s.side, null);
          done = true;
        }
        if (!done && (s.x < -60 || s.x > W() + 60)) done = true;
        if (done) s.fuse = -999;
      }
      const before = shots.length;
      shots = shots.filter((s) => s.fuse > -999);
      if (before && !shots.length && phase === 'flight') {
        phase = 'settle';
        phaseT = 0.8;
      }
    };

    // ---- drawing ----
    const drawFigure = (f: Figure): void => {
      if (f.dead) return;
      const p = figPos(f);
      const x = p.x;
      const y = p.y;
      const face = f.side === 0 ? 1 : -1;
      const col = f.flash > 0 && Math.floor(t * 20) % 2 ? RED : INK;
      if (f.dunk > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - 20, 0, 40, waterY() + 1);
        ctx.clip();
      }
      // legs, body, arms
      line(x - 3, y, x, y - 7, col);
      line(x + 3, y, x, y - 7, col);
      line(x, y - 7, x, y - 16, col);
      const isActive = figs[active] === f && (phase === 'aim' || phase === 'enemyAim');
      if (isActive && f.side === 0 && drag) {
        const av = aimVec();
        const a = av ? Math.atan2(av.vy, av.vx) : -0.6;
        line(x, y - 14, x + Math.cos(a) * 8, y - 14 + Math.sin(a) * 8, col);
      } else line(x, y - 14, x + face * 6, y - 10 + Math.sin(t * 3 + f.x) * 1.5, col);
      line(x, y - 14, x - face * 5, y - 9, col);
      // head
      circle(x, y - 20, 4, col, 1.2, PAPER);
      ctx.fillStyle = col;
      ctx.fillRect(x + face * 1.5 - 0.5, y - 21, 1, 1);
      // headwear
      if (f.role === 'kid') {
        ctx.fillStyle = f.name === 'PIP' ? BLUE : GREEN;
        ctx.beginPath();
        ctx.arc(x, y - 21, 4.2, Math.PI, 0);
        ctx.fill();
        line(x, y - 22, x + face * 7, y - 22, f.name === 'PIP' ? BLUE : GREEN, 1.6);
      } else if (f.role === 'pirate') {
        ctx.fillStyle = RED;
        ctx.beginPath();
        ctx.arc(x, y - 21, 4.2, Math.PI, 0);
        ctx.fill();
        line(x - face * 4, y - 22, x - face * 7, y - 19, RED, 1.4);
        line(x + face * 3, y - 24, x - face * 1, y - 18, INK, 0.8);
      } else if (f.role === 'viking') {
        ctx.fillStyle = '#9a9aa6';
        ctx.beginPath();
        ctx.arc(x, y - 21, 4.4, Math.PI, 0);
        ctx.fill();
        line(x - 4, y - 22, x - 7, y - 28, INK, 1.4);
        line(x + 4, y - 22, x + 7, y - 28, INK, 1.4);
        line(x - 3, y - 17, x + 3, y - 17, YELLOW, 2.4);
      } else {
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.moveTo(x - 7, y - 22);
        ctx.lineTo(x, y - 29);
        ctx.lineTo(x + 7, y - 22);
        ctx.closePath();
        ctx.fill();
        circle(x, y - 26, 1.2, YELLOW, 1);
      }
      if (f.dunk > 0) ctx.restore();
      // hp bar (hand-drawn box with hatch)
      if (f.dunk <= 0) {
        const bw = 16;
        const frac = f.hp / f.max;
        hatch(x - bw / 2, y - 37, bw * frac, 3.5, frac > 0.5 ? GREEN : frac > 0.25 ? YELLOW : RED, 1.6);
        box(x - bw / 2, y - 37, bw, 3.5, INK, 0.8);
      }
      if (isActive) {
        const by = y - 44 + Math.sin(t * 6) * 1.5;
        line(x, by - 4, x, by + 1, f.side === 0 ? BLUE : RED, 1.4);
        line(x - 2.5, by - 1.5, x, by + 1, f.side === 0 ? BLUE : RED, 1.4);
        line(x + 2.5, by - 1.5, x, by + 1, f.side === 0 ? BLUE : RED, 1.4);
      }
    };

    const drawRaft = (side: 0 | 1): void => {
      const [a, b] = raftSpan(side);
      const y = waterY() - 5 + bob(side);
      ctx.fillStyle = '#e9c98a';
      ctx.fillRect(a, y, b - a, 6);
      hatch(a, y, b - a, 6, '#b08850', 3);
      box(a, y, b - a, 6);
      for (let x = a + 4; x < b; x += 9) circle(x, y + 3, 2.4, INK, 0.9);
      // mast + flag
      const mx = side === 0 ? a + 4 : b - 4;
      line(mx, y, mx, y - 34);
      const fl = side === 0 ? 1 : -1;
      ctx.fillStyle = side === 0 ? FLAG : INK;
      ctx.beginPath();
      ctx.moveTo(mx, y - 34);
      ctx.lineTo(mx + fl * 14, y - 30 + Math.sin(t * 4) * 1.5);
      ctx.lineTo(mx, y - 26);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.stroke();
      if (side === 0) {
        // treasure chest
        const cx = a + 2 + (b - a) * 0.86;
        ctx.fillStyle = '#c9893a';
        ctx.fillRect(cx - 6, y - 7, 10, 7);
        box(cx - 6, y - 7, 10, 7, INK, 1);
        line(cx - 6, y - 4, cx + 4, y - 4, INK, 0.8);
        ctx.fillStyle = YELLOW;
        ctx.fillRect(cx - 2, y - 5, 2, 2);
      } else {
        // skull on flag
        ctx.fillStyle = PAPER;
        ctx.fillRect(mx + fl * 6 - 1.5, y - 31.5, 3, 3);
      }
    };

    const drawProjectile = (s: Shot): void => {
      for (let i = 0; i < s.trail.length; i += 2) {
        const p = s.trail[i];
        ctx.fillStyle = s.w === 'rocket' ? '#9a9aa6' : '#c8c0b0';
        ctx.fillRect(p.x - 0.5, p.y - 0.5, 1.2, 1.2);
      }
      if (s.w === 'tennis') {
        circle(s.x, s.y, 2.6, INK, 1, BALLC);
        line(s.x - 2, s.y - 1, s.x + 2, s.y + 1, PAPER, 0.6);
      } else if (s.w === 'grenade') {
        circle(s.x, s.y, 3, INK, 1, '#4a5a3a');
        line(s.x, s.y - 3, s.x + 1.5, s.y - 5, INK, 1);
        if (Math.floor(t * 12) % 2) circle(s.x + 1.5, s.y - 5.5, 0.8, RED, 1, YELLOW);
      } else {
        const a = Math.atan2(s.vy, s.vx);
        const c = Math.cos(a);
        const sn = Math.sin(a);
        line(s.x - c * 5, s.y - sn * 5, s.x + c * 4, s.y + sn * 4, INK, 3);
        line(s.x - c * 5, s.y - sn * 5, s.x + c * 4, s.y + sn * 4, '#d8d8e0', 1.4);
        circle(s.x - c * 7, s.y - sn * 7, 1.6 + Math.random(), RED, 0.8, YELLOW);
      }
    };

    const weaponButtons = (): { w: Weapon; x: number; y: number; bw: number; bh: number }[] => {
      const list: Weapon[] = ['tennis', 'grenade', 'rocket'];
      return list.map((w, i) => ({ w, x: 8 + i * 60, y: H - 21, bw: 56, bh: 15 }));
    };

    const render = (): void => {
      const Wd = W();
      boil = Math.floor(t * 8);
      rng = seeded(boil * 977 + 13);
      const so = shake.update(0);
      ctx.save();
      ctx.translate(so.x, so.y);
      // notebook page
      ctx.fillStyle = PAPER;
      ctx.fillRect(-10, -10, Wd + 20, H + 20);
      ctx.fillStyle = RULE;
      for (let y = 14; y < H; y += 10) ctx.fillRect(0, y, Wd, 0.6);
      ctx.fillStyle = MARGIN;
      ctx.fillRect(Wd - 26, 0, 0.8, H);
      // three-hole punches
      for (const hy of [30, 90, 150]) {
        ctx.fillStyle = '#e8e2cf';
        ctx.beginPath();
        ctx.arc(Wd - 12, hy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      // doodled sun & clouds
      circle(Wd * 0.5, 30, 8, '#e0a020', 1.4);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + t * 0.2;
        line(Wd * 0.5 + Math.cos(a) * 11, 30 + Math.sin(a) * 11, Wd * 0.5 + Math.cos(a) * 15, 30 + Math.sin(a) * 15, '#e0a020', 1.2);
      }
      const cl = (x: number, y: number): void => {
        circle(x, y, 5, '#8aa0c0', 1);
        circle(x + 6, y - 2, 6, '#8aa0c0', 1);
        circle(x + 13, y, 5, '#8aa0c0', 1);
      };
      cl(((t * 4) % (Wd + 60)) - 30, 46);
      cl(((t * 3 + Wd * 0.6) % (Wd + 60)) - 30, 26);

      // wind sock
      const wx = Wd / 2;
      drawText(ctx, wind === 0 ? 'NO WIND' : `WIND ${Math.abs(wind)}`, wx, 46, { color: INK, align: 'center' });
      if (wind !== 0) {
        const dir = Math.sign(wind);
        const lenA = 6 + Math.abs(wind) * 0.4;
        line(wx - (dir * lenA) / 2, 58, wx + (dir * lenA) / 2, 58, BLUE, 1.6);
        line(wx + (dir * lenA) / 2, 58, wx + (dir * lenA) / 2 - dir * 4, 55, BLUE, 1.6);
        line(wx + (dir * lenA) / 2, 58, wx + (dir * lenA) / 2 - dir * 4, 61, BLUE, 1.6);
      }

      drawRaft(0);
      drawRaft(1);
      for (const f of figs) drawFigure(f);

      // marker water — scribbled waves
      const wy = waterY();
      ctx.fillStyle = 'rgba(47,111,208,0.16)';
      ctx.fillRect(0, wy + 1, Wd, H - wy);
      for (let row = 0; row < 3; row++) {
        ctx.strokeStyle = BLUE;
        ctx.lineWidth = row === 0 ? 1.6 : 1;
        ctx.beginPath();
        for (let x = -4; x <= Wd + 4; x += 3) {
          const yy = wy + 1 + row * 7 + Math.sin(x * 0.12 + t * (2 - row * 0.5) + row) * 1.6 + j(0.3);
          if (x === -4) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      for (const s of splashes) {
        const k = 1 - s.t / 0.8;
        for (let i = -2; i <= 2; i++) line(s.x + i * 2, wy, s.x + i * (3 + k * 6), wy - 10 * (1 - k) - 2, BLUE, 1);
      }

      // aim preview: dotted pencil arc
      const av = aimVec();
      const sf = shooterFig();
      if (phase === 'aim' && av && sf) {
        const p = figPos(sf);
        let x = p.x + 6;
        let y = p.y - 16;
        let vx = av.vx;
        let vy = av.vy;
        const g = G * WEAPONS[weapon].grav;
        for (let k = 0; k < 16; k++) {
          vy += g / 60;
          x += vx / 60;
          y += vy / 60;
          if (k % 3 === 0 && k < 34) {
            ctx.fillStyle = INK;
            ctx.beginPath();
            ctx.arc(x, y, 0.9, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // power meter (hatched bar)
        hatch(p.x - 12, p.y + 9, 24 * av.power, 4, av.power > 0.8 ? RED : YELLOW, 1.6);
        box(p.x - 12, p.y + 9, 24, 4, INK, 0.8);
      }

      for (const s of shots) drawProjectile(s);
      for (const b of booms) {
        const k = 1 - b.t / 0.5;
        const r = b.r * (0.4 + k * 0.8);
        ctx.fillStyle = k < 0.5 ? YELLOW : '#f0a040';
        ctx.beginPath();
        for (let i = 0; i <= 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const rr = i % 2 ? r : r * 0.55;
          const px = b.x + Math.cos(a) * rr;
          const py = b.y + Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.stroke();
        if (k < 0.5) drawText(ctx, 'KA-BOOM', b.x, b.y - r - 8, { color: RED, align: 'center' });
      }
      for (const p of popups) drawText(ctx, p.text, p.x, p.y, { color: p.col, align: 'center' });
      ctx.restore();

      // weapon picker (doodled boxes, bottom left)
      for (const bt of weaponButtons()) {
        const sel = bt.w === weapon;
        const n = ammo[bt.w];
        if (sel) hatch(bt.x, bt.y, bt.bw, bt.bh, YELLOW, 2);
        box(bt.x, bt.y, bt.bw, bt.bh, n > 0 ? INK : '#a0a0a0', sel ? 1.8 : 1);
        const lbl = WEAPONS[bt.w].label + (Number.isFinite(n) ? ` ${n}` : '');
        drawText(ctx, lbl, bt.x + bt.bw / 2, bt.y + 4, { color: n > 0 ? INK : '#a0a0a0', align: 'center' });
      }
      drawText(ctx, String(score), Wd - 34, H - 17, { color: INK, align: 'right' });
      if (bannerT > 0) {
        const bw = banner.length * 6 + 16;
        ctx.fillStyle = PAPER;
        ctx.fillRect(Wd / 2 - bw / 2, 66, bw, 15);
        box(Wd / 2 - bw / 2, 66, bw, 15, RED, 1.4);
        drawText(ctx, banner, Wd / 2, 70, { color: RED, align: 'center' });
      } else if (phase === 'aim' && !drag) {
        drawText(ctx, 'DRAG BACK & LET GO', Wd / 2, 70, { color: '#7a7a88', align: 'center' });
      }
    };

    const unbind = bindPointer(
      stage,
      {
        down: (x, y) => {
          audio.unlock();
          for (const bt of weaponButtons()) {
            if (x >= bt.x && x <= bt.x + bt.bw && y >= bt.y - 2 && y <= bt.y + bt.bh + 2) {
              if (ammo[bt.w] > 0 && phase === 'aim') {
                weapon = bt.w;
                audio.play('tap');
              }
              return;
            }
          }
          if (phase === 'aim') drag = { x0: x, y0: y, x, y };
        },
        move: (x, y) => {
          if (drag) {
            drag.x = x;
            drag.y = y;
          }
        },
        up: (x, y) => {
          if (!drag) return;
          drag.x = x;
          drag.y = y;
          const av = aimVec();
          drag = null;
          const sf = shooterFig();
          if (!av || phase !== 'aim' || !sf) return;
          if (ammo[weapon] <= 0) weapon = 'tennis';
          ammo[weapon] -= 1;
          launch(0, weapon, av.vx, av.vy, sf);
          haptics.light();
        },
      },
      container,
    );

    const loop = createFixedStepLoop(1 / 120, step, render);
    loadStage(0, true);
    return {
      start: () => {
        loadStage(0, true);
        loop.start();
      },
      pause: () => {
        drag = null;
        loop.pause();
      },
      resume: () => loop.resume(),
      restart: () => {
        loadStage(stageIdx, true);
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
