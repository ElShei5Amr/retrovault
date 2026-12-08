// RetroVault 2D engine: crisp low-res pixel buffers, bitmap font, dithering, sprites, input & particles.
// Rule: nothing in here ever blurs. Pixel stages render at native low resolution and are scaled up
// by the browser with nearest-neighbour (`image-rendering: pixelated`); hi-res stages draw flat vectors.

export interface StageOptions {
  /** Logical width (fixed unless `flex` = 'width') */
  width: number;
  /** Logical height (fixed unless `flex` = 'height') */
  height: number;
  /** true = canvas buffer is the logical resolution (chunky pixels). false = device-res crisp vectors. */
  pixel?: boolean;
  /** Let one logical dimension grow/shrink to match the screen aspect (no letterbox on that axis). */
  flex?: 'width' | 'height' | 'both';
  flexMin?: number;
  flexMax?: number;
  /** Colour of the letterbox bars around the stage */
  border?: string;
}

export interface Stage {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** Current logical width / height (may change on resize when flex is set) */
  w: number;
  h: number;
  toLogical: (clientX: number, clientY: number) => { x: number; y: number };
  /** Physical CSS pixels per logical pixel (useful for converting swipe thresholds) */
  scale: () => number;
  onResize: (cb: () => void) => void;
  destroy: () => void;
}

export function createStage(container: HTMLElement, opts: StageOptions): Stage {
  const pixel = opts.pixel !== false;
  container.style.position = 'relative';
  container.style.overflow = 'hidden';
  container.style.display = 'flex';
  container.style.alignItems = 'center';
  container.style.justifyContent = 'center';
  container.style.background = opts.border ?? '#000';

  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  canvas.style.touchAction = 'none';
  canvas.style.imageRendering = pixel ? 'pixelated' : 'auto';
  canvas.style.userSelect = 'none';
  (canvas.style as unknown as Record<string, string>).webkitUserSelect = 'none';
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d', { alpha: false })!;

  const stage: Stage = {
    canvas,
    ctx,
    w: opts.width,
    h: opts.height,
    toLogical: () => ({ x: 0, y: 0 }),
    scale: () => cssScale,
    onResize: (cb) => resizeCbs.push(cb),
    destroy: () => {
      observer.disconnect();
      canvas.remove();
    },
  };

  const resizeCbs: (() => void)[] = [];
  let cssScale = 1;

  const resize = (): void => {
    const r = container.getBoundingClientRect();
    const cw = Math.max(1, r.width);
    const ch = Math.max(1, r.height);
    let w = opts.width;
    let h = opts.height;
    if (opts.flex === 'width') {
      w = Math.round(Math.min(opts.flexMax ?? 9999, Math.max(opts.flexMin ?? 1, (h * cw) / ch)));
    } else if (opts.flex === 'height') {
      h = Math.round(Math.min(opts.flexMax ?? 9999, Math.max(opts.flexMin ?? 1, (w * ch) / cw)));
    } else if (opts.flex === 'both') {
      // Short screen side maps to `height`; the long side stretches (capped by flexMax)
      const base = opts.height;
      if (cw < ch) {
        w = base;
        h = Math.round(Math.min(opts.flexMax ?? 9999, (base * ch) / cw));
      } else {
        h = base;
        w = Math.round(Math.min(opts.flexMax ?? 9999, (base * cw) / ch));
      }
    }
    stage.w = w;
    stage.h = h;
    cssScale = Math.min(cw / w, ch / h);
    // Pixel stages: snap to whole multiples when the screen is big enough, so every pixel is the same size
    if (pixel && cssScale >= 2) {
      const dpr = window.devicePixelRatio || 1;
      const snapped = Math.floor(cssScale * dpr) / dpr;
      if (snapped / cssScale > 0.9) cssScale = snapped;
    }
    const cssW = Math.floor(w * cssScale);
    const cssH = Math.floor(h * cssScale);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    if (pixel) {
      canvas.width = w;
      canvas.height = h;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    } else {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.max(1, Math.round(cssW * dpr));
      canvas.height = Math.max(1, Math.round(cssH * dpr));
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    }
    ctx.imageSmoothingEnabled = false;
    for (const cb of resizeCbs) cb();
  };

  stage.toLogical = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * stage.w,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * stage.h,
    };
  };

  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();
  return stage;
}

// ---------------------------------------------------------------------------------------------
// Bitmap font (5x7) — every HUD in the vault is drawn with real pixels, never smoothed system text.
// ---------------------------------------------------------------------------------------------

const GLYPHS: Record<string, string> = {
  A: '01110100011000111111100011000110001',
  B: '11110100011000111110100011000111110',
  C: '01110100011000010000100001000101110',
  D: '11100100101000110001100011001011100',
  E: '11111100001000011110100001000011111',
  F: '11111100001000011110100001000010000',
  G: '01110100011000010111100011000101111',
  H: '10001100011000111111100011000110001',
  I: '01110001000010000100001000010001110',
  J: '00111000100001000010000101001001100',
  K: '10001100101010011000101001001010001',
  L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001',
  N: '10001100011100110101100111000110001',
  O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000',
  Q: '01110100011000110001101011001001101',
  R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110',
  T: '11111001000010000100001000010000100',
  U: '10001100011000110001100011000101110',
  V: '10001100011000110001100010101000100',
  W: '10001100011000110101101011010101010',
  X: '10001100010101000100010101000110001',
  Y: '10001100010101000100001000010000100',
  Z: '11111000010001000100010001000011111',
  '0': '01110100011000110001100011000101110',
  '1': '00100011000010000100001000010001110',
  '2': '01110100010000100010001000100011111',
  '3': '11111000100010000010000011000101110',
  '4': '00010001100101010010111110001000010',
  '5': '11111100001111000001000011000101110',
  '6': '00110010001000011110100011000101110',
  '7': '11111000010001000100010000100001000',
  '8': '01110100011000101110100011000101110',
  '9': '01110100011000101111000010001001100',
  ' ': '00000000000000000000000000000000000',
  '.': '00000000000000000000000000110001100',
  ',': '00000000000000000000001100010001000',
  '!': '00100001000010000100001000000000100',
  '?': '01110100010000100010001000000000100',
  ':': '00000011000110000000011000110000000',
  '-': '00000000000000011111000000000000000',
  '+': '00000001000010011111001000010000000',
  '/': '00001000010001000100010001000010000',
  "'": '00100001000100000000000000000000000',
  '%': '11001110010001000100010001001110011',
  '*': '00000101010111011111011101010100000',
  '#': '01010010101111101010111110101001010',
  '<': '00010001000100010000010000010000010',
  '>': '01000001000001000001000100010001000',
  '(': '00010001000100001000010000010000010',
  ')': '01000001000001000010000100010001000',
  '=': '00000000001111100000111110000000000',
  '&': '01100100101010001000101011001001101',
  '"': '01010010100000000000000000000000000',
  x: '00000000001000101010001000101010001',
  '~': '00000010101111111111011100010000000', // heart
  '^': '00100011101010100100001000010000000', // up arrow
  '_': '00000000000000000000000000000011111',
  '@': '00100011101111111111011100010000000', // diamond / gem
};

export interface TextOptions {
  color?: string;
  scale?: number;
  align?: 'left' | 'center' | 'right';
  shadow?: string;
  /** Extra spacing in font pixels between glyphs */
  spacing?: number;
}

export function textWidth(text: string, scale = 1, spacing = 1): number {
  return text.length === 0 ? 0 : (text.length * (5 + spacing) - spacing) * scale;
}

export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: TextOptions = {},
): void {
  const scale = opts.scale ?? 1;
  const spacing = opts.spacing ?? 1;
  const up = text.toUpperCase().replace(/X(?=\d)/g, 'x');
  const w = textWidth(up, scale, spacing);
  let sx = x;
  if (opts.align === 'center') sx = x - w / 2;
  else if (opts.align === 'right') sx = x - w;
  sx = Math.round(sx);
  const sy = Math.round(y);
  if (opts.shadow) paintText(ctx, up, sx + scale, sy + scale, scale, spacing, opts.shadow);
  paintText(ctx, up, sx, sy, scale, spacing, opts.color ?? '#fff');
}

function paintText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  scale: number,
  spacing: number,
  color: string,
): void {
  ctx.fillStyle = color;
  let cx = x;
  for (const ch of text) {
    const g = GLYPHS[ch] ?? GLYPHS['?'];
    for (let row = 0; row < 7; row++) {
      let run = -1;
      for (let col = 0; col <= 5; col++) {
        const on = col < 5 && g[row * 5 + col] === '1';
        if (on && run < 0) run = col;
        if (!on && run >= 0) {
          ctx.fillRect(cx + run * scale, y + row * scale, (col - run) * scale, scale);
          run = -1;
        }
      }
    }
    cx += (5 + spacing) * scale;
  }
}

/** Outlined bitmap text (1 font-pixel outline in all 8 directions) */
export function drawTextOutlined(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  outline: string,
  scale = 1,
  align: 'left' | 'center' | 'right' = 'left',
): void {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx || dy) drawText(ctx, text, x + dx * scale, y + dy * scale, { color: outline, scale, align });
    }
  }
  drawText(ctx, text, x, y, { color, scale, align });
}

// ---------------------------------------------------------------------------------------------
// Sprites
// ---------------------------------------------------------------------------------------------

export type Palette = Record<string, string>;

/** Compile ASCII art into an offscreen canvas. '.' and ' ' are transparent. */
export function sprite(rows: string[], pal: Palette): HTMLCanvasElement {
  const h = rows.length;
  const w = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  const g = c.getContext('2d')!;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const col = pal[rows[y][x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

/** Recolour a compiled sprite (all opaque pixels become `color`) — handy for hit flashes & silhouettes */
export function tintSprite(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d')!;
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Draw a sprite centred at (x, y), whole-pixel snapped, optionally mirrored and scaled */
export function blit(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  x: number,
  y: number,
  flipX = false,
  scale = 1,
): void {
  const w = img.width * scale;
  const h = img.height * scale;
  if (!flipX) {
    ctx.drawImage(img, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
    return;
  }
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(-1, 1);
  ctx.drawImage(img, Math.round(-w / 2), Math.round(-h / 2), w, h);
  ctx.restore();
}

/** Draw rotated sprite (pixel art rotates with nearest sampling — keeps the chunky look) */
export function blitRot(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  x: number,
  y: number,
  angle: number,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(angle);
  ctx.drawImage(img, -img.width * scale * 0.5, -img.height * scale * 0.5, img.width * scale, img.height * scale);
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Dithering — retro gradients are bands of ordered dither, never smooth ramps.
// ---------------------------------------------------------------------------------------------

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Vertical (or horizontal) multi-colour ordered-dither gradient, rendered once to a canvas */
export function ditherGradient(w: number, h: number, colors: string[], horizontal = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const g = c.getContext('2d')!;
  const len = horizontal ? c.width : c.height;
  const segs = colors.length - 1;
  for (let i = 0; i < len; i++) {
    const t = (i / Math.max(1, len - 1)) * segs;
    const seg = Math.min(segs - 1, Math.floor(t));
    const f = t - seg;
    const a = colors[seg];
    const b = colors[seg + 1];
    for (let j = 0; j < (horizontal ? c.height : c.width); j++) {
      const x = horizontal ? i : j;
      const y = horizontal ? j : i;
      const thr = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
      g.fillStyle = f > thr ? b : a;
      g.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

/** Fill a rectangle with a 50% checker of `color` (classic transparency / shadow trick) */
export function checker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  phase = 0,
): void {
  ctx.fillStyle = color;
  const x0 = Math.round(x);
  const y0 = Math.round(y);
  for (let yy = 0; yy < h; yy++) {
    for (let xx = (yy + phase + x0 + y0) & 1; xx < w; xx += 2) {
      ctx.fillRect(x0 + xx, y0 + yy, 1, 1);
    }
  }
}

/** Crisp filled circle built from horizontal spans (no anti-aliasing) */
export function pixelCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.fillStyle = color;
  const rr = Math.max(0.5, r);
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  const ir = Math.ceil(rr);
  for (let dy = -ir; dy <= ir; dy++) {
    const half = Math.floor(Math.sqrt(Math.max(0, rr * rr - dy * dy)));
    if (rr * rr - dy * dy < 0) continue;
    ctx.fillRect(ix - half, iy + dy, half * 2 + 1, 1);
  }
}

/** Crisp 1px (or n px) line using Bresenham-style stepping */
export function pixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  size = 1,
): void {
  ctx.fillStyle = color;
  let x = Math.round(x0);
  let y = Math.round(y0);
  const xe = Math.round(x1);
  const ye = Math.round(y1);
  const dx = Math.abs(xe - x);
  const dy = -Math.abs(ye - y);
  const sx = x < xe ? 1 : -1;
  const sy = y < ye ? 1 : -1;
  let err = dx + dy;
  const off = Math.floor(size / 2);
  for (let guard = 0; guard < 4000; guard++) {
    ctx.fillRect(x - off, y - off, size, size);
    if (x === xe && y === ye) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

/** Snap-to-pixel rect helper */
export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// ---------------------------------------------------------------------------------------------
// Particles — square pixels only
// ---------------------------------------------------------------------------------------------

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  grav: number;
}

export class Particles {
  list: Particle[] = [];

  burst(x: number, y: number, n: number, colors: string[], speed = 60, life = 0.6, size = 1, grav = 120): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65);
      const l = life * (0.6 + Math.random() * 0.4);
      this.list.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: l,
        max: l,
        color: colors[(Math.random() * colors.length) | 0],
        size,
        grav,
      });
    }
  }

  add(p: Partial<Particle> & { x: number; y: number }): void {
    const life = p.life ?? 0.5;
    this.list.push({
      vx: 0,
      vy: 0,
      color: '#fff',
      size: 1,
      grav: 0,
      ...p,
      life,
      max: p.max ?? life,
    });
  }

  update(dt: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.list.splice(i, 1);
        continue;
      }
      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(ctx: CanvasRenderingContext2D, ox = 0, oy = 0): void {
    for (const p of this.list) {
      ctx.fillStyle = p.color;
      const s = p.life < p.max * 0.3 ? Math.max(1, p.size - 1) : p.size;
      ctx.fillRect(Math.round(p.x - ox - s / 2), Math.round(p.y - oy - s / 2), s, s);
    }
  }

  clear(): void {
    this.list.length = 0;
  }
}

// ---------------------------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------------------------

export interface PointerHandlers {
  down?: (x: number, y: number, id: number, e: PointerEvent) => void;
  move?: (x: number, y: number, id: number, e: PointerEvent) => void;
  up?: (x: number, y: number, id: number, e: PointerEvent) => void;
}

/** Bind pointer events in logical stage coordinates. Returns an unbind function. */
export function bindPointer(stage: Stage, h: PointerHandlers, target: HTMLElement = stage.canvas): () => void {
  const active = new Set<number>();
  const down = (e: PointerEvent): void => {
    e.preventDefault();
    active.add(e.pointerId);
    const p = stage.toLogical(e.clientX, e.clientY);
    h.down?.(p.x, p.y, e.pointerId, e);
  };
  const move = (e: PointerEvent): void => {
    if (!active.has(e.pointerId) && e.pointerType !== 'mouse') return;
    const p = stage.toLogical(e.clientX, e.clientY);
    h.move?.(p.x, p.y, e.pointerId, e);
  };
  const up = (e: PointerEvent): void => {
    if (!active.has(e.pointerId)) return;
    active.delete(e.pointerId);
    const p = stage.toLogical(e.clientX, e.clientY);
    h.up?.(p.x, p.y, e.pointerId, e);
  };
  target.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  return () => {
    target.removeEventListener('pointerdown', down);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
  };
}

/** Bind keyboard; returns unbind. Handlers receive e.code. */
export function bindKeys(
  down: (code: string, e: KeyboardEvent) => void,
  up?: (code: string, e: KeyboardEvent) => void,
): () => void {
  const kd = (e: KeyboardEvent): void => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    down(e.code, e);
  };
  const ku = (e: KeyboardEvent): void => up?.(e.code, e);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  return () => {
    window.removeEventListener('keydown', kd);
    window.removeEventListener('keyup', ku);
  };
}

export type Dir = 'up' | 'down' | 'left' | 'right';

export function keyToDir(code: string): Dir | null {
  switch (code) {
    case 'ArrowUp':
    case 'KeyW':
      return 'up';
    case 'ArrowDown':
    case 'KeyS':
      return 'down';
    case 'ArrowLeft':
    case 'KeyA':
      return 'left';
    case 'ArrowRight':
    case 'KeyD':
      return 'right';
    default:
      return null;
  }
}

/**
 * Swipe detector in CSS pixels: fires as soon as the finger travels `threshold` px, so the response
 * feels instant (no waiting for release). Taps (short, small movement) fire onTap on release.
 */
export function bindSwipe(
  el: HTMLElement,
  onSwipe: (d: Dir) => void,
  onTap?: (clientX: number, clientY: number) => void,
  threshold = 22,
): () => void {
  let sx = 0;
  let sy = 0;
  let id = -1;
  let fired = false;
  const down = (e: PointerEvent): void => {
    e.preventDefault();
    id = e.pointerId;
    sx = e.clientX;
    sy = e.clientY;
    fired = false;
  };
  const move = (e: PointerEvent): void => {
    if (e.pointerId !== id || fired) return;
    const dx = e.clientX - sx;
    const dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return;
    fired = true;
    if (Math.abs(dx) > Math.abs(dy)) onSwipe(dx > 0 ? 'right' : 'left');
    else onSwipe(dy > 0 ? 'down' : 'up');
  };
  const up = (e: PointerEvent): void => {
    if (e.pointerId !== id) return;
    id = -1;
    if (!fired) onTap?.(e.clientX, e.clientY);
  };
  el.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  return () => {
    el.removeEventListener('pointerdown', down);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
  };
}

// ---------------------------------------------------------------------------------------------
// Misc helpers
// ---------------------------------------------------------------------------------------------

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const rand = (a: number, b: number): number => a + Math.random() * (b - a);
export const randi = (a: number, b: number): number => Math.floor(rand(a, b + 1));
export const pick = <T>(arr: readonly T[]): T => arr[(Math.random() * arr.length) | 0];

/** Seeded PRNG (mulberry32) so procedural levels can be deterministic */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Simple screen shake that respects Reduce Motion; returns whole-pixel offsets */
export class Shake {
  private t = 0;
  private mag = 0;
  constructor(private readonly reduce: () => boolean) {}
  add(mag: number, time = 0.25): void {
    if (this.reduce()) return;
    this.mag = Math.max(this.mag, mag);
    this.t = Math.max(this.t, time);
  }
  reset(): void {
    this.t = 0;
    this.mag = 0;
  }
  update(dt: number): { x: number; y: number } {
    if (this.t <= 0) return { x: 0, y: 0 };
    this.t -= dt;
    const m = this.mag * Math.max(0, Math.min(1, this.t / 0.25));
    if (this.t <= 0) this.mag = 0;
    return { x: Math.round((Math.random() * 2 - 1) * m), y: Math.round((Math.random() * 2 - 1) * m) };
  }
}

/** Overlay-style on-canvas "card" (title, lines, prompt) used by the menu/intro screens of each game */
export function drawPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  border: string,
  shadow?: string,
): void {
  const X = Math.round(x);
  const Y = Math.round(y);
  const W = Math.round(w);
  const H = Math.round(h);
  if (shadow) rect(ctx, X + 2, Y + 2, W, H, shadow);
  rect(ctx, X, Y, W, H, border);
  rect(ctx, X + 1, Y + 1, W - 2, H - 2, fill);
}

// ---------------------------------------------------------------------------------------------
// Webfont text (per-game typefaces) for crisp (pixel: false) stages
// ---------------------------------------------------------------------------------------------
export interface FontTextOptions {
  font: string; // CSS family stack
  size: number;
  color?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  weight?: string | number;
  stroke?: string;
  strokeWidth?: number;
  shadow?: string;
  shadowOffset?: number;
  maxWidth?: number;
}

export function ftext(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, o: FontTextOptions): void {
  ctx.save();
  ctx.font = `${o.weight ?? 400} ${o.size}px ${o.font}`;
  ctx.textAlign = o.align ?? 'left';
  ctx.textBaseline = o.baseline ?? 'top';
  const draw = (dx: number, dy: number, col: string, strokeIt: boolean): void => {
    if (strokeIt && o.stroke) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = o.strokeWidth ?? Math.max(2, o.size / 6);
      ctx.strokeStyle = o.stroke;
      ctx.strokeText(text, x + dx, y + dy, o.maxWidth);
    }
    ctx.fillStyle = col;
    ctx.fillText(text, x + dx, y + dy, o.maxWidth);
  };
  if (o.shadow) {
    const so = o.shadowOffset ?? Math.max(1, o.size / 12);
    if (o.stroke) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = o.strokeWidth ?? Math.max(2, o.size / 6);
      ctx.strokeStyle = o.shadow;
      ctx.strokeText(text, x + so, y + so, o.maxWidth);
    }
    ctx.fillStyle = o.shadow;
    ctx.fillText(text, x + so, y + so, o.maxWidth);
  }
  draw(0, 0, o.color ?? '#fff', true);
  ctx.restore();
}

export function ftextWidth(ctx: CanvasRenderingContext2D, text: string, font: string, size: number, weight: string | number = 400): number {
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  const w = ctx.measureText(text).width;
  ctx.restore();
  return w;
}

/** Smooth trauma shake (summed sines, trauma^2) — per the game-feel guideline, never per-frame noise. */
export class Trauma {
  private trauma = 0;
  private t = 0;
  constructor(
    private readonly reduce: () => boolean,
    private readonly maxOffset = 8,
    private readonly decay = 1.6,
  ) {}
  add(a: number): void {
    if (this.reduce()) return;
    this.trauma = Math.min(1, this.trauma + a);
  }
  reset(): void {
    this.trauma = 0;
  }
  update(dt: number): { x: number; y: number; r: number } {
    if (this.trauma <= 0) return { x: 0, y: 0, r: 0 };
    this.trauma = Math.max(0, this.trauma - this.decay * dt);
    this.t += dt * 30;
    const s = this.trauma * this.trauma;
    return { x: this.maxOffset * s * Math.sin(this.t * 1.7), y: this.maxOffset * s * Math.sin(this.t * 2.3), r: 0.03 * s * Math.sin(this.t * 1.1) };
  }
}
