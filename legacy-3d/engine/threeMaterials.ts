import * as THREE from 'three';

/** Custom GLSL sky dome gradient with subtle animated star twinkle or atmospheric horizon glow */
export function createSkyDomeShader(opts: {
  topColor: number;
  horizonColor: number;
  bottomColor: number;
  starIntensity?: number;
  radius?: number;
}): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(opts.topColor) },
      uHorizon: { value: new THREE.Color(opts.horizonColor) },
      uBottom: { value: new THREE.Color(opts.bottomColor) },
      uStars: { value: opts.starIntensity ?? 0.0 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      uniform float uStars;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        float h = vWorldDir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.65))
          : mix(uHorizon, uBottom, pow(clamp(-h, 0.0, 1.0), 0.75));
        if (uStars > 0.01 && h > -0.05) {
          vec3 cell = floor(vWorldDir * 95.0);
          float n = hash31(cell);
          if (n > 0.992) {
            float twinkle = 0.6 + 0.4 * sin(uTime * 3.2 + n * 100.0);
            col += vec3(0.85, 0.92, 1.0) * uStars * twinkle * smoothstep(-0.05, 0.25, h);
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(opts.radius ?? 140, 24, 16), mat);
}

/** Build a 3-band NearestFilter toon gradient map for crisp cel-shaded 3D meshes */
export function createToonGradientMap(): THREE.DataTexture {
  const colors = new Uint8Array([82, 175, 255]);
  const tex = new THREE.DataTexture(colors, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Wrap any BufferGeometry in a crisp inverted-hull cel outline mesh */
export function addToonOutline(
  mesh: THREE.Mesh,
  thickness = 1.06,
  outlineColor = 0x0a0d16,
): THREE.Mesh {
  const outlineMat = new THREE.MeshBasicMaterial({
    color: outlineColor,
    side: THREE.BackSide,
  });
  const shell = new THREE.Mesh(mesh.geometry, outlineMat);
  shell.scale.setScalar(thickness);
  mesh.add(shell);
  return shell;
}

/** Procedural CanvasTexture generator for crisp 3D materials */
export function makeProceduralTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  opts: { repeatX?: number; repeatY?: number; srgb?: boolean } = {},
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (opts.repeatX !== undefined || opts.repeatY !== undefined) {
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
