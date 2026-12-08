import * as THREE from 'three';
import { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  BloomEffect,
  EffectComposer,
  EffectPass,
  KernelSize,
  RenderPass,
  TiltShiftEffect,
  VignetteEffect,
} from 'postprocessing';

export { RoundedBoxGeometry };

export interface Studio3DOptions {
  fov?: number;
  near?: number;
  far?: number;
  background?: number;
  fogColor?: number;
  fogDensity?: number;
  shadows?: boolean;
  ibl?: boolean;
  iblIntensity?: number;
  toonOutline?: boolean;
  outlineThickness?: number;
  bloom?: { intensity?: number; luminanceThreshold?: number; luminanceSmoothing?: number };
  tiltShift?: { focusArea?: number; feather?: number; offset?: number };
  vignette?: { offset?: number; darkness?: number };
  exposure?: number;
}

export interface Studio3D {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  renderFrame: () => void;
  dispose: () => void;
}

/** Frame-rate independent exponential smoothing factor */
export function expLerp(current: number, target: number, rate: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

export function expLerpVec3(
  out: THREE.Vector3,
  target: THREE.Vector3,
  rate: number,
  dt: number,
): THREE.Vector3 {
  const t = 1 - Math.exp(-rate * dt);
  out.lerp(target, t);
  return out;
}

/** Compute camera Z distance that guarantees `halfWidth` world units fit horizontally on portrait & landscape screens */
export function fitWidthCameraZ(
  halfWidth: number,
  fovDeg: number,
  aspect: number,
  minZ = 12,
): number {
  const vHalfRad = THREE.MathUtils.degToRad(fovDeg * 0.5);
  const hHalfTan = Math.tan(vHalfRad) * Math.max(0.38, aspect);
  return Math.max(minZ, halfWidth / Math.max(0.12, hHalfTan));
}

/** Create a 3-band or 4-band NearestFilter DataTexture for crisp cel/toon shading */
export function makeCelGradient(bands: number[] = [72, 148, 215, 255]): THREE.DataTexture {
  const data = new Uint8Array(bands);
  const tex = new THREE.DataTexture(data, bands.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createStudio3D(container: HTMLElement, opts: Studio3DOptions = {}): Studio3D {
  const rect = container.getBoundingClientRect();
  const width = Math.max(1, rect.width || 390);
  const height = Math.max(1, rect.height || 740);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.65);

  const usePost = Boolean(opts.bloom || opts.tiltShift || opts.vignette);

  const renderer = new THREE.WebGLRenderer({
    antialias: !usePost,
    powerPreference: 'high-performance',
    stencil: false,
    depth: true,
  });
  renderer.setPixelRatio(dpr);
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure ?? 1.08;

  if (opts.shadows !== false) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
  }

  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  if (opts.background !== undefined) {
    scene.background = new THREE.Color(opts.background);
  }
  if (opts.fogColor !== undefined) {
    scene.fog = new THREE.FogExp2(opts.fogColor, opts.fogDensity ?? 0.015);
  }

  let envRT: THREE.WebGLRenderTarget | null = null;
  if (opts.ibl !== false) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = opts.iblIntensity ?? 0.65;
    roomEnv.dispose();
    pmrem.dispose();
  }

  const camera = new THREE.PerspectiveCamera(
    opts.fov ?? 52,
    width / height,
    opts.near ?? 0.1,
    opts.far ?? 260,
  );

  let outlineEffect: OutlineEffect | null = null;
  if (opts.toonOutline) {
    outlineEffect = new OutlineEffect(renderer, {
      defaultThickness: opts.outlineThickness ?? 0.0042,
      defaultColor: [0.04, 0.05, 0.09],
      defaultAlpha: 0.95,
    });
  }

  let composer: EffectComposer | null = null;
  if (usePost && !outlineEffect) {
    composer = new EffectComposer(renderer, {
      frameBufferType: THREE.HalfFloatType,
      multisampling: 2,
    });
    composer.addPass(new RenderPass(scene, camera));
    const effects: ConstructorParameters<typeof EffectPass>[1][] = [];
    if (opts.bloom) {
      effects.push(
        new BloomEffect({
          intensity: opts.bloom.intensity ?? 1.1,
          luminanceThreshold: opts.bloom.luminanceThreshold ?? 0.72,
          luminanceSmoothing: opts.bloom.luminanceSmoothing ?? 0.25,
          mipmapBlur: true,
          kernelSize: KernelSize.MEDIUM,
        }),
      );
    }
    if (opts.tiltShift) {
      effects.push(
        new TiltShiftEffect({
          focusArea: opts.tiltShift.focusArea ?? 0.38,
          feather: opts.tiltShift.feather ?? 0.35,
          offset: opts.tiltShift.offset ?? 0.0,
        }),
      );
    }
    if (opts.vignette) {
      effects.push(
        new VignetteEffect({
          offset: opts.vignette.offset ?? 0.28,
          darkness: opts.vignette.darkness ?? 0.52,
        }),
      );
    }
    if (effects.length > 0) {
      composer.addPass(new EffectPass(camera, ...effects));
    }
  }

  const resize = (): void => {
    const r = container.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const px = Math.min(window.devicePixelRatio || 1, 1.65);
    renderer.setPixelRatio(px);
    renderer.setSize(w, h);
    if (outlineEffect) outlineEffect.setSize(w, h);
    if (composer) composer.setSize(w, h);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(container);

  const renderFrame = (): void => {
    if (composer) {
      composer.render();
    } else if (outlineEffect) {
      outlineEffect.render(scene, camera);
    } else {
      renderer.render(scene, camera);
    }
  };

  const dispose = (): void => {
    observer.disconnect();
    composer?.dispose();
    envRT?.dispose();
    scene.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh ||
        obj instanceof THREE.InstancedMesh ||
        obj instanceof THREE.Points ||
        obj instanceof THREE.Line
      ) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          const anyMat = m as unknown as Record<string, unknown>;
          for (const key of ['map', 'bumpMap', 'normalMap', 'roughnessMap', 'emissiveMap', 'gradientMap']) {
            const tex = anyMat[key];
            if (tex instanceof THREE.Texture) tex.dispose();
          }
          m.dispose();
        }
      }
    });
    renderer.dispose();
    renderer.domElement.remove();
  };

  return {
    renderer,
    scene,
    camera,
    canvas: renderer.domElement,
    renderFrame,
    dispose,
  };
}
