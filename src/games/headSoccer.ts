// NOGGIN CUP — 1v1 big-head football in chunky 8-bit console style (NES-like palette, pixel buffer).
// Portrait: zoomed pitch + HUD band + big thumb pads. Landscape: wide pitch with a slim pad strip.
// Kicks use a forgiving sweep zone checked BEFORE body collisions, so running + kicking always connects.
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { haptics } from '../engine/haptics';
import { bindKeys, bindPointer, clamp, createStage, drawPanel, drawText, drawTextOutlined, Particles, pick, pixelCircle, pixelLine, rect, Shake, textWidth } from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const ID = 'head-soccer';

type Gear = 'none' | 'nemes' | 'crown' | 'headband' | 'beret' | 'helm' | 'cap';
type Shot = 'beam' | 'curve' | 'zigzag' | 'bolt' | 'meteor' | 'charge' | 'freeze';
interface Char {
  id: string;
  name: string;
  jersey: string;
  accent: string;
  skin: string;
  hair: string;
  gear: Gear;
  shot: Shot;
  shotName: string;
  unlock?: { kind: 'wins' | 'goals' | 'cups'; n: number };
}

const NES = {
  black: '#000000',
  ink: '#0d0d1a',
  white: '#fcfcfc',
  gold: '#f8b800',
  red: '#d82800',
  green: '#58f898',
  ui: '#0000a8',
};

const CHARS: Char[] = [
  { id: 'egypt', name: 'EGYPT', jersey: '#d82800', accent: '#f8b800', skin: '#c84c0c', hair: '#000000', gear: 'nemes', shot: 'beam', shotName: 'SUN LASER' },
  { id: 'amr', name: 'AMR', jersey: '#0d0d1a', accent: '#58f898', skin: '#fca044', hair: '#000000', gear: 'crown', shot: 'beam', shotName: 'CREATOR NOVA' },
  { id: 'brazil', name: 'BRAZIL', jersey: '#f8b800', accent: '#00a800', skin: '#ac7c00', hair: '#000000', gear: 'headband', shot: 'curve', shotName: 'SAMBA CURVE' },
  { id: 'japan', name: 'JAPAN', jersey: '#0058f8', accent: '#3cbcfc', skin: '#fcd8a8', hair: '#000000', gear: 'headband', shot: 'zigzag', shotName: 'SHURIKEN SPLIT' },
  { id: 'usa', name: 'USA', jersey: '#0000bc', accent: '#d82800', skin: '#fcd8a8', hair: '#883000', gear: 'cap', shot: 'bolt', shotName: 'THUNDER STRIKE' },
  { id: 'france', name: 'FRANCE', jersey: '#0058f8', accent: '#fcfcfc', skin: '#fcd8a8', hair: '#503000', gear: 'beret', shot: 'meteor', shotName: 'METEOR SLAM', unlock: { kind: 'wins', n: 1 } },
  { id: 'germany', name: 'GERMANY', jersey: '#fcfcfc', accent: '#f8b800', skin: '#fcd8a8', hair: '#f8b800', gear: 'none', shot: 'charge', shotName: 'IRON BULL', unlock: { kind: 'goals', n: 5 } },
  { id: 'spain', name: 'SPAIN', jersey: '#a80020', accent: '#f8b800', skin: '#e4a070', hair: '#000000', gear: 'none', shot: 'zigzag', shotName: 'CYCLONE', unlock: { kind: 'wins', n: 2 } },
  { id: 'argentina', name: 'ARGENTINA', jersey: '#3cbcfc', accent: '#fcfcfc', skin: '#e4a070', hair: '#202020', gear: 'headband', shot: 'zigzag', shotName: 'TANGO BLADE', unlock: { kind: 'goals', n: 10 } },
  { id: 'england', name: 'ENGLAND', jersey: '#fcfcfc', accent: '#d82800', skin: '#fcd8a8', hair: '#883000', gear: 'crown', shot: 'bolt', shotName: 'ROYAL STORM', unlock: { kind: 'wins', n: 3 } },
  { id: 'italy', name: 'ITALY', jersey: '#0058f8', accent: '#00a800', skin: '#e4a070', hair: '#000000', gear: 'none', shot: 'curve', shotName: 'AZZURRI CURVE', unlock: { kind: 'goals', n: 15 } },
  { id: 'portugal', name: 'PORTUGAL', jersey: '#a80020', accent: '#f8b800', skin: '#e4a070', hair: '#000000', gear: 'none', shot: 'beam', shotName: 'SOLAR BEAM', unlock: { kind: 'wins', n: 4 } },
  { id: 'morocco', name: 'MOROCCO', jersey: '#d82800', accent: '#00a800', skin: '#c87c4c', hair: '#000000', gear: 'none', shot: 'zigzag', shotName: 'ATLAS TORNADO', unlock: { kind: 'cups', n: 1 } },
  { id: 'canada', name: 'CANADA', jersey: '#d82800', accent: '#a4e4fc', skin: '#fcd8a8', hair: '#883000', gear: 'cap', shot: 'freeze', shotName: 'GLACIER SLAM', unlock: { kind: 'goals', n: 20 } },
  { id: 'sweden', name: 'SWEDEN', jersey: '#f8b800', accent: '#3cbcfc', skin: '#fcd8a8', hair: '#f8d878', gear: 'helm', shot: 'freeze', shotName: 'ICE HAMMER', unlock: { kind: 'wins', n: 6 } },
  { id: 'mexico', name: 'MEXICO', jersey: '#005800', accent: '#d82800', skin: '#ac7c00', hair: '#000000', gear: 'none', shot: 'meteor', shotName: 'VOLCANO', unlock: { kind: 'cups', n: 2 } },
  { id: 'nigeria', name: 'NIGERIA', jersey: '#00a800', accent: '#f8d878', skin: '#7c3c1c', hair: '#000000', gear: 'none', shot: 'bolt', shotName: 'EAGLE BOLT', unlock: { kind: 'wins', n: 8 } },
  { id: 'korea', name: 'KOREA', jersey: '#e40058', accent: '#3cbcfc', skin: '#fcd8a8', hair: '#000000', gear: 'headband', shot: 'beam', shotName: 'DRAGON GATE', unlock: { kind: 'goals', n: 30 } },
  { id: 'netherlands', name: 'HOLLAND', jersey: '#f87858', accent: '#fcfcfc', skin: '#fcd8a8', hair: '#ac7c00', gear: 'none', shot: 'zigzag', shotName: 'ORANGE VORTEX', unlock: { kind: 'wins', n: 10 } },
  { id: 'iceland', name: 'ICELAND', jersey: '#0000bc', accent: '#a4e4fc', skin: '#fcd8a8', hair: '#f8d878', gear: 'helm', shot: 'freeze', shotName: 'SUBZERO WAVE', unlock: { kind: 'cups', n: 3 } },
];

const unlockText = (c: Char): string => {
  if (!c.unlock) return 'READY';
  const { kind, n } = c.unlock;
  return kind === 'wins' ? `WIN ${n} MATCHES` : kind === 'goals' ? `SCORE ${n} GOALS` : `WIN ${n} CUP${n > 1 ? 'S' : ''}`;
};

// ---------- Stadiums ----------
interface Stadium {
  sky: string;
  stands: string;
  crowd: string[];
  seat: string;
  rail: string;
  board: [string, string];
  boardText: [string, string];
  grass: [string, string];
  ground: string;
  line: string;
  net: string;
  extra?: 'lights' | 'snow' | 'sea' | 'none';
}
const STADIUMS: Record<string, Stadium> = {
  day: { sky: '#3cbcfc', stands: '#0000a8', crowd: ['#f87858', '#f8b800', '#fcfcfc', '#58f898', '#a4e4fc'], seat: '#0058f8', rail: '#0d0d1a', board: ['#d82800', '#0d0d1a'], boardText: ['NOGGIN', 'CUP 8BIT'], grass: ['#00a800', '#38b800'], ground: '#005800', line: '#fcfcfc', net: '#bcbcbc' },
  night: { sky: '#0d0d1a', stands: '#202040', crowd: ['#f8b800', '#fcfcfc', '#d82800', '#3cbcfc', '#58f898'], seat: '#303060', rail: '#000000', board: ['#0058f8', '#000000'], boardText: ['NIGHT', 'MATCH'], grass: ['#005800', '#007800'], ground: '#003800', line: '#e0e0e0', net: '#7c7c7c', extra: 'lights' },
  snow: { sky: '#bcbcfc', stands: '#5c5c8c', crowd: ['#d82800', '#fcfcfc', '#0058f8', '#f8b800', '#00a800'], seat: '#7c7cbc', rail: '#3c3c6c', board: ['#0058f8', '#fcfcfc'], boardText: ['FROST', 'CUP'], grass: ['#58b878', '#78c898'], ground: '#fcfcfc', line: '#d82800', net: '#fcfcfc', extra: 'snow' },
  beach: { sky: '#fcd8a8', stands: '#0088a8', crowd: ['#f87858', '#f8b800', '#fcfcfc', '#e40058', '#58f898'], seat: '#00a8c8', rail: '#ac7c00', board: ['#e40058', '#f8b800'], boardText: ['SANDY', 'KICKS'], grass: ['#f8d878', '#fce4a0'], ground: '#e4a070', line: '#fcfcfc', net: '#fcfcfc', extra: 'sea' },
  pocket: { sky: '#9bbc0f', stands: '#306230', crowd: ['#0f380f', '#8bac0f', '#9bbc0f'], seat: '#0f380f', rail: '#0f380f', board: ['#0f380f', '#306230'], boardText: ['POCKET', 'LEAGUE'], grass: ['#8bac0f', '#9bbc0f'], ground: '#306230', line: '#0f380f', net: '#306230' },
};

// ---------- Balls ----------
type BallSkin = 'classic' | 'leather' | 'beach' | 'fire' | 'gold' | 'planet' | 'eye';
function drawBallSkin(g: CanvasRenderingContext2D, bx: number, by: number, r: number, skin: BallSkin, spin: number, hot: boolean): void {
  bx = Math.round(bx);
  by = Math.round(by);
  const fr = Math.floor(spin) & 3;
  const spots = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  const s = spots[fr];
  pixelCircle(g, bx, by, r + 0.5, NES.ink);
  const base: Record<BallSkin, string> = { classic: NES.white, leather: '#ac5c1c', beach: '#fcfcfc', fire: '#f87800', gold: '#f8b800', planet: '#0058f8', eye: '#fcfcfc' };
  pixelCircle(g, bx, by, r - 0.5, hot ? NES.gold : base[skin]);
  const u = Math.max(1, Math.round(r / 2.2));
  switch (skin) {
    case 'classic':
      rect(g, bx + s[0] * u - 1, by + s[1] * u - 1, 2, 2, NES.ink);
      rect(g, bx - 1, by - 1, 2, 2, NES.ink);
      break;
    case 'leather':
      rect(g, bx - r + 1, by, r * 2 - 2, 1, '#fcd8a8');
      rect(g, bx + s[0] * u, by - u, 1, u * 2, '#fcd8a8');
      break;
    case 'beach':
      rect(g, bx - r + 1, by - u, r * 2 - 2, u, '#d82800');
      rect(g, bx - r + 1, by + 1, r * 2 - 2, u, '#0058f8');
      rect(g, bx + s[0], by + s[1], 2, 2, '#f8b800');
      break;
    case 'fire':
      rect(g, bx + s[0] * u - 1, by + s[1] * u - 1, 2, 2, '#f8d878');
      rect(g, bx - 1, by - 1, 2, 2, '#d82800');
      break;
    case 'gold':
      rect(g, bx - u, by - u, 2, 1, '#fcfcfc');
      rect(g, bx + s[0] * u - 1, by + s[1] * u - 1, 2, 2, '#ac7c00');
      break;
    case 'planet':
      rect(g, bx + s[0] * u - 2, by + s[1] * u - 1, 3, 2, '#00a800');
      rect(g, bx - s[0] * u, by - s[1] * u, 2, 2, '#00a800');
      break;
    case 'eye':
      pixelCircle(g, bx + s[0], by + s[1], r * 0.5, '#0058f8');
      rect(g, bx + s[0], by + s[1], 1, 1, NES.ink);
      break;
  }
}
const BALL_TRAIL: Record<BallSkin, string[] | null> = { classic: null, leather: null, beach: null, fire: ['#f87800', '#d82800', '#f8d878'], gold: ['#f8b800', '#fcfcfc'], planet: ['#a4e4fc'], eye: null };

// ---------- Field constants ----------
const FLOOR = 112;
const GOAL_W = 20;
const BAR_Y = FLOOR - 44;
const HEAD_R = 10;
const BALL_R = 4.5;
const MOVE = 128;
const ACCEL = 1500;
const JUMP = -285;
const GRAV = 860;
const BALL_G = 470;
const KICK_T = 0.2;

interface Fighter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: 1 | -1;
  kickT: number;
  kickHit: boolean;
  power: number;
  frozen: number;
  stun: number;
  ch: Char;
  cheer: number;
}

type Diff = 'easy' | 'pro' | 'legend';
const DIFF: Record<Diff, { speed: number; react: number; aim: number }> = {
  easy: { speed: 0.62, react: 0.26, aim: 0.5 },
  pro: { speed: 0.84, react: 0.13, aim: 0.8 },
  legend: { speed: 1.0, react: 0.05, aim: 1 },
};

const makeFighter = (ch: Char, x: number, dir: 1 | -1): Fighter => ({ x, y: FLOOR, vx: 0, vy: 0, dir, kickT: 0, kickHit: false, power: 0, frozen: 0, stun: 0, ch, cheer: 0 });

const footPos = (f: Fighter): { x: number; y: number } => {
  const k = f.kickT > 0 ? Math.sin((1 - f.kickT / KICK_T) * Math.PI) : 0;
  return { x: f.x + f.dir * (3 + k * 10), y: f.y - 3 - k * 8 };
};

function drawFighter(g: CanvasRenderingContext2D, f: Fighter, t: number): void {
  const x = Math.round(f.x);
  const y = Math.round(f.y);
  const c = f.ch;
  const bob = f.cheer > 0 ? -Math.abs(Math.round(Math.sin(t * 16) * 3)) : 0;
  // running legs alternate when moving
  const step = Math.abs(f.vx) > 10 && f.y >= FLOOR ? (Math.floor(t * 12) % 2 ? 1 : -1) : 0;
  rect(g, x - 4, y - 11 + bob, 9, 7, c.jersey);
  rect(g, x - 4, y - 5 + bob, 9, 2, c.accent);
  rect(g, x - 3 - step, y - 3, 2, 3, NES.white);
  const fp = footPos(f);
  pixelLine(g, x + f.dir, y - 4, fp.x, fp.y, c.skin, 2);
  rect(g, fp.x - 2 + f.dir, fp.y - 1, 4, 3, NES.ink);
  const hx = x;
  const hy = y - 20 + bob;
  pixelCircle(g, hx, hy, HEAD_R + 0.4, NES.ink);
  pixelCircle(g, hx, hy, HEAD_R - 0.6, c.skin);
  for (let r = -HEAD_R + 1; r < -3; r++) {
    const half = Math.floor(Math.sqrt(Math.max(0, (HEAD_R - 0.6) ** 2 - r * r)));
    rect(g, hx - half, hy + r, half * 2 + 1, 1, c.hair);
  }
  switch (c.gear) {
    case 'nemes':
      rect(g, hx - 11, hy - 6, 22, 3, c.accent);
      for (let i = -10; i < 11; i += 3) rect(g, hx + i, hy - 5, 1, 1, c.jersey);
      rect(g, hx - 12, hy - 5, 3, 12, c.accent);
      rect(g, hx + 9, hy - 5, 3, 12, c.accent);
      break;
    case 'crown':
      rect(g, hx - 6, hy - 12, 12, 3, NES.gold);
      for (const dx of [-6, -1, 4]) rect(g, hx + dx, hy - 15, 2, 3, NES.gold);
      break;
    case 'headband':
      rect(g, hx - 10, hy - 5, 20, 2, c.accent);
      rect(g, hx - f.dir * 11, hy - 5, 4, 1, c.accent);
      rect(g, hx - f.dir * 13, hy - 4, 3, 1, c.accent);
      break;
    case 'beret':
      rect(g, hx - 8, hy - 11, 14, 4, c.jersey);
      rect(g, hx - 1, hy - 13, 2, 2, c.jersey);
      break;
    case 'helm':
      rect(g, hx - 9, hy - 10, 18, 5, '#bcbcbc');
      rect(g, hx - 12, hy - 15, 3, 6, NES.white);
      rect(g, hx + 9, hy - 15, 3, 6, NES.white);
      break;
    case 'cap':
      rect(g, hx - 9, hy - 10, 18, 5, c.jersey);
      rect(g, hx + (f.dir > 0 ? 6 : -13), hy - 6, 7, 2, c.jersey);
      break;
    default:
      break;
  }
  const ex = hx + f.dir * 4;
  if (f.frozen > 0) pixelCircle(g, hx, hy, HEAD_R + 1, 'rgba(164,228,252,0.55)');
  if (f.stun > 0) {
    rect(g, ex - 2, hy - 1, 1, 1, NES.ink);
    rect(g, ex, hy - 1, 1, 1, NES.ink);
    for (let i = 0; i < 3; i++) rect(g, hx - 6 + ((i * 6 + Math.floor(t * 20)) % 12), hy - 14, 2, 2, NES.gold);
  } else {
    rect(g, ex - 2, hy - 2, 4, 4, NES.white);
    rect(g, ex + (f.dir > 0 ? 0 : -1), hy - 1, 2, 2, NES.ink);
  }
  rect(g, hx + f.dir * 2 - 2, hy + 5, 5, 1, f.cheer > 0 ? NES.ink : '#883000');
  if (f.cheer > 0) rect(g, hx + f.dir * 2 - 1, hy + 6, 3, 2, '#d82800');
}

// ---------- Shop ----------
const stadiumPreview = (s: Stadium, g: CanvasRenderingContext2D, w: number, h: number): void => {
  g.imageSmoothingEnabled = false;
  rect(g, 0, 0, w, h, s.sky);
  rect(g, 0, h * 0.18, w, h * 0.32, s.stands);
  for (let row = 0; row < 3; row++) for (let x = 3; x < w; x += 6) rect(g, x, h * 0.22 + row * 8, 3, 3, s.crowd[(x + row * 3) % s.crowd.length]);
  rect(g, 0, h * 0.5, w, 6, s.board[0]);
  for (let x = 0; x < w; x += 20) rect(g, x, h * 0.5 + 6, 20, h * 0.32, (x / 20) % 2 ? s.grass[0] : s.grass[1]);
  rect(g, 0, h * 0.82, w, h, s.ground);
  rect(g, 0, h * 0.82, w, 2, s.line);
  rect(g, 0, h * 0.5, 14, 2, '#fcfcfc');
  rect(g, 12, h * 0.5, 2, h * 0.32, '#fcfcfc');
  if (s.extra === 'lights') for (const lx of [w * 0.2, w * 0.8]) rect(g, lx - 6, 4, 12, 5, '#f8f8a0');
  if (s.extra === 'sea') rect(g, 0, h * 0.12, w, 5, '#0088f8');
  if (s.extra === 'snow') for (let i = 0; i < 18; i++) rect(g, (i * 37) % w, (i * 23) % (h * 0.6), 2, 2, '#fcfcfc');
};
const ballItem = (id: BallSkin, name: string, price: number): ShopItem => ({
  id: `ball_${id}`,
  cat: 'ball',
  name,
  price,
  draw: (g, w, h) => {
    rect(g, 0, 0, w, h, '#3cbcfc');
    rect(g, 0, h * 0.75, w, h, '#00a800');
    drawBallSkin(g, w / 2, h * 0.45, Math.min(w, h) * 0.26, id, 0, false);
  },
});
const stadiumItem = (id: string, name: string, price: number): ShopItem => ({ id: `std_${id}`, cat: 'std', name, price, draw: (g, w, h) => stadiumPreview(STADIUMS[id], g, w, h) });
const heroItem = (c: Char, price: number): ShopItem => ({
  id: `hero_${c.id}`,
  cat: 'hero',
  name: c.name,
  price,
  desc: c.unlock ? `${c.shotName} · or ${unlockText(c).toLowerCase()}` : c.shotName,
  draw: (g, w, h) => {
    rect(g, 0, 0, w, h, '#0000a8');
    g.save();
    g.translate(w / 2, h * 0.9);
    g.scale(2, 2);
    drawFighter(g, makeFighter(c, 0, 1), 0);
    g.restore();
  },
});
const HERO_PRICE = (c: Char): number => (!c.unlock ? 0 : c.unlock.kind === 'cups' ? 900 + c.unlock.n * 150 : c.unlock.kind === 'wins' ? 200 + c.unlock.n * 60 : 180 + c.unlock.n * 18);

export const headSoccerShop: ShopSpec = {
  currency: 'caps',
  categories: [
    { id: 'hero', label: 'Heroes' },
    { id: 'ball', label: 'Balls' },
    { id: 'std', label: 'Stadiums' },
  ],
  items: [
    ...CHARS.map((c) => heroItem(c, HERO_PRICE(c))),
    ballItem('classic', 'Classic', 0),
    ballItem('leather', 'Old Leather', 120),
    ballItem('beach', 'Beach Ball', 150),
    ballItem('eye', 'Eyeball', 220),
    ballItem('planet', 'Planet', 300),
    ballItem('fire', 'Fireball', 420),
    ballItem('gold', 'Golden Ball', 700),
    stadiumItem('day', 'Day Bowl', 0),
    stadiumItem('night', 'Night Match', 260),
    stadiumItem('snow', 'Frost Park', 300),
    stadiumItem('beach', 'Sandy Arena', 300),
    stadiumItem('pocket', 'Pocket League', 450),
  ],
  defaults: [...CHARS.filter((c) => !c.unlock).map((c) => `hero_${c.id}`), 'ball_classic', 'std_day'],
  roulette: { price: 150 },
};

export const headSoccerGame: GameModule = {
  shop: headSoccerShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const r0 = container.getBoundingClientRect();
    const portrait = r0.height > r0.width * 1.1;
    // Portrait: a 136-wide camera window follows the ball over a 232-wide pitch (players ~60% bigger),
    // HUD band on top, minimap + big thumb pads at the bottom.
    const stage = portrait
      ? createStage(container, { width: 136, height: 276, flex: 'height', flexMin: 240, flexMax: 320, border: NES.black })
      : createStage(container, { width: 256, height: 148, flex: 'width', flexMin: 220, flexMax: 330, border: NES.black });
    const ctx = stage.ctx;
    const shake = new Shake(() => storage.getSettings().reduceMotion);
    const fx = new Particles();

    const stat = (k: string): number => Number(storage.getEquipped(k, '0')) || 0;
    const setStat = (k: string, v: number): void => storage.setEquipped(k, String(v));
    const heroOwned = (c: Char): boolean => shop.owns(ID, headSoccerShop, headSoccerShop.items.find((i) => i.id === `hero_${c.id}`)!);
    const isUnlocked = (c: Char): boolean => {
      if (!c.unlock) return true;
      if (storage.getUnlocks('hs_chars').includes(c.id) || heroOwned(c)) return true;
      const { kind, n } = c.unlock;
      const v = kind === 'wins' ? stat('hs_wins') : kind === 'goals' ? stat('hs_goals') : stat('hs_tourwins');
      if (v >= n) {
        storage.addUnlock('hs_chars', c.id);
        shop.grant(ID, `hero_${c.id}`);
        return true;
      }
      return false;
    };
    // Sync legacy challenge unlocks into the shop so they show as owned there
    for (const c of CHARS) if (c.unlock && storage.getUnlocks('hs_chars').includes(c.id)) shop.grant(ID, `hero_${c.id}`);

    let charIdx = Math.max(0, CHARS.findIndex((c) => c.id === storage.getEquipped('hs_char', 'egypt')));
    let std = STADIUMS.day;
    let ballSkin: BallSkin = 'classic';
    const applyCosmetics = (): void => {
      std = STADIUMS[equippedItem(ID, headSoccerShop, 'std').id.slice(4)] ?? STADIUMS.day;
      ballSkin = equippedItem(ID, headSoccerShop, 'ball').id.slice(5) as BallSkin;
      if (state === 'menu') {
        const hid = storage.getEquipped(`${ID}:hero`, '');
        const i = CHARS.findIndex((c) => `hero_${c.id}` === hid);
        if (i >= 0 && isUnlocked(CHARS[i])) charIdx = i;
      }
    };

    let mode: 'quick' | 'cup' = 'cup';
    let diff: Diff = 'pro';
    let cupRound = 1;
    let state: 'menu' | 'kickoff' | 'play' | 'goal' | 'end' = 'menu';
    let stateT = 0;
    let t = 0;
    let clock = 60;
    let golden = false;
    let p1!: Fighter;
    let p2!: Fighter;
    let ball = { x: 0, y: 0, vx: 0, vy: 0, spin: 0, shot: null as Shot | null, shotT: 0, owner: 0 };
    let goals = [0, 0];
    let lastScorer = 0;
    let banner = '';
    let aiThink = 0;
    let aiWantJump = false;
    let aiWantKick = false;
    let aiTargetX = 0;
    let unlockedMsg = '';
    let kickBuf = 0;
    const input = { left: false, right: false, jump: false };
    applyCosmetics();

    const W = (): number => (portrait ? 232 : stage.w); // world (pitch) width
    const VW = (): number => stage.w; // view width
    let cam = 0;
    // Layout: field is drawn at FY; pads live at the bottom
    const FY = (): number => (portrait ? 34 : 0);
    const padTop = (): number => (portrait ? stage.h - 80 : FY() + FLOOR + 3);
    const padH = (): number => (portrait ? 74 : Math.min(30, stage.h - padTop() - 4));

    const opponentFor = (): Char => pick(CHARS.filter((c) => c.id !== CHARS[charIdx].id));
    const roundDiff = (): Diff => (mode === 'cup' ? (['easy', 'pro', 'legend'] as Diff[])[cupRound - 1] : diff);

    const placeKickoff = (): void => {
      p1.x = W() * 0.3;
      p1.y = FLOOR;
      p1.vx = p1.vy = 0;
      p2.x = W() * 0.7;
      p2.y = FLOOR;
      p2.vx = p2.vy = 0;
      p1.frozen = p2.frozen = p1.stun = p2.stun = 0;
      ball = { x: W() / 2, y: 40, vx: lastScorer === 1 ? 20 : lastScorer === 2 ? -20 : 0, vy: 0, spin: 0, shot: null, shotT: 0, owner: 0 };
      state = 'kickoff';
      stateT = 0;
    };

    const startMatch = (): void => {
      storage.setEquipped('hs_char', CHARS[charIdx].id);
      shop.equip(ID, 'hero', `hero_${CHARS[charIdx].id}`);
      p1 = makeFighter(CHARS[charIdx], 0, 1);
      p2 = makeFighter(opponentFor(), 0, -1);
      goals = [0, 0];
      clock = 60;
      golden = false;
      lastScorer = 0;
      fx.clear();
      placeKickoff();
      audio.play('whistle');
    };

    const toMenu = (): void => {
      state = 'menu';
      stateT = 0;
      cupRound = 1;
      applyCosmetics();
      callbacks.onScore(0);
    };

    // ---------- physics ----------
    const moveFighter = (f: Fighter, left: boolean, right: boolean, jump: boolean, kick: boolean, speedMul: number, dt: number): void => {
      f.kickT = Math.max(0, f.kickT - dt);
      f.cheer = Math.max(0, f.cheer - dt);
      if (f.frozen > 0) {
        f.frozen -= dt;
        left = right = jump = kick = false;
      }
      if (f.stun > 0) {
        f.stun -= dt;
        left = right = jump = kick = false;
      }
      const want = ((right ? 1 : 0) - (left ? 1 : 0)) * MOVE * speedMul;
      const a = ACCEL * (f.y < FLOOR ? 0.7 : 1) * dt;
      f.vx = f.vx < want ? Math.min(want, f.vx + a) : Math.max(want, f.vx - a);
      if (jump && f.y >= FLOOR) {
        f.vy = JUMP;
        audio.play('jump');
      }
      if (kick && f.kickT <= 0) {
        f.kickT = KICK_T;
        f.kickHit = false;
        audio.play('swish');
      }
      f.vy += GRAV * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.y >= FLOOR) {
        f.y = FLOOR;
        f.vy = 0;
      }
      f.x = clamp(f.x, GOAL_W + 6, W() - GOAL_W - 6);
      f.power = Math.min(100, f.power + dt * 3.5);
    };

    const headPos = (f: Fighter): { x: number; y: number } => ({ x: f.x, y: f.y - 20 });

    const firePower = (f: Fighter, idx: number): void => {
      f.power = 0;
      const s = f.ch.shot;
      ball.shot = s;
      ball.shotT = 1.6;
      ball.owner = idx;
      const d = f.dir;
      shake.add(2, 0.2);
      haptics.heavy();
      audio.play('boost');
      banner = f.ch.shotName;
      switch (s) {
        case 'beam':
        case 'freeze':
          ball.vx = d * 460;
          ball.vy = -20;
          break;
        case 'curve':
          ball.vx = d * 360;
          ball.vy = -150;
          break;
        case 'zigzag':
          ball.vx = d * 330;
          ball.vy = -60;
          break;
        case 'bolt':
          ball.vx = d * 280;
          ball.vy = -380;
          break;
        case 'meteor':
          ball.vx = d * 220;
          ball.vy = -440;
          break;
        case 'charge':
          ball.vx = d * 500;
          ball.vy = 0;
          ball.y = FLOOR - BALL_R - 1;
          break;
      }
    };

    const collideBallCircle = (cx: number, cy: number, r: number, f: Fighter, idx: number, boost: number): boolean => {
      const dx = ball.x - cx;
      const dy = ball.y - cy;
      const d = Math.hypot(dx, dy);
      const min = r + BALL_R;
      if (d >= min || d === 0) return false;
      const nx = dx / d;
      const ny = dy / d;
      ball.x = cx + nx * min;
      ball.y = cy + ny * min;
      const rvx = ball.vx - f.vx;
      const rvy = ball.vy - f.vy;
      const dot = rvx * nx + rvy * ny;
      if (dot < 0) {
        ball.vx -= 1.8 * dot * nx;
        ball.vy -= 1.8 * dot * ny;
      }
      ball.vx += f.vx * 0.6 + nx * boost;
      ball.vy += Math.min(0, f.vy * 0.5) + ny * boost;
      if (ball.shot && ball.owner !== idx) {
        if (ball.shot === 'freeze') f.frozen = 1.6;
        else f.stun = 0.6;
        fx.burst(ball.x, ball.y, 10, ['#fcfcfc', f.ch.accent], 60, 0.4, 1, 0);
        ball.shot = null;
      }
      // only real impacts charge power / make a sound (resting contact used to fill the bar instantly)
      if (dot < -40) {
        f.power = Math.min(100, f.power + 5);
        audio.play('kick');
      }
      return true;
    };

    // Kick sweep: a generous zone in front of the fighter, from boot to chest height
    const tryKick = (f: Fighter, idx: number): boolean => {
      if (f.kickT <= 0 || f.kickHit) return false;
      const fp = footPos(f);
      const rel = (ball.x - f.x) * f.dir;
      const inSweep = rel > -4 && rel < 20 && ball.y > f.y - 26 && ball.y < f.y + 2;
      if (!inSweep && Math.hypot(ball.x - fp.x, ball.y - fp.y) > BALL_R + 9) return false;
      f.kickHit = true;
      if (f.power >= 100) firePower(f, idx);
      else {
        const lift = ball.y < f.y - 14 ? -120 : -200;
        ball.vx = f.dir * 300 + f.vx * 0.6;
        ball.vy = lift - Math.random() * 40;
        ball.x = f.x + f.dir * Math.max(rel, 8);
        f.power = Math.min(100, f.power + 12);
        audio.play('kick');
      }
      haptics.light();
      fx.burst(ball.x, ball.y, 6, ['#fcfcfc'], 60, 0.25, 1, 0);
      return true;
    };

    const stepBall = (dt: number): void => {
      const w = W();
      if (ball.shot) {
        ball.shotT -= dt;
        if (ball.shot === 'curve') ball.vy += 280 * dt;
        else if (ball.shot === 'zigzag') ball.vy = Math.sin(ball.shotT * 22) * 190;
        else if (ball.shot === 'bolt' && ball.vy > -40) ball.vy = 400;
        else if (ball.shot === 'meteor' && ball.vy > 0) ball.vy += 950 * dt;
        else if (ball.shot !== 'charge' && ball.shot !== 'beam' && ball.shot !== 'freeze') ball.vy += BALL_G * dt;
        if (Math.random() < 0.9) {
          const ch = (ball.owner === 1 ? p1 : p2).ch;
          fx.add({ x: ball.x, y: ball.y, vx: -ball.vx * 0.1, vy: -ball.vy * 0.1, life: 0.3, color: Math.random() < 0.5 ? ch.accent : ch.jersey, size: 2 });
        }
        if (ball.shotT <= 0) ball.shot = null;
      } else {
        ball.vy += BALL_G * dt;
        const tr = BALL_TRAIL[ballSkin];
        if (tr && Math.hypot(ball.vx, ball.vy) > 150 && Math.random() < 0.6) fx.add({ x: ball.x, y: ball.y, vx: 0, vy: -10, life: 0.25, color: tr[Math.floor(Math.random() * tr.length)], size: 1 });
      }
      ball.vx *= 1 - 0.15 * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.spin += ball.vx * dt * 0.2;

      if (ball.y > FLOOR - BALL_R) {
        ball.y = FLOOR - BALL_R;
        if (ball.vy > 60) audio.play('hop');
        ball.vy = -Math.abs(ball.vy) * 0.62;
        ball.vx *= 0.92;
        if (ball.shot === 'meteor' || ball.shot === 'bolt') {
          shake.add(3, 0.25);
          fx.burst(ball.x, FLOOR, 12, ['#f8b800', '#d82800'], 70, 0.4, 1, 200);
        }
      }
      if (ball.y < -20 + BALL_R) {
        ball.y = -20 + BALL_R;
        ball.vy = Math.abs(ball.vy) * 0.6;
      }
      for (const side of [0, 1]) {
        const barX0 = side === 0 ? 0 : w - GOAL_W;
        const barX1 = side === 0 ? GOAL_W : w;
        if (ball.x + BALL_R > barX0 && ball.x - BALL_R < barX1 && Math.abs(ball.y - BAR_Y) < BALL_R + 1.5) {
          ball.vy = ball.y < BAR_Y ? -Math.abs(ball.vy) * 0.7 - 20 : Math.abs(ball.vy) * 0.7;
          ball.y = ball.y < BAR_Y ? BAR_Y - BALL_R - 1.6 : BAR_Y + BALL_R + 1.6;
          audio.play('woodHit');
        }
        const inMouth = ball.y > BAR_Y + 2;
        if (inMouth && (side === 0 ? ball.x < GOAL_W - BALL_R : ball.x > w - GOAL_W + BALL_R)) {
          scoreGoal(side === 0 ? 2 : 1);
          return;
        }
      }
      if (ball.x < BALL_R) {
        ball.x = BALL_R;
        ball.vx = Math.abs(ball.vx) * 0.7;
      }
      if (ball.x > w - BALL_R) {
        ball.x = w - BALL_R;
        ball.vx = -Math.abs(ball.vx) * 0.7;
      }
      [p1, p2].forEach((f, i) => {
        const idx = i + 1;
        if (tryKick(f, idx)) return; // a connected kick wins over body bumps this frame
        const hp = headPos(f);
        if (collideBallCircle(hp.x, hp.y, HEAD_R, f, idx, 40)) ball.vx += f.dir * 55;
        collideBallCircle(f.x, f.y - 7, 5, f, idx, 20);
      });
      const sp = Math.hypot(ball.vx, ball.vy);
      const cap = ball.shot ? 540 : 400;
      if (sp > cap) {
        ball.vx *= cap / sp;
        ball.vy *= cap / sp;
      }
    };

    const scoreGoal = (who: 1 | 2): void => {
      goals[who - 1]++;
      lastScorer = who;
      state = 'goal';
      stateT = 0;
      banner = who === 1 ? 'GOAL!' : 'CPU SCORES';
      (who === 1 ? p1 : p2).cheer = 1.5;
      shake.add(4, 0.35);
      audio.play(who === 1 ? 'victory' : 'hurt');
      haptics.medium();
      fx.burst(ball.x, ball.y, 26, ['#f8b800', '#fcfcfc', '#d82800', '#3cbcfc'], 120, 0.9, 1, 160);
      ball.vx = 0;
      ball.vy = 0;
    };

    const finishMatch = (): void => {
      state = 'end';
      stateT = 0;
      const won = goals[0] > goals[1];
      const gd = goals[0] - goals[1];
      setStat('hs_goals', stat('hs_goals') + goals[0]);
      if (won) setStat('hs_wins', stat('hs_wins') + 1);
      const cupWon = won && mode === 'cup' && cupRound === 3;
      if (cupWon) setStat('hs_tourwins', stat('hs_tourwins') + 1);
      const newly = CHARS.filter((c) => c.unlock && !storage.getUnlocks('hs_chars').includes(c.id) && !heroOwned(c) && isUnlocked(c));
      unlockedMsg = newly.length ? `UNLOCKED ${newly.map((c) => c.name).join(' ')}` : '';
      const score = Math.max(0, goals[0] * 100 + gd * 50 + (won ? 500 : 0) + (mode === 'cup' ? (cupRound - 1) * 300 : 0));
      audio.play(won ? 'victory' : 'gameover');
      const label =
        mode === 'cup'
          ? won
            ? cupRound === 3
              ? `CUP CHAMPION ${goals[0]}-${goals[1]}`
              : `Round ${cupRound} won ${goals[0]}-${goals[1]}`
            : `Knocked out in round ${cupRound}`
          : `${won ? 'Win' : goals[0] === goals[1] ? 'Draw' : 'Loss'} ${goals[0]}-${goals[1]}`;
      const coins = goals[0] * 6 + (won ? 30 + (mode === 'cup' ? cupRound * 15 : 0) : 5);
      window.setTimeout(() => {
        callbacks.onGameOver({
          score,
          won,
          coins,
          label: unlockedMsg ? `${label} · ${unlockedMsg}` : label,
          medal: cupWon ? 'Golden Cup' : undefined,
          nextLevel:
            mode === 'cup' && won && cupRound < 3
              ? () => {
                  cupRound++;
                  startMatch();
                }
              : undefined,
        });
      }, 1200);
    };

    const stepAI = (dt: number): { left: boolean; right: boolean; jump: boolean; kick: boolean } => {
      const d = DIFF[roundDiff()];
      aiThink -= dt;
      if (aiThink <= 0) {
        aiThink = d.react;
        const w = W();
        const bx = ball.x + ball.vx * 0.2;
        const behind = bx > p2.x + 2;
        aiTargetX = behind ? bx + 14 : bx + 9;
        if (ball.x > w * 0.55 && ball.vx > 60) aiTargetX = Math.max(aiTargetX, w - GOAL_W - 26);
        const hp = headPos(p2);
        aiWantJump = ball.y < hp.y - 4 && Math.abs(ball.x - p2.x) < 22 && ball.vy > -80 && Math.random() < d.aim + 0.2;
        const rel = p2.x - ball.x;
        aiWantKick = rel > -4 && rel < 18 && ball.y > p2.y - 26 && Math.random() < d.aim + 0.1;
      }
      const dx = aiTargetX - p2.x;
      return { left: dx < -3, right: dx > 3, jump: aiWantJump, kick: aiWantKick };
    };

    const step = (dt: number): void => {
      t += dt;
      stateT += dt;
      fx.update(dt);
      kickBuf = Math.max(0, kickBuf - dt);
      if (state === 'menu' || state === 'end') return;
      if (state === 'kickoff') {
        if (stateT > 1.1) {
          state = 'play';
          banner = '';
        }
        return;
      }
      if (state === 'goal') {
        p1.cheer = Math.max(0, p1.cheer - dt);
        p2.cheer = Math.max(0, p2.cheer - dt);
        if (stateT > 1.6) {
          if (golden || goals[0] >= 5 || goals[1] >= 5) finishMatch();
          else placeKickoff();
        }
        return;
      }
      const ai = stepAI(dt);
      // buffered kick: a tap during the previous kick's swing still fires as soon as it ends
      const wantKick = kickBuf > 0 && p1.kickT <= 0;
      moveFighter(p1, input.left, input.right, input.jump, wantKick, 1, dt);
      if (wantKick) kickBuf = 0;
      moveFighter(p2, ai.left, ai.right, ai.jump, ai.kick, DIFF[roundDiff()].speed, dt);
      const sep = p2.x - p1.x;
      if (Math.abs(sep) < 16 && Math.abs(p1.y - p2.y) < 20) {
        const push = (16 - Math.abs(sep)) / 2;
        const s = sep >= 0 ? 1 : -1;
        p1.x -= push * s;
        p2.x += push * s;
      }
      stepBall(dt);
      if (state !== 'play') return;
      clock -= dt;
      if (clock <= 0 && !golden) {
        clock = 0;
        if (goals[0] === goals[1]) {
          golden = true;
          banner = 'GOLDEN GOAL';
          audio.play('whistle');
        } else finishMatch();
      }
      callbacks.onScore(goals[0]);
    };

    // ---------- drawing ----------
    const drawPitch = (): void => {
      const w = W();
      const s = std;
      const fy = FY();
      rect(ctx, 0, -fy, w, FLOOR + fy, s.sky);
      if (s.extra === 'sea') {
        rect(ctx, 0, 8, w, 10, '#0088f8');
        for (let x = (t * 8) % 12; x < w; x += 12) rect(ctx, x, 9, 5, 1, '#a4e4fc');
      }
      if (s.extra === 'lights') {
        for (const lx of [w * 0.12, w * 0.88]) {
          rect(ctx, lx - 1, -fy, 2, 24 + fy, '#3c3c5c');
          rect(ctx, lx - 8, -fy + 2, 16, 6, '#f8f8a0');
        }
      }
      rect(ctx, 0, 20, w, 44, s.stands);
      for (let row = 0; row < 5; row++) {
        for (let x = 2; x < w; x += 4) {
          const wave = Math.sin(t * 6 + x * 0.15 + row) > 0.6 && state === 'goal' ? -1 : 0;
          const col = s.crowd[(x * 7 + row * 3) % s.crowd.length];
          rect(ctx, x, 24 + row * 8 + wave, 2, 2, col);
          rect(ctx, x, 26 + row * 8 + wave, 2, 3, s.seat);
        }
      }
      rect(ctx, 0, 64, w, 4, s.rail);
      for (let x = 0; x < w; x += 48) {
        rect(ctx, x, 68, 46, 8, x % 96 === 0 ? s.board[0] : s.board[1]);
        drawText(ctx, x % 96 === 0 ? s.boardText[0] : s.boardText[1], x + 23, 69, { color: x % 96 === 0 ? NES.white : s.board[0] === NES.white ? NES.ink : NES.white, align: 'center' });
      }
      for (let x = 0; x < w; x += 16) rect(ctx, x, 76, 16, FLOOR - 76, (x / 16) % 2 ? s.grass[0] : s.grass[1]);
      rect(ctx, w / 2, 76, 1, FLOOR - 76, s.line);
      rect(ctx, 0, FLOOR, w, stage.h, s.ground);
      rect(ctx, 0, FLOOR, w, 1, s.line);
      if (s.extra === 'snow') for (let i = 0; i < 24; i++) rect(ctx, (i * 41 + t * 6 * (1 + (i % 3))) % w, ((i * 29 + t * 14 * (1 + (i % 2))) % (FLOOR + fy)) - fy, 1, 1, '#fcfcfc');
      for (const side of [0, 1]) {
        const x0 = side === 0 ? 0 : w - GOAL_W;
        for (let yy = BAR_Y; yy < FLOOR; yy += 2) for (let xx = 0; xx < GOAL_W; xx += 2) if (((xx + yy) / 2) % 2 === 0) rect(ctx, x0 + xx, yy, 1, 1, s.net);
        rect(ctx, x0, BAR_Y - 1, GOAL_W, 3, '#fcfcfc');
        rect(ctx, side === 0 ? GOAL_W - 2 : w - GOAL_W, BAR_Y - 1, 2, FLOOR - BAR_Y + 1, '#fcfcfc');
      }
    };

    const btnRects = (): Record<string, [number, number, number, number]> => {
      const w = VW();
      const y = padTop();
      const h = padH();
      if (portrait) {
        const bw = Math.floor((w - 20) / 4);
        return { left: [4, y, bw, h], right: [8 + bw, y, bw, h], jump: [w - 8 - bw * 2, y, bw, h], kick: [w - 4 - bw, y, bw, h] };
      }
      return { left: [3, y, 32, h], right: [39, y, 32, h], jump: [w - 71, y, 32, h], kick: [w - 35, y, 32, h] };
    };

    const drawButtons = (): void => {
      const b = btnRects();
      const charged = p1.power >= 100;
      for (const [k, [x, y, w, h]] of Object.entries(b)) {
        const held = (k === 'left' && input.left) || (k === 'right' && input.right) || (k === 'jump' && input.jump) || (k === 'kick' && p1.kickT > 0);
        const superK = k === 'kick' && charged;
        const fill = held ? NES.green : superK ? (Math.floor(t * 6) % 2 ? NES.gold : NES.red) : NES.ink;
        drawPanel(ctx, x, y, w, h, fill, NES.white, NES.black);
        const col = held || superK ? NES.ink : NES.white;
        const cx = x + w / 2;
        const cy = y + h / 2;
        const sc = portrait ? 3 : 2;
        if (k === 'kick') {
          if (portrait) {
            drawText(ctx, superK ? 'SUPER' : 'KICK', cx, cy - 10, { color: col, align: 'center' });
            drawText(ctx, superK ? '!!' : 'K', cx, cy + 1, { color: col, scale: 2, align: 'center' });
          } else if (superK) drawText(ctx, 'SUPER', cx, cy - 3, { color: col, align: 'center' });
          else drawText(ctx, 'K', cx, cy - 7, { color: col, scale: 2, align: 'center' });
        } else {
          const lab = k === 'left' ? '<' : k === 'right' ? '>' : '^';
          drawText(ctx, lab, cx, cy - (7 * sc) / 2, { color: col, scale: sc, align: 'center' });
          if (k === 'jump' && portrait) drawText(ctx, 'JUMP', cx, y + h - 10, { color: col, align: 'center' });
        }
      }
    };

    // Portrait: ground fill, minimap of the whole pitch, and the pad deck
    const drawPortraitDeck = (): void => {
      const w = VW();
      const top = FY() + FLOOR + 1;
      rect(ctx, 0, top, w, stage.h - top, std.ground);
      rect(ctx, 0, top, w, 1, std.line);
      const mx = 8;
      const my = top + 8;
      const mw = w - 16;
      const mh = 22;
      const sx = mw / W();
      drawPanel(ctx, mx - 1, my - 1, mw + 2, mh + 2, '#00a800', NES.white);
      rect(ctx, mx, my + mh - 3, mw, 1, NES.white);
      rect(ctx, mx + mw / 2, my, 1, mh, '#38b800');
      rect(ctx, mx, my + mh - 12, 3, 9, NES.white);
      rect(ctx, mx + mw - 3, my + mh - 12, 3, 9, NES.white);
      // camera window
      ctx.strokeStyle = NES.gold;
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(mx + cam * sx) + 0.5, my + 0.5, Math.round(w * sx) - 1, mh - 1);
      const dot = (x: number, y: number, c: string, r: number): void => rect(ctx, Math.round(mx + x * sx - r), Math.round(my + mh - 3 - (FLOOR - y) * (mh / 120) - r), r * 2, r * 2, c);
      dot(p1.x, p1.y - 14, p1.ch.jersey === NES.ink ? NES.green : p1.ch.jersey, 2);
      dot(p2.x, p2.y - 14, p2.ch.jersey, 2);
      dot(ball.x, ball.y, NES.white, 1);
      drawText(ctx, mode === 'cup' ? `ROUND ${cupRound}/3` : roundDiff().toUpperCase(), w / 2, my + mh + 5, { color: NES.white, align: 'center' });
    };

    const drawPowerBar = (f: Fighter, x: number, y: number, w: number, left: boolean, label: string): void => {
      const full = f.power >= 100;
      drawPanel(ctx, x, y, w, 11, NES.ink, full ? NES.gold : NES.white);
      const fw = Math.round(((w - 4) * f.power) / 100);
      rect(ctx, left ? x + 2 : x + w - 2 - fw, y + 2, fw, 7, full ? (Math.floor(t * 8) % 2 ? NES.gold : NES.red) : f.ch.accent === NES.ink ? NES.green : f.ch.accent);
      // quarter ticks
      for (let i = 1; i < 4; i++) rect(ctx, x + 2 + ((w - 4) * i) / 4, y + 2, 1, 7, NES.ink);
      const txt = full ? (portrait ? 'SUPER!' : 'SUPER READY') : label;
      drawTextOutlined(ctx, txt, x + w / 2, y + 2, full ? NES.white : NES.white, NES.ink, 1, 'center');
    };

    const menuLayout = () => {
      const w = VW();
      if (portrait) {
        const bw = Math.floor((w - 16) / 3);
        return {
          prev: [6, 56, 24, 40] as const,
          next: [w - 30, 56, 24, 40] as const,
          quick: [5, 156, bw, 16] as const,
          cup: [8 + bw, 156, bw, 16] as const,
          diff: [11 + bw * 2, 156, bw, 16] as const,
          play: [w / 2 - 46, 182, 92, 24] as const,
        };
      }
      const fy = 0;
      return {
        prev: [w / 2 - 96, fy + 46, 24, 30] as const,
        next: [w / 2 + 72, fy + 46, 24, 30] as const,
        quick: [w / 2 - 96, fy + 98, 60, 14] as const,
        cup: [w / 2 - 30, fy + 98, 60, 14] as const,
        diff: [w / 2 + 36, fy + 98, 60, 14] as const,
        play: [w / 2 - 40, fy + 118, 80, 18] as const,
      };
    };

    const drawMenu = (): void => {
      const w = VW();
      const fy = 0;
      const L = menuLayout();
      const c = CHARS[charIdx];
      const ok = isUnlocked(c);
      const btn = (r: readonly [number, number, number, number], label: string, on: boolean): void => {
        drawPanel(ctx, r[0], r[1], r[2], r[3], on ? NES.gold : NES.ink, NES.white);
        drawText(ctx, label, r[0] + r[2] / 2, r[1] + r[3] / 2 - 3, { color: on ? NES.ink : NES.white, align: 'center' });
      };
      if (portrait) {
        drawPanel(ctx, 3, 4, w - 6, stage.h - 8, NES.ui, NES.white, NES.ink);
        drawTextOutlined(ctx, 'NOGGIN CUP', w / 2, 12, NES.gold, NES.ink, 2, 'center');
        drawText(ctx, `${stat('hs_wins')}W  ${stat('hs_goals')}G  ${stat('hs_tourwins')}C`, w / 2, 32, { color: '#a4e4fc', align: 'center' });
        drawText(ctx, '<', L.prev[0] + 12, L.prev[1] + 13, { color: NES.white, scale: 2, align: 'center' });
        drawText(ctx, '>', L.next[0] + 12, L.next[1] + 13, { color: NES.white, scale: 2, align: 'center' });
        ctx.save();
        ctx.translate(w / 2, 100);
        ctx.scale(2, 2);
        const pv = makeFighter(c, 0, 1);
        pv.y = 0;
        drawFighter(ctx, pv, t);
        ctx.restore();
        drawText(ctx, c.name, w / 2, 106, { color: NES.white, align: 'center' });
        drawText(ctx, c.shotName, w / 2, 116, { color: c.accent === NES.ink ? NES.gold : c.accent, align: 'center' });
        drawText(ctx, ok ? 'READY' : unlockText(c), w / 2, 128, { color: ok ? NES.green : '#f87858', align: 'center' });
        drawText(ctx, ok ? `${charIdx + 1}/${CHARS.length}` : 'OR BUY IN SHOP', w / 2, 138, { color: '#a4e4fc', align: 'center' });
        btn(L.quick, 'QUICK', mode === 'quick');
        btn(L.cup, 'CUP', mode === 'cup');
        btn(L.diff, mode === 'cup' ? '3 RND' : diff.toUpperCase(), false);
        drawPanel(ctx, L.play[0], L.play[1], L.play[2], L.play[3], ok ? (Math.floor(t * 3) % 2 ? NES.green : '#00a800') : '#7c7c7c', NES.white);
        drawText(ctx, ok ? 'KICK OFF' : 'LOCKED', w / 2, L.play[1] + 8, { color: NES.ink, align: 'center' });
        const iy = 220;
        drawText(ctx, 'HOLD < > TO RUN', w / 2, iy, { color: NES.white, align: 'center' });
        drawText(ctx, 'KICK WHILE RUNNING', w / 2, iy + 12, { color: NES.white, align: 'center' });
        drawText(ctx, 'FULL BAR=SUPER', w / 2, iy + 24, { color: NES.gold, align: 'center' });
        return;
      }
      drawPanel(ctx, 4, fy + 6, w - 8, 136, NES.ui, NES.white, NES.ink);
      drawTextOutlined(ctx, 'NOGGIN CUP', w / 2, fy + 12, NES.gold, NES.ink, 2, 'center');
      drawText(ctx, '<', L.prev[0] + 12, L.prev[1] + 8, { color: NES.white, scale: 2, align: 'center' });
      drawText(ctx, '>', L.next[0] + 12, L.next[1] + 8, { color: NES.white, scale: 2, align: 'center' });
      const preview = makeFighter(c, w / 2 - 44, 1);
      preview.y = fy + 88;
      drawFighter(ctx, preview, t);
      const tx = w / 2 - 26;
      drawText(ctx, c.name, tx, fy + 48, { color: NES.white });
      drawText(ctx, c.shotName, tx, fy + 58, { color: c.accent === NES.ink ? NES.gold : c.accent });
      drawText(ctx, ok ? 'READY' : unlockText(c), tx, fy + 72, { color: ok ? NES.green : '#f87858' });
      drawText(ctx, ok ? `${charIdx + 1}/${CHARS.length}` : 'OR BUY IN SHOP', tx, fy + 82, { color: '#a4e4fc' });
      btn(L.quick, 'QUICK', mode === 'quick');
      btn(L.cup, 'CUP', mode === 'cup');
      btn(L.diff, mode === 'cup' ? '3 ROUNDS' : diff.toUpperCase(), false);
      drawPanel(ctx, L.play[0], L.play[1], L.play[2], L.play[3], ok ? (Math.floor(t * 3) % 2 ? NES.green : '#00a800') : '#7c7c7c', NES.white);
      drawText(ctx, ok ? 'KICK OFF' : 'LOCKED', w / 2, L.play[1] + 5, { color: NES.ink, align: 'center' });
      drawText(ctx, `WINS ${stat('hs_wins')}  GOALS ${stat('hs_goals')}  CUPS ${stat('hs_tourwins')}`, w / 2, fy + 31, { color: '#a4e4fc', align: 'center' });
    };

    const render = (dt: number): void => {
      const w = VW();
      const sh = shake.update(dt);
      const fy = FY();
      rect(ctx, 0, 0, w, stage.h, NES.black);
      if (state === 'menu') {
        if (!portrait) {
          cam = 0;
          ctx.save();
          drawPitch();
          ctx.restore();
        }
        drawMenu();
        return;
      }
      // camera follows the ball (portrait only), leaning toward where it is heading
      const maxCam = Math.max(0, W() - w);
      const target = clamp(ball.x + ball.vx * 0.12 - w / 2, 0, maxCam);
      cam += (target - cam) * Math.min(1, dt * 7);
      cam = clamp(cam, 0, maxCam);
      ctx.save();
      ctx.translate(Math.round(sh.x - cam), sh.y + fy);
      drawPitch();
      {
        drawFighter(ctx, p1, t);
        drawFighter(ctx, p2, t);
        // "YOU" marker over the player so you never lose yourself
        if (state === 'kickoff') drawTextOutlined(ctx, 'YOU', Math.round(p1.x), Math.round(p1.y) - 42, NES.green, NES.ink, 1, 'center');
        drawBallSkin(ctx, ball.x, ball.y, BALL_R, ballSkin, ball.spin, !!ball.shot);
        if (ball.y < -fy) drawText(ctx, 'v', Math.round(ball.x), -fy + 1, { color: NES.gold, align: 'center' });
        rect(ctx, Math.round(ball.x) - 3, FLOOR - 1, 7, 1, std.ground);
      }
      fx.draw(ctx);
      ctx.restore();
      if (portrait) drawPortraitDeck();
      // scoreboard
      const sb = `${goals[0]}  ${golden ? 'GG' : String(Math.ceil(clock)).padStart(2, '0')}  ${goals[1]}`;
      const sw = textWidth(sb, 1) + 50;
      const sy = portrait ? 3 : 3;
      drawPanel(ctx, w / 2 - sw / 2, sy, sw, 13, NES.ink, NES.white);
      rect(ctx, w / 2 - sw / 2 + 3, sy + 3, 7, 7, p1.ch.jersey);
      rect(ctx, w / 2 + sw / 2 - 10, sy + 3, 7, 7, p2.ch.jersey);
      drawText(ctx, sb, w / 2, sy + 3, { color: NES.white, align: 'center' });
      // labelled power meters
      const bw = portrait ? Math.floor(w / 2 - 6) : 70;
      const by = portrait ? 17 : 18;
      drawPowerBar(p1, 3, by, bw, true, portrait ? 'POWER' : 'YOUR POWER');
      drawPowerBar(p2, w - 3 - bw, by, bw, false, portrait ? 'CPU' : 'CPU POWER');
      if (!portrait) drawTextOutlined(ctx, mode === 'cup' ? `ROUND ${cupRound}/3` : roundDiff().toUpperCase(), w / 2, 20, NES.white, NES.ink, 1, 'center');
      const bannerY = fy + 40;
      if (banner && (state === 'goal' || state === 'kickoff' || (ball.shot && ball.shotT > 1.1))) {
        drawTextOutlined(ctx, state === 'kickoff' ? 'READY?' : banner, w / 2, bannerY, NES.gold, NES.ink, 2, 'center');
      } else if (state === 'kickoff') {
        drawTextOutlined(ctx, goals[0] + goals[1] === 0 ? 'KICK OFF!' : 'READY?', w / 2, bannerY, NES.gold, NES.ink, 2, 'center');
      }
      drawButtons();
    };

    // ---------- input ----------
    const touches = new Map<number, string>();
    const hit = (x: number, y: number): string | null => {
      for (const [k, [bx, by, bw, bh]] of Object.entries(btnRects())) {
        if (x >= bx - 3 && x <= bx + bw + 3 && y >= by - 10 && y <= by + bh + 6) return k;
      }
      // generous fallback: the whole lower area splits into four columns
      if (y > (portrait ? padTop() - 14 : FY() + FLOOR - 30)) {
        if (x < VW() * 0.25) return 'left';
        if (x < VW() * 0.5) return 'right';
        if (x > VW() * 0.75) return 'kick';
        return 'jump';
      }
      return null;
    };
    const syncInput = (): void => {
      const held = new Set(touches.values());
      input.left = held.has('left');
      input.right = held.has('right');
      input.jump = held.has('jump');
    };
    const inRect = (x: number, y: number, r: readonly [number, number, number, number]): boolean => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];

    const unbindP = bindPointer(stage, {
      down: (x, y, id) => {
        audio.unlock();
        if (state === 'menu') {
          const L = menuLayout();
          if (inRect(x, y, L.prev)) charIdx = (charIdx - 1 + CHARS.length) % CHARS.length;
          else if (inRect(x, y, L.next)) charIdx = (charIdx + 1) % CHARS.length;
          else if (inRect(x, y, L.quick)) mode = 'quick';
          else if (inRect(x, y, L.cup)) mode = 'cup';
          else if (inRect(x, y, L.diff) && mode === 'quick') diff = diff === 'easy' ? 'pro' : diff === 'pro' ? 'legend' : 'easy';
          else if (inRect(x, y, L.play) && isUnlocked(CHARS[charIdx])) {
            cupRound = 1;
            startMatch();
          } else return;
          audio.play('tap');
          return;
        }
        const k = hit(x, y);
        if (!k) return;
        touches.set(id, k);
        if (k === 'kick') {
          kickBuf = 0.15;
          haptics.light();
        }
        syncInput();
      },
      move: (x, y, id) => {
        const cur = touches.get(id);
        if (!cur || cur === 'kick') return; // a kick finger never turns into a move finger
        const k = hit(x, y);
        if (k && k !== 'kick') touches.set(id, k);
        syncInput();
      },
      up: (_x, _y, id) => {
        touches.delete(id);
        syncInput();
      },
    });
    const keys = new Set<string>();
    const syncKeys = (): void => {
      const held = new Set(touches.values());
      input.left = keys.has('ArrowLeft') || keys.has('KeyA') || held.has('left');
      input.right = keys.has('ArrowRight') || keys.has('KeyD') || held.has('right');
      input.jump = keys.has('ArrowUp') || keys.has('KeyW') || held.has('jump');
    };
    const unbindK = bindKeys(
      (code) => {
        keys.add(code);
        if (state === 'menu') {
          if (code === 'ArrowLeft') charIdx = (charIdx - 1 + CHARS.length) % CHARS.length;
          if (code === 'ArrowRight') charIdx = (charIdx + 1) % CHARS.length;
          if ((code === 'Enter' || code === 'Space') && isUnlocked(CHARS[charIdx])) startMatch();
          return;
        }
        if (code === 'Space' || code === 'KeyK' || code === 'KeyJ') kickBuf = 0.15;
        syncKeys();
      },
      (code) => {
        keys.delete(code);
        syncKeys();
      },
    );

    const loop = createFixedStepLoop(1 / 120, step, render);
    toMenu();
    return {
      start: () => {
        toMenu();
        loop.start();
      },
      pause: () => {
        touches.clear();
        syncInput();
        loop.pause();
      },
      resume: () => loop.resume(),
      restart: () => {
        if (mode === 'cup') cupRound = 1;
        startMatch();
        loop.resume();
      },
      applyCosmetics,
      destroy: () => {
        loop.stop();
        unbindP();
        unbindK();
        stage.destroy();
      },
    };
  },
};
