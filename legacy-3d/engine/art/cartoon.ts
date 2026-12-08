// Hand-inked comic illustration primitives, articulated character puppets,
// anime speed-line cut-ins, fractal lightning, and cartoon explosions.

export interface LimbPose {
  x: number;
  y: number;
  hipY: number;
  torsoAngle: number;
  headOffset: number;
  shoulderF: number;
  elbowF: number;
  shoulderB: number;
  elbowB: number;
  hipF: number;
  kneeF: number;
  hipB: number;
  kneeB: number;
  scale?: number;
}

/** Draw an articulated tapered limb segment (shoulder->elbow->hand or hip->knee->foot) */
export function drawBoneLimb(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  a1: number,
  len1: number,
  a2: number,
  len2: number,
  w1: number,
  w2: number,
  fill: string,
  outline = '#0f172a',
  outlineWidth = 2.4,
): { endX: number; endY: number } {
  const mx = x0 + Math.cos(a1) * len1;
  const my = y0 + Math.sin(a1) * len1;
  const ex = mx + Math.cos(a1 + a2) * len2;
  const ey = my + Math.sin(a1 + a2) * len2;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (outlineWidth > 0) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = w1 + outlineWidth * 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(mx, my);
    ctx.stroke();

    ctx.lineWidth = w2 + outlineWidth * 2;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }

  ctx.strokeStyle = fill;
  ctx.lineWidth = w1;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(mx, my);
  ctx.stroke();

  ctx.lineWidth = w2;
  ctx.beginPath();
  ctx.moveTo(mx, my);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.restore();

  return { endX: ex, endY: ey };
}

/** Draw a stark articulated parkour silhouette puppet (Vector / Noir style) */
export function drawSilhouetteParkour(
  ctx: CanvasRenderingContext2D,
  pose: LimbPose,
  opts: {
    bodyColor: string;
    visorColor: string;
    scarfColor?: string;
    phase: number;
    glowColor?: string;
  },
): void {
  const s = pose.scale ?? 1;
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.scale(s, s);

  const hipX = 0;
  const hipY = pose.hipY;
  const neckX = hipX + Math.sin(pose.torsoAngle) * 24;
  const neckY = hipY - Math.cos(pose.torsoAngle) * 24;

  // Flowing cloth scarf behind runner
  if (opts.scarfColor) {
    ctx.strokeStyle = opts.scarfColor;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(neckX - 2, neckY + 3);
    ctx.quadraticCurveTo(
      neckX - 18,
      neckY + Math.sin(opts.phase * 1.4) * 7,
      neckX - 36,
      neckY + 5 + Math.cos(opts.phase * 1.7) * 9,
    );
    ctx.stroke();
  }

  // Back limbs (slightly dimmer for depth separation)
  drawBoneLimb(ctx, hipX, hipY, pose.hipB, 16, pose.kneeB, 16, 6.2, 5.2, opts.bodyColor, '', 0);
  drawBoneLimb(ctx, neckX, neckY + 4, pose.shoulderB, 13, pose.elbowB, 12, 5.2, 4.4, opts.bodyColor, '', 0);

  // Tapered athletic torso
  ctx.fillStyle = opts.bodyColor;
  if (opts.glowColor) {
    ctx.shadowColor = opts.glowColor;
    ctx.shadowBlur = 10;
  }
  ctx.beginPath();
  ctx.moveTo(neckX - 6, neckY + 2);
  ctx.lineTo(neckX + 7, neckY + 2);
  ctx.lineTo(hipX + 5, hipY + 3);
  ctx.lineTo(hipX - 5, hipY + 3);
  ctx.closePath();
  ctx.fill();

  // Head + razor visor slit
  const hx = neckX + Math.sin(pose.torsoAngle) * 10 + pose.headOffset;
  const hy = neckY - Math.cos(pose.torsoAngle) * 10;
  ctx.beginPath();
  ctx.arc(hx, hy, 8.2, 0, Math.PI * 2);
  ctx.fill();

  // Front limbs
  const leg = drawBoneLimb(ctx, hipX, hipY, pose.hipF, 16, pose.kneeF, 16, 6.5, 5.4, opts.bodyColor, '', 0);
  drawBoneLimb(ctx, neckX, neckY + 4, pose.shoulderF, 13, pose.elbowF, 12, 5.4, 4.5, opts.bodyColor, '', 0);

  // Subtle rim edge on front shin/forearm
  ctx.fillStyle = opts.visorColor;
  ctx.fillRect(hx + 1, hy - 2.5, 7.5, 2.8);
  ctx.fillRect(leg.endX - 1, leg.endY - 1.5, 6, 2.2);

  ctx.restore();
}

/** Cartoon starburst / comic impact bubble ("KA-POW!", "SPLASH!", "GOAL!") */
export function drawComicExplosion(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  points: number,
  outerColor: string,
  innerColor: string,
  outline = '#0f172a',
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? radius : radius * 0.56;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = outerColor;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + 0.15;
    const r = (i % 2 === 0 ? radius : radius * 0.56) * 0.62;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = innerColor;
  ctx.fill();
  ctx.restore();
}

/** Jagged branching plasma / lightning arc between two points */
export function drawLightningArc(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color = '#fde047',
  coreColor = '#ffffff',
  jitter = 11,
  segments = 7,
): void {
  ctx.save();
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  const pts: Array<[number, number]> = [[x1, y1]];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const off = (Math.random() - 0.5) * jitter * 2;
    pts.push([x1 + dx * t + nx * off, y1 + dy * t + ny * off]);
  }
  pts.push([x2, y2]);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
}

/** Full-screen anime / manga action speed-line burst centered on (cx, cy) */
export function drawAnimeSpeedLines(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cx: number,
  cy: number,
  time: number,
  accentColor = '#facc15',
  alpha = 0.72,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  const maxR = Math.hypot(w, h);
  const count = 44;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.sin(time * 18 + i) * 0.03;
    const innerR = 95 + ((i * 37) % 55);
    const thick = i % 3 === 0 ? 7 : 3;
    ctx.strokeStyle = i % 4 === 0 ? accentColor : '#ffffff';
    ctx.lineWidth = thick;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
    ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
    ctx.stroke();
  }
  ctx.restore();
}

/** Crisp comic speech bubble anchored near (x, y) */
export function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bg = '#ffffff',
  fg = '#0f172a',
): void {
  ctx.save();
  ctx.font = '900 13px Inter, sans-serif';
  const tw = Math.max(76, ctx.measureText(text).width + 24);
  const bh = 30;
  ctx.fillStyle = bg;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(x - tw * 0.5, y - bh, tw, bh, 12);
  ctx.fill();
  ctx.stroke();
  // Tail triangle
  ctx.beginPath();
  ctx.moveTo(x - 6, y);
  ctx.lineTo(x + 2, y + 9);
  ctx.lineTo(x + 8, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - bh * 0.5 + 1);
  ctx.restore();
}
