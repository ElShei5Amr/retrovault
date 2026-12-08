import * as THREE from 'three';

// Arena ids are persisted in saves; visuals are a shadow-puppet theatre.
export type DojoArenaId = 'bamboo' | 'temple' | 'snow';

export interface DojoWorldHandle {
  applyArena: (arena: DojoArenaId) => { rimColor: number };
  update: (dt: number, elapsed: number) => void;
}

interface ScreenStyle {
  glow: [string, string, string];
  ink: string;
  bg: number;
  rim: number;
  mote: number;
}
const STYLES: Record<DojoArenaId, ScreenStyle> = {
  bamboo: { glow: ['#fff0c0', '#f6b860', '#7a3a18'], ink: 'rgba(90,40,20,0.55)', bg: 0x140806, rim: 0xffb060, mote: 0xffd890 },
  temple: { glow: ['#ffe0a0', '#ff7a3a', '#5a1008'], ink: 'rgba(80,10,10,0.6)', bg: 0x120404, rim: 0xff6a3a, mote: 0xff9a50 },
  snow: { glow: ['#f4f6ff', '#9ab8e8', '#1a2448'], ink: 'rgba(20,30,70,0.5)', bg: 0x060a16, rim: 0xa8c8ff, mote: 0xeef4ff },
};

/** Paints the back-lit paper screen with cut-paper scenery for one stage. */
function paintScreen(arena: DojoArenaId): THREE.CanvasTexture {
  const st = STYLES[arena];
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d')!;
  const rg = g.createRadialGradient(512, 300, 40, 512, 300, 620);
  rg.addColorStop(0, st.glow[0]);
  rg.addColorStop(0.55, st.glow[1]);
  rg.addColorStop(1, st.glow[2]);
  g.fillStyle = rg;
  g.fillRect(0, 0, 1024, 512);
  // Paper fibres
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)';
    g.fillRect(Math.random() * 1024, Math.random() * 512, 2 + Math.random() * 6, 1);
  }
  // Faint lattice seams of the screen
  g.strokeStyle = 'rgba(0,0,0,0.12)';
  g.lineWidth = 3;
  for (let x = 128; x < 1024; x += 256) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 512);
    g.stroke();
  }
  g.fillStyle = st.ink;
  if (arena === 'bamboo') {
    // Willow fronds top-left, lotus pads along the bottom
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      const x0 = 30 + i * 26;
      g.moveTo(x0, 0);
      g.quadraticCurveTo(x0 + 40, 120, x0 + 10, 210 + (i % 3) * 30);
      g.lineWidth = 5;
      g.strokeStyle = st.ink;
      g.stroke();
    }
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.ellipse(80 + i * 150, 470 - (i % 2) * 14, 60, 18, 0, 0, Math.PI * 2);
      g.fill();
    }
    for (const x of [300, 720]) {
      g.beginPath();
      g.moveTo(x, 450);
      for (let k = 0; k < 6; k++) {
        const a = Math.PI + (k / 5) * Math.PI;
        g.lineTo(x + Math.cos(a) * 34, 420 + Math.sin(a) * 50);
      }
      g.fill();
    }
  } else if (arena === 'temple') {
    // Palace roofline and hanging lanterns
    g.beginPath();
    g.moveTo(560, 330);
    g.lineTo(980, 330);
    g.lineTo(940, 300);
    g.lineTo(890, 220);
    g.lineTo(650, 220);
    g.lineTo(600, 300);
    g.fill();
    g.fillRect(660, 330, 280, 140);
    g.beginPath();
    g.moveTo(640, 220);
    g.quadraticCurveTo(770, 150, 900, 220);
    g.fill();
    for (const x of [120, 260, 400]) {
      g.fillRect(x - 1, 0, 2, 80);
      g.beginPath();
      g.ellipse(x, 110, 24, 32, 0, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    // Moon, mountains and a lone pine
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.arc(760, 140, 70, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = st.ink;
    g.beginPath();
    g.moveTo(0, 470);
    g.lineTo(180, 260);
    g.lineTo(300, 360);
    g.lineTo(460, 200);
    g.lineTo(640, 400);
    g.lineTo(820, 300);
    g.lineTo(1024, 430);
    g.lineTo(1024, 512);
    g.lineTo(0, 512);
    g.fill();
    for (let k = 0; k < 5; k++) {
      g.beginPath();
      g.moveTo(140 - (5 - k) * 12, 150 + k * 40);
      g.lineTo(140, 110 + k * 40);
      g.lineTo(140 + (5 - k) * 12, 150 + k * 40);
      g.fill();
    }
  }
  // Vignette
  const vg = g.createRadialGradient(512, 280, 200, 512, 280, 640);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = vg;
  g.fillRect(0, 0, 1024, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Shadow-puppet theatre: back-lit paper screen, lacquered stage rail, proscenium and curtains. */
export function buildDojoWorld(scene: THREE.Scene): DojoWorldHandle {
  const group = new THREE.Group();
  scene.add(group);

  const screenMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(21, 10.5), screenMat);
  screen.position.set(0, 3.6, -0.9);
  group.add(screen);

  // Lacquered stage rail the puppets stand on (hides rod ends)
  const lacquer = new THREE.MeshStandardMaterial({ color: 0x2a0a06, roughness: 0.85, metalness: 0.05 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd8a040, roughness: 0.3, metalness: 0.8 });
  const rail = new THREE.Mesh(new THREE.BoxGeometry(30, 1.0, 9.5), lacquer);
  rail.position.set(0, -0.5, 0);
  rail.receiveShadow = true;
  group.add(rail);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(30, 0.08, 0.08), gold);
  trim.position.set(0, -0.06, 4.76);
  group.add(trim);

  // Proscenium pillars and a scalloped valance
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 10, 0.7), lacquer);
    pillar.position.set(sx * 7.6, 4, 2.2);
    group.add(pillar);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.9), gold);
    cap.position.set(sx * 7.6, 0.1, 2.2);
    group.add(cap);
  }
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x9a1420, roughness: 0.8, side: THREE.DoubleSide });
  const valShape = new THREE.Shape();
  valShape.moveTo(-9, 0);
  valShape.lineTo(9, 0);
  valShape.lineTo(9, -0.6);
  for (let i = 0; i <= 18; i++) {
    const x = 9 - i;
    valShape.quadraticCurveTo(x - 0.5, -1.25, x - 1, -0.6);
  }
  valShape.lineTo(-9, 0);
  const valance = new THREE.Mesh(new THREE.ShapeGeometry(valShape), curtainMat);
  valance.position.set(0, 5.9, 2.0);
  group.add(valance);
  const tasselMat = gold;
  for (let i = -8; i <= 8; i += 2) {
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 6), tasselMat);
    t.position.set(i, 4.75, 2.05);
    t.rotation.x = Math.PI;
    group.add(t);
  }
  // Tied-back side drapes
  const drapes: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(2.4, 8, 8, 8);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const pinch = 1 - Math.max(0, Math.min(1, (y + 1.5) / -2.5)) * 0.55;
      pos.setX(i, x * pinch + sx * (1 - pinch) * 1.0);
      pos.setZ(i, Math.sin(x * 4) * 0.12);
    }
    geo.computeVertexNormals();
    const d = new THREE.Mesh(geo, curtainMat);
    d.position.set(sx * 8.6, 3.0, 2.3);
    group.add(d);
    drapes.push(d);
  }

  // Warm dust motes drifting in the lamp light
  const moteCount = 70;
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0.55 });
  const moteMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 4, 4), moteMat, moteCount);
  const motes = Array.from({ length: moteCount }, () => ({
    x: (Math.random() - 0.5) * 14,
    y: Math.random() * 6,
    z: 0.6 + Math.random() * 2.5,
    ph: Math.random() * Math.PI * 2,
  }));
  group.add(moteMesh);
  const dummy = new THREE.Object3D();
  let current: DojoArenaId = 'bamboo';
  let tex: THREE.CanvasTexture | null = null;

  const applyArena = (arena: DojoArenaId): { rimColor: number } => {
    current = arena;
    const st = STYLES[arena];
    tex?.dispose();
    tex = paintScreen(arena);
    screenMat.map = tex;
    screenMat.needsUpdate = true;
    scene.background = new THREE.Color(st.bg);
    scene.fog = null;
    moteMat.color.setHex(st.mote);
    return { rimColor: st.rim };
  };

  const update = (dt: number, elapsed: number): void => {
    if (dt <= 0) return;
    // Candle flicker behind the screen
    const f = 0.74 + Math.sin(elapsed * 9.3) * 0.03 + Math.sin(elapsed * 23.1) * 0.02 + Math.sin(elapsed * 3.7) * 0.03;
    screenMat.color.setScalar(f);
    for (const d of drapes) d.rotation.y = Math.sin(elapsed * 0.7 + d.position.x) * 0.03;
    for (let i = 0; i < moteCount; i++) {
      const m = motes[i];
      dummy.position.set(m.x + Math.sin(elapsed * 0.4 + m.ph) * 0.6, (m.y + elapsed * 0.15) % 6, m.z);
      dummy.updateMatrix();
      moteMesh.setMatrixAt(i, dummy.matrix);
    }
    moteMesh.instanceMatrix.needsUpdate = true;
    void current;
  };

  applyArena('bamboo');
  return { applyArena, update };
}
