// Authentic pixel-art matrix compiler & low-res crisp pixel renderer (`imageSmoothingEnabled = false`)
// Used to give Flappy Bird, Pac-Man, and Digging Jim unmistakable chunky bitmap craft instead of blurry ovals.

export type PixelPalette = Record<string, string>;

/**
 * Compile an ASCII sprite grid into a cached offscreen HTMLCanvasElement.
 * Space or '.' = transparent; any mapped key paints a crisp square pixel at `scale`.
 */
export function compilePixelSprite(
  rows: string[],
  palette: PixelPalette,
  scale = 1,
): HTMLCanvasElement {
  const h = rows.length;
  const w = rows.reduce((max, r) => Math.max(max, r.length), 0);
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return c;
}

/** Draw a pre-compiled pixel sprite centered or top-left with strict nearest-neighbor filtering */
export function drawPixelSprite(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  scale = 1,
  centered = true,
  flipX = false,
): void {
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  const dw = sprite.width * scale;
  const dh = sprite.height * scale;
  if (flipX) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-1, 1);
    ctx.drawImage(sprite, centered ? -dw * 0.5 : -dw, centered ? -dh * 0.5 : 0, dw, dh);
    ctx.restore();
  } else {
    ctx.drawImage(sprite, centered ? x - dw * 0.5 : x, centered ? y - dh * 0.5 : y, dw, dh);
  }
  ctx.imageSmoothingEnabled = prevSmooth;
}
