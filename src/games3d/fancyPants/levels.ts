import * as THREE from 'three';

export interface TerrainPoint {
  x: number;
  y: number;
}

export interface LoopDef {
  cx: number;
  cy: number;
  r: number;
}

export interface SpringDef {
  x: number;
  y: number;
  power: number;
}

export interface WallDef {
  x: number;
  yMin: number;
  yMax: number;
  width: number;
}

export interface CeilingDef {
  xMin: number;
  xMax: number;
  y: number; // bottom clearance height for crouch-slide
}

export interface SpiderSpawn {
  x: number;
  y: number;
  patrolMin: number;
  patrolMax: number;
}

export interface FancyStageDef {
  id: number;
  name: string;
  parTimeSec: number;
  startX: number;
  exitX: number;
  terrain: TerrainPoint[];
  loops: LoopDef[];
  springs: SpringDef[];
  walls: WallDef[];
  ceilings: CeilingDef[];
  spiders: SpiderSpawn[];
  stars: Array<{ x: number; y: number }>;
  squiggles: Array<{ x: number; y: number }>;
}

/** Sample smooth piecewise-linear/Catmull terrain height & slope angle at world X */
export function sampleTerrain(points: TerrainPoint[], x: number): { y: number; slope: number; valid: boolean } {
  if (x < points[0].x || x > points[points.length - 1].x) {
    return { y: -20, slope: 0, valid: false };
  }
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (x >= a.x && x <= b.x) {
      const t = (x - a.x) / Math.max(1e-4, b.x - a.x);
      // Smooth cubic hermite ease for buttery slope curves
      const st = t * t * (3 - 2 * t);
      const y = a.y + (b.y - a.y) * st;
      const dy = (b.y - a.y) * 6 * t * (1 - t) / Math.max(1e-4, b.x - a.x);
      // Gaps marked by y <= -9
      if (a.y <= -9 || b.y <= -9) return { y: -20, slope: 0, valid: false };
      return { y, slope: Math.atan(dy), valid: true };
    }
  }
  return { y: -20, slope: 0, valid: false };
}

function makeSquiggleRow(pts: TerrainPoint[], xStart: number, xEnd: number, step: number, yOff = 1.25): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  for (let x = xStart; x <= xEnd; x += step) {
    const s = sampleTerrain(pts, x);
    if (s.valid) out.push({ x, y: s.y + yOff });
  }
  return out;
}

const T1: TerrainPoint[] = [
  { x: -6, y: 0 }, { x: 8, y: 0 }, { x: 18, y: -3.2 }, { x: 28, y: -3.2 },
  { x: 35, y: 0.4 }, { x: 44, y: 0.4 }, { x: 54, y: -2.4 }, { x: 66, y: -2.4 },
  { x: 74, y: 0.8 }, { x: 86, y: 0.8 },
];

const T2: TerrainPoint[] = [
  { x: -6, y: 0 }, { x: 10, y: 0 }, { x: 20, y: -3.6 }, { x: 30, y: -3.6 },
  { x: 32, y: -12 }, { x: 38, y: -12 }, { x: 40, y: -1.8 }, { x: 52, y: -1.8 },
  { x: 64, y: 2.2 }, { x: 78, y: 2.2 }, { x: 88, y: -0.5 }, { x: 98, y: -0.5 },
];

const T3: TerrainPoint[] = [
  { x: -6, y: 1.5 }, { x: 8, y: 1.5 }, { x: 22, y: -3.4 }, { x: 44, y: -3.4 },
  { x: 54, y: 0.6 }, { x: 66, y: 0.6 }, { x: 78, y: -2.8 }, { x: 96, y: -2.8 },
  { x: 106, y: 0.5 }, { x: 118, y: 0.5 },
];

const T4: TerrainPoint[] = [
  { x: -6, y: 2.0 }, { x: 8, y: 2.0 }, { x: 24, y: -4.0 }, { x: 46, y: -4.0 },
  { x: 54, y: -1.2 }, { x: 56, y: -12 }, { x: 62, y: -12 }, { x: 64, y: -1.0 },
  { x: 82, y: -3.6 }, { x: 104, y: -3.6 }, { x: 114, y: 1.4 }, { x: 128, y: 1.4 },
];

export const FANCY_STAGES: FancyStageDef[] = [
  {
    id: 1,
    name: 'Roof 1 · Sunset Strip',
    parTimeSec: 22,
    startX: 0,
    exitX: 82,
    terrain: T1,
    loops: [],
    springs: [{ x: 27, y: -3.2, power: 16.5 }],
    walls: [],
    ceilings: [{ xMin: 56, xMax: 63, y: -1.1 }],
    spiders: [
      { x: 22, y: -3.2, patrolMin: 19, patrolMax: 25 },
      { x: 42, y: 0.4, patrolMin: 37, patrolMax: 44 },
      { x: 69, y: -2.4, patrolMin: 64, patrolMax: 72 },
    ],
    stars: [
      { x: 31, y: 2.6 },
      { x: 59.5, y: -1.6 },
      { x: 76, y: 3.4 },
    ],
    squiggles: [
      ...makeSquiggleRow(T1, 6, 26, 2.8),
      ...makeSquiggleRow(T1, 36, 76, 3.0),
    ],
  },
  {
    id: 2,
    name: 'Roof 2 · Crane Gap',
    parTimeSec: 26,
    startX: 0,
    exitX: 93,
    terrain: T2,
    loops: [],
    springs: [
      { x: 28.5, y: -3.6, power: 18.2 },
      { x: 51, y: -1.8, power: 17.5 },
    ],
    walls: [
      { x: 60, yMin: -1.8, yMax: 5.5, width: 1.2 },
      { x: 65, yMin: 2.2, yMax: 8.0, width: 1.2 },
    ],
    ceilings: [{ xMin: 43, xMax: 49, y: -0.5 }],
    spiders: [
      { x: 23, y: -3.6, patrolMin: 19, patrolMax: 27 },
      { x: 72, y: 2.2, patrolMin: 67, patrolMax: 77 },
    ],
    stars: [
      { x: 35, y: 2.4 },
      { x: 62.5, y: 5.2 },
      { x: 84, y: 3.8 },
    ],
    squiggles: [
      ...makeSquiggleRow(T2, 6, 28, 3.0),
      ...makeSquiggleRow(T2, 41, 88, 3.2),
    ],
  },
  {
    id: 3,
    name: 'Roof 3 · Neon Loop Works',
    parTimeSec: 28,
    startX: 0,
    exitX: 113,
    terrain: T3,
    loops: [
      { cx: 33, cy: -0.2, r: 3.2 },
      { cx: 88, cy: 0.4, r: 3.2 },
    ],
    springs: [{ x: 63, y: 0.6, power: 16.5 }],
    walls: [],
    ceilings: [{ xMin: 56, xMax: 61, y: 1.9 }],
    spiders: [
      { x: 46, y: -3.0, patrolMin: 40, patrolMax: 50 },
      { x: 72, y: -0.6, patrolMin: 68, patrolMax: 76 },
      { x: 102, y: -1.0, patrolMin: 97, patrolMax: 105 },
    ],
    stars: [
      { x: 33, y: 0.2 },
      { x: 63, y: 5.5 },
      { x: 88, y: 0.8 },
    ],
    squiggles: [
      ...makeSquiggleRow(T3, 5, 25, 2.8),
      ...makeSquiggleRow(T3, 44, 108, 3.5),
    ],
  },
  {
    id: 4,
    name: 'Roof 4 · Skyline Finale',
    parTimeSec: 32,
    startX: 0,
    exitX: 123,
    terrain: T4,
    loops: [
      { cx: 35, cy: -0.8, r: 3.2 },
      { cx: 93, cy: -0.4, r: 3.2 },
    ],
    springs: [
      { x: 52.5, y: -1.4, power: 18.0 },
      { x: 106, y: -3.6, power: 18.5 },
    ],
    walls: [{ x: 70, yMin: -1.0, yMax: 4.5, width: 1.1 }],
    ceilings: [{ xMin: 74, xMax: 80, y: -1.0 }],
    spiders: [
      { x: 48, y: -3.6, patrolMin: 43, patrolMax: 51 },
      { x: 67, y: -1.2, patrolMin: 64, patrolMax: 69 },
      { x: 117, y: 1.4, patrolMin: 113, patrolMax: 121 },
    ],
    stars: [
      { x: 35, y: -0.4 },
      { x: 59, y: 3.6 },
      { x: 93, y: 0.0 },
    ],
    squiggles: [
      ...makeSquiggleRow(T4, 5, 26, 2.8),
      ...makeSquiggleRow(T4, 65, 118, 3.6),
    ],
  },
];

/** Rooftop brick texture (deep plum bricks with warm mortar) */
export function makeSketchPaperTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#2a1a3a';
  g.fillRect(0, 0, 256, 256);
  const bh = 16;
  for (let row = 0; row < 256 / bh; row++) {
    const off = (row % 2) * 16;
    for (let x = -32; x < 256; x += 32) {
      const shade = 70 + Math.floor(Math.random() * 26);
      g.fillStyle = `rgb(${shade + 20},${Math.floor(shade * 0.55)},${shade + 30})`;
      g.fillRect(x + off + 1.5, row * bh + 1.5, 29, bh - 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

/** Sunset sky with skyline silhouettes (unlit backdrop) */
function makeSkylineTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const g = c.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, 384);
  sky.addColorStop(0, '#2a1850');
  sky.addColorStop(0.45, '#c8406a');
  sky.addColorStop(0.75, '#ff9a4a');
  sky.addColorStop(1, '#ffd27a');
  g.fillStyle = sky;
  g.fillRect(0, 0, 1024, 384);
  // Big low sun
  g.fillStyle = 'rgba(255,236,170,0.95)';
  g.beginPath();
  g.arc(640, 300, 70, 0, Math.PI * 2);
  g.fill();
  // Two skyline layers
  for (const [col, base, hMax, win] of [['#6a2a6a', 330, 140, 'rgba(255,200,120,0.5)'], ['#3a1a48', 384, 190, 'rgba(255,220,140,0.8)']] as const) {
    let x = 0;
    while (x < 1024) {
      const w = 30 + Math.random() * 60;
      const h = 40 + Math.random() * hMax;
      g.fillStyle = col;
      g.fillRect(x, base - h, w, h);
      if (Math.random() < 0.3) g.fillRect(x + w / 2 - 2, base - h - 18, 4, 18);
      g.fillStyle = win;
      for (let wy = base - h + 8; wy < base - 8; wy += 12) {
        for (let wx = x + 5; wx < x + w - 6; wx += 10) if (Math.random() < 0.35) g.fillRect(wx, wy, 4, 5);
      }
      x += w + 2;
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

/** Build the 3D textured extruded cardstock terrain + loops + springboards + exit door */
export function buildFancyStageMesh(stageDef: FancyStageDef): {
  group: THREE.Group;
  springMeshes: THREE.Group[];
  doorMesh: THREE.Group;
} {
  const group = new THREE.Group();
  const paperTex = makeSketchPaperTexture();
  const paperMat = new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.88, metalness: 0.0 });
  const inkEdgeMat = new THREE.MeshStandardMaterial({ color: 0x16161d, roughness: 0.7 });
  const ledgeMat = new THREE.MeshStandardMaterial({ color: 0xff7a5a, roughness: 0.6 });

  // Sample smooth 3D extruded terrain slabs (splitting at gaps!)
  const minX = stageDef.terrain[0].x;
  const maxX = stageDef.terrain[stageDef.terrain.length - 1].x;
  let segPts: Array<{ x: number; y: number }> = [];

  const flushSlab = (): void => {
    if (segPts.length < 2) {
      segPts = [];
      return;
    }
    const shape = new THREE.Shape();
    shape.moveTo(segPts[0].x, -11);
    for (const p of segPts) shape.lineTo(p.x, p.y);
    shape.lineTo(segPts[segPts.length - 1].x, -11);
    shape.closePath();

    const slab = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 2.3, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06 }),
      paperMat,
    );
    slab.position.z = -1.15;
    slab.receiveShadow = true;
    slab.castShadow = true;
    group.add(slab);

    // Hand-drawn bold black ink surface rim along the top edge!
    const topPts = segPts.map((p) => new THREE.Vector3(p.x, p.y + 0.04, 1.18));
    const curve = new THREE.CatmullRomCurve3(topPts);
    const inkRim = new THREE.Mesh(new THREE.TubeGeometry(curve, segPts.length * 2, 0.14, 6, false), ledgeMat);
    group.add(inkRim);
    segPts = [];
  };

  for (let x = minX; x <= maxX; x += 1.0) {
    const s = sampleTerrain(stageDef.terrain, x);
    if (s.valid) segPts.push({ x, y: s.y });
    else flushSlab();
  }
  flushSlab();

  // Curved 3D Loop-de-Loop cardstock ribbons!
  for (const lp of stageDef.loops) {
    const loopMat = new THREE.MeshStandardMaterial({ color: 0x2ee8d0, emissive: 0x0a6a60, emissiveIntensity: 0.6, roughness: 0.5, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(lp.r, 0.16, 10, 40), inkEdgeMat);
    ring.position.set(lp.cx, lp.cy, 0.85);
    const track = new THREE.Mesh(new THREE.CylinderGeometry(lp.r, lp.r, 1.9, 36, 1, true), loopMat);
    track.rotation.x = Math.PI / 2;
    track.position.set(lp.cx, lp.cy, 0);
    track.receiveShadow = true;
    group.add(track, ring);
  }

  // Vertical Wall-Jump Paper Towers
  for (const w of stageDef.walls) {
    const h = w.yMax - w.yMin;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w.width, h, 2.2), paperMat);
    wall.position.set(w.x, w.yMin + h * 0.5, 0);
    wall.castShadow = true;
    wall.receiveShadow = true;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w.width + 0.1, h + 0.1, 2.26), inkEdgeMat);
    frame.position.copy(wall.position);
    frame.scale.set(1, 1, 0.06);
    frame.position.z = 1.14;
    group.add(wall, frame);
  }

  // Low Crouch-Slide Paper Overhangs
  for (const c of stageDef.ceilings) {
    const w = c.xMax - c.xMin;
    const block = new THREE.Mesh(new THREE.BoxGeometry(w, 2.4, 2.3), paperMat);
    block.position.set((c.xMin + c.xMax) * 0.5, c.y + 1.2, 0);
    block.castShadow = true;
    block.receiveShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.16, 2.36), inkEdgeMat);
    stripe.position.set((c.xMin + c.xMax) * 0.5, c.y, 0);
    group.add(block, stripe);
  }

  // Coiled 3D Notebook Springboards
  const springMeshes: THREE.Group[] = [];
  const coilMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, metalness: 0.72, roughness: 0.28 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.45 });
  for (const sp of stageDef.springs) {
    const sg = new THREE.Group();
    sg.position.set(sp.x, sp.y, 0);
    for (let k = 0; k < 3; k++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 8, 16), coilMat);
      r.rotation.x = Math.PI / 2;
      r.position.y = 0.12 + k * 0.16;
      sg.add(r);
    }
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.14, 16), padMat);
    pad.position.y = 0.58;
    pad.castShadow = true;
    sg.add(pad);
    springMeshes.push(sg);
    group.add(sg);
  }

  // Hand-drawn 3D Exit Door!
  const exitY = sampleTerrain(stageDef.terrain, stageDef.exitX).y;
  const doorMesh = new THREE.Group();
  doorMesh.position.set(stageDef.exitX, exitY, -0.2);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.55, 0.35), inkEdgeMat);
  frame.position.y = 1.28;
  const inner = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 2.28, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xffe484, emissive: 0xffb824, emissiveIntensity: 0.55 }),
  );
  inner.position.y = 1.22;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), inkEdgeMat);
  knob.position.set(0.45, 1.1, 0.25);
  doorMesh.add(frame, inner, knob);
  group.add(doorMesh);

  // Depth-layered Notebook Parallax Backdrop (ruled paper wall + sketched hills!)
  const bgPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 48),
    new THREE.MeshBasicMaterial({ map: makeSkylineTexture() }),
  );
  bgPlane.position.set(55, 3, -9.5);
  group.add(bgPlane);

  // Mid-ground tower blocks with lit windows
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x3a2050, roughness: 0.9 });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffc870 });
  for (let i = -2; i < 16; i++) {
    const h = 6 + ((i * 7) % 5) * 1.6;
    const w = 3.2 + (i % 3) * 0.9;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.2), towerMat);
    tower.position.set(i * 9.5, -6 + h / 2, -6.2 - (i % 2) * 1.2);
    group.add(tower);
    for (let k = 0; k < 4; k++) {
      if ((i + k) % 3 === 0) continue;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), winMat);
      win.position.set(tower.position.x - w / 4 + (k % 2) * (w / 2), -6 + h - 1 - Math.floor(k / 2) * 1.4, tower.position.z + 0.61);
      group.add(win);
    }
  }

  return { group, springMeshes, doorMesh };
}
