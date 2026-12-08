import * as THREE from 'three';

/**
 * Procedural PBR CanvasTexture builders + custom GLSL shaders shared across the 5 3D games.
 * Strictly follows `threejs-materials-lighting`:
 *  - Colour maps are tagged `THREE.SRGBColorSpace`
 *  - Bump / roughness / data maps stay linear
 */

export function makeCardboardTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;

  // Warm kraft cardboard base
  g.fillStyle = '#c4935e';
  g.fillRect(0, 0, size, size);

  // Subtle horizontal corrugated ribbing
  for (let y = 0; y < size; y += 8) {
    g.fillStyle = 'rgba(72, 42, 16, 0.08)';
    g.fillRect(0, y, size, 3);
    g.fillStyle = 'rgba(255, 232, 196, 0.06)';
    g.fillRect(0, y + 3, size, 2);
  }

  // Recycled paper fibers & flecks
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 2 + Math.random() * 6;
    g.fillStyle = Math.random() < 0.55 ? 'rgba(84, 52, 22, 0.14)' : 'rgba(246, 224, 186, 0.14)';
    g.fillRect(x, y, len, 1.2);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);

  // Linear bump map for tactile cardboard fluting
  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bg = b.getContext('2d')!;
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 8) {
    bg.fillStyle = '#9c9c9c';
    bg.fillRect(0, y, size, 4);
    bg.fillStyle = '#686868';
    bg.fillRect(0, y + 4, size, 4);
  }
  for (let i = 0; i < 900; i++) {
    bg.fillStyle = Math.random() < 0.5 ? '#909090' : '#707070';
    bg.fillRect(Math.random() * size, Math.random() * size, 3, 1);
  }
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { map, bumpMap };
}

export function makeSwirlCandyTexture(
  primary = '#e62c3e',
  secondary = '#fff6e6',
  stripes = 6,
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  g.fillStyle = secondary;
  g.fillRect(0, 0, size, size);

  // Glossy peppermint pinwheel swirl
  const img = g.getImageData(0, 0, size, size);
  const d = img.data;
  const c1 = new THREE.Color(primary);
  const c2 = new THREE.Color(secondary);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - cx) / cx;
      const dy = (y - cy) / cy;
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx) + r * 4.2;
      const s = Math.sin(a * stripes);
      const mix = THREE.MathUtils.smoothstep(s, -0.18, 0.18);
      const idx = (y * size + x) * 4;
      d[idx] = Math.round(THREE.MathUtils.lerp(c2.r, c1.r, mix) * 255);
      d[idx + 1] = Math.round(THREE.MathUtils.lerp(c2.g, c1.g, mix) * 255);
      d[idx + 2] = Math.round(THREE.MathUtils.lerp(c2.b, c1.b, mix) * 255);
      d[idx + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeWoodTexture(base = '#9d6a39', grain = '#6f4520'): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  g.strokeStyle = grain;
  g.globalAlpha = 0.28;
  for (let i = 0; i < 48; i++) {
    const y0 = (i / 48) * size;
    g.lineWidth = 1 + Math.random() * 2.2;
    g.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const y = y0 + Math.sin(x * 0.04 + i) * 3.5;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Custom GLSL ES 3.00 iridescent soap bubble shader (thin-film Fresnel rainbow + gentle wobble).
 * Compiles cleanly under WebGL 2 without uniform initializers (`shader-programming` skill rule).
 */
export function makeIridescentBubbleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        float wobble = sin(position.y * 5.0 + uTime * 3.4) * 0.03 + cos(position.x * 4.5 - uTime * 2.7) * 0.025;
        vec3 displaced = position + normal * wobble;
        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.4);

        // Thin-film rainbow interference bands
        float phase = fresnel * 9.5 + uTime * 1.3 + vUv.y * 2.2;
        vec3 irid = 0.55 + 0.45 * cos(phase + vec3(0.0, 2.094, 4.188));

        // Dual studio specular highlights
        vec3 L1 = normalize(vec3(0.45, 0.78, 0.6));
        vec3 H1 = normalize(L1 + V);
        float spec1 = pow(clamp(dot(N, H1), 0.0, 1.0), 42.0);
        vec3 L2 = normalize(vec3(-0.6, -0.3, 0.5));
        float spec2 = pow(clamp(dot(N, normalize(L2 + V)), 0.0, 1.0), 18.0) * 0.35;

        vec3 col = mix(vec3(0.72, 0.92, 1.0), irid, 0.78) + vec3(1.0) * (spec1 * 1.15 + spec2);
        float alpha = clamp(0.14 + fresnel * 0.72 + spec1 * 0.65, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Dynamic 3D ribbon trail for swipe blades, weapon arcs, and sprint ribbons.
 */
export class RibbonTrail3D {
  readonly mesh: THREE.Mesh;
  private readonly points: Array<{ x: number; y: number; z: number; age: number }> = [];
  private readonly maxPoints: number;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly geom: THREE.BufferGeometry;
  private readonly mat: THREE.MeshBasicMaterial;
  private maxAge = 0.22;
  private halfWidth = 0.16;
  private mode: 'silver' | 'rainbow' | 'lightning' | 'sparkles' = 'silver';

  constructor(scene: THREE.Scene, maxPoints = 24) {
    this.maxPoints = maxPoints;
    this.positions = new Float32Array(maxPoints * 2 * 3);
    this.colors = new Float32Array(maxPoints * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i < maxPoints - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    this.geom = new THREE.BufferGeometry();
    this.geom.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geom.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geom.setIndex(indices);

    this.mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.Mesh(this.geom, this.mat);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  setStyle(style: 'silver' | 'rainbow' | 'lightning' | 'sparkles'): void {
    this.mode = style;
  }

  push(x: number, y: number, z: number): void {
    this.points.unshift({ x, y, z, age: 0 });
    if (this.points.length > this.maxPoints) this.points.pop();
  }

  clear(): void {
    this.points.length = 0;
    this.geom.setDrawRange(0, 0);
  }

  update(dt: number): void {
    for (let i = this.points.length - 1; i >= 0; i--) {
      this.points[i].age += dt;
      if (this.points[i].age > this.maxAge) this.points.splice(i, 1);
    }
    const n = this.points.length;
    if (n < 2) {
      this.geom.setDrawRange(0, 0);
      return;
    }

    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const p = this.points[i];
      const prev = this.points[Math.max(0, i - 1)];
      const next = this.points[Math.min(n - 1, i + 1)];
      let tx = next.x - prev.x;
      let ty = next.y - prev.y;
      const len = Math.hypot(tx, ty) || 1;
      tx /= len;
      ty /= len;
      const nx = -ty;
      const ny = tx;

      const lifeRatio = Math.max(0, 1 - p.age / this.maxAge);
      const taper = Math.sin((i / (n - 1)) * Math.PI) * lifeRatio;
      const jitter =
        this.mode === 'lightning' && i > 0 && i < n - 1 ? (Math.sin(i * 19.3 + p.age * 90) * 0.14) : 0;
      const w = this.halfWidth * (0.2 + taper * 0.95);

      const vi = i * 6;
      this.positions[vi] = p.x + nx * (w + jitter);
      this.positions[vi + 1] = p.y + ny * (w + jitter);
      this.positions[vi + 2] = p.z;
      this.positions[vi + 3] = p.x - nx * (w - jitter);
      this.positions[vi + 4] = p.y - ny * (w - jitter);
      this.positions[vi + 5] = p.z;

      if (this.mode === 'rainbow') {
        col.setHSL((i / n + p.age * 2.5) % 1, 0.95, 0.62);
      } else if (this.mode === 'lightning') {
        col.setRGB(0.45 + 0.55 * lifeRatio, 0.85, 1.0);
      } else if (this.mode === 'sparkles') {
        col.setHSL(0.11 + (i % 2) * 0.78, 0.95, 0.72);
      } else {
        col.setRGB(1.0, 0.96, 0.85);
      }
      col.multiplyScalar(lifeRatio);

      this.colors[vi] = col.r;
      this.colors[vi + 1] = col.g;
      this.colors[vi + 2] = col.b;
      this.colors[vi + 3] = col.r;
      this.colors[vi + 4] = col.g;
      this.colors[vi + 5] = col.b;
    }

    this.geom.attributes.position.needsUpdate = true;
    this.geom.attributes.color.needsUpdate = true;
    this.geom.setDrawRange(0, (n - 1) * 6);
  }
}
