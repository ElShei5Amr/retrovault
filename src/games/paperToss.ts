// CRUMPLE.EXE — toss junk into a bin, played inside a retro desktop-OS window (bevelled grey chrome).
// Pull up to set power on the meter (green band = bin), drag sideways to aim, release to throw.
// Dave from Accounting wanders the office behind the bin, heckles you, and can be bonked.
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { haptics } from '../engine/haptics';
import { bindPointer, checker, clamp, createStage, drawText, pixelCircle, pixelLine, pick, rand, rect, Shake } from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const ID = 'paper-toss';
const DESK = '#008080';
const FACE = '#c0c0c0';
const HI = '#ffffff';
const SHADE = '#808080';
const DARK = '#000000';
const TITLE = '#000080';
const TXT = '#000000';

const W = 180;
const G = 9.8;
const RIM_R = 0.3;
const RIM_H = 0.45;
const BALL_R = 0.06;
const Y0 = 0.55;
const Z0 = 0.05;

// ---------- launch model: power p (0..1) → speed; the band centre lands exactly in the bin ----------
const flight = (v: number): { t: number; z: number } => {
  const vy = v * 0.72;
  const t = (vy + Math.sqrt(vy * vy + 2 * G * (Y0 - RIM_H))) / G;
  return { t, z: Z0 + v * 0.7 * t };
};
const vNeeded = (dist: number): number => {
  let lo = 1;
  let hi = 25;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (flight(m).z < dist) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
};
const P_LO = 0.78;
const P_SPAN = 0.44;
const speedFor = (p: number, dist: number): number => vNeeded(dist) * (P_LO + P_SPAN * p);

// ---------- cosmetics ----------
type Toss = 'paper' | 'sticky' | 'donut' | 'banana' | 'coffee' | 'floppy' | 'duck' | 'gold';
function drawToss(g: CanvasRenderingContext2D, kind: Toss, x: number, y: number, r: number, spin: number): void {
  const rr = Math.max(1.5, r);
  switch (kind) {
    case 'paper':
    case 'gold': {
      const gold = kind === 'gold';
      pixelCircle(g, x, y, rr, gold ? '#a07800' : '#a0a0a0');
      pixelCircle(g, x - rr * 0.15, y - rr * 0.15, rr * 0.8, gold ? '#ffd840' : '#f8f8f8');
      for (let i = 0; i < 3; i++) {
        const a = spin + i * 2.1;
        pixelLine(g, x, y, x + Math.cos(a) * rr * 0.8, y + Math.sin(a) * rr * 0.8, gold ? '#e0a800' : '#b8b8b8');
      }
      if (!gold && rr > 4) rect(g, x - rr * 0.6, y - 1, rr * 1.2, 1, '#8080ff');
      if (gold && Math.floor(spin * 2) % 3 === 0) rect(g, x - rr * 0.5, y - rr * 0.6, 2, 2, '#ffffff');
      break;
    }
    case 'sticky':
      pixelCircle(g, x, y, rr, '#c8b000');
      pixelCircle(g, x - rr * 0.15, y - rr * 0.15, rr * 0.8, '#fff060');
      pixelLine(g, x - rr * 0.6, y, x + rr * 0.5, y - rr * 0.3, '#d8c000');
      break;
    case 'donut':
      pixelCircle(g, x, y, rr, '#a06030');
      pixelCircle(g, x, y - rr * 0.1, rr * 0.85, '#ff80c0');
      pixelCircle(g, x, y, rr * 0.3, '#a06030');
      for (let i = 0; i < 4; i++) {
        const a = spin + i * 1.6;
        rect(g, x + Math.cos(a) * rr * 0.6, y + Math.sin(a) * rr * 0.6, 1, 1, ['#ffffff', '#40c0ff', '#ffff40', '#40ff80'][i]);
      }
      break;
    case 'banana': {
      const a = spin * 0.6;
      for (let i = -3; i <= 3; i++) {
        const k = i / 3;
        const px = x + Math.cos(a) * k * rr - Math.sin(a) * (k * k - 0.5) * rr * 0.6;
        const py = y + Math.sin(a) * k * rr + Math.cos(a) * (k * k - 0.5) * rr * 0.6;
        pixelCircle(g, px, py, rr * 0.32, i === -3 || i === 3 ? '#806020' : '#ffe040');
      }
      break;
    }
    case 'coffee':
      rect(g, x - rr * 0.7, y - rr, rr * 1.4, rr * 2, '#f0f0f0');
      rect(g, x - rr * 0.8, y - rr - 1, rr * 1.6, Math.max(1, rr * 0.35), '#5a3a20');
      rect(g, x - rr * 0.7, y - rr * 0.1, rr * 1.4, rr * 0.6, '#a06030');
      break;
    case 'floppy':
      rect(g, x - rr, y - rr, rr * 2, rr * 2, '#2040c0');
      rect(g, x - rr * 0.5, y - rr, rr, rr * 0.8, '#c0c0c0');
      rect(g, x - rr * 0.7, y + rr * 0.2, rr * 1.4, rr * 0.7, '#ffffff');
      break;
    case 'duck':
      pixelCircle(g, x, y + rr * 0.2, rr * 0.8, '#ffd800');
      pixelCircle(g, x + rr * 0.5, y - rr * 0.5, rr * 0.5, '#ffd800');
      rect(g, x + rr * 0.9, y - rr * 0.5, rr * 0.5, rr * 0.25, '#ff8000');
      rect(g, x + rr * 0.55, y - rr * 0.7, 1, 1, DARK);
      break;
  }
}

interface Room {
  wall: string;
  floor: string;
  grid: string;
  decor: 'office' | 'night' | 'home' | 'server' | 'boss' | 'space';
}
const ROOMS: Record<string, Room> = {
  office: { wall: '#d8c8a0', floor: '#6a6a8a', grid: '#5a5a7a', decor: 'office' },
  night: { wall: '#28304a', floor: '#1c2034', grid: '#2a3050', decor: 'night' },
  home: { wall: '#a8c8a0', floor: '#9a7050', grid: '#8a6040', decor: 'home' },
  server: { wall: '#3a3a40', floor: '#50586a', grid: '#3a4250', decor: 'server' },
  boss: { wall: '#7a4a2a', floor: '#8a2a2a', grid: '#7a2020', decor: 'boss' },
  space: { wall: '#101830', floor: '#40485a', grid: '#303848', decor: 'space' },
};

// ---------- Dave ----------
const TEASE_MISS = ['NICE AIM, INTERN.', 'MY CAT THROWS BETTER.', 'IS THAT YOUR RESUME?', 'THE BIN IS OVER THERE.', 'WOW. JUST WOW.', 'TRY OPENING YOUR EYES.', 'BOSS IS WATCHING...', 'HAVE YOU TRIED TURNING IT OFF AND ON?', 'I WILL PUT THIS IN THE NEWSLETTER.'];
const TEASE_HIT = ['LUCKY.', 'EVEN A BROKEN CLOCK...', 'OK. NOT BAD.', "BET YOU CAN'T DO IT AGAIN."];
const TEASE_STREAK = ['SHOW OFF.', "DON'T YOU HAVE WORK?", 'FINE. YOU WIN. FOR NOW.'];
const TEASE_BONK = ['OW!! HR WILL HEAR ABOUT THIS!', 'MY COFFEE!!', "I'M TELLING THE BOSS!", 'RUDE!!', 'THAT WAS MY GOOD SHIRT!'];
const TEASE_IDLE = ['*SLURP*', 'MONDAYS, AM I RIGHT?', 'WHO TOOK MY STAPLER?', 'REPLY ALL, BABY.', 'YOU MISSED A SPOT.'];

function drawDave(g: CanvasRenderingContext2D, x: number, footY: number, s: number, mood: 'walk' | 'smug' | 'hurt', t: number, face: number): void {
  // s = pixels per metre
  const u = s / 10; // 0.1 m units
  const H = 17 * u;
  const top = footY - H;
  const step = mood === 'walk' ? Math.sin(t * 6) * u * 1.2 : 0;
  // legs
  rect(g, x - 2 * u + step, footY - 7 * u, 1.6 * u, 7 * u, '#30304a');
  rect(g, x + 0.4 * u - step, footY - 7 * u, 1.6 * u, 7 * u, '#30304a');
  rect(g, x - 2.4 * u + step, footY - 0.8 * u, 2.2 * u, 0.8 * u, DARK);
  rect(g, x + 0.2 * u - step, footY - 0.8 * u, 2.2 * u, 0.8 * u, DARK);
  // torso (short-sleeve shirt + tie)
  rect(g, x - 2.6 * u, top + 4 * u, 5.2 * u, 6.4 * u, '#e8ecf8');
  rect(g, x - 0.4 * u, top + 4.2 * u, 0.8 * u, 4.6 * u, '#c02020');
  // arms; one holds the mug
  rect(g, x - 3.4 * u, top + 4.4 * u, 0.9 * u, 4.4 * u, '#f0c090');
  const mugUp = mood === 'smug' ? -2 * u : 0;
  rect(g, x + 2.6 * u, top + 4.4 * u + mugUp, 0.9 * u, 4 * u, '#f0c090');
  rect(g, x + 2.4 * u, top + 7.6 * u + mugUp, 1.6 * u, 1.6 * u, '#ffffff');
  if (mood !== 'hurt') rect(g, x + 2.6 * u, top + 7.4 * u + mugUp, 1.2 * u, 0.4 * u, '#6a4020');
  // head
  rect(g, x - 1.8 * u, top, 3.6 * u, 4 * u, '#f0c090');
  rect(g, x - 1.9 * u, top - 0.4 * u, 3.8 * u, 1.3 * u, '#6a4020');
  rect(g, x - 1.9 * u, top + 3 * u, 3.8 * u, 1.2 * u, '#8a5a30'); // beard
  const ex = x + face * 0.4 * u;
  if (mood === 'hurt') {
    rect(g, ex - 1.2 * u, top + 1.4 * u, 0.8 * u, 0.8 * u, DARK);
    rect(g, ex + 0.4 * u, top + 1.4 * u, 0.8 * u, 0.8 * u, DARK);
    // stars
    for (let i = 0; i < 3; i++) rect(g, x + Math.cos(t * 6 + i * 2.1) * 3 * u, top - 1.5 * u + Math.sin(t * 6 + i * 2.1) * u, Math.max(1, u * 0.8), Math.max(1, u * 0.8), '#ffff00');
  } else {
    rect(g, ex - 1.1 * u, top + 1.5 * u, 0.6 * u, 0.6 * u, DARK);
    rect(g, ex + 0.5 * u, top + 1.5 * u, 0.6 * u, 0.6 * u, DARK);
    if (mood === 'smug') rect(g, ex - 1.3 * u, top + 1.1 * u, 1 * u, 0.3 * u, DARK);
  }
  // glasses glint
  if (mood !== 'hurt') rect(g, ex - 1.4 * u, top + 1.3 * u, 3 * u, 0.25 * u, '#404040');
}

// ---------- shop ----------
const tossItem = (id: Toss, name: string, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `toss_${id}`,
  cat: 'toss',
  name,
  price,
  challenge,
  draw: (g, w, h) => {
    g.imageSmoothingEnabled = false;
    rect(g, 0, 0, w, h, DESK);
    rect(g, 0, h * 0.72, w, h, '#006060');
    drawToss(g, id, w / 2, h * 0.48, Math.min(w, h) * 0.24, 0.6);
  },
});
const roomItem = (id: string, name: string, price: number): ShopItem => ({
  id: `room_${id}`,
  cat: 'room',
  name,
  price,
  draw: (g, w, h) => {
    g.imageSmoothingEnabled = false;
    const r = ROOMS[id];
    rect(g, 0, 0, w, h, r.wall);
    rect(g, 0, h * 0.58, w, h, r.floor);
    for (let i = 0; i < 6; i++) rect(g, 0, h * 0.58 + i * i * 2.4, w, 1, r.grid);
    drawDecor(g, r, 2, 4, w - 4, h * 0.5, 0, true);
    drawDave(g, w * 0.7, h * 0.78, 28, 'smug', 0, -1);
  },
});

export const paperTossShop: ShopSpec = {
  currency: 'clips',
  categories: [
    { id: 'toss', label: 'Throwables' },
    { id: 'room', label: 'Offices' },
  ],
  items: [
    tossItem('paper', 'Paper Ball', 0),
    tossItem('sticky', 'Sticky Note', 120),
    tossItem('donut', 'Donut', 200),
    tossItem('banana', 'Banana', 0, { text: 'Score from 6m or farther', stat: 'far', target: 60 }),
    tossItem('coffee', "Dave's Cup", 0, { text: 'Bonk Dave 5 times', stat: 'bonks', target: 5 }),
    tossItem('floppy', 'Floppy Disk', 0, { text: 'Score 10 in one run', stat: 'best', target: 10 }),
    tossItem('duck', 'Rubber Duck', 0, { text: 'Make 25 clean swishes', stat: 'swish', target: 25 }),
    tossItem('gold', 'Golden Memo', 900),
    roomItem('office', 'Open Office', 0),
    roomItem('night', 'Night Shift', 180),
    roomItem('home', 'Home Office', 220),
    roomItem('server', 'Server Room', 300),
    roomItem('boss', "Boss's Office", 400),
    roomItem('space', 'Space Station', 650),
  ],
  defaults: ['toss_paper', 'room_office'],
  roulette: { price: 100 },
};

// Wall decorations per office (drawn in view coordinates)
function drawDecor(g: CanvasRenderingContext2D, room: Room, vx: number, vy: number, vw: number, horizon: number, t: number, mini = false): void {
  const wy = vy + 6;
  switch (room.decor) {
    case 'office':
      rect(g, vx + 8, wy, 46, 28, SHADE);
      rect(g, vx + 10, wy + 2, 42, 24, '#80c0ff');
      checker(g, vx + 10, wy + 14, 42, 12, '#a0d8ff');
      rect(g, vx + 30, wy + 2, 1, 24, SHADE);
      rect(g, vx + vw - 44, wy + 2, 34, 22, '#b07040');
      rect(g, vx + vw - 40, wy + 5, 8, 8, '#ffff80');
      rect(g, vx + vw - 28, wy + 8, 10, 7, '#80ff80');
      rect(g, vx + vw - 36, wy + 15, 9, 6, '#ff8080');
      break;
    case 'night':
      rect(g, vx + 8, wy, 60, 30, '#404860');
      rect(g, vx + 10, wy + 2, 56, 26, '#080c20');
      pixelCircle(g, vx + 56, wy + 9, 4, '#f0f0c0');
      for (let i = 0; i < 14; i++) rect(g, vx + 12 + ((i * 17) % 52), wy + 18 + ((i * 7) % 9), 2, 2, i % 3 ? '#ffd060' : '#80c0ff');
      // desk lamp pool
      rect(g, vx + vw - 30, wy + 30, 16, 2, '#606060');
      rect(g, vx + vw - 24, wy + 14, 2, 16, '#606060');
      rect(g, vx + vw - 30, wy + 10, 12, 5, '#ffe080');
      break;
    case 'home':
      rect(g, vx + 10, wy + 2, 30, 22, '#ffffff');
      rect(g, vx + 12, wy + 4, 26, 18, '#ff9070');
      pixelCircle(g, vx + 25, wy + 13, 5, '#ffe070');
      rect(g, vx + vw - 26, horizon - 26, 12, 14, '#c06030');
      pixelCircle(g, vx + vw - 20, horizon - 32, 9, '#40a040');
      pixelCircle(g, vx + vw - 25, horizon - 36, 5, '#60c060');
      break;
    case 'server':
      for (let k = 0; k < 4; k++) {
        const rx = vx + 6 + k * (vw / 4.2);
        rect(g, rx, wy - 2, vw / 5, horizon - wy - 2, '#202024');
        for (let j = 0; j < 6; j++) {
          rect(g, rx + 2, wy + 2 + j * 6, vw / 5 - 4, 4, '#303038');
          const on = (Math.floor(t * 4 + j * 3 + k * 5) % 5) < 3;
          rect(g, rx + 4, wy + 3 + j * 6, 2, 2, on ? '#40ff60' : '#105020');
          rect(g, rx + 8, wy + 3 + j * 6, 2, 2, (j + k) % 4 === 0 && on ? '#ff4040' : '#401010');
        }
      }
      break;
    case 'boss':
      for (let x = vx; x < vx + vw; x += 10) rect(g, x, vy, 1, horizon - vy, '#6a3a1a');
      rect(g, vx + vw / 2 - 34, wy, 68, 32, '#d8b060');
      rect(g, vx + vw / 2 - 32, wy + 2, 64, 28, '#ffb070');
      for (let i = 0; i < 8; i++) rect(g, vx + vw / 2 - 30 + i * 8, wy + 12 + ((i * 5) % 9), 6, 18 - ((i * 5) % 9), '#6a3050');
      rect(g, vx + 6, wy + 4, 16, 20, '#d8b060');
      rect(g, vx + 8, wy + 6, 12, 16, '#405060');
      pixelCircle(g, vx + 14, wy + 12, 3, '#f0c090');
      break;
    case 'space':
      for (const [cx, r] of [
        [vx + 26, 15],
        [vx + vw - 30, 12],
      ] as const) {
        pixelCircle(g, cx, wy + 16, r + 2, '#8090a0');
        pixelCircle(g, cx, wy + 16, r, '#000010');
        for (let i = 0; i < 8; i++) rect(g, cx - r + ((i * 13 + Math.floor(t * 3)) % (r * 2)), wy + 6 + ((i * 7) % (r + 4)), 1, 1, '#ffffff');
      }
      pixelCircle(g, vx + 30, wy + 20, 5, '#4080ff');
      break;
  }
  void mini;
}

export const paperTossGame: GameModule = {
  shop: paperTossShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const stage = createStage(container, { width: W, height: 300, flex: 'height', flexMin: 260, flexMax: 400, border: DESK });
    const ctx = stage.ctx;
    const shake = new Shake(() => storage.getSettings().reduceMotion);

    let toss: Toss = 'paper';
    let room = ROOMS.office;
    const applyCosmetics = (): void => {
      toss = equippedItem(ID, paperTossShop, 'toss').id.slice(5) as Toss;
      room = ROOMS[equippedItem(ID, paperTossShop, 'room').id.slice(5)] ?? ROOMS.office;
    };
    applyCosmetics();

    let score = 0;
    let errors = 0;
    let dist = 3;
    let wind = 0;
    let bonksRun = 0;
    let swishRun = 0;
    type Ball = { x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number; trail: { x: number; y: number }[]; done: boolean; scored: boolean; rimHit: boolean; bonked: boolean };
    let ball: Ball | null = null;
    let state: 'aim' | 'fly' | 'result' | 'over' = 'aim';
    let resultT = 0;
    let resultMsg = '';
    let dialog: { title: string; text: string; t: number } | null = null;
    let drag: { x0: number; y0: number; x: number; y: number } | null = null;
    let t = 0;
    let streakFx = 0;

    // Dave
    const dave = { x: 1.4, dir: -1 as 1 | -1, hurtT: 0, smugT: 0, say: '', sayT: 0, idleT: 6 };
    const daveZ = (): number => dist + 2.8;
    const talk = (lines: string[], hold = 2.6): void => {
      dave.say = pick(lines);
      dave.sayT = hold;
    };

    const win = (): { x: number; y: number; w: number; h: number } => ({ x: 4, y: 20, w: W - 8, h: stage.h - 46 });
    const view = () => {
      const r = win();
      const vx = r.x + 3;
      const vy = r.y + 24;
      const vw = r.w - 6;
      const vh = r.h - 40;
      return { x: vx, y: vy, w: vw, h: vh, cx: vx + vw / 2, horizon: vy + vh * 0.34, f: vh * 0.9, camH: 1.15, z0: 0.55 };
    };
    const project = (x: number, y: number, z: number): { sx: number; sy: number; s: number } => {
      const v = view();
      const s = v.f / (z + v.z0);
      return { sx: v.cx + x * s, sy: v.horizon + (v.camH - y) * s, s };
    };

    // power p from the drag, and the green band where the toss lands in the bin
    const dragPower = (): number => (drag ? clamp((drag.y0 - drag.y) / (view().h * 0.4), 0, 1) : 0);
    const sweetBand = (): [number, number] => {
      let lo = 1;
      let hi = 0;
      for (let p = 0; p <= 1.0001; p += 0.005) {
        const z = flight(speedFor(p, dist)).z;
        if (Math.abs(z - dist) < RIM_R * 0.7) {
          lo = Math.min(lo, p);
          hi = Math.max(hi, p);
        }
      }
      return [lo, hi];
    };
    let band: [number, number] = [0.45, 0.55];
    const aimVx = (dx: number): number => {
      const v = view();
      const tFlight = flight(vNeeded(dist)).t;
      return (clamp(dx / (v.w * 0.5), -1, 1) * 1.4) / tFlight;
    };

    const newRound = (): void => {
      const level = Math.floor(score / 4);
      dist = Math.min(6.5, 3 + level * 0.5);
      wind = Math.round(rand(-1, 1) * Math.min(3, 0.4 + level * 0.5) * 10) / 10;
      band = sweetBand();
      ball = null;
      state = 'aim';
    };

    const reset = (): void => {
      score = 0;
      errors = 0;
      bonksRun = 0;
      swishRun = 0;
      dialog = null;
      streakFx = 0;
      dave.hurtT = 0;
      dave.sayT = 0;
      shake.reset();
      newRound();
      callbacks.onScore(0);
    };

    const throwBall = (): void => {
      if (!drag) return;
      const p = dragPower();
      if (p < 0.04) return; // too small a pull: cancelled
      const v = speedFor(p, dist);
      ball = { x: 0, y: Y0, z: Z0, vx: aimVx(drag.x - drag.x0), vy: v * 0.72, vz: v * 0.7, spin: 0, trail: [], done: false, scored: false, rimHit: false, bonked: false };
      state = 'fly';
      audio.play('swish');
      haptics.light();
    };

    const settle = (scored: boolean, msg: string): void => {
      if (!ball || ball.done) return;
      ball.done = true;
      state = 'result';
      resultT = 0;
      resultMsg = msg;
      if (scored) {
        score++;
        streakFx = 1;
        if (!ball.rimHit) {
          swishRun++;
          shop.addStat(ID, 'swish');
        }
        if (dist >= 6) shop.maxStat(ID, 'far', Math.round(dist * 10));
        audio.play(score % 5 === 0 ? 'combo' : 'coin');
        haptics.success();
        callbacks.onScore(score);
        if (score % 5 === 0) talk(TEASE_STREAK);
        else if (Math.random() < 0.45) talk(TEASE_HIT, 2);
      } else {
        errors++;
        audio.play('hurt');
        haptics.medium();
        shake.add(2, 0.2);
        if (ball.bonked) dialog = { title: 'Coworker.exe', text: 'DAVE HAS STOPPED RESPONDING. HR HAS BEEN NOTIFIED.', t: 0 };
        else {
          dialog = { title: 'Error', text: ['THIS PAPER HAS PERFORMED AN ILLEGAL TOSS.', 'BIN NOT RESPONDING.', 'GENERAL TOSS FAILURE.'][Math.min(2, errors - 1)], t: 0 };
          talk(TEASE_MISS);
          dave.smugT = 2;
        }
        if (errors >= 3) {
          state = 'over';
          shop.maxStat(ID, 'best', score);
          window.setTimeout(() => {
            audio.play('gameover');
            callbacks.onGameOver({ score, label: bonksRun ? `Baskets · bonked Dave x${bonksRun}` : 'Baskets in a run', coins: score * 3 + bonksRun * 2 + swishRun });
          }, 1300);
        }
      }
    };

    const step = (dt: number): void => {
      t += dt;
      streakFx = Math.max(0, streakFx - dt);
      if (dialog) dialog.t += dt;
      // Dave wanders between the desks, pauses to heckle
      dave.hurtT = Math.max(0, dave.hurtT - dt);
      dave.smugT = Math.max(0, dave.smugT - dt);
      dave.sayT = Math.max(0, dave.sayT - dt);
      if (dave.hurtT <= 0 && dave.smugT <= 0) {
        dave.x += dave.dir * 0.32 * dt;
        if (dave.x > 2.2) dave.dir = -1;
        if (dave.x < -2.2) dave.dir = 1;
      }
      dave.idleT -= dt;
      if (dave.idleT <= 0) {
        dave.idleT = rand(9, 15);
        if (dave.sayT <= 0 && state === 'aim') talk(TEASE_IDLE, 2);
      }
      if (state === 'result') {
        resultT += dt;
        if (resultT > 1.2) {
          dialog = null;
          newRound();
        }
        return;
      }
      if (state !== 'fly' || !ball) return;
      const b = ball;
      const prevY = b.y;
      const prevZ = b.z;
      b.vx += wind * 0.55 * dt;
      b.vy -= G * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.spin += dt * 10;
      const p = project(b.x, b.y, b.z);
      b.trail.push({ x: p.sx, y: p.sy });
      if (b.trail.length > 30) b.trail.shift();

      // Bonk Dave: crossing his depth plane inside his silhouette
      const dz0 = daveZ();
      if (!b.bonked && !b.scored && prevZ < dz0 && b.z >= dz0 && Math.abs(b.x - dave.x) < 0.28 && b.y < 1.75 && b.y > 0) {
        b.bonked = true;
        b.vz = -Math.abs(b.vz) * 0.25;
        b.vx = (b.x - dave.x) * 3;
        dave.hurtT = 1.8;
        talk(TEASE_BONK, 2.4);
        bonksRun++;
        shop.addStat(ID, 'bonks');
        audio.play('woodHit');
        audio.play('hurt');
        haptics.heavy();
        shake.add(3, 0.25);
      }

      const dz = b.z - dist;
      const horiz = Math.hypot(b.x, dz);
      if (prevY >= RIM_H && b.y < RIM_H && b.vy < 0) {
        if (horiz < RIM_R - BALL_R * 0.5) {
          b.vx *= 0.2;
          b.vz *= 0.2;
          b.scored = true;
        } else if (horiz < RIM_R + BALL_R) {
          b.rimHit = true;
          const nx = b.x / Math.max(0.001, horiz);
          const nz = dz / Math.max(0.001, horiz);
          // rim rolls favour the inside a little: a near-miss can still drop in
          if (horiz < RIM_R + BALL_R * 0.2 && Math.random() < 0.5) {
            b.vx = -nx * 0.6;
            b.vz = -nz * 0.6;
          } else {
            b.vx = nx * 1.4;
            b.vz = nz * 1.4;
          }
          b.vy = Math.abs(b.vy) * 0.35;
          audio.play('woodHit');
        }
      }
      if (b.scored && b.y < 0.08) {
        settle(true, b.rimHit ? 'RIM IN!' : 'SWISH!');
        return;
      }
      if (!b.scored && b.y < RIM_H && b.y > 0 && Math.abs(horiz - RIM_R) < BALL_R + 0.02) {
        b.vz = -Math.abs(b.vz) * 0.4 * Math.sign(dz || 1);
        b.vx *= 0.5;
        audio.play('woodHit');
      }
      if (b.y <= BALL_R && !b.scored) settle(false, b.bonked ? 'BONK!' : 'MISS');
      else if (b.z > dist + 4 || b.z < -1 || Math.abs(b.x) > 4) settle(false, 'MISS');
    };

    // ---------- drawing ----------
    const bevel = (x: number, y: number, w: number, h: number, inset = false): void => {
      rect(ctx, x, y, w, h, FACE);
      rect(ctx, x, y, w, 1, inset ? SHADE : HI);
      rect(ctx, x, y, 1, h, inset ? SHADE : HI);
      rect(ctx, x, y + h - 1, w, 1, inset ? HI : DARK);
      rect(ctx, x + w - 1, y, 1, h, inset ? HI : DARK);
      if (!inset) {
        rect(ctx, x + 1, y + h - 2, w - 2, 1, SHADE);
        rect(ctx, x + w - 2, y + 1, 1, h - 2, SHADE);
      }
    };

    const wrap = (text: string, maxChars: number): string[] => {
      const out: string[] = [];
      let line = '';
      for (const wd of text.split(' ')) {
        if ((line + ' ' + wd).trim().length > maxChars) {
          out.push(line.trim());
          line = '';
        }
        line += ' ' + wd;
      }
      if (line.trim()) out.push(line.trim());
      return out;
    };

    const drawScene = (): void => {
      const v = view();
      rect(ctx, v.x, v.y, v.w, v.h, room.wall);
      rect(ctx, v.x, v.horizon - 2, v.w, v.y + v.h - v.horizon + 2, room.floor);
      ctx.save();
      ctx.beginPath();
      ctx.rect(v.x, v.y, v.w, v.h);
      ctx.clip();
      for (let gx = -3; gx <= 3; gx += 0.5) {
        const a = project(gx, 0, 0);
        const b = project(gx, 0, 9);
        pixelLine(ctx, a.sx, a.sy, b.sx, b.sy, room.grid);
      }
      for (const gz of [0.5, 1, 1.5, 2, 3, 4, 5, 6.5, 8]) rect(ctx, v.x, project(0, 0, gz).sy, v.w, 1, room.grid);
      drawDecor(ctx, room, v.x, v.y, v.w, v.horizon, t);
      // Dave's desk at the back
      const dk = project(-1.1, 0.75, daveZ() + 0.6);
      const dk2 = project(-0.2, 0.75, daveZ() + 0.6);
      const dkf = project(-1.1, 0, daveZ() + 0.6);
      rect(ctx, dk.sx, dk.sy, dk2.sx - dk.sx, 2, '#a07040');
      rect(ctx, dk.sx + 1, dk.sy + 2, 1, dkf.sy - dk.sy - 2, '#704820');
      rect(ctx, dk2.sx - 2, dk.sy + 2, 1, dkf.sy - dk.sy - 2, '#704820');
      const mon = dk.s * 0.3;
      rect(ctx, (dk.sx + dk2.sx) / 2 - mon / 2, dk.sy - mon * 0.8, mon, mon * 0.7, '#d0d0c0');
      rect(ctx, (dk.sx + dk2.sx) / 2 - mon / 2 + 1, dk.sy - mon * 0.8 + 1, mon - 2, mon * 0.7 - 2, DESK);
      // desk fan showing the wind
      const fanX = wind >= 0 ? v.x + 14 : v.x + v.w - 14;
      const fanY = v.horizon + 6;
      rect(ctx, fanX - 1, fanY, 3, 14, '#404040');
      rect(ctx, fanX - 6, fanY + 14, 13, 3, '#404040');
      pixelCircle(ctx, fanX, fanY, 8, '#404040');
      pixelCircle(ctx, fanX, fanY, 7, '#a0a0a0');
      const spin = t * (2 + Math.abs(wind) * 8);
      for (let i = 0; i < 3; i++) {
        const a = spin + (i * Math.PI * 2) / 3;
        pixelLine(ctx, fanX, fanY, fanX + Math.cos(a) * 6, fanY + Math.sin(a) * 6, '#ffffff', 2);
      }
      rect(ctx, fanX - 1, fanY - 1, 3, 3, DARK);
      if (Math.abs(wind) > 0.05) {
        for (let i = 0; i < Math.ceil(Math.abs(wind) * 2); i++) {
          const yy = v.horizon - 20 + ((i * 13) % 40);
          const xx = v.x + ((((t * 60 * Math.sign(wind) + i * 37) % v.w) + v.w) % v.w);
          rect(ctx, xx, yy, 6, 1, '#ffffff');
        }
      }
      ctx.restore();
    };

    const drawDaveNow = (): void => {
      const p = project(dave.x, 0, daveZ());
      const mood = dave.hurtT > 0 ? 'hurt' : dave.smugT > 0 || dave.sayT > 0 ? 'smug' : 'walk';
      drawDave(ctx, p.sx, p.sy, p.s, mood, t, dave.sayT > 0 ? 0 : dave.dir);
      if (dave.hurtT > 0 && ball?.bonked) {
        // the throwable sticks on his head for a moment
        drawToss(ctx, toss, p.sx, p.sy - p.s * 1.85, Math.max(2, BALL_R * p.s * 1.2), 0);
      }
    };

    const drawBubble = (): void => {
      if (dave.sayT <= 0 || !dave.say) return;
      const v = view();
      const p = project(dave.x, 1.9, daveZ());
      const lines = wrap(dave.say, 16);
      const bw = Math.max(...lines.map((l) => l.length)) * 6 + 8;
      const bh = lines.length * 9 + 6;
      const bx = clamp(p.sx - bw / 2, v.x + 2, v.x + v.w - bw - 2);
      const by = Math.max(v.y + 2, p.sy - bh - 8);
      rect(ctx, bx + 2, by + 2, bw, bh, 'rgba(0,0,0,0.35)');
      rect(ctx, bx, by, bw, bh, DARK);
      rect(ctx, bx + 1, by + 1, bw - 2, bh - 2, '#ffffe0');
      const tx = clamp(p.sx, bx + 4, bx + bw - 6);
      rect(ctx, tx, by + bh - 1, 4, 2, '#ffffe0');
      rect(ctx, tx + 1, by + bh + 1, 2, 2, '#ffffe0');
      rect(ctx, tx - 1, by + bh - 1, 1, 3, DARK);
      rect(ctx, tx + 3, by + bh + 1, 1, 3, DARK);
      lines.forEach((l, i) => drawText(ctx, l, bx + 4, by + 4 + i * 9, { color: TXT }));
    };

    const drawBin = (front: boolean): void => {
      const top = project(0, RIM_H, dist);
      const bot = project(0, 0, dist);
      const rw = RIM_R * top.s;
      const bw = RIM_R * 0.8 * bot.s;
      const rh = Math.max(2, rw * 0.3);
      if (!front) {
        ctx.fillStyle = '#303030';
        ctx.beginPath();
        ctx.ellipse(top.sx, top.sy, rw, rh, 0, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.fillStyle = '#707078';
      ctx.beginPath();
      ctx.moveTo(top.sx - rw, top.sy);
      ctx.lineTo(top.sx + rw, top.sy);
      ctx.lineTo(bot.sx + bw, bot.sy);
      ctx.lineTo(bot.sx - bw, bot.sy);
      ctx.closePath();
      ctx.fill();
      for (let i = -3; i <= 3; i++) pixelLine(ctx, top.sx + (rw * i) / 3.5, top.sy + 1, bot.sx + (bw * i) / 3.5, bot.sy - 1, '#505058');
      for (let k = 1; k < 4; k++) {
        const y = top.sy + ((bot.sy - top.sy) * k) / 4;
        const hw = rw + ((bw - rw) * k) / 4;
        rect(ctx, top.sx - hw, y, hw * 2, 1, '#505058');
      }
      ctx.strokeStyle = '#c8c8d0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(top.sx, top.sy, rw, rh, 0, 0, Math.PI);
      ctx.stroke();
      rect(ctx, top.sx - rw, top.sy - 1, 2, 2, '#e8e8f0');
      rect(ctx, top.sx + rw - 2, top.sy - 1, 2, 2, '#e8e8f0');
    };

    // Vertical power meter (Win95 progress style) with the bin's green band
    const drawMeter = (): void => {
      const v = view();
      const mh = v.h * 0.4;
      const mx = v.x + v.w - 13;
      const my = v.y + v.h - 10 - mh;
      bevel(mx - 2, my - 2, 12, mh + 4, true);
      rect(ctx, mx, my, 8, mh, '#ffffff');
      const by0 = my + mh * (1 - band[1]);
      const by1 = my + mh * (1 - band[0]);
      rect(ctx, mx, by0, 8, Math.max(2, by1 - by0), '#30d050');
      const p = dragPower();
      const fy = my + mh * (1 - p);
      // chunky progress blocks
      for (let y = my + mh - 3; y >= fy; y -= 4) rect(ctx, mx + 1, y, 6, 3, TITLE);
      const inBand = p >= band[0] && p <= band[1];
      rect(ctx, mx - 3, fy - 1, 14, 2, inBand ? '#00a000' : '#ff0000');
      drawText(ctx, 'PWR', mx + 4, my - 10, { color: TXT, align: 'center' });
    };

    const render = (dt: number): void => {
      const h = stage.h;
      const sh = shake.update(dt);
      rect(ctx, 0, 0, W, h, DESK);
      for (const [i, label] of [
        [0, 'BIN'],
        [1, 'MY PC'],
      ] as const) {
        const ix = 8 + i * 30;
        rect(ctx, ix + 4, 3, 12, 9, i ? '#c0c0c0' : '#d0d0d0');
        rect(ctx, ix + 5, 4, 10, 6, i ? '#008080' : '#a0a0a0');
        drawText(ctx, label, ix + 10, 13, { color: HI, align: 'center' });
      }
      ctx.save();
      ctx.translate(sh.x, sh.y);
      const r = win();
      bevel(r.x, r.y, r.w, r.h);
      rect(ctx, r.x + 3, r.y + 3, r.w - 6, 11, TITLE);
      drawText(ctx, 'CRUMPLE.EXE', r.x + 6, r.y + 5, { color: HI });
      for (let i = 0; i < 3; i++) {
        bevel(r.x + r.w - 13 - i * 10, r.y + 4, 9, 8);
        drawText(ctx, ['x', '', '_'][i], r.x + r.w - 11 - i * 10, r.y + 4, { color: TXT });
      }
      drawText(ctx, 'FILE EDIT TOSS', r.x + 6, r.y + 16, { color: TXT });
      const v = view();
      rect(ctx, v.x - 1, v.y - 1, v.w + 2, v.h + 2, SHADE);
      drawScene();
      ctx.save();
      ctx.beginPath();
      ctx.rect(v.x, v.y, v.w, v.h);
      ctx.clip();
      const drawBall = (): void => {
        if (ball) {
          for (let i = 0; i < ball.trail.length; i += 2) rect(ctx, ball.trail[i].x, ball.trail[i].y, 1, 1, '#ffffff');
          const p = project(ball.x, ball.y, ball.z);
          const sp = project(ball.x, 0, ball.z);
          rect(ctx, sp.sx - BALL_R * sp.s, sp.sy, BALL_R * 2 * sp.s, 1, 'rgba(0,0,0,0.3)');
          drawToss(ctx, toss, p.sx, p.sy, BALL_R * p.s, ball.spin);
        } else if (state === 'aim') {
          const p = dragPower();
          const dx = drag ? clamp((drag.x - drag.x0) * 0.25, -24, 24) : 0;
          const bob = drag ? 0 : Math.round(Math.sin(t * 3));
          drawToss(ctx, toss, v.cx + dx, v.y + v.h - 16 - p * 10 + bob, 9, 0.3);
          if (drag && p >= 0.04) {
            // opening arc preview (no wind): shows direction, not the landing
            const vv = speedFor(p, dist);
            const vx = aimVx(drag.x - drag.x0);
            for (let k = 1; k <= 7; k++) {
              const tt = k * 0.06;
              const q = project(vx * tt, Y0 + vv * 0.72 * tt - 0.5 * G * tt * tt, Z0 + vv * 0.7 * tt);
              rect(ctx, q.sx, q.sy, 2, 2, '#ffff00');
            }
          }
        }
      };
      const ballZ = ball ? ball.z : 0;
      const daveBehindBall = ball && ballZ > daveZ() && !ball.bonked;
      if (daveBehindBall) drawBall();
      drawDaveNow();
      const behindBin = ball && ballZ > dist && !ball.scored && !daveBehindBall;
      drawBin(false);
      if (behindBin) drawBall();
      drawBin(true);
      if (!behindBin && !daveBehindBall) drawBall();
      drawBubble();
      if (state === 'aim') drawMeter();
      ctx.restore();

      const sy = r.y + r.h - 15;
      bevel(r.x + 3, sy, 58, 12, true);
      drawText(ctx, `SCORE ${score}`, r.x + 6, sy + 3, { color: TXT });
      bevel(r.x + 63, sy, 50, 12, true);
      drawText(ctx, `${dist.toFixed(1)}M`, r.x + 66, sy + 3, { color: TXT });
      bevel(r.x + 115, sy, r.w - 118, 12, true);
      const arrow = wind > 0.05 ? '>' : wind < -0.05 ? '<' : '=';
      drawText(ctx, `W${arrow}${Math.abs(wind).toFixed(1)}`, r.x + 118, sy + 3, { color: TXT });
      for (let i = 0; i < 3; i++) {
        const ix = r.x + r.w - 10 - i * 10;
        pixelCircle(ctx, ix, r.y + 19, 3.5, i < errors ? '#ff0000' : SHADE);
        drawText(ctx, 'x', ix - 2, r.y + 16, { color: HI });
      }
      if (state === 'result' && !dialog) drawText(ctx, resultMsg, v.cx, v.y + v.h * 0.64, { color: '#ffff00', scale: 2, align: 'center', shadow: DARK });
      if (state === 'aim' && score === 0 && errors === 0 && !drag) {
        drawText(ctx, 'PULL UP TO POWER', v.cx - 6, v.y + v.h - 40, { color: HI, align: 'center', shadow: DARK });
        drawText(ctx, 'HIT THE GREEN, LET GO', v.cx - 6, v.y + v.h - 30, { color: HI, align: 'center', shadow: DARK });
      }
      if (dialog) {
        const dw = 150;
        const lines = wrap(dialog.text, 19);
        const dh = Math.max(58, 34 + lines.length * 9);
        const dx = (W - dw) / 2;
        const dy = h * 0.38;
        rect(ctx, dx + 3, dy + 3, dw, dh, DARK);
        bevel(dx, dy, dw, dh);
        rect(ctx, dx + 3, dy + 3, dw - 6, 11, TITLE);
        drawText(ctx, dialog.title, dx + 6, dy + 5, { color: HI });
        pixelCircle(ctx, dx + 16, dy + 28, 7, '#ff0000');
        drawText(ctx, 'x', dx + 14, dy + 25, { color: HI });
        lines.forEach((l, i) => drawText(ctx, l, dx + 28, dy + 20 + i * 9, { color: TXT }));
        bevel(dx + dw / 2 - 18, dy + dh - 15, 36, 12);
        drawText(ctx, 'OK', dx + dw / 2, dy + dh - 12, { color: TXT, align: 'center' });
      }
      ctx.restore();
      bevel(0, h - 14, W, 14);
      bevel(2, h - 12, 30, 10);
      drawText(ctx, 'GO', 17, h - 10, { color: TXT, align: 'center' });
      bevel(36, h - 12, 60, 10, true);
      drawText(ctx, 'CRUMPLE', 40, h - 10, { color: TXT });
      const clock = `${String(9 + Math.floor(score / 6)).padStart(2, '0')}:${String((score * 7) % 60).padStart(2, '0')}`;
      bevel(W - 36, h - 12, 34, 10, true);
      drawText(ctx, clock, W - 19, h - 10, { color: TXT, align: 'center' });
      if (streakFx > 0 && score % 5 === 0) drawText(ctx, `${score} IN A ROW!`, W / 2, h * 0.3, { color: '#ffff00', scale: 2, align: 'center', shadow: DARK });
    };

    const unbindP = bindPointer(
      stage,
      {
        down: (x, y) => {
          audio.unlock();
          if (state !== 'aim') return;
          drag = { x0: x, y0: y, x, y };
        },
        move: (x, y) => {
          if (!drag) return;
          const before = dragPower();
          drag.x = x;
          drag.y = y;
          const p = dragPower();
          const inB = (q: number): boolean => q >= band[0] && q <= band[1];
          if (inB(p) && !inB(before)) haptics.light(); // a tick when you enter the green
        },
        up: () => {
          if (drag && state === 'aim') throwBall();
          drag = null;
        },
      },
      container,
    );

    const loop = createFixedStepLoop(1 / 120, step, render);
    reset();
    return {
      start: () => {
        reset();
        loop.start();
      },
      pause: () => {
        drag = null;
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
        unbindP();
        stage.destroy();
      },
    };
  },
};
