// BYTE MAZE — neon maze chase. A round little robot eats data bits while four very different bugs hunt it.
// Look: crisp neon line art on deep navy. Every bug has its own colour AND silhouette so they never blur together.
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { FONTS, loadFont } from '../engine/fonts';
import { haptics } from '../engine/haptics';
import { bindKeys, bindSwipe, createStage, ftext, keyToDir, type Dir } from '../engine/retro';
import { equippedItem } from '../engine/shop';
import { storage } from '../engine/storage';
import type { ControlMode, GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const ID = 'pacman';
const F = FONTS.byte;

const HALF = ['#########', '#........', '#o##.###.', '#........', '#.##.#.##', '#....#...', '####.###.', '   #.#...', '####.#.##', '    ...# ', '####.#.##', '   #.#...', '####.#.##', '#........', '#.##.###.', '#o.#.....', '##.#.#.##', '#....#...', '#.######.', '#........', '#########'];
const CENTER = '###.###.- #.### ###.#';
const MAZE = HALF.map((h, i) => h + CENTER[i] + [...h].reverse().join(''));
const COLS = 19;
const ROWS = 21;
const T = 8;
const TOP = 18;
const START = { c: 9, r: 15 };
const HOUSE = { c: 9, r: 9 };
const GATE = { c: 9, r: 8 };

const VEC: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPP: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };
const DIRS: Dir[] = ['up', 'left', 'down', 'right'];

type BugMode = 'house' | 'scatter' | 'chase' | 'scared' | 'eaten';
interface Bug {
  id: number;
  x: number;
  y: number;
  dir: Dir;
  mode: BugMode;
  release: number;
  corner: { c: number; r: number };
}

// Four bugs: unique colour + unique body shape + name
const BUGS = [
  { name: 'RUSTY', color: '#ff3b5c', dark: '#a01030' }, // beetle — chases you directly
  { name: 'WEBBY', color: '#ff6ad8', dark: '#a0287c' }, // spider — ambushes ahead of you
  { name: 'SQUIRM', color: '#2ef2ff', dark: '#0a8a9a' }, // caterpillar — flanks with Rusty
  { name: 'DUSTY', color: '#ffa23a', dark: '#a85a10' }, // moth — shy, wanders off when close
];

// ---------- cosmetics ----------
interface Bot { body: string; dark: string; visor: string }
interface Theme { bg: string; wall: string; edge: string; dot: string; gate: string }
const BOT: Record<string, Bot> = {
  classic: { body: '#ffd23a', dark: '#c88a00', visor: '#1a1440' },
  ruby: { body: '#ff4a6a', dark: '#a0183a', visor: '#fff0f4' },
  mint: { body: '#5affb0', dark: '#1a9a60', visor: '#04281a' },
  chrome: { body: '#d8e0f0', dark: '#7a88a8', visor: '#2a8aff' },
  gold: { body: '#ffe680', dark: '#d89a10', visor: '#5a2a00' },
};
const THEME: Record<string, Theme> = {
  navy: { bg: '#05030f', wall: '#120c3a', edge: '#3a5cff', dot: '#ffe8c8', gate: '#ff6ad8' },
  synth: { bg: '#12021c', wall: '#2a0a3a', edge: '#ff3ab0', dot: '#7af0ff', gate: '#ffd23a' },
  toxic: { bg: '#020c04', wall: '#0a2a10', edge: '#3aff5a', dot: '#e8ffd0', gate: '#ff3a3a' },
  ice: { bg: '#e8f4ff', wall: '#bcd8f0', edge: '#2a6ad8', dot: '#1a3a7a', gate: '#ff5a8a' },
  ember: { bg: '#100404', wall: '#2a0a06', edge: '#ff5a1a', dot: '#ffd8a0', gate: '#ffd23a' },
};
type DotStyle = 'dot' | 'star' | 'coin' | 'heart';

function drawBotShape(g: CanvasRenderingContext2D, x: number, y: number, r: number, dir: Dir, open: number, b: Bot): void {
  const ang = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[dir];
  const m = 0.08 + open * 0.55;
  g.fillStyle = b.dark;
  g.beginPath();
  g.moveTo(x, y + r * 0.15);
  g.arc(x, y + r * 0.15, r, ang + m, ang + Math.PI * 2 - m);
  g.closePath();
  g.fill();
  g.fillStyle = b.body;
  g.beginPath();
  g.moveTo(x, y);
  g.arc(x, y, r, ang + m, ang + Math.PI * 2 - m);
  g.closePath();
  g.fill();
  // visor eye on the leading side
  const ex = x + Math.cos(ang - 0.9) * r * 0.5;
  const ey = y + Math.sin(ang - 0.9) * r * 0.5;
  g.fillStyle = b.visor;
  g.beginPath();
  g.arc(ex, ey, r * 0.2, 0, Math.PI * 2);
  g.fill();
  // antenna
  g.strokeStyle = b.dark;
  g.lineWidth = r * 0.18;
  g.beginPath();
  g.moveTo(x - Math.cos(ang) * r * 0.2, y - r * 0.8);
  g.lineTo(x - Math.cos(ang) * r * 0.2, y - r * 1.3);
  g.stroke();
  g.fillStyle = b.body;
  g.beginPath();
  g.arc(x - Math.cos(ang) * r * 0.2, y - r * 1.35, r * 0.2, 0, Math.PI * 2);
  g.fill();
}

function drawDot(g: CanvasRenderingContext2D, x: number, y: number, big: boolean, style: DotStyle, col: string, t: number): void {
  const r = big ? 2.6 + Math.sin(t * 5) * 0.5 : 1;
  g.fillStyle = col;
  if (style === 'dot' || (!big && style !== 'star' && style !== 'heart')) {
    if (style === 'coin' && !big) {
      g.fillStyle = '#ffc83a';
      g.fillRect(x - 1, y - 1.2, 2, 2.4);
      return;
    }
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    if (big) {
      g.strokeStyle = col;
      g.lineWidth = 0.6;
      g.beginPath();
      g.arc(x, y, r + 1.4, 0, Math.PI * 2);
      g.stroke();
    }
    return;
  }
  if (style === 'star') {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rr = (i % 2 ? 0.45 : 1) * (big ? r + 0.8 : 1.6);
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.fill();
  } else if (style === 'heart') {
    const s = big ? r * 0.55 : 0.6;
    g.beginPath();
    g.moveTo(x, y + 2 * s);
    g.bezierCurveTo(x - 3 * s, y, x - 2 * s, y - 2.5 * s, x, y - 1 * s);
    g.bezierCurveTo(x + 2 * s, y - 2.5 * s, x + 3 * s, y, x, y + 2 * s);
    g.fill();
  } else {
    g.fillStyle = '#ffc83a';
    g.beginPath();
    g.arc(x, y, r + 0.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#c88a00';
    g.fillRect(x - 0.4, y - r * 0.6, 0.8, r * 1.2);
  }
}

/** Bug bodies — four genuinely different silhouettes */
function drawBugShape(g: CanvasRenderingContext2D, id: number, x: number, y: number, col: string, dark: string, dir: Dir, t: number, scared: boolean): void {
  const wig = Math.sin(t * 14 + id) * 0.6;
  g.lineCap = 'round';
  if (id === 0) {
    // beetle: round split shell + 6 legs
    g.strokeStyle = dark;
    g.lineWidth = 0.8;
    for (let i = -1; i <= 1; i++) {
      g.beginPath();
      g.moveTo(x - 3, y + i * 1.6);
      g.lineTo(x - 5.2, y + i * 2 + wig);
      g.moveTo(x + 3, y + i * 1.6);
      g.lineTo(x + 5.2, y + i * 2 - wig);
      g.stroke();
    }
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y + 0.5, 3.8, 4.2, 0, 0, Math.PI * 2);
    g.fill();
    if (!scared) {
      g.strokeStyle = dark;
      g.beginPath();
      g.moveTo(x, y - 1);
      g.lineTo(x, y + 4.5);
      g.stroke();
    }
  } else if (id === 1) {
    // spider: small round body, 8 long bent legs
    g.strokeStyle = dark;
    g.lineWidth = 0.7;
    for (let i = 0; i < 4; i++) {
      const a = -0.9 + i * 0.6;
      const k = i % 2 ? wig : -wig;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x - 3.5, y + a * 3 - 1.5);
      g.lineTo(x - 5.5, y + a * 3 + 1.5 + k);
      g.moveTo(x, y);
      g.lineTo(x + 3.5, y + a * 3 - 1.5);
      g.lineTo(x + 5.5, y + a * 3 + 1.5 - k);
      g.stroke();
    }
    g.fillStyle = col;
    g.beginPath();
    g.arc(x, y, 3.2, 0, Math.PI * 2);
    g.fill();
  } else if (id === 2) {
    // caterpillar: three bobbing segments trailing behind the head
    const [dx, dy] = VEC[dir];
    for (let s = 2; s >= 0; s--) {
      const bob = Math.sin(t * 10 - s * 1.4) * 0.6;
      g.fillStyle = s === 0 ? col : s === 1 ? dark : col;
      g.beginPath();
      g.arc(x - dx * s * 2.4 + (dy ? bob : 0), y - dy * s * 2.4 + (dx ? bob : 0), s === 0 ? 3.4 : 2.6, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    // moth: two big flapping wings
    const flap = 0.6 + Math.abs(Math.sin(t * 12)) * 0.5;
    g.fillStyle = dark;
    g.beginPath();
    g.ellipse(x - 2.8, y, 3.2 * flap, 4, -0.4, 0, Math.PI * 2);
    g.ellipse(x + 2.8, y, 3.2 * flap, 4, 0.4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, 1.8, 4, 0, 0, Math.PI * 2);
    g.fill();
  }
}

function drawEyes(g: CanvasRenderingContext2D, x: number, y: number, dir: Dir, scared: boolean): void {
  const [dx, dy] = VEC[dir];
  if (scared) {
    g.fillStyle = '#fff';
    g.fillRect(x - 2.2, y - 1.2, 1.2, 1.2);
    g.fillRect(x + 1, y - 1.2, 1.2, 1.2);
    g.strokeStyle = '#fff';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(x - 2.5, y + 1.8);
    for (let i = 0; i <= 4; i++) g.lineTo(x - 2.5 + i * 1.25, y + 1.8 + (i % 2 ? -0.7 : 0));
    g.stroke();
    return;
  }
  for (const s of [-1, 1]) {
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(x + s * 1.6, y - 1, 1.3, 1.6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#10082a';
    g.beginPath();
    g.arc(x + s * 1.6 + dx * 0.6, y - 1 + dy * 0.7, 0.7, 0, Math.PI * 2);
    g.fill();
  }
}

const botItem = (id: string, name: string, price: number): ShopItem => ({
  id: `bot_${id}`,
  cat: 'bot',
  name,
  price,
  draw: (g, w, h) => {
    g.fillStyle = THEME.navy.bg;
    g.fillRect(0, 0, w, h);
    drawBotShape(g, w / 2, h / 2 + 4, h * 0.3, 'right', 0.5, BOT[id]);
  },
});
const themeItem = (id: string, name: string, price: number): ShopItem => ({
  id: `maze_${id}`,
  cat: 'maze',
  name,
  price,
  draw: (g, w, h) => {
    const th = THEME[id];
    g.fillStyle = th.bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = th.wall;
    g.strokeStyle = th.edge;
    g.lineWidth = 3;
    for (const [x, y, ww, hh] of [[10, 10, 50, 18], [72, 10, 50, 18], [10, 56, 112, 18], [60, 30, 12, 26]]) {
      g.fillRect(x, y, ww, hh);
      g.strokeRect(x, y, ww, hh);
    }
    g.fillStyle = th.dot;
    for (let x = 14; x < 124; x += 10) {
      g.beginPath();
      g.arc(x, 44, 2, 0, Math.PI * 2);
      g.fill();
    }
  },
});
const dotItem = (id: DotStyle, name: string, price: number): ShopItem => ({
  id: `dot_${id}`,
  cat: 'dots',
  name,
  price,
  draw: (g, w, h) => {
    g.fillStyle = THEME.navy.bg;
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2);
    g.scale(4, 4);
    for (let i = -3; i <= 3; i++) drawDot(g, i * 4.5, 0, i === 3, id, THEME.navy.dot, 1);
    g.restore();
  },
});

export const pacmanShop: ShopSpec = {
  currency: 'bits',
  categories: [
    { id: 'bot', label: 'Robots' },
    { id: 'maze', label: 'Mazes' },
    { id: 'dots', label: 'Bits' },
  ],
  items: [
    botItem('classic', 'Sunny', 0),
    botItem('ruby', 'Ruby', 120),
    botItem('mint', 'Mint', 120),
    botItem('chrome', 'Chrome', 260),
    botItem('gold', 'Gold Plated', 600),
    themeItem('navy', 'Neon Navy', 0),
    themeItem('synth', 'Synthwave', 180),
    themeItem('toxic', 'Toxic Lab', 180),
    themeItem('ember', 'Ember Core', 260),
    themeItem('ice', 'Daylight', 320),
    dotItem('dot', 'Classic Bits', 0),
    dotItem('star', 'Stars', 150),
    dotItem('coin', 'Coins', 150),
    dotItem('heart', 'Hearts', 220),
  ],
  defaults: ['bot_classic', 'maze_navy', 'dot_dot'],
};

export const pacmanGame: GameModule = {
  shop: pacmanShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const stage = createStage(container, { width: 160, height: 206, pixel: false, flex: 'height', flexMin: 200, flexMax: 330, border: '#000' });
    const ctx = stage.ctx;
    void loadFont(`16px ${F}`);

    let bot: Bot = BOT.classic;
    let th: Theme = THEME.navy;
    let dotStyle: DotStyle = 'dot';
    const applyCosmetics = (): void => {
      bot = BOT[equippedItem(ID, pacmanShop, 'bot').id.slice(4)];
      th = THEME[equippedItem(ID, pacmanShop, 'maze').id.slice(5)];
      dotStyle = equippedItem(ID, pacmanShop, 'dots').id.slice(4) as DotStyle;
      container.style.background = th.bg;
    };
    applyCosmetics();

    let grid: string[][] = [];
    let px = 0;
    let py = 0;
    let pdir: Dir = 'left';
    let want: Dir = 'left';
    let moving = false;
    let bugs: Bug[] = [];
    let score = 0;
    let lives = 3;
    let level = 1;
    let dotsLeft = 0;
    let scaredT = 0;
    let chain = 0;
    let modeT = 0;
    let modeIdx = 0;
    let state: 'ready' | 'play' | 'dying' | 'clear' | 'over' = 'ready';
    let stateT = 0;
    let t = 0;
    let mouth = 0;
    let bonus: { c: number; r: number; t: number } | null = null;
    let pops: { x: number; y: number; text: string; life: number; col: string }[] = [];
    let controlMode: ControlMode = storage.getSettings().controlMode;
    const hi = (): number => Math.max(storage.getHighScore(ID), score);

    const MODES = [7, 20, 7, 20, 5, 20, 5, 9999];

    const tileAt = (c: number, r: number): string => {
      if (r < 0 || r >= ROWS) return '#';
      const cc = ((c % COLS) + COLS) % COLS;
      return grid[r][cc];
    };
    const open = (c: number, r: number, bug?: Bug): boolean => {
      const ch = tileAt(c, r);
      if (ch === '#') return false;
      if (ch === '-') return !!bug && (bug.mode === 'eaten' || bug.mode === 'house');
      return true;
    };

    const placeActors = (): void => {
      px = START.c * T + T / 2;
      py = START.r * T + T / 2;
      pdir = 'left';
      want = 'left';
      moving = false;
      bugs = [0, 1, 2, 3].map((id) => ({
        id,
        x: (id === 0 ? GATE.c : HOUSE.c - 1 + (id - 1)) * T + T / 2,
        y: (id === 0 ? GATE.r - 1 : HOUSE.r) * T + T / 2,
        dir: 'left' as Dir,
        mode: (id === 0 ? 'scatter' : 'house') as BugMode,
        release: [0, 2, 6, 10][id] / Math.min(2, 1 + (level - 1) * 0.15),
        corner: [
          { c: COLS - 2, r: -2 },
          { c: 1, r: -2 },
          { c: COLS - 1, r: ROWS + 1 },
          { c: 0, r: ROWS + 1 },
        ][id],
      }));
      scaredT = 0;
      modeT = 0;
      modeIdx = 0;
    };

    const loadMaze = (): void => {
      grid = MAZE.map((row) => row.split(''));
      dotsLeft = 0;
      for (const row of grid) for (const ch of row) if (ch === '.' || ch === 'o') dotsLeft++;
      bonus = null;
      placeActors();
    };

    const reset = (): void => {
      score = 0;
      lives = 3;
      level = 1;
      pops = [];
      loadMaze();
      state = 'ready';
      stateT = 0;
      callbacks.onScore(0);
    };

    const speedPlayer = (): number => 4.6 + Math.min(1.6, (level - 1) * 0.25);
    const speedBug = (b: Bug): number => {
      if (b.mode === 'eaten') return 11;
      if (b.mode === 'scared') return 2.6;
      const r = Math.floor(b.y / T);
      const c = Math.floor(b.x / T);
      if (r === 9 && (c < 4 || c > 14)) return 2.4;
      return 4.0 + Math.min(1.8, (level - 1) * 0.3);
    };

    const atCenter = (x: number, y: number): boolean => Math.abs((((x - T / 2) % T) + T) % T) < 0.01 && Math.abs((((y - T / 2) % T) + T) % T) < 0.01;

    const advance = (ent: { x: number; y: number; dir: Dir }, dist: number, choose: (c: number, r: number) => Dir | null): boolean => {
      let remaining = dist;
      let movedAny = false;
      for (let guard = 0; guard < 6 && remaining > 0; guard++) {
        const c = Math.floor(ent.x / T);
        const r = Math.floor(ent.y / T);
        const cx = c * T + T / 2;
        const cy = r * T + T / 2;
        if (atCenter(ent.x, ent.y)) {
          const nd = choose(c, r);
          if (!nd) return movedAny;
          ent.dir = nd;
        }
        const [dx, dy] = VEC[ent.dir];
        let toNext = dx !== 0 ? (dx > 0 ? cx + T - ent.x : ent.x - (cx - T)) : dy > 0 ? cy + T - ent.y : ent.y - (cy - T);
        const toThis = dx !== 0 ? (dx > 0 ? cx - ent.x : ent.x - cx) : dy > 0 ? cy - ent.y : ent.y - cy;
        if (toThis > 0.0001) toNext = toThis;
        const s = Math.min(remaining, toNext);
        ent.x += dx * s;
        ent.y += dy * s;
        remaining -= s;
        movedAny = true;
        const nc = Math.round((ent.x - T / 2) / T) * T + T / 2;
        const nr = Math.round((ent.y - T / 2) / T) * T + T / 2;
        if (Math.abs(ent.x - nc) < 0.001) ent.x = nc;
        if (Math.abs(ent.y - nr) < 0.001) ent.y = nr;
        if (ent.x < -T / 2) ent.x += COLS * T;
        if (ent.x > COLS * T + T / 2) ent.x -= COLS * T;
      }
      return movedAny;
    };

    const bugTarget = (b: Bug): { c: number; r: number } => {
      const pc = Math.floor(px / T);
      const pr = Math.floor(py / T);
      if (b.mode === 'eaten') return GATE;
      if (b.mode === 'scatter') return b.corner;
      const [dx, dy] = VEC[pdir];
      switch (b.id) {
        case 0:
          return { c: pc, r: pr };
        case 1:
          return { c: pc + dx * 4, r: pr + dy * 4 };
        case 2: {
          const lead = bugs[0];
          const ax = pc + dx * 2;
          const ay = pr + dy * 2;
          return { c: ax * 2 - Math.floor(lead.x / T), r: ay * 2 - Math.floor(lead.y / T) };
        }
        default: {
          const d = Math.hypot(Math.floor(b.x / T) - pc, Math.floor(b.y / T) - pr);
          return d > 7 ? { c: pc, r: pr } : b.corner;
        }
      }
    };

    const chooseBug =
      (b: Bug) =>
      (c: number, r: number): Dir | null => {
        if (b.mode === 'eaten' && c === GATE.c && r === GATE.r + 1) {
          b.mode = 'house';
          b.release = 0.5;
          return OPP[b.dir];
        }
        const options = DIRS.filter((d) => d !== OPP[b.dir] && open(c + VEC[d][0], r + VEC[d][1], b));
        if (options.length === 0) return OPP[b.dir];
        if (b.mode === 'scared') return options[Math.floor(Math.random() * options.length)];
        const tg = b.mode === 'eaten' && c === GATE.c && r <= GATE.r ? { c: GATE.c, r: GATE.r + 1 } : bugTarget(b);
        let best = options[0];
        let bd = Infinity;
        for (const d of options) {
          const nc = c + VEC[d][0];
          const nr = r + VEC[d][1];
          const dd = (nc - tg.c) ** 2 + (nr - tg.r) ** 2;
          if (dd < bd) {
            bd = dd;
            best = d;
          }
        }
        return best;
      };
    const MODES_NOW = (): BugMode => (modeIdx % 2 === 0 ? 'scatter' : 'chase');

    const eatAt = (c: number, r: number): void => {
      const ch = tileAt(c, r);
      const cc = ((c % COLS) + COLS) % COLS;
      if (ch === '.') {
        grid[r][cc] = ' ';
        score += 10;
        dotsLeft--;
        if (Math.floor(t * 30) % 2 === 0) audio.play('chomp');
      } else if (ch === 'o') {
        grid[r][cc] = ' ';
        score += 50;
        dotsLeft--;
        scaredT = Math.max(2.5, 7 - level * 0.6);
        chain = 0;
        audio.play('powerPellet');
        haptics.medium();
        for (const b of bugs) {
          if (b.mode === 'scatter' || b.mode === 'chase') {
            b.mode = 'scared';
            b.dir = OPP[b.dir];
          }
        }
      }
      if (bonus && c === bonus.c && r === bonus.r) {
        score += 300 * level;
        pops.push({ x: bonus.c * T + 4, y: TOP + bonus.r * T, text: `${300 * level}`, life: 1.2, col: '#fff' });
        bonus = null;
        audio.play('coin');
      }
      if (dotsLeft === 170 || dotsLeft === 70) bonus = { c: 9, r: 11, t: 9 };
      if (dotsLeft <= 0) {
        state = 'clear';
        stateT = 0;
        audio.play('victory');
        haptics.success();
      }
    };

    const step = (dt: number): void => {
      t += dt;
      stateT += dt;
      for (const p of pops) {
        p.life -= dt;
        p.y -= 10 * dt;
      }
      pops = pops.filter((p) => p.life > 0);
      if (state === 'ready') {
        if (stateT > 1.8) state = 'play';
        return;
      }
      if (state === 'dying') {
        if (stateT > 1.6) {
          if (lives <= 0) {
            state = 'over';
            audio.play('gameover');
            callbacks.onGameOver({ score, label: `Reached sector ${level}`, coins: Math.floor(score / 80) + (level - 1) * 15 });
          } else {
            placeActors();
            state = 'ready';
            stateT = 0;
          }
        }
        return;
      }
      if (state === 'clear') {
        if (stateT > 2) {
          level++;
          loadMaze();
          state = 'ready';
          stateT = 0;
        }
        return;
      }
      if (state !== 'play') return;

      if (scaredT > 0) {
        scaredT -= dt;
        if (scaredT <= 0) for (const b of bugs) if (b.mode === 'scared') b.mode = MODES_NOW();
      } else {
        modeT += dt;
        if (modeT > MODES[modeIdx]) {
          modeT = 0;
          modeIdx = Math.min(MODES.length - 1, modeIdx + 1);
          for (const b of bugs) {
            if (b.mode === 'scatter' || b.mode === 'chase') {
              b.mode = MODES_NOW();
              b.dir = OPP[b.dir];
            }
          }
        }
      }
      if (bonus) {
        bonus.t -= dt;
        if (bonus.t <= 0) bonus = null;
      }

      const p = { x: px, y: py, dir: pdir };
      moving = advance(p, speedPlayer() * T * dt, (c, r) => {
        eatAt(c, r);
        if (open(c + VEC[want][0], r + VEC[want][1])) return want;
        if (open(c + VEC[p.dir][0], r + VEC[p.dir][1])) return p.dir;
        return null;
      });
      if (want === OPP[p.dir] && !atCenter(p.x, p.y)) p.dir = want;
      px = p.x;
      py = p.y;
      pdir = p.dir;
      if (moving) mouth += dt * 14;

      for (const b of bugs) {
        if (b.mode === 'house') {
          b.release -= dt;
          b.y = HOUSE.r * T + T / 2 + Math.sin(t * 6 + b.id) * 2;
          if (b.release <= 0) {
            b.x = GATE.c * T + T / 2;
            b.y = (GATE.r - 1) * T + T / 2;
            b.mode = scaredT > 0 ? 'chase' : MODES_NOW();
            b.dir = 'left';
          }
          continue;
        }
        advance(b, speedBug(b) * T * dt, chooseBug(b));
        if (Math.abs(b.x - px) < 5 && Math.abs(b.y - py) < 5) {
          if (b.mode === 'scared') {
            b.mode = 'eaten';
            chain++;
            const pts = 200 * 2 ** (chain - 1);
            score += pts;
            pops.push({ x: b.x, y: TOP + b.y - 6, text: String(pts), life: 1, col: BUGS[b.id].color });
            audio.play('eatGhost');
            haptics.medium();
          } else if (b.mode !== 'eaten') {
            lives--;
            state = 'dying';
            stateT = 0;
            audio.play('hurt');
            haptics.heavy();
            return;
          }
        }
      }
      callbacks.onScore(score);
    };

    // ---------- drawing ----------
    let wallCache: HTMLCanvasElement | null = null;
    let wallKey = '';
    const bakeWalls = (): HTMLCanvasElement => {
      const S = 6; // supersample so strokes stay crisp at any phone size
      const c = document.createElement('canvas');
      c.width = COLS * T * S;
      c.height = ROWS * T * S;
      const g = c.getContext('2d')!;
      g.scale(S, S);
      const wall = (cc: number, rr: number): boolean => cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS && MAZE[rr][cc] === '#';
      // filled wall blocks, slightly inset so corridors read as channels
      g.fillStyle = th.wall;
      for (let r = 0; r < ROWS; r++) for (let c2 = 0; c2 < COLS; c2++) if (wall(c2, r)) g.fillRect(c2 * T, r * T, T, T);
      // edge line wherever a wall meets open floor
      g.strokeStyle = th.edge;
      g.lineWidth = 1.1;
      g.lineCap = 'round';
      g.beginPath();
      for (let r = 0; r < ROWS; r++) {
        for (let c2 = 0; c2 < COLS; c2++) {
          if (!wall(c2, r)) continue;
          const x = c2 * T;
          const y = r * T;
          const inset = 1.6;
          const openN = r > 0 && !wall(c2, r - 1);
          const openS = r < ROWS - 1 && !wall(c2, r + 1);
          const openW = c2 > 0 && !wall(c2 - 1, r);
          const openE = c2 < COLS - 1 && !wall(c2 + 1, r);
          if (openN) {
            g.moveTo(x, y + inset);
            g.lineTo(x + T, y + inset);
          }
          if (openS) {
            g.moveTo(x, y + T - inset);
            g.lineTo(x + T, y + T - inset);
          }
          if (openW) {
            g.moveTo(x + inset, y);
            g.lineTo(x + inset, y + T);
          }
          if (openE) {
            g.moveTo(x + T - inset, y);
            g.lineTo(x + T - inset, y + T);
          }
        }
      }
      g.stroke();
      return c;
    };

    const render = (): void => {
      const W = stage.w;
      const H = stage.h;
      ctx.fillStyle = th.bg;
      ctx.fillRect(0, 0, W, H);
      const ox = (W - COLS * T) / 2;
      const key = th.edge + th.wall;
      if (!wallCache || wallKey !== key) {
        wallCache = bakeWalls();
        wallKey = key;
      }
      ctx.save();
      ctx.translate(ox, TOP);
      ctx.drawImage(wallCache, 0, 0, COLS * T, ROWS * T);
      // ghost-house gate
      ctx.fillStyle = th.gate;
      ctx.fillRect(GATE.c * T, GATE.r * T + 3.4, T, 1.2);
      // bits
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = grid[r][c];
          if (ch === '.' || ch === 'o') drawDot(ctx, c * T + T / 2, r * T + T / 2, ch === 'o', dotStyle, th.dot, t);
        }
      }
      if (bonus && state === 'play') {
        // floppy disk bonus
        const x = bonus.c * T + 1;
        const y = bonus.r * T + 1;
        ctx.fillStyle = '#3a8aff';
        ctx.fillRect(x, y, 6, 6);
        ctx.fillStyle = '#fff';
        ctx.fillRect(x + 1.5, y, 3, 2);
        ctx.fillStyle = '#c8d8ff';
        ctx.fillRect(x + 1, y + 3.5, 4, 2.5);
      }
      if (state !== 'clear' || Math.floor(stateT * 4) % 2 === 0) {
        for (const b of bugs) {
          if (state === 'dying' && stateT > 0.3) continue;
          const x = b.x;
          const y = b.y + (b.mode === 'house' ? 0 : Math.sin(t * 9 + b.id) * 0.3);
          if (b.mode === 'eaten') {
            drawEyes(ctx, x, y, b.dir, false);
            continue;
          }
          const scared = b.mode === 'scared';
          const ending = scared && scaredT < 2 && Math.floor(t * 3) % 2 === 0; // slow 3 Hz blink, photosensitive-safe
          const col = scared ? (ending ? '#f0f0ff' : '#3a4cff') : BUGS[b.id].color;
          const dark = scared ? (ending ? '#a0a8ff' : '#1a228a') : BUGS[b.id].dark;
          drawBugShape(ctx, b.id, x, y, col, dark, b.dir, t, scared);
          drawEyes(ctx, x, y, b.dir, scared);
        }
      }
      if (state === 'dying') {
        const k = Math.min(1, stateT / 1.2);
        ctx.globalAlpha = 1 - k;
        drawBotShape(ctx, px, py, 3.6 * (1 - k * 0.6), pdir, 0.5 + k * 0.5, bot);
        ctx.globalAlpha = 1;
        ctx.fillStyle = bot.body;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          ctx.fillRect(px + Math.cos(a) * k * 9 - 0.5, py + Math.sin(a) * k * 9 - 0.5, 1, 1);
        }
      } else drawBotShape(ctx, px, py, 3.6, pdir, Math.abs(Math.sin(mouth)), bot);
      for (const p of pops) ftext(ctx, p.text, p.x, p.y - TOP, { font: F, size: 5, color: p.col, align: 'center' });
      if (state === 'ready') {
        ftext(ctx, level === 1 && lives === 3 ? 'READY!' : `SECTOR ${level}`, (COLS * T) / 2, 11 * T + 1.5, { font: F, size: 6, color: '#ffd23a', align: 'center' });
      }
      if (state === 'clear') ftext(ctx, 'SECTOR CLEAR', (COLS * T) / 2, 11 * T + 1.5, { font: F, size: 6, color: '#ffd23a', align: 'center' });
      ctx.restore();

      // HUD
      ftext(ctx, String(score), 6, 4, { font: F, size: 9, color: '#fff' });
      ftext(ctx, `HI ${hi()}`, W - 6, 5, { font: F, size: 6, color: th.edge, align: 'right' });
      const by = TOP + ROWS * T + 5;
      for (let i = 0; i < lives - (state === 'play' ? 1 : 0); i++) drawBotShape(ctx, 10 + i * 11, by + 3, 3.2, 'right', 0.4, bot);
      ftext(ctx, `SECTOR ${level}`, W - 6, by, { font: F, size: 6, color: th.edge, align: 'right' });
      // bug legend so each hunter is recognisable before it moves
      if (state === 'ready' && level === 1) {
        BUGS.forEach((bg, i) => {
          const lx = 18 + i * ((W - 36) / 3);
          drawBugShape(ctx, i, lx, by + 18, bg.color, bg.dark, 'down', t, false);
          drawEyes(ctx, lx, by + 18, 'down', false);
          ftext(ctx, bg.name, lx, by + 25, { font: F, size: 4.5, color: bg.color, align: 'center' });
        });
      } else if (controlMode === 'swipe') ftext(ctx, 'SWIPE TO STEER', W / 2, by + 14, { font: F, size: 5, color: th.edge, align: 'center' });
    };

    const setDir = (d: Dir): void => {
      audio.unlock();
      want = d;
      if (state === 'play' && d === OPP[pdir]) pdir = d;
    };

    const unbindS = bindSwipe(container, setDir, undefined, 16);
    const unbindK = bindKeys((code) => {
      const d = keyToDir(code);
      if (d) setDir(d);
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
        unbindS();
        unbindK();
        stage.destroy();
      },
      sendDirection: setDir,
      onControlModeChange: (m) => {
        controlMode = m;
      },
      applyCosmetics,
    };
  },
};
