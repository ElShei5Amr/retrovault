// GLACIER HOP — tower climber that changes art style every 25 floors (hero included):
// 16-bit Retro → Paper Cutout → Neon Future → Galaxy → Blueprint → Candy, then loops.
// Photosensitivity: backgrounds are calm and static-ish (slow parallax only), no flashing, sections crossfade.
// Difficulty: floors shrink steadily with height and the auto-scroll speeds up.
import { audio } from '../engine/audio';
import { createFixedStepLoop } from '../engine/feel';
import { FONTS, loadFont } from '../engine/fonts';
import { haptics } from '../engine/haptics';
import { bindKeys, bindPointer, blit, clamp, createStage, ftext, Particles, rand, seeded, sprite, Trauma } from '../engine/retro';
import { equippedItem, shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { GameCallbacks, GameController, GameModule, ShopItem, ShopSpec } from '../engine/types';

const ID = 'icy-tower';
const F = FONTS.glacier;
const W = 180;
const WALL = 12;
const FLOOR_GAP = 42;
const GRAV = 900;
const ACC = 620;
const MAX_V = 170;
const BTN_H = 40;
const SECTION = 25;

type Pose = 'stand' | 'runA' | 'runB' | 'jump';
interface Plat {
  floor: number;
  x: number;
  w: number;
  y: number;
}

// ---------- the retro hero is a real pixel sprite ----------
const HERO_ROWS: Record<Pose, string[]> = {
  stand: ['...oooo...', '..obbbbo..', '.obbbbbbo.', '.owwwwwwo.', '.osswsswo.', '.osssssso.', '..osssso..', '.orrrrrro.', 'orrrrrrrro', 'osrryyrrso', 'o.rrrrrr.o', '..oppppo..', '..opoopo..', '..oo..oo..'],
  runA: ['...oooo...', '..obbbbo..', '.obbbbbbo.', '.owwwwwwo.', '.osswsswo.', '.osssssso.', '..osssso..', '.orrrrrro.', 'orrrrrrrso', 'osrryyrr.o', '..rrrrrr..', '..oppppo..', '.opo..opo.', '.oo....oo.'],
  runB: ['...oooo...', '..obbbbo..', '.obbbbbbo.', '.owwwwwwo.', '.osswsswo.', '.osssssso.', '..osssso..', '.orrrrrro.', 'osrrrrrrro', 'o.rryyrrso', '..rrrrrr..', '..oppppo..', '...opop...', '...oooo...'],
  jump: ['...oooo...', '..obbbbo..', '.obbbbbbo.', '.owwwwwwo.', '.osswsswo.', '.ossoosso.', 'os.osssoso', '.orrrrrro.', '.rrrrrrrr.', '..rryyrr..', '..rrrrrr..', '.oppppppo.', 'op......po', 'o........o'],
};
let heroSprites: Record<Pose, HTMLCanvasElement> | null = null;
const retroHero = (): Record<Pose, HTMLCanvasElement> => {
  if (!heroSprites) {
    const pal = { o: '#101018', b: '#e83a3a', w: '#f8f8f8', s: '#f8c8a0', r: '#3a7ae8', y: '#f8d838', p: '#2a2a48' };
    heroSprites = { stand: sprite(HERO_ROWS.stand, pal), runA: sprite(HERO_ROWS.runA, pal), runB: sprite(HERO_ROWS.runB, pal), jump: sprite(HERO_ROWS.jump, pal) };
  }
  return heroSprites;
};

// ---------- world styles ----------
interface Style {
  id: string;
  name: string;
  ui: string; // HUD text
  uiStroke: string;
  accent: string;
  strip: string;
  bg: (g: CanvasRenderingContext2D, h: number, camY: number, t: number) => void;
  wall: (g: CanvasRenderingContext2D, x: number, y0: number, y1: number) => void;
  plat: (g: CanvasRenderingContext2D, p: Plat) => void;
  hero: (g: CanvasRenderingContext2D, x: number, y: number, face: number, pose: Pose, ph: number) => void;
}

const stars = (() => {
  const r = seeded(77);
  return Array.from({ length: 70 }, () => ({ x: r() * W, y: r() * 600, s: r() < 0.15 ? 1.6 : 0.9, d: 0.04 + r() * 0.1 }));
})();
const mountains = (() => {
  const r = seeded(5);
  const a: number[] = [];
  for (let i = 0; i <= 12; i++) a.push(r());
  return a;
})();

const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
};

// shared limb helper for the vector heroes
const legs = (g: CanvasRenderingContext2D, x: number, y: number, pose: Pose, ph: number, col: string, w = 2.4): void => {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.lineCap = 'round';
  const s = pose === 'runA' || pose === 'runB' ? Math.sin(ph) * 3.5 : 0;
  const j = pose === 'jump';
  g.beginPath();
  g.moveTo(x - 1.5, y - 6);
  g.lineTo(x - 2 + s + (j ? -2 : 0), y - (j ? 2 : 0));
  g.moveTo(x + 1.5, y - 6);
  g.lineTo(x + 2 - s + (j ? 2 : 0), y - (j ? 2 : 0));
  g.stroke();
};

const STYLES: Style[] = [
  {
    id: 'retro',
    name: '16-BIT ICE',
    ui: '#ffffff',
    uiStroke: '#101030',
    accent: '#7ad0ff',
    strip: '#101030',
    bg: (g, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#16205a');
      gr.addColorStop(1, '#2c4a9a');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, h);
      // two static pixel mountain ranges
      for (const [base, amp, col] of [
        [h * 0.72, 70, '#2a3a86'],
        [h * 0.86, 50, '#3a5ab0'],
      ] as const) {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, h);
        mountains.forEach((m, i) => g.lineTo(Math.round((i / 12) * W), Math.round(base - m * amp - (i % 2) * 10)));
        g.lineTo(W, h);
        g.fill();
      }
    },
    wall: (g, x, y0, y1) => {
      for (let y = Math.floor(y0 / 8) * 8; y < y1; y += 8) {
        g.fillStyle = '#3a4a9a';
        g.fillRect(x, y, WALL, 8);
        g.fillStyle = '#6a7ad0';
        g.fillRect(x, y, WALL, 1);
        g.fillStyle = '#101018';
        g.fillRect(x + ((y / 8) % 2 ? 0 : 6), y, 1, 8);
      }
    },
    plat: (g, p) => {
      g.fillStyle = '#4a9ad8';
      g.fillRect(p.x, p.y, p.w, 7);
      g.fillStyle = '#bff0ff';
      g.fillRect(p.x, p.y, p.w, 5);
      g.fillStyle = '#ffffff';
      g.fillRect(p.x, p.y, p.w, 1);
      for (let i = p.x + 4; i < p.x + p.w - 2; i += 11) {
        g.fillStyle = '#bff0ff';
        g.fillRect(i, p.y + 7, 1, 2 + ((i * 7) % 3));
      }
    },
    hero: (g, x, y, face, pose) => blit(g, retroHero()[pose], x, y - 7, face < 0),
  },
  {
    id: 'paper',
    name: 'PAPERLAND',
    ui: '#3a2a20',
    uiStroke: '#f4ead5',
    accent: '#e86a4a',
    strip: '#3a2a20',
    bg: (g, h, camY) => {
      g.fillStyle = '#f4ead5';
      g.fillRect(0, 0, W, h);
      g.fillStyle = '#e6d8bc';
      const off = (((-camY * 0.2) % 12) + 12) % 12;
      for (let y = off; y < h; y += 12) g.fillRect(0, y, W, 0.6);
      // cut-out clouds with hard offset shadows
      for (const [cx, cy, s] of [
        [40, 0.2, 1],
        [130, 0.45, 0.8],
        [70, 0.7, 0.9],
      ] as const) {
        const yy = ((cy * h - camY * 0.08) % (h + 60) + h + 60) % (h + 60) - 30;
        for (const [dx, dy, col] of [
          [2, 2, '#d9c8a6'],
          [0, 0, '#ffffff'],
        ] as const) {
          g.fillStyle = col;
          g.beginPath();
          g.arc(cx + dx, yy + dy, 9 * s, 0, Math.PI * 2);
          g.arc(cx + 10 * s + dx, yy - 4 * s + dy, 11 * s, 0, Math.PI * 2);
          g.arc(cx + 22 * s + dx, yy + dy, 8 * s, 0, Math.PI * 2);
          g.fill();
        }
      }
    },
    wall: (g, x, y0, y1) => {
      g.fillStyle = '#c8a070';
      g.fillRect(x, y0, WALL, y1 - y0);
      g.fillStyle = '#b08858';
      for (let i = 2; i < WALL; i += 3) g.fillRect(x + i, y0, 1, y1 - y0);
    },
    plat: (g, p) => {
      const cols = ['#e86a4a', '#3aa89a', '#e8b83a', '#6a8ae8'];
      const c = cols[p.floor % cols.length];
      g.fillStyle = 'rgba(80,50,20,0.25)';
      g.beginPath();
      g.moveTo(p.x + 2, p.y + 3);
      for (let i = 0; i <= p.w; i += 4) g.lineTo(p.x + 2 + i, p.y + 3 + ((i * 13 + p.floor) % 3));
      g.lineTo(p.x + 2 + p.w, p.y + 11);
      g.lineTo(p.x + 2, p.y + 11);
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(p.x + p.w, p.y);
      for (let i = p.w; i >= 0; i -= 4) g.lineTo(p.x + i, p.y + 7 + ((i * 7 + p.floor) % 3));
      g.closePath();
      g.fill();
    },
    hero: (g, x, y, face, pose, ph) => {
      // paper doll with a white sticker outline
      g.save();
      g.lineJoin = 'round';
      const body = (): void => {
        rr(g, x - 4.5, y - 13, 9, 8, 2.5);
        g.moveTo(x + 5, y - 17);
        g.arc(x, y - 17, 5, 0, Math.PI * 2);
      };
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3;
      body();
      g.stroke();
      legs(g, x, y, pose, ph, '#ffffff', 4.4);
      legs(g, x, y, pose, ph, '#3a2a20', 2.2);
      g.fillStyle = '#3aa89a';
      rr(g, x - 4.5, y - 13, 9, 8, 2.5);
      g.fill();
      g.fillStyle = '#f8c8a0';
      g.beginPath();
      g.arc(x, y - 17, 5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#3a2a20';
      g.fillRect(x + face * 1.5 - 0.6, y - 18, 1.2, 1.6);
      g.restore();
    },
  },
  {
    id: 'neon',
    name: 'NEON FUTURE',
    ui: '#e8fbff',
    uiStroke: '#0b0420',
    accent: '#3af0ff',
    strip: '#0b0420',
    bg: (g, h, camY) => {
      g.fillStyle = '#0b0420';
      g.fillRect(0, 0, W, h);
      g.fillStyle = '#1e0a40';
      g.beginPath();
      g.arc(W / 2, h * 0.55, 46, Math.PI, 0);
      g.fill();
      g.strokeStyle = '#2a1060';
      g.lineWidth = 1;
      const hz = h * 0.55;
      for (let i = -6; i <= 6; i++) {
        g.beginPath();
        g.moveTo(W / 2 + i * 6, hz);
        g.lineTo(W / 2 + i * 40, h);
        g.stroke();
      }
      const off = ((-camY * 0.05) % 1 + 1) % 1;
      for (let k = 0; k < 6; k++) {
        const f = (k + off) / 6;
        const yy = hz + (h - hz) * f * f;
        g.beginPath();
        g.moveTo(0, yy);
        g.lineTo(W, yy);
        g.stroke();
      }
    },
    wall: (g, x, y0, y1) => {
      g.fillStyle = '#120830';
      g.fillRect(x, y0, WALL, y1 - y0);
      g.fillStyle = '#3af0ff';
      g.fillRect(x === 0 ? WALL - 1.5 : x, y0, 1.5, y1 - y0);
    },
    plat: (g, p) => {
      g.fillStyle = '#160a36';
      g.fillRect(p.x, p.y, p.w, 6);
      g.strokeStyle = '#3af0ff';
      g.lineWidth = 1.2;
      g.strokeRect(p.x + 0.6, p.y + 0.6, p.w - 1.2, 5);
      g.fillStyle = '#ff3ad8';
      g.fillRect(p.x + 3, p.y + 7.5, p.w - 6, 1);
    },
    hero: (g, x, y, face, pose, ph) => {
      legs(g, x, y, pose, ph, '#3af0ff', 2);
      g.fillStyle = '#1a1040';
      g.strokeStyle = '#3af0ff';
      g.lineWidth = 1.2;
      rr(g, x - 5, y - 14, 10, 9, 1.5);
      g.fill();
      g.stroke();
      rr(g, x - 5, y - 22, 10, 7.5, 3);
      g.fill();
      g.stroke();
      g.fillStyle = '#ff3ad8';
      g.fillRect(x - 3 + face * 1, y - 19.5, 6, 1.6);
      g.fillStyle = '#3af0ff';
      g.fillRect(x - 1, y - 11, 2, 2);
    },
  },
  {
    id: 'galaxy',
    name: 'GALAXY',
    ui: '#ffffff',
    uiStroke: '#070b1e',
    accent: '#ffb03a',
    strip: '#070b1e',
    bg: (g, h, camY) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#070b1e');
      gr.addColorStop(1, '#1e1246');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, h);
      g.fillStyle = '#ffffff';
      for (const s of stars) {
        const yy = ((s.y - camY * s.d) % (h + 10) + h + 10) % (h + 10);
        g.globalAlpha = 0.55;
        g.fillRect(s.x, yy, s.s, s.s);
      }
      g.globalAlpha = 1;
      const py = ((h * 0.3 - camY * 0.03) % (h + 120) + h + 120) % (h + 120) - 60;
      g.fillStyle = '#c86a4a';
      g.beginPath();
      g.arc(W * 0.72, py, 20, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#e88a5a';
      g.fillRect(W * 0.72 - 20, py - 4, 40, 3);
      g.strokeStyle = '#f8d8a0';
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(W * 0.72, py, 30, 6, -0.3, 0, Math.PI * 2);
      g.stroke();
    },
    wall: (g, x, y0, y1) => {
      g.fillStyle = 'rgba(122,160,255,0.18)';
      g.fillRect(x, y0, WALL, y1 - y0);
      g.fillStyle = '#7aa0ff';
      for (let y = Math.floor(y0 / 6) * 6; y < y1; y += 6) g.fillRect(x === 0 ? WALL - 1.2 : x, y, 1.2, 3);
    },
    plat: (g, p) => {
      const r = seeded(p.floor * 31 + 7);
      g.fillStyle = '#4a4060';
      g.beginPath();
      g.moveTo(p.x, p.y + 2);
      g.lineTo(p.x + 4, p.y);
      g.lineTo(p.x + p.w - 4, p.y);
      g.lineTo(p.x + p.w, p.y + 3);
      for (let i = p.w; i >= 0; i -= 6) g.lineTo(p.x + i, p.y + 7 + r() * 4);
      g.closePath();
      g.fill();
      g.fillStyle = '#7a70a0';
      g.fillRect(p.x + 3, p.y, p.w - 6, 1.5);
      g.fillStyle = '#342c48';
      for (let i = 0; i < p.w / 14; i++) {
        g.beginPath();
        g.arc(p.x + 6 + r() * (p.w - 12), p.y + 4 + r() * 2, 1.4, 0, Math.PI * 2);
        g.fill();
      }
    },
    hero: (g, x, y, face, pose, ph) => {
      legs(g, x, y, pose, ph, '#e8e8f0', 3);
      g.fillStyle = '#c8c8d8';
      rr(g, x - 5 - face * 2.5, y - 14, 3, 7, 1);
      g.fill();
      g.fillStyle = '#f4f4fa';
      rr(g, x - 4.5, y - 14, 9, 9, 2.5);
      g.fill();
      g.beginPath();
      g.arc(x, y - 18, 5.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffb03a';
      rr(g, x - 3 + face * 1.2, y - 20, 6, 4, 2);
      g.fill();
      g.fillStyle = '#e83a3a';
      g.fillRect(x - 1, y - 12, 2, 2);
    },
  },
  {
    id: 'blueprint',
    name: 'BLUEPRINT',
    ui: '#ffffff',
    uiStroke: '#1d4e89',
    accent: '#ffffff',
    strip: '#123a6a',
    bg: (g, h, camY) => {
      g.fillStyle = '#1d4e89';
      g.fillRect(0, 0, W, h);
      const off = ((-camY % 10) + 10) % 10;
      g.fillStyle = '#2a5f9e';
      for (let x = 0; x < W; x += 10) g.fillRect(x, 0, 0.5, h);
      for (let y = off; y < h; y += 10) g.fillRect(0, y, W, 0.5);
      g.fillStyle = '#3a72b4';
      for (let x = 0; x < W; x += 50) g.fillRect(x, 0, 0.8, h);
    },
    wall: (g, x, y0, y1) => {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 0.8;
      g.strokeRect(x + 0.5, y0, WALL - 1, y1 - y0);
      g.beginPath();
      for (let y = Math.floor(y0 / 6) * 6; y < y1; y += 6) {
        g.moveTo(x + 1, y + 6);
        g.lineTo(x + WALL - 1, y);
      }
      g.stroke();
    },
    plat: (g, p) => {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1;
      g.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, 5);
      g.lineWidth = 0.5;
      g.beginPath();
      g.moveTo(p.x, p.y + 9);
      g.lineTo(p.x + p.w, p.y + 9);
      g.moveTo(p.x, p.y + 7.5);
      g.lineTo(p.x, p.y + 10.5);
      g.moveTo(p.x + p.w, p.y + 7.5);
      g.lineTo(p.x + p.w, p.y + 10.5);
      g.stroke();
    },
    hero: (g, x, y, face, pose, ph) => {
      legs(g, x, y, pose, ph, '#ffffff', 1.3);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.3;
      g.beginPath();
      g.moveTo(x, y - 6);
      g.lineTo(x, y - 13);
      const a = pose === 'jump' ? -4 : Math.sin(ph) * 3;
      g.moveTo(x, y - 12);
      g.lineTo(x - 4, y - 9 + a);
      g.moveTo(x, y - 12);
      g.lineTo(x + 4, y - 9 - a);
      g.stroke();
      g.beginPath();
      g.arc(x, y - 17, 4, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#ffffff';
      g.fillRect(x + face * 1.6 - 0.5, y - 18, 1, 1);
    },
  },
  {
    id: 'candy',
    name: 'CANDY HEIGHTS',
    ui: '#7a2a5a',
    uiStroke: '#fff4fa',
    accent: '#ff6aa8',
    strip: '#7a2a5a',
    bg: (g, h, camY) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#ffd6ea');
      gr.addColorStop(1, '#c8f4e4');
      g.fillStyle = gr;
      g.fillRect(0, 0, W, h);
      g.fillStyle = 'rgba(255,255,255,0.55)';
      const off = ((-camY * 0.15) % 24 + 24) % 24;
      for (let y = -24 + off; y < h; y += 24) for (let x = (Math.floor((y - off) / 24) % 2) * 12; x < W; x += 24) {
        g.beginPath();
        g.arc(x + 6, y, 3, 0, Math.PI * 2);
        g.fill();
      }
    },
    wall: (g, x, y0, y1) => {
      g.save();
      g.beginPath();
      g.rect(x, y0, WALL, y1 - y0);
      g.clip();
      g.fillStyle = '#fff4fa';
      g.fillRect(x, y0, WALL, y1 - y0);
      g.fillStyle = '#ff9ac4';
      for (let y = Math.floor(y0 / 10) * 10 - 10; y < y1; y += 10) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + WALL, y - 8);
        g.lineTo(x + WALL, y - 3);
        g.lineTo(x, y + 5);
        g.fill();
      }
      g.restore();
    },
    plat: (g, p) => {
      g.fillStyle = '#c8885a';
      rr(g, p.x, p.y + 2, p.w, 6, 2);
      g.fill();
      g.fillStyle = '#fff4fa';
      g.beginPath();
      g.moveTo(p.x, p.y + 4);
      g.lineTo(p.x, p.y + 1);
      g.quadraticCurveTo(p.x, p.y - 1, p.x + 3, p.y - 1);
      g.lineTo(p.x + p.w - 3, p.y - 1);
      g.quadraticCurveTo(p.x + p.w, p.y - 1, p.x + p.w, p.y + 1);
      g.lineTo(p.x + p.w, p.y + 4);
      for (let i = p.w; i >= 0; i -= 6) g.lineTo(p.x + i, p.y + 4 + (i % 12 ? 2.5 : 0));
      g.fill();
      const cols = ['#ff6aa8', '#6ad0ff', '#ffd23a', '#7ae87a'];
      for (let i = 4; i < p.w - 3; i += 5) {
        g.fillStyle = cols[(i + p.floor) % 4];
        g.fillRect(p.x + i, p.y + ((i * 3) % 3), 2, 1);
      }
    },
    hero: (g, x, y, face, pose, ph) => {
      // gummy bear
      g.fillStyle = '#ff5a7a';
      const s = pose === 'runA' || pose === 'runB' ? Math.sin(ph) * 2 : 0;
      g.beginPath();
      g.ellipse(x - 2.5 + s, y - 2.5, 2.4, 2.8, 0, 0, Math.PI * 2);
      g.ellipse(x + 2.5 - s, y - 2.5, 2.4, 2.8, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(x, y - 10, 5, 5.5, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(x, y - 17.5, 4.6, 0, Math.PI * 2);
      g.arc(x - 3.6, y - 21, 1.8, 0, Math.PI * 2);
      g.arc(x + 3.6, y - 21, 1.8, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.ellipse(x - 2, y - 12, 1.4, 2.4, 0.3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#5a1020';
      g.fillRect(x + face * 1.6 - 1.6, y - 18.5, 1.2, 1.2);
      g.fillRect(x + face * 1.6 + 0.8, y - 18.5, 1.2, 1.2);
    },
  },
];

// ---------- hats & trails ----------
type Hat = 'none' | 'beanie' | 'crown' | 'propeller' | 'tophat' | 'party';
function drawHat(g: CanvasRenderingContext2D, hat: Hat, x: number, topY: number, t: number): void {
  switch (hat) {
    case 'beanie':
      g.fillStyle = '#e83a3a';
      g.beginPath();
      g.arc(x, topY + 1.5, 4.6, Math.PI, 0);
      g.fill();
      g.fillStyle = '#ffffff';
      g.fillRect(x - 5, topY + 1, 10, 1.8);
      g.beginPath();
      g.arc(x, topY - 3.6, 1.4, 0, Math.PI * 2);
      g.fill();
      break;
    case 'crown':
      g.fillStyle = '#ffd23a';
      g.beginPath();
      g.moveTo(x - 4.5, topY + 1.5);
      g.lineTo(x - 4.5, topY - 3);
      g.lineTo(x - 2, topY - 0.5);
      g.lineTo(x, topY - 4);
      g.lineTo(x + 2, topY - 0.5);
      g.lineTo(x + 4.5, topY - 3);
      g.lineTo(x + 4.5, topY + 1.5);
      g.fill();
      break;
    case 'propeller': {
      g.fillStyle = '#3a7ae8';
      g.beginPath();
      g.arc(x, topY + 1.5, 4.4, Math.PI, 0);
      g.fill();
      g.fillStyle = '#ffd23a';
      g.fillRect(x - 0.5, topY - 4, 1, 3);
      const w = Math.cos(t * 4) * 5;
      g.fillStyle = '#e83a3a';
      g.fillRect(x - Math.abs(w), topY - 4.5, Math.abs(w) * 2, 1.2);
      break;
    }
    case 'tophat':
      g.fillStyle = '#1a1a22';
      g.fillRect(x - 5.5, topY, 11, 1.6);
      g.fillRect(x - 3.5, topY - 7, 7, 7);
      g.fillStyle = '#e83a3a';
      g.fillRect(x - 3.5, topY - 2, 7, 1.2);
      break;
    case 'party':
      g.fillStyle = '#7ae87a';
      g.beginPath();
      g.moveTo(x - 3.5, topY + 1.5);
      g.lineTo(x, topY - 7);
      g.lineTo(x + 3.5, topY + 1.5);
      g.fill();
      g.fillStyle = '#ff6aa8';
      g.beginPath();
      g.arc(x, topY - 7, 1.4, 0, Math.PI * 2);
      g.fill();
      break;
    default:
      break;
  }
}
const TRAILS: Record<string, string[]> = {
  none: [],
  sparkle: ['#ffffff', '#ffe27a'],
  rainbow: ['#ff4a4a', '#ffb03a', '#ffe23a', '#5ae85a', '#3ab0ff', '#a05aff'],
  bubbles: ['#9ae8ff', '#d0f6ff'],
};

const hatItem = (id: Hat, name: string, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `hat_${id}`,
  cat: 'hat',
  name,
  price,
  challenge,
  draw: (g, w, h) => {
    STYLES[0].bg(g, h, 0, 0);
    g.save();
    g.translate(w / 2, h * 0.86);
    g.scale(2.6, 2.6);
    g.imageSmoothingEnabled = false;
    STYLES[2].hero(g, 0, 0, 1, 'stand', 0);
    drawHat(g, id, 0, -22, 0.3);
    g.restore();
  },
});
const trailItem = (id: string, name: string, price: number, challenge?: ShopItem['challenge']): ShopItem => ({
  id: `trail_${id}`,
  cat: 'trail',
  name,
  price,
  challenge,
  draw: (g, w, h) => {
    STYLES[3].bg(g, h, 0, 0);
    const cols = TRAILS[id];
    for (let i = 0; i < 16; i++) {
      if (!cols.length) break;
      g.fillStyle = cols[i % cols.length];
      const x = w * 0.2 + i * (w * 0.035);
      const y = h * 0.8 - i * (h * 0.035);
      if (id === 'bubbles') {
        g.strokeStyle = cols[i % 2];
        g.beginPath();
        g.arc(x, y, 2.5, 0, Math.PI * 2);
        g.stroke();
      } else g.fillRect(x, y, 3, 3);
    }
    g.save();
    g.translate(w * 0.75, h * 0.45);
    g.scale(2.2, 2.2);
    STYLES[3].hero(g, 0, 0, 1, 'jump', 0);
    g.restore();
    if (!cols.length) ftext(g, 'NO TRAIL', w / 2, h * 0.15, { font: F, size: 12, color: '#ffffff', align: 'center' });
  },
});
const worldItem = (idx: number, price: number): ShopItem => ({
  id: `world_${STYLES[idx].id}`,
  cat: 'world',
  name: `Start: ${STYLES[idx].name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}`,
  price,
  desc: 'The tower begins in this world',
  draw: (g, w, h) => {
    const s = STYLES[idx];
    s.bg(g, h, 0, 0);
    s.plat(g, { floor: 3, x: w * 0.15, w: w * 0.7, y: h * 0.72 });
    g.save();
    g.translate(w / 2, h * 0.72);
    g.scale(2.2, 2.2);
    g.imageSmoothingEnabled = false;
    s.hero(g, 0, 0, 1, 'stand', 0);
    g.restore();
  },
});

export const icyTowerShop: ShopSpec = {
  currency: 'gems',
  categories: [
    { id: 'world', label: 'Start World' },
    { id: 'hat', label: 'Hats' },
    { id: 'trail', label: 'Trails' },
  ],
  items: [
    worldItem(0, 0),
    worldItem(1, 150),
    worldItem(2, 200),
    worldItem(3, 250),
    worldItem(4, 250),
    worldItem(5, 300),
    hatItem('none', 'No Hat', 0),
    hatItem('beanie', 'Bobble Beanie', 100),
    hatItem('party', 'Party Cone', 150),
    hatItem('propeller', 'Propeller Cap', 260),
    hatItem('tophat', 'Top Hat', 320),
    hatItem('crown', 'Tower Crown', 0, { text: 'Reach floor 100', stat: 'floor', target: 100 }),
    trailItem('none', 'No Trail', 0),
    trailItem('sparkle', 'Sparkle', 140),
    trailItem('bubbles', 'Bubbles', 180),
    trailItem('rainbow', 'Rainbow', 0, { text: 'Land a x6 combo', stat: 'combo', target: 6 }),
  ],
  defaults: ['world_retro', 'hat_none', 'trail_none'],
  roulette: { price: 110 },
};

export const icyTowerGame: GameModule = {
  shop: icyTowerShop,
  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    const stage = createStage(container, { width: W, height: 300, pixel: false, flex: 'height', flexMin: 240, flexMax: 380, border: '#000000' });
    const ctx = stage.ctx;
    void loadFont(`16px ${F}`);
    const trauma = new Trauma(() => storage.getSettings().reduceMotion, 3);
    const fx = new Particles();

    let startIdx = 0;
    let hat: Hat = 'none';
    let trail: string[] = [];
    let trailId = 'none';
    const applyCosmetics = (): void => {
      const w = equippedItem(ID, icyTowerShop, 'world').id.slice(6);
      startIdx = Math.max(0, STYLES.findIndex((s) => s.id === w));
      hat = equippedItem(ID, icyTowerShop, 'hat').id.slice(4) as Hat;
      trailId = equippedItem(ID, icyTowerShop, 'trail').id.slice(6);
      trail = TRAILS[trailId] ?? [];
    };
    applyCosmetics();
    const styleOf = (floor: number): Style => STYLES[(startIdx + Math.floor(Math.max(0, floor) / SECTION)) % STYLES.length];

    let plats: Plat[] = [];
    let x = W / 2;
    let y = 0;
    let vx = 0;
    let vy = 0;
    let grounded = true;
    let floorOn = 0;
    let bestFloor = 0;
    let camY = 0;
    let started = false;
    let combo = 0;
    let comboFloors = 0;
    let comboT = 0;
    let bestCombo = 0;
    let lastJumpFloor = 0;
    let score = 0;
    let spin = 0;
    let t = 0;
    let state: 'play' | 'dead' = 'play';
    let hurry = 0;
    let runT = 0;
    let popup = '';
    let popupT = 0;
    let face = 1;
    let ph = 0;
    let bgStyle = styleOf(0);
    let prevBg: Style | null = null;
    let fadeT = 0;
    const input = { left: false, right: false, jump: false };
    let jumpBuffer = 0;

    const floorY = (f: number): number => -f * FLOOR_GAP;

    // Floors shrink with height: ~74-104 wide at the bottom, ~24-30 wide past floor 220
    const genPlat = (f: number): Plat => {
      if (f === 0) return { floor: 0, x: WALL, w: W - WALL * 2, y: 0 };
      if (f % SECTION === 0) return { floor: f, x: WALL, w: W - WALL * 2, y: floorY(f) };
      const minW = Math.max(24, 74 - f * 0.22);
      const maxW = Math.max(minW + 6, 104 - f * 0.32);
      const w = Math.round(rand(minW, maxW));
      const px = Math.round(rand(WALL, W - WALL - w));
      return { floor: f, x: px, w, y: floorY(f) };
    };

    const reset = (): void => {
      plats = [];
      for (let f = 0; f < 14; f++) plats.push(genPlat(f));
      x = W / 2;
      y = 0;
      vx = 0;
      vy = 0;
      grounded = true;
      floorOn = 0;
      bestFloor = 0;
      camY = 0;
      started = false;
      combo = 0;
      comboFloors = 0;
      comboT = 0;
      bestCombo = 0;
      lastJumpFloor = 0;
      score = 0;
      spin = 0;
      hurry = 0;
      runT = 0;
      popupT = 0;
      state = 'play';
      bgStyle = styleOf(0);
      prevBg = null;
      fx.clear();
      trauma.reset();
      callbacks.onScore(0);
    };

    const endCombo = (): void => {
      if (combo >= 2 && comboFloors >= 4) {
        const bonus = comboFloors * comboFloors;
        score += bonus;
        popup = `COMBO x${combo}  +${bonus}`;
        popupT = 1.5;
        bestCombo = Math.max(bestCombo, combo);
        audio.play('combo');
        haptics.medium();
      }
      combo = 0;
      comboFloors = 0;
    };

    const step = (dt: number): void => {
      t += dt;
      fx.update(dt);
      if (popupT > 0) popupT -= dt;
      if (fadeT > 0) fadeT = Math.max(0, fadeT - dt);
      if (state === 'dead') return;
      jumpBuffer = Math.max(0, jumpBuffer - dt);
      if (input.jump) jumpBuffer = 0.12;

      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (dir) {
        vx += dir * ACC * dt * (grounded ? 1 : 0.7);
        face = dir;
      } else if (grounded) vx *= Math.pow(0.0015, dt);
      vx = clamp(vx, -MAX_V, MAX_V);
      ph += dt * Math.abs(vx) * 0.12;

      if (jumpBuffer > 0 && grounded) {
        vy = -(300 + Math.abs(vx) * 1.15);
        grounded = false;
        jumpBuffer = 0;
        lastJumpFloor = floorOn;
        started = true;
        spin = Math.abs(vx) > 140 ? 1 : 0;
        audio.play('jump');
      }

      vy += GRAV * dt;
      const prevY = y;
      x += vx * dt;
      y += vy * dt;
      if (spin > 0) spin = Math.max(0, spin - dt * 1.4);

      for (const side of [-1, 1]) {
        const lim = side < 0 ? WALL + 5 : W - WALL - 5;
        if ((side < 0 && x < lim) || (side > 0 && x > lim)) {
          x = lim;
          if (!grounded && Math.abs(vx) > 70) {
            vx = -side * Math.abs(vx) * 0.95;
            vy -= 40;
            audio.play('spring');
            fx.burst(side < 0 ? WALL + 2 : W - WALL - 2, y - 8, 4, [styleOf(floorOn).accent], 40, 0.3, 1.4, 0);
          } else vx = 0;
        }
      }

      if (vy >= 0) {
        for (const p of plats) {
          if (prevY <= p.y && y >= p.y && x > p.x - 3 && x < p.x + p.w + 3) {
            y = p.y;
            vy = 0;
            if (!grounded) {
              grounded = true;
              const gained = p.floor - lastJumpFloor;
              if (p.floor > floorOn) {
                floorOn = p.floor;
                if (gained >= 2) {
                  combo++;
                  comboFloors += gained;
                  comboT = 3;
                  if (combo >= 2) {
                    popup = `${gained} FLOORS!`;
                    popupT = 0.6;
                  }
                } else endCombo();
              } else {
                floorOn = p.floor;
                if (combo > 0 && gained < 0) endCombo();
              }
              if (p.floor > bestFloor) {
                const oldSec = Math.floor(bestFloor / SECTION);
                score += (p.floor - bestFloor) * 10;
                bestFloor = p.floor;
                if (Math.floor(bestFloor / SECTION) > oldSec) {
                  popup = `WORLD ${Math.floor(bestFloor / SECTION) + 1}: ${styleOf(bestFloor).name}`;
                  popupT = 2;
                  audio.play('victory');
                  fx.burst(x, y - 10, 16, [styleOf(bestFloor).accent, '#ffffff'], 80, 0.7, 1.6, 60);
                }
              }
              audio.play('hop');
            }
            break;
          }
        }
      }
      if (grounded) {
        const on = plats.find((p) => Math.abs(p.y - y) < 0.5 && x > p.x - 3 && x < p.x + p.w + 3);
        if (!on) grounded = false;
      }
      if (comboT > 0 && grounded) {
        comboT -= dt;
        if (comboT <= 0) endCombo();
      }
      if (!grounded && trail.length && Math.random() < 0.7) {
        fx.add({ x: x + rand(-2, 2), y: y - 8 + rand(-3, 3), vx: -vx * 0.1, vy: trailId === 'bubbles' ? -20 : 10, life: 0.5, color: trail[Math.floor(Math.random() * trail.length)], size: trailId === 'bubbles' ? 2 : 1.5 });
      }

      if (started) {
        runT += dt;
        const scrollV = Math.min(150, 24 + bestFloor * 0.4 + Math.floor(runT / 30) * 8);
        camY -= scrollV * dt;
        if (Math.floor(runT / 30) > hurry) {
          hurry = Math.floor(runT / 30);
          popup = 'HURRY UP!';
          popupT = 1.2;
          audio.play('whistle');
        }
      }
      const H = stage.h;
      if (y - 20 < camY + H * 0.32) camY = y - 20 - H * 0.32;

      // background world follows the camera floor; crossfade on change
      const camFloor = Math.floor(-(camY + H * 0.5) / FLOOR_GAP);
      const want = styleOf(camFloor);
      if (want !== bgStyle) {
        prevBg = bgStyle;
        bgStyle = want;
        fadeT = 1;
      }

      while (plats[plats.length - 1].y > camY - 60) plats.push(genPlat(plats[plats.length - 1].floor + 1));
      plats = plats.filter((p) => p.y < camY + H + 40);

      if (y - 10 > camY + H - BTN_H) {
        state = 'dead';
        endCombo();
        trauma.add(0.5);
        audio.play('hurt');
        haptics.heavy();
        shop.maxStat(ID, 'floor', bestFloor);
        shop.maxStat(ID, 'combo', bestCombo);
        window.setTimeout(() => {
          audio.play('gameover');
          callbacks.onGameOver({ score, label: `Floor ${bestFloor} · ${styleOf(bestFloor).name}`, coins: Math.floor(bestFloor / 2) + Math.floor(score / 300) });
        }, 700);
      }
      callbacks.onScore(score);
    };

    const btns = () => {
      const H = stage.h;
      return {
        left: [3, H - BTN_H + 3, 44, BTN_H - 6] as const,
        right: [51, H - BTN_H + 3, 44, BTN_H - 6] as const,
        jump: [W - 78, H - BTN_H + 3, 75, BTN_H - 6] as const,
      };
    };

    const render = (dt: number): void => {
      const H = stage.h;
      const sh = trauma.update(dt);
      if (prevBg && fadeT > 0) {
        prevBg.bg(ctx, H, camY, t);
        ctx.globalAlpha = 1 - fadeT;
        bgStyle.bg(ctx, H, camY, t);
        ctx.globalAlpha = 1;
      } else bgStyle.bg(ctx, H, camY, t);

      ctx.save();
      ctx.translate(sh.x, -camY + sh.y);
      ctx.imageSmoothingEnabled = false;
      // walls: each band of floors in its own world style
      const top = camY - 10;
      const bottom = camY + H + 10;
      for (let f = Math.floor(-bottom / FLOOR_GAP / SECTION) * SECTION; f * FLOOR_GAP < -top + SECTION * FLOOR_GAP; f += SECTION) {
        const segBottom = Math.min(bottom, -f * FLOOR_GAP + FLOOR_GAP / 2);
        const segTop = Math.max(top, -(f + SECTION) * FLOOR_GAP + FLOOR_GAP / 2);
        if (segBottom <= segTop) continue;
        const st = styleOf(f);
        st.wall(ctx, 0, segTop, segBottom);
        st.wall(ctx, W - WALL, segTop, segBottom);
      }
      for (const p of plats) {
        const st = styleOf(p.floor);
        st.plat(ctx, p);
        if (p.floor % 10 === 0 && p.floor > 0) ftext(ctx, String(p.floor), p.x + p.w / 2, p.y + 9, { font: F, size: 8, color: st.ui, align: 'center', stroke: st.uiStroke, strokeWidth: 2.5 });
      }
      fx.draw(ctx);
      // hero in the style of the floor he stands on
      const hs = styleOf(floorOn);
      const pose: Pose = !grounded ? 'jump' : Math.abs(vx) > 20 ? (Math.floor(t * 12) % 2 ? 'runA' : 'runB') : 'stand';
      ctx.save();
      if (spin > 0) {
        ctx.translate(Math.round(x), Math.round(y - 10));
        ctx.rotate(spin * Math.PI * 2 * face);
        ctx.translate(-Math.round(x), -Math.round(y - 10));
      }
      hs.hero(ctx, x, y, face, pose, ph);
      drawHat(ctx, hat, x, y - (hs.id === 'retro' ? 14 : hs.id === 'neon' ? 22 : 22), t);
      ctx.restore();
      ctx.restore();

      // HUD
      const st = bgStyle;
      ftext(ctx, String(score), W / 2, 4, { font: F, size: 16, color: st.ui, align: 'center', stroke: st.uiStroke, strokeWidth: 3 });
      ftext(ctx, `FLOOR ${bestFloor}`, WALL + 3, 24, { font: F, size: 8, color: st.ui, stroke: st.uiStroke, strokeWidth: 2.5 });
      if (combo >= 1) {
        const cw = 40;
        ctx.fillStyle = st.uiStroke;
        ctx.fillRect(W - WALL - cw - 3, 25, cw, 6);
        ctx.fillStyle = st.accent;
        ctx.fillRect(W - WALL - cw - 2, 26, (cw - 2) * clamp(comboT / 3, 0, 1), 4);
        ftext(ctx, `x${combo}`, W - WALL - cw - 6, 23, { font: F, size: 8, color: st.accent, align: 'right', stroke: st.uiStroke, strokeWidth: 2.5 });
      }
      if (popupT > 0) ftext(ctx, popup, W / 2, H * 0.3, { font: F, size: 10, color: st.accent, align: 'center', stroke: st.uiStroke, strokeWidth: 3, maxWidth: W - 16 });
      if (!started) {
        ftext(ctx, 'GLACIER HOP', W / 2, H * 0.2, { font: F, size: 18, color: st.ui, align: 'center', stroke: st.uiStroke, strokeWidth: 4 });
        ftext(ctx, 'RUN FAST = JUMP HIGHER', W / 2, H * 0.2 + 26, { font: F, size: 8, color: st.ui, align: 'center', stroke: st.uiStroke, strokeWidth: 2.5 });
        ftext(ctx, 'NEW WORLD EVERY 25 FLOORS', W / 2, H * 0.2 + 38, { font: F, size: 8, color: st.ui, align: 'center', stroke: st.uiStroke, strokeWidth: 2.5 });
      }
      // control strip
      ctx.fillStyle = st.strip;
      ctx.fillRect(0, H - BTN_H, W, BTN_H);
      const b = btns();
      const btn = (r: readonly [number, number, number, number], label: string, on: boolean): void => {
        ctx.fillStyle = on ? st.accent : 'rgba(255,255,255,0.12)';
        rr(ctx, r[0], r[1], r[2], r[3], 6);
        ctx.fill();
        ctx.strokeStyle = st.accent;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ftext(ctx, label, r[0] + r[2] / 2, r[1] + r[3] / 2, { font: F, size: label.length === 1 ? 16 : 11, color: on ? st.strip : '#ffffff', align: 'center', baseline: 'middle' });
      };
      btn(b.left, '◀', input.left);
      btn(b.right, '▶', input.right);
      btn(b.jump, 'JUMP', input.jump);
    };

    // ---------- input ----------
    const touches = new Map<number, 'left' | 'right' | 'jump'>();
    const zone = (px: number, py: number): 'left' | 'right' | 'jump' | null => {
      const H = stage.h;
      if (py < H - BTN_H - 30) return px < W * 0.33 ? 'left' : px > W * 0.67 ? 'right' : 'jump';
      if (px < 49) return 'left';
      if (px < 98) return 'right';
      if (px > W - 82) return 'jump';
      return null;
    };
    const sync = (): void => {
      const v = new Set(touches.values());
      input.left = v.has('left');
      input.right = v.has('right');
      input.jump = v.has('jump');
    };
    const unbindP = bindPointer(
      stage,
      {
        down: (px, py, id) => {
          audio.unlock();
          const z = zone(px, py);
          if (!z) return;
          touches.set(id, z);
          sync();
        },
        move: (px, py, id) => {
          if (!touches.has(id)) return;
          const z = zone(px, py);
          if (z && z !== 'jump' && touches.get(id) !== 'jump') touches.set(id, z);
          sync();
        },
        up: (_x, _y, id) => {
          touches.delete(id);
          sync();
        },
      },
      container,
    );
    const keys = new Set<string>();
    const syncKeys = (): void => {
      input.left = keys.has('ArrowLeft') || keys.has('KeyA');
      input.right = keys.has('ArrowRight') || keys.has('KeyD');
      input.jump = keys.has('Space') || keys.has('ArrowUp') || keys.has('KeyW');
    };
    const unbindK = bindKeys(
      (c) => {
        keys.add(c);
        syncKeys();
      },
      (c) => {
        keys.delete(c);
        syncKeys();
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
        touches.clear();
        sync();
        loop.pause();
      },
      resume: () => loop.resume(),
      restart: () => {
        reset();
        loop.resume();
      },
      applyCosmetics: () => {
        applyCosmetics();
        if (!started) bgStyle = styleOf(0);
      },
      destroy: () => {
        loop.stop();
        unbindP();
        unbindK();
        stage.destroy();
      },
    };
  },
};
