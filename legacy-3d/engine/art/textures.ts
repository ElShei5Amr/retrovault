// Cached procedural texture & pattern synthesizers so every 2D canvas game can render
// tactile wood, stone, steel, grass, asphalt, soil, and paper grain at 60 FPS with zero per-frame allocations.

const patternCache = new WeakMap<CanvasRenderingContext2D, Map<string, CanvasPattern | null>>();

function makeOffscreen(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function getOrCreatePattern(
  targetCtx: CanvasRenderingContext2D,
  key: string,
  build: () => HTMLCanvasElement,
): CanvasPattern | null {
  let map = patternCache.get(targetCtx);
  if (!map) {
    map = new Map();
    patternCache.set(targetCtx, map);
  }
  if (map.has(key)) return map.get(key) ?? null;
  const src = build();
  const pat = targetCtx.createPattern(src, 'repeat');
  map.set(key, pat);
  return pat;
}

// Seeded PRNG for deterministic noise/grain without Math.random flicker across reloads
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rich Japanese dojo / deck cedar wood planks with grain streaks, bevel seams & nail knots */
export function getWoodPlankPattern(
  ctx: CanvasRenderingContext2D,
  tone: 'dojo' | 'warm' | 'dark' = 'dojo',
): CanvasPattern | null {
  return getOrCreatePattern(ctx, `wood_${tone}`, () => {
    const [c, g] = makeOffscreen(256, 128);
    const rng = mulberry32(tone === 'dojo' ? 101 : tone === 'warm' ? 202 : 303);
    const palettes = {
      dojo: ['#542e18', '#68391f', '#422211', '#7d4626'],
      warm: ['#8c5428', '#a06332', '#6e3f1c', '#b4753d'],
      dark: ['#312118', '#3e2b20', '#241711', '#4d3629'],
    }[tone];

    g.fillStyle = palettes[0];
    g.fillRect(0, 0, 256, 128);

    // Two staggered horizontal plank rows per 128px tile
    for (let row = 0; row < 2; row++) {
      const y0 = row * 64;
      g.fillStyle = row === 0 ? palettes[0] : palettes[1];
      g.fillRect(0, y0, 256, 64);

      // Subtle vertical highlight near top bevel
      g.fillStyle = 'rgba(255, 224, 178, 0.08)';
      g.fillRect(0, y0 + 2, 256, 4);

      // Horizontal wood grain fibers
      for (let i = 0; i < 42; i++) {
        const gy = y0 + 5 + rng() * 54;
        g.strokeStyle = i % 3 === 0 ? 'rgba(255,215,170,0.08)' : 'rgba(25,10,2,0.22)';
        g.lineWidth = 0.8 + rng() * 1.4;
        g.beginPath();
        g.moveTo(0, gy);
        for (let x = 32; x <= 256; x += 32) {
          g.lineTo(x, gy + (rng() - 0.5) * 3.5);
        }
        g.stroke();
      }

      // Wood knot
      const kx = row === 0 ? 74 : 196;
      const ky = y0 + 32;
      g.strokeStyle = 'rgba(25, 10, 2, 0.35)';
      g.lineWidth = 1.5;
      for (let r = 1; r <= 3; r++) {
        g.beginPath();
        g.ellipse(kx, ky, r * 6, r * 2.5, 0.08, 0, Math.PI * 2);
        g.stroke();
      }

      // Staggered vertical plank butt-joint + brass/iron nails
      const seamX = row === 0 ? 160 : 48;
      g.fillStyle = palettes[2];
      g.fillRect(seamX, y0, 2, 64);
      for (const ny of [y0 + 14, y0 + 50]) {
        g.fillStyle = 'rgba(15, 8, 4, 0.65)';
        g.beginPath();
        g.arc(seamX - 8, ny, 2.2, 0, Math.PI * 2);
        g.arc(seamX + 10, ny, 2.2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,235,200,0.28)';
        g.beginPath();
        g.arc(seamX - 8.7, ny - 0.6, 0.9, 0, Math.PI * 2);
        g.arc(seamX + 9.3, ny - 0.6, 0.9, 0, Math.PI * 2);
        g.fill();
      }

      // Plank horizontal groove shadow
      g.fillStyle = palettes[2];
      g.fillRect(0, y0 + 62, 256, 2.5);
    }
    return c;
  });
}

/** Weathered carved Mayan/Aztec mossy temple stone pattern for Zuma / Digging / Icy Tower */
export function getStoneMasonryPattern(
  ctx: CanvasRenderingContext2D,
  theme: 'aztec' | 'slate' | 'ice' | 'dungeon' = 'aztec',
): CanvasPattern | null {
  return getOrCreatePattern(ctx, `stone_${theme}`, () => {
    const [c, g] = makeOffscreen(128, 128);
    const rng = mulberry32(theme.length * 919);
    const cfg = {
      aztec: { base: '#21372d', mortar: '#12211a', hi: 'rgba(167, 243, 208, 0.08)', moss: '#3f6212' },
      slate: { base: '#344155', mortar: '#1b2432', hi: 'rgba(203, 213, 225, 0.1)', moss: '#475569' },
      ice: { base: '#1e3a5f', mortar: '#0f2342', hi: 'rgba(186, 230, 253, 0.16)', moss: '#38bdf8' },
      dungeon: { base: '#2b2938', mortar: '#16141f', hi: 'rgba(196, 181, 253, 0.09)', moss: '#4338ca' },
    }[theme];

    g.fillStyle = cfg.base;
    g.fillRect(0, 0, 128, 128);

    // Speckles & weathered chisel pits
    for (let i = 0; i < 190; i++) {
      const x = rng() * 128;
      const y = rng() * 128;
      const s = 1 + rng() * 2.5;
      g.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.06)';
      g.fillRect(x, y, s, s);
    }

    // Carved block seams
    g.strokeStyle = cfg.mortar;
    g.lineWidth = 2.5;
    for (let r = 0; r < 4; r++) {
      const y = r * 32;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(128, y);
      g.stroke();

      g.fillStyle = cfg.hi;
      g.fillRect(0, y + 1.5, 128, 2);

      const offset = (r % 2) * 32;
      for (let x = offset; x < 128; x += 64) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x, y + 32);
        g.stroke();
        g.fillStyle = cfg.hi;
        g.fillRect(x + 2, y + 2, 2, 28);
      }
    }

    // Moss / crystal flecks along joints
    g.fillStyle = cfg.moss;
    g.globalAlpha = 0.25;
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      g.arc(rng() * 128, Math.floor(rng() * 4) * 32, 3 + rng() * 5, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    return c;
  });
}

/** Tactile gritty dirt + root/pebble texture for Digging Jim / Angry Birds terrain */
export function getEarthStrataPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  return getOrCreatePattern(ctx, 'earth_strata', () => {
    const [c, g] = makeOffscreen(96, 96);
    const rng = mulberry32(4455);
    g.fillStyle = '#5c3419';
    g.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 140; i++) {
      const x = rng() * 96;
      const y = rng() * 96;
      const r = 1 + rng() * 3;
      g.fillStyle = i % 3 === 0 ? '#784622' : i % 3 === 1 ? '#3e210d' : '#855836';
      g.beginPath();
      g.ellipse(x, y, r, r * 0.75, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    // Fine pebbles
    for (let i = 0; i < 12; i++) {
      g.fillStyle = '#94a3b8';
      g.beginPath();
      g.ellipse(rng() * 96, rng() * 96, 3.2, 2.2, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  });
}

/** Grained asphalt pattern with aggregate grit for Varmintz highways */
export function getAsphaltPattern(
  ctx: CanvasRenderingContext2D,
  night = false,
): CanvasPattern | null {
  return getOrCreatePattern(ctx, `asphalt_${night ? 'n' : 'd'}`, () => {
    const [c, g] = makeOffscreen(64, 64);
    const rng = mulberry32(night ? 812 : 811);
    g.fillStyle = night ? '#1b2131' : '#2f3542';
    g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 240; i++) {
      g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.22)';
      g.fillRect(rng() * 64, rng() * 64, 1.5, 1.5);
    }
    return c;
  });
}

/** Subtle paper/noise grain overlay to kill flat plastic vector surfaces */
export function getPaperGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  return getOrCreatePattern(ctx, 'paper_grain', () => {
    const [c, g] = makeOffscreen(128, 128);
    const rng = mulberry32(9901);
    for (let i = 0; i < 950; i++) {
      const a = 0.02 + rng() * 0.035;
      g.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
      g.fillRect(rng() * 128, rng() * 128, 1.5, 1.5);
    }
    return c;
  });
}

/** Industrial brushed metal bulkhead tile with rivets for Jetpack Joyride */
export function getLabSteelPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  return getOrCreatePattern(ctx, 'lab_steel', () => {
    const [c, g] = makeOffscreen(160, 160);
    const grad = g.createLinearGradient(0, 0, 0, 160);
    grad.addColorStop(0, '#475569');
    grad.addColorStop(0.5, '#3b4859');
    grad.addColorStop(1, '#2b3646');
    g.fillStyle = grad;
    g.fillRect(0, 0, 160, 160);

    // Subtle horizontal brushed sheen
    const rng = mulberry32(7711);
    for (let y = 0; y < 160; y += 3) {
      g.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      g.fillRect(0, y, 160, 1.5);
    }

    // Panel borders & bevel
    g.strokeStyle = '#1e293b';
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, 157, 157);
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 1.5;
    g.strokeRect(4, 4, 152, 152);

    // Corner rivets
    for (const [rx, ry] of [[12, 12], [148, 12], [12, 148], [148, 148]]) {
      g.fillStyle = '#1e293b';
      g.beginPath();
      g.arc(rx + 1, ry + 1, 3.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#94a3b8';
      g.beginPath();
      g.arc(rx, ry, 2.8, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  });
}
