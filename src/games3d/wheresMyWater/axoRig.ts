import * as THREE from 'three';

// Skin ids are persisted in saves, so the legacy ids stay; only the visuals/names are original.
export type AxoState = 'idle' | 'shiver' | 'shower' | 'ooze' | 'victory';
export type DuckSkinId = 'duck-classic' | 'duck-pirate' | 'duck-royal' | 'duck-robo';
export type TubSkinId = 'tub-porcelain' | 'tub-wooden' | 'tub-gold';
export type CurtainSkinId = 'curt-mint' | 'curt-ocean' | 'curt-rubber';

/**
 * "Pip" the axolotl in a mossy stone basin inside an underground grotto.
 * Water that reaches the inlet pipe trickles into the basin and Pip perks up.
 */
export class AxoGrotto3D {
  readonly root = new THREE.Group();
  readonly swampyGroup = new THREE.Group();
  readonly headPivot = new THREE.Group();
  readonly jawPivot = new THREE.Group();
  readonly armL = new THREE.Group();
  readonly armR = new THREE.Group();
  readonly tubWater: THREE.Mesh;
  readonly tubBody: THREE.Mesh;
  readonly curtainMesh: THREE.Mesh;
  private readonly gills: THREE.Group[] = [];
  private state: AxoState = 'idle';
  private stateTime = 0;

  constructor() {
    // Grotto back wall: layered limestone with glowing crystals
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    const g = c.getContext('2d')!;
    const grd = g.createLinearGradient(0, 0, 0, 96);
    grd.addColorStop(0, '#2a3a4a');
    grd.addColorStop(1, '#1a2632');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 96);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(${120 + Math.random() * 40},${140 + Math.random() * 40},${150 + Math.random() * 30},0.18)`;
      g.beginPath();
      g.ellipse(Math.random() * 256, Math.random() * 96, 14 + Math.random() * 26, 6 + Math.random() * 10, 0, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 9; i++) {
      const x = 10 + Math.random() * 236;
      const y = 10 + Math.random() * 70;
      g.fillStyle = Math.random() < 0.5 ? 'rgba(120,255,230,0.75)' : 'rgba(200,150,255,0.7)';
      g.beginPath();
      g.moveTo(x, y - 7);
      g.lineTo(x + 3, y);
      g.lineTo(x, y + 4);
      g.lineTo(x - 3, y);
      g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 2.9), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    wall.position.set(0, 0.4, -0.95);
    wall.receiveShadow = true;
    this.root.add(wall);

    // Hanging glow-moss curtain
    this.curtainMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 1.2, 10, 2),
      new THREE.MeshStandardMaterial({ color: 0x2a6a50, emissive: 0x1a6a48, emissiveIntensity: 0.0, roughness: 0.9, side: THREE.DoubleSide }),
    );
    const pos = this.curtainMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 0) pos.setY(i, pos.getY(i) - Math.abs(Math.sin(pos.getX(i) * 3.1)) * 0.5);
    }
    this.curtainMesh.position.set(-0.2, 1.3, -0.8);
    this.root.add(this.curtainMesh);

    // Copper inlet pipe dripping into the basin
    const copper = new THREE.MeshStandardMaterial({ color: 0xc87a3a, metalness: 0.75, roughness: 0.3 });
    const pipeV = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.35, 12), copper);
    pipeV.position.set(-1.1, 1.25, -0.15);
    const elbow = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.12, 8, 12, Math.PI / 2), copper);
    elbow.position.set(-0.9, 1.92, -0.15);
    elbow.rotation.z = Math.PI / 2;
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 12), copper);
    spout.rotation.z = Math.PI / 2;
    spout.position.set(-0.55, 2.0, -0.15);
    this.root.add(pipeV, elbow, spout);

    // Mossy stone basin
    this.tubBody = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 0.9, 0.82, 10),
      new THREE.MeshPhysicalMaterial({ color: 0x8a8478, roughness: 0.85, flatShading: true }),
    );
    this.tubBody.scale.set(1.22, 1, 0.75);
    this.tubBody.position.set(0.1, -0.45, 0);
    this.tubBody.castShadow = true;
    this.tubBody.receiveShadow = true;
    this.root.add(this.tubBody);
    const moss = new THREE.Mesh(
      new THREE.TorusGeometry(1.16, 0.1, 6, 20),
      new THREE.MeshStandardMaterial({ color: 0x4a9a3a, roughness: 1 }),
    );
    moss.rotation.x = Math.PI / 2;
    moss.scale.set(1.22, 0.75, 1);
    moss.position.set(0.1, -0.05, 0);
    this.root.add(moss);

    this.tubWater = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 0.95, 0.12, 22),
      new THREE.MeshPhysicalMaterial({ color: 0x38e0e8, roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.82 }),
    );
    this.tubWater.scale.set(1.2, 1, 0.72);
    this.tubWater.position.set(0.1, -0.78, 0);
    this.root.add(this.tubWater);

    // Pip the axolotl
    const skin = new THREE.MeshStandardMaterial({ color: 0xffa8c8, roughness: 0.45 });
    const belly = new THREE.MeshStandardMaterial({ color: 0xffd8e6, roughness: 0.5 });
    const gillMat = new THREE.MeshStandardMaterial({ color: 0xff4a8a, roughness: 0.5 });
    const dark = new THREE.MeshBasicMaterial({ color: 0x1a1020 });
    this.swampyGroup.position.set(0.15, -0.1, 0.02);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.3, 8, 16), skin);
    torso.castShadow = true;
    this.swampyGroup.add(torso);
    const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), belly);
    tummy.position.set(0, -0.05, 0.2);
    tummy.scale.set(1, 1.1, 0.6);
    this.swampyGroup.add(tummy);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.7, 10), skin);
    tail.position.set(-0.42, -0.25, -0.1);
    tail.rotation.z = Math.PI / 2 + 0.4;
    tail.scale.set(1, 1, 0.35);
    this.swampyGroup.add(tail);

    // Wide flat head with a gentle smile and feathery gills
    this.headPivot.position.set(0, 0.5, 0.04);
    const headM = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 14), skin);
    headM.scale.set(1.35, 0.82, 1);
    headM.castShadow = true;
    this.headPivot.add(headM);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), dark);
      eye.position.set(side * 0.26, 0.06, 0.3);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      glint.position.set(0.018, 0.022, 0.05);
      eye.add(glint);
      this.headPivot.add(eye);
      const blush = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), new THREE.MeshBasicMaterial({ color: 0xff6a9a, transparent: true, opacity: 0.6 }));
      blush.position.set(side * 0.33, -0.05, 0.27);
      this.headPivot.add(blush);
      // Three gill fronds per side
      for (let k = 0; k < 3; k++) {
        const gg = new THREE.Group();
        gg.position.set(side * 0.44, 0.12 - k * 0.12, -0.02);
        gg.rotation.z = side * (-0.6 + k * 0.6) + (side < 0 ? Math.PI : 0);
        const stalk = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.26, 4, 6), gillMat);
        stalk.rotation.z = Math.PI / 2;
        stalk.position.x = 0.15;
        gg.add(stalk);
        for (let f = 0; f < 4; f++) {
          const fr = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), gillMat);
          fr.position.set(0.06 + f * 0.07, 0.045, 0);
          fr.scale.set(0.7, 1.3, 0.6);
          gg.add(fr);
        }
        this.gills.push(gg);
        this.headPivot.add(gg);
      }
    }
    // Smile (jawPivot drives how wide it opens)
    this.jawPivot.position.set(0, -0.1, 0.3);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 16, Math.PI), dark);
    smile.rotation.z = Math.PI;
    this.jawPivot.add(smile);
    this.headPivot.add(this.jawPivot);
    this.swampyGroup.add(this.headPivot);

    // Little arms
    for (const [arm, side] of [[this.armL, -1], [this.armR, 1]] as const) {
      arm.position.set(side * 0.32, 0.1, 0.16);
      const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.22, 4, 8), skin);
      a.position.y = -0.13;
      arm.add(a);
      for (let f = 0; f < 3; f++) {
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), belly);
        toe.position.set((f - 1) * 0.04, -0.27, 0.02);
        arm.add(toe);
      }
      this.swampyGroup.add(arm);
    }
    this.root.add(this.swampyGroup);
  }

  applyStyle(tub: TubSkinId, curtain: CurtainSkinId): void {
    const tMat = this.tubBody.material as THREE.MeshPhysicalMaterial;
    if (tub === 'tub-wooden') {
      tMat.color.setHex(0xf0d8c8); // clam shell
      tMat.roughness = 0.35;
      tMat.metalness = 0.05;
    } else if (tub === 'tub-gold') {
      tMat.color.setHex(0x9a6aff); // amethyst geode
      tMat.roughness = 0.15;
      tMat.metalness = 0.4;
    } else {
      tMat.color.setHex(0x8a8478);
      tMat.roughness = 0.85;
      tMat.metalness = 0;
    }
    const cMat = this.curtainMesh.material as THREE.MeshStandardMaterial;
    if (curtain === 'curt-ocean') {
      cMat.color.setHex(0x5ab8ff);
      cMat.emissive.setHex(0x1a4a8a);
    } else if (curtain === 'curt-rubber') {
      cMat.color.setHex(0xffc85a);
      cMat.emissive.setHex(0x8a5a10);
    } else {
      cMat.color.setHex(0x6ee8b0);
      cMat.emissive.setHex(0x1a6a48);
    }
  }

  setState(next: AxoState): void {
    if (this.state === next) return;
    this.state = next;
    this.stateTime = 0;
  }

  update(dt: number, elapsed: number, fillRatio: number): void {
    if (dt <= 0) return;
    this.stateTime += dt;
    const targetY = -0.78 + THREE.MathUtils.clamp(fillRatio, 0, 1) * 0.68;
    this.tubWater.position.y = THREE.MathUtils.lerp(this.tubWater.position.y, targetY, 1 - Math.exp(-6 * dt));
    this.curtainMesh.rotation.y = Math.sin(elapsed * 1.1) * 0.04;

    let gillSpeed = 2.2;
    let gillAmp = 0.12;
    let smile = 1;
    if (this.state === 'shower') {
      this.swampyGroup.position.y = -0.06 + Math.abs(Math.sin(elapsed * 9)) * 0.08;
      this.armR.rotation.z = 2.2 + Math.sin(elapsed * 14) * 0.4;
      this.armL.rotation.z = -2.2 - Math.cos(elapsed * 14) * 0.4;
      this.headPivot.rotation.z = Math.sin(elapsed * 7) * 0.12;
      gillSpeed = 10;
      gillAmp = 0.3;
      smile = 1.5;
    } else if (this.state === 'victory') {
      this.swampyGroup.position.y = 0.05 + Math.abs(Math.sin(elapsed * 10)) * 0.18;
      this.armR.rotation.z = 2.6;
      this.armL.rotation.z = -2.6;
      gillSpeed = 14;
      gillAmp = 0.35;
      smile = 1.7;
    } else if (this.state === 'shiver') {
      this.swampyGroup.position.x = 0.15 + Math.sin(elapsed * 38) * 0.035;
      this.armL.rotation.z = 0.55;
      this.armR.rotation.z = -0.55;
      this.headPivot.rotation.z = 0.12;
      gillAmp = 0.04;
      smile = -0.8;
    } else if (this.state === 'ooze') {
      this.swampyGroup.position.x = 0.15 + Math.sin(elapsed * 28) * 0.04;
      this.headPivot.rotation.z = -0.3;
      this.armL.rotation.z = -1.6;
      this.armR.rotation.z = 1.6;
      gillAmp = 0.02;
      smile = -1;
    } else {
      this.swampyGroup.position.set(0.15, -0.1 + Math.sin(elapsed * 2.8) * 0.03, 0.02);
      this.headPivot.rotation.z = Math.sin(elapsed * 1.6) * 0.06;
      this.armL.rotation.z = -0.25;
      this.armR.rotation.z = 0.25 + Math.sin(elapsed * 3.5) * 0.1;
    }
    this.gills.forEach((gg, i) => {
      gg.scale.y = 1 + Math.sin(elapsed * gillSpeed + i) * gillAmp;
    });
    // Positive = smile, negative = frown
    this.jawPivot.scale.set(1, smile, 1);
    this.jawPivot.rotation.z = 0;
  }
}

/** Glow-shell: a spiral sea-snail shell that lights up as clean water fills it. */
export class GlowShell3D {
  readonly root = new THREE.Group();
  readonly body: THREE.Mesh;
  readonly fillRing: THREE.Mesh;
  private fillRatio = 0;
  private readonly glowMat: THREE.MeshStandardMaterial;

  constructor(skin: DuckSkinId) {
    const col = skin === 'duck-royal' ? 0xffd04a : skin === 'duck-robo' ? 0xc8d4e0 : skin === 'duck-pirate' ? 0xff8a5a : 0xc8b0e8;
    this.glowMat = new THREE.MeshStandardMaterial({
      color: col,
      roughness: skin === 'duck-robo' ? 0.2 : 0.35,
      metalness: skin === 'duck-robo' || skin === 'duck-royal' ? 0.7 : 0.05,
      emissive: 0x30e0ff,
      emissiveIntensity: 0,
    });
    // Spiral shell: stacked shrinking tori
    this.body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), this.glowMat);
    this.body.scale.set(1, 0.9, 0.8);
    this.body.castShadow = true;
    this.root.add(this.body);
    for (let k = 0; k < 4; k++) {
      const r = 0.26 - k * 0.055;
      const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06 - k * 0.008, 8, 18), this.glowMat);
      t.position.set(0.02 * k, 0.1 + k * 0.08, 0.12 - k * 0.02);
      t.rotation.x = 0.4;
      this.root.add(t);
    }
    if (skin === 'duck-pirate') {
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfff4e0, roughness: 0.4 });
      for (let k = 0; k < 3; k++) {
        const s = new THREE.Mesh(new THREE.TorusGeometry(0.3 - k * 0.04, 0.018, 6, 18), stripeMat);
        s.position.y = -0.08 + k * 0.1;
        s.rotation.x = Math.PI / 2;
        this.root.add(s);
      }
    }
    this.fillRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.52, 24),
      new THREE.MeshBasicMaterial({ color: 0x38e0e8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    );
    this.fillRing.position.z = -0.15;
    this.fillRing.scale.setScalar(0.01);
    this.root.add(this.fillRing);
  }

  setFill(ratio: number, elapsed: number): void {
    this.fillRatio = THREE.MathUtils.clamp(ratio, 0, 1);
    this.fillRing.scale.setScalar(0.1 + this.fillRatio * 0.95);
    this.glowMat.emissiveIntensity = this.fillRatio * 1.4;
    this.root.rotation.z = Math.sin(elapsed * (2 + this.fillRatio * 5)) * (0.05 + this.fillRatio * 0.08);
  }
}
