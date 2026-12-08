import * as THREE from 'three';

export interface ThreeViewportOptions {
  fov?: number;
  near?: number;
  far?: number;
  backgroundColor?: number;
  fogColor?: number;
  fogDensity?: number;
  shadows?: boolean;
  toneMapping?: boolean;
}

export interface ThreeViewport {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  canvas: HTMLCanvasElement;
  dispose: () => void;
}

export function createThreeViewport(
  container: HTMLElement,
  opts: ThreeViewportOptions = {},
): ThreeViewport {
  const rect = container.getBoundingClientRect();
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height);
  if (opts.shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
  }
  if (opts.toneMapping !== false) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
  }
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  if (opts.backgroundColor !== undefined) {
    scene.background = new THREE.Color(opts.backgroundColor);
  }
  if (opts.fogColor !== undefined) {
    scene.fog = new THREE.FogExp2(opts.fogColor, opts.fogDensity ?? 0.015);
  }

  const camera = new THREE.PerspectiveCamera(
    opts.fov ?? 60,
    width / height,
    opts.near ?? 0.1,
    opts.far ?? 220,
  );

  const resize = (): void => {
    const r = container.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(container);

  const dispose = (): void => {
    observer.disconnect();
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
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
    dispose,
  };
}
