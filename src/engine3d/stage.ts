import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export interface Stage3DOptions {
  container: HTMLElement;
  fov?: number;
  near?: number;
  far?: number;
  background?: number;
  exposure?: number;
  environmentIntensity?: number;
  bloom?: { strength: number; radius: number; threshold: number } | false;
  maxDpr?: number;
}

export interface Stage3DLoopCallbacks {
  fixedStep: (fixedDt: number) => void;
  renderStep: (realDt: number, elapsed: number) => void;
}

/**
 * Shared Three.js r187 stage for the 3D games wave.
 * Owns WebGLRenderer, PerspectiveCamera, PMREM studio environment, optional EffectComposer + OutputPass,
 * ResizeObserver, THREE.Timer fixed-step loop, context-loss recovery, and strict GPU disposal.
 */
export class Stage3D {
  readonly container: HTMLElement;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly composer: EffectComposer | null;
  readonly bloomPass: UnrealBloomPass | null;
  private readonly tmpDir = new THREE.Vector3();
  readonly timer: THREE.Timer;
  readonly envRT: THREE.WebGLRenderTarget;

  private readonly ro: ResizeObserver;
  private readonly onContextLost: (e: Event) => void;
  private readonly onContextRestored: () => void;
  private readonly trackedDisposables = new Set<{ dispose: () => void }>();

  private running = false;
  private paused = false;
  private contextLost = false;
  private accumulator = 0;
  private elapsed = 0;
  private timeScale = 1;
  private width = 1;
  private height = 1;

  constructor(opts: Stage3DOptions) {
    this.container = opts.container;
    this.width = Math.max(1, opts.container.clientWidth || window.innerWidth);
    this.height = Math.max(1, opts.container.clientHeight || window.innerHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.maxDpr ?? 1.5));
    renderer.setSize(this.width, this.height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap; // soft since r182
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = opts.exposure ?? 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    opts.container.appendChild(renderer.domElement);
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(opts.background ?? 0x1a1510);
    this.scene = scene;

    // Studio IBL via PMREM + RoomEnvironment (zero external HDR asset dependencies)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = this.envRT.texture;
    scene.environmentIntensity = opts.environmentIntensity ?? 0.65;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      opts.fov ?? 38,
      this.width / this.height,
      opts.near ?? 0.1,
      opts.far ?? 150,
    );
    this.camera = camera;

    if (opts.bloom) {
      const composer = new EffectComposer(renderer);
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(this.width, this.height);
      composer.addPass(new RenderPass(scene, camera));
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(this.width, this.height),
        opts.bloom.strength,
        opts.bloom.radius,
        opts.bloom.threshold,
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloomPass;
    } else {
      this.composer = null;
      this.bloomPass = null;
    }

    // THREE.Timer replaces deprecated THREE.Clock (r183+)
    this.timer = new THREE.Timer();
    this.timer.connect(document);

    this.onContextLost = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
    };
    this.onContextRestored = () => {
      this.contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(opts.container);

    // Expose live handles for WebGL smoke/lighting checks
    Object.assign(window, { __stage3d: { renderer, scene, camera } });
  }

  track<T extends { dispose: () => void }>(res: T): T {
    this.trackedDisposables.add(res);
    return res;
  }

  getSize(): { width: number; height: number } {
    return { width: this.width, height: this.height };
  }

  setTimeScale(scale: number): void {
    this.timeScale = Math.max(0, Math.min(2, scale));
  }

  resize(): void {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    if (w === this.width && h === this.height) return;
    this.width = w;
    this.height = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    this.bloomPass?.resolution.set(w, h);
  }

  /** Project a client (mouse/touch) screen point onto a world Z plane (default Z = 0). */
  screenToWorldZ(clientX: number, clientY: number, planeZ = 0, out = new THREE.Vector3()): THREE.Vector3 {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    // Note: `dir` must be its own vector; aliasing it with `out` collapses every tap to one point.
    const dir = this.tmpDir.set(ndcX, ndcY, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    const dist = (planeZ - this.camera.position.z) / (Math.abs(dir.z) < 1e-5 ? -1 : dir.z);
    return out.copy(this.camera.position).addScaledVector(dir, dist);
  }

  startLoop(cb: Stage3DLoopCallbacks, fixedDt = 1 / 60, maxSteps = 5): void {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.accumulator = 0;
    this.timer.reset();

    this.renderer.setAnimationLoop(() => {
      if (!this.running) return;
      this.timer.update();
      const realDt = Math.min(Math.max(this.timer.getDelta(), 0), 0.05);

      if (!this.paused && !document.hidden && !this.contextLost) {
        const simDt = realDt * this.timeScale;
        this.accumulator += simDt;
        this.elapsed += simDt;
        let steps = 0;
        while (this.accumulator >= fixedDt && steps < maxSteps) {
          cb.fixedStep(fixedDt);
          this.accumulator -= fixedDt;
          steps += 1;
        }
        if (steps >= maxSteps) this.accumulator = 0;
        cb.renderStep(realDt, this.elapsed);
      } else {
        cb.renderStep(0, this.elapsed);
      }

      if (!this.contextLost) {
        if (this.composer) this.composer.render();
        else this.renderer.render(this.scene, this.camera);
      }
    });
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
    this.accumulator = 0;
    this.timer.reset();
  }

  isPaused(): boolean {
    return this.paused;
  }

  destroy(): void {
    this.running = false;
    this.renderer.setAnimationLoop(null);
    this.ro.disconnect();
    this.timer.dispose();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          for (const v of Object.values(m)) {
            if (v && typeof v === 'object' && 'isTexture' in v && typeof (v as THREE.Texture).dispose === 'function') {
              (v as THREE.Texture).dispose();
            }
          }
          m.dispose();
        }
      }
    });

    for (const d of this.trackedDisposables) {
      try {
        d.dispose();
      } catch {
        // Ignore double-dispose
      }
    }
    this.trackedDisposables.clear();
    this.envRT.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
