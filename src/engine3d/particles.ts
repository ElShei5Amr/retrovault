import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  vrx: number;
  vry: number;
  age: number;
  life: number;
  size: number;
  gravity: number;
  drag: number;
}

export interface BurstOptions {
  x: number;
  y: number;
  z: number;
  count: number;
  color: number;
  colorAlt?: number;
  speedMin?: number;
  speedMax?: number;
  sizeMin?: number;
  sizeMax?: number;
  lifeMin?: number;
  lifeMax?: number;
  gravity?: number;
  drag?: number;
  spreadZ?: number;
}

/**
 * Zero-GC pooled InstancedMesh 3D particle emitter.
 * Draws hundreds of 3D shards, sparkles, droplets, or crumbs in a single draw call.
 */
export class ParticlePool3D {
  readonly mesh: THREE.InstancedMesh;
  private readonly slots: ParticleSlot[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();
  private cursor = 0;

  constructor(
    scene: THREE.Scene,
    capacity = 280,
    geometry: THREE.BufferGeometry = new THREE.OctahedronGeometry(0.11, 0),
    material?: THREE.Material,
  ) {
    const mat =
      material ??
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.35,
        metalness: 0.15,
        emissive: 0x222222,
        emissiveIntensity: 0.35,
      });

    this.mesh = new THREE.InstancedMesh(geometry, mat, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < capacity; i++) {
      this.slots.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        vrx: 0,
        vry: 0,
        age: 0,
        life: 1,
        size: 1,
        gravity: -9.8,
        drag: 0.98,
      });
      this.mesh.setMatrixAt(i, zeroMat);
      this.mesh.setColorAt(i, this.tmpColor.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);
  }

  burst(opts: BurstOptions): void {
    const sMin = opts.speedMin ?? 1.4;
    const sMax = opts.speedMax ?? 4.8;
    const szMin = opts.sizeMin ?? 0.55;
    const szMax = opts.sizeMax ?? 1.3;
    const lMin = opts.lifeMin ?? 0.32;
    const lMax = opts.lifeMax ?? 0.72;
    const grav = opts.gravity ?? -9.5;
    const drag = opts.drag ?? 0.96;
    const spreadZ = opts.spreadZ ?? 1.4;

    for (let i = 0; i < opts.count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % this.slots.length;
      const p = this.slots[idx];
      const ang = Math.random() * Math.PI * 2;
      const spd = sMin + Math.random() * (sMax - sMin);
      p.active = true;
      p.x = opts.x + (Math.random() - 0.5) * 0.14;
      p.y = opts.y + (Math.random() - 0.5) * 0.14;
      p.z = opts.z + (Math.random() - 0.5) * 0.14;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd + (grav < 0 ? 1.2 : 0);
      p.vz = (Math.random() - 0.5) * spreadZ;
      p.rx = Math.random() * Math.PI;
      p.ry = Math.random() * Math.PI;
      p.vrx = (Math.random() - 0.5) * 12;
      p.vry = (Math.random() - 0.5) * 12;
      p.age = 0;
      p.life = lMin + Math.random() * (lMax - lMin);
      p.size = szMin + Math.random() * (szMax - szMin);
      p.gravity = grav;
      p.drag = drag;

      const hex = opts.colorAlt !== undefined && Math.random() < 0.45 ? opts.colorAlt : opts.color;
      this.mesh.setColorAt(idx, this.tmpColor.setHex(hex));
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    if (dt <= 0) return;
    let dirty = false;
    for (let i = 0; i < this.slots.length; i++) {
      const p = this.slots[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * dt;
      p.vz *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;

      const t = p.age / p.life;
      const sc = p.size * (t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 0.85));
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.rx, p.ry, 0);
      this.dummy.scale.setScalar(sc);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].active = false;
      this.mesh.setMatrixAt(i, zero);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
