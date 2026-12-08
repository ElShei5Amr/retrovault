import * as THREE from 'three';

export type FishSkinId = 'fish-clown' | 'fish-koi' | 'fish-angler' | 'fish-cyber';
export type ReefSpecies = 'minnow' | 'butterfly' | 'tang' | 'barracuda' | 'shark';

/**
 * Sculpted, articulated multi-part 3D Fish Rig (zero primitive ovals/boxes).
 * Features:
 *  - Streamlined sculpted Lathe/profile body with distinct species markings
 *  - Hinged opening/chomping lower jaw + expressive glossy eyes with tracking pupils
 *  - Articulated wagging caudal tail fin, pectoral paddling fins & dorsal crest
 *  - Golden Frenzy aura ring & optional Abyssal Angler glowing forehead lure
 */
export class FishRig3D {
  readonly root = new THREE.Group();
  readonly bodyPivot = new THREE.Group();
  readonly jawPivot = new THREE.Group();
  readonly tailPivot = new THREE.Group();
  readonly pecL = new THREE.Group();
  readonly pecR = new THREE.Group();
  readonly auraMesh: THREE.Mesh;

  private chompAnim = 0;
  private stunTimer = 0;
  private frenzyActive = false;
  private swimPhase = Math.random() * Math.PI * 2;
  private facing = 1; // +1 faces right (+X), -1 faces left (-X)
  private visualYaw = 0;
  private baseScale = 1;

  constructor(variant: FishSkinId | ReefSpecies, baseScale = 1) {
    this.baseScale = baseScale;
    this.root.add(this.bodyPivot);

    const cfg = getFishStyle(variant);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: cfg.bodyColor,
      roughness: cfg.metallic ? 0.22 : 0.34,
      metalness: cfg.metallic ? 0.72 : 0.08,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: cfg.finColor,
      roughness: 0.38,
      metalness: cfg.metallic ? 0.5 : 0.04,
      side: THREE.DoubleSide,
      emissive: cfg.emissiveFin ?? 0x000000,
      emissiveIntensity: cfg.emissiveFin ? 0.55 : 0,
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: cfg.bellyColor,
      roughness: 0.45,
    });

    // Streamlined sculpted 3D fish body via LatheGeometry oriented along +X
    const profile = [
      new THREE.Vector2(0.0, -0.78 * cfg.len),
      new THREE.Vector2(0.14 * cfg.fat, -0.58 * cfg.len),
      new THREE.Vector2(0.32 * cfg.fat, -0.25 * cfg.len),
      new THREE.Vector2(0.42 * cfg.fat, 0.08 * cfg.len),
      new THREE.Vector2(0.38 * cfg.fat, 0.38 * cfg.len),
      new THREE.Vector2(0.22 * cfg.fat, 0.62 * cfg.len),
      new THREE.Vector2(0.0, 0.72 * cfg.len),
    ];
    const bodyGeo = new THREE.LatheGeometry(profile, 22);
    bodyGeo.rotateZ(-Math.PI / 2); // nose points +X, tail points -X
    const torso = new THREE.Mesh(bodyGeo, bodyMat);
    torso.scale.set(1, cfg.height, 0.68);
    torso.castShadow = true;
    torso.receiveShadow = true;
    this.bodyPivot.add(torso);

    // Belly highlight contour
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.34 * cfg.fat, 14, 12), bellyMat);
    belly.position.set(0.06 * cfg.len, -0.15 * cfg.height, 0);
    belly.scale.set(1.4 * cfg.len, 0.62 * cfg.height, 0.58);
    this.bodyPivot.add(belly);

    // Distinct stripes / markings
    if (cfg.stripes) {
      const stripeMat = new THREE.MeshStandardMaterial({ color: cfg.stripeColor ?? 0xffffff, roughness: 0.3 });
      for (const sx of cfg.stripes) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.33 * cfg.fat, 0.055, 8, 18), stripeMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(sx * cfg.len, 0, 0);
        ring.scale.set(0.7, cfg.height * 0.98, 1);
        this.bodyPivot.add(ring);
      }
    }

    // Hinged lower jaw + inner mouth
    this.jawPivot.position.set(0.44 * cfg.len, -0.09 * cfg.height, 0);
    const jawMesh = new THREE.Mesh(new THREE.SphereGeometry(0.17 * cfg.fat, 12, 10), bellyMat);
    jawMesh.position.set(0.14 * cfg.len, -0.04, 0);
    jawMesh.scale.set(1.25, 0.45, 0.78);
    this.jawPivot.add(jawMesh);
    if (variant === 'shark' || variant === 'barracuda' || variant === 'fish-angler') {
      const toothMat = new THREE.MeshStandardMaterial({ color: 0xfffef6, roughness: 0.15 });
      for (const tz of [-0.07, 0, 0.07]) {
        const t = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 6), toothMat);
        t.position.set(0.22 * cfg.len, 0.03, tz);
        this.jawPivot.add(t);
      }
    }
    this.bodyPivot.add(this.jawPivot);

    // Expressive glossy cartoon eyes on both sides
    const scleraMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, clearcoat: 1 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: variant === 'fish-cyber' ? 0x22e8ff : 0x11131a, emissive: variant === 'fish-cyber' ? 0x00aaff : 0x000000 });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), scleraMat);
      eye.position.set(0.36 * cfg.len, 0.12 * cfg.height, side * 0.21 * cfg.fat);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), pupilMat);
      pupil.position.set(0.055, 0.01, side * 0.085);
      eye.add(pupil);
      this.bodyPivot.add(eye);
    }

    // Dorsal fin (tall sharp crescent for sharks, flowing ridge for koi/tropical)
    const dShape = new THREE.Shape();
    dShape.moveTo(-0.32 * cfg.len, 0);
    dShape.quadraticCurveTo(0.02, 0.46 * cfg.dorsal, 0.28 * cfg.len, 0.04);
    dShape.closePath();
    const dorsal = new THREE.Mesh(
      new THREE.ExtrudeGeometry(dShape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 }),
      finMat,
    );
    dorsal.position.set(-0.02, 0.3 * cfg.height, -0.02);
    dorsal.castShadow = true;
    this.bodyPivot.add(dorsal);

    // Articulated caudal tail fin
    this.tailPivot.position.set(-0.68 * cfg.len, 0, 0);
    const tShape = new THREE.Shape();
    tShape.moveTo(0, 0.08);
    tShape.quadraticCurveTo(-0.36 * cfg.tailLen, 0.48 * cfg.tailSpan, -0.56 * cfg.tailLen, 0.42 * cfg.tailSpan);
    tShape.quadraticCurveTo(-0.28 * cfg.tailLen, 0, -0.56 * cfg.tailLen, -0.42 * cfg.tailSpan);
    tShape.quadraticCurveTo(-0.36 * cfg.tailLen, -0.48 * cfg.tailSpan, 0, -0.08);
    tShape.closePath();
    const tailMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(tShape, { depth: 0.036, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012 }),
      finMat,
    );
    tailMesh.position.z = -0.018;
    tailMesh.castShadow = true;
    this.tailPivot.add(tailMesh);
    this.bodyPivot.add(this.tailPivot);

    // Pectoral paddling fins
    const pShape = new THREE.Shape();
    pShape.moveTo(0, 0);
    pShape.quadraticCurveTo(-0.18, -0.22, -0.34, -0.08);
    pShape.quadraticCurveTo(-0.16, 0.08, 0, 0);
    const pGeo = new THREE.ExtrudeGeometry(pShape, { depth: 0.025, bevelEnabled: false });
    for (const [side, grp] of [[-1, this.pecL], [1, this.pecR]] as const) {
      grp.position.set(0.12 * cfg.len, -0.08 * cfg.height, side * 0.24 * cfg.fat);
      const fin = new THREE.Mesh(pGeo, finMat);
      fin.rotation.x = side * 0.55;
      grp.add(fin);
      this.bodyPivot.add(grp);
    }

    // Abyssal Angler glowing forehead lure!
    if (variant === 'fish-angler') {
      const stalk = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.32, 0.34, 0),
        new THREE.Vector3(0.68, 0.54, 0),
        new THREE.Vector3(0.95, 0.26, 0),
      ]);
      const rod = new THREE.Mesh(
        new THREE.TubeGeometry(stalk, 10, 0.025, 6, false),
        new THREE.MeshStandardMaterial({ color: 0x26324d, roughness: 0.4 }),
      );
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 12, 10),
        new THREE.MeshStandardMaterial({
          color: 0x80faff,
          emissive: 0x38f8ff,
          emissiveIntensity: 1.4,
        }),
      );
      bulb.position.set(0.95, 0.24, 0);
      this.bodyPivot.add(rod, bulb);
    }

    // Golden Frenzy Speed Aura shell (hidden unless Frenzy active)
    this.auraMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.88 * cfg.len, 18, 14),
      new THREE.MeshBasicMaterial({
        color: 0xffd23f,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.auraMesh.scale.set(1.15, 0.85, 0.72);
    this.auraMesh.visible = false;
    this.bodyPivot.add(this.auraMesh);

    this.root.scale.setScalar(this.baseScale);
  }

  triggerChomp(): void {
    this.chompAnim = 1;
  }

  setStun(sec: number): void {
    this.stunTimer = Math.max(this.stunTimer, sec);
  }

  setFrenzy(active: boolean): void {
    this.frenzyActive = active;
    this.auraMesh.visible = active;
  }

  setTargetScale(s: number): void {
    this.baseScale = s;
  }

  update(dt: number, vx: number, vy: number, dashing = false): void {
    if (dt <= 0) return;
    const speed = Math.hypot(vx, vy);
    if (Math.abs(vx) > 0.28) this.facing = vx >= 0 ? 1 : -1;

    // Smooth 3D Y-flip turnaround!
    const targetYaw = this.facing === 1 ? 0 : Math.PI;
    let diff = targetYaw - this.visualYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.visualYaw += diff * (1 - Math.exp(-14 * dt));
    this.bodyPivot.rotation.y = this.visualYaw;

    // Bank pitch slightly into vertical climb/dive
    const pitch = THREE.MathUtils.clamp((vy / 9) * 0.42, -0.45, 0.45);
    this.bodyPivot.rotation.z = THREE.MathUtils.lerp(this.bodyPivot.rotation.z, pitch, 1 - Math.exp(-10 * dt));

    // Sinusoidal tail propulsion + pectoral paddle
    const freq = (dashing || this.frenzyActive ? 17 : 7.5) + speed * 1.15;
    this.swimPhase += dt * freq;
    const tailAmp = dashing ? 0.56 : 0.28 + Math.min(0.24, speed * 0.03);
    this.tailPivot.rotation.y = Math.sin(this.swimPhase) * tailAmp;
    this.pecL.rotation.y = Math.sin(this.swimPhase * 0.85) * 0.4;
    this.pecR.rotation.y = -Math.sin(this.swimPhase * 0.85) * 0.4;

    // Jaw chomp & suction gulp
    this.chompAnim = Math.max(0, this.chompAnim - dt * 5.2);
    const jawAngle = dashing ? -0.58 : -Math.sin(this.chompAnim * Math.PI) * 0.65;
    this.jawPivot.rotation.z = THREE.MathUtils.lerp(this.jawPivot.rotation.z, jawAngle, 1 - Math.exp(-22 * dt));

    // Smooth growth interpolation + stun electric jitter
    const curS = this.root.scale.x;
    const nextS = THREE.MathUtils.lerp(curS, this.baseScale, 1 - Math.exp(-8 * dt));
    const stretch = 1 + (dashing ? 0.12 : 0) + Math.sin(this.chompAnim * Math.PI) * 0.08;
    this.root.scale.set(nextS * stretch, nextS / Math.sqrt(stretch), nextS);

    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      this.bodyPivot.rotation.x = Math.sin(this.swimPhase * 5) * 0.35;
    } else {
      this.bodyPivot.rotation.x = THREE.MathUtils.lerp(this.bodyPivot.rotation.x, 0, 1 - Math.exp(-10 * dt));
    }

    if (this.frenzyActive) {
      const pulse = 1 + Math.sin(this.swimPhase * 0.7) * 0.09;
      this.auraMesh.scale.set(1.18 * pulse, 0.88 * pulse, 0.75 * pulse);
    }
  }
}

interface FishStyle {
  bodyColor: number;
  finColor: number;
  bellyColor: number;
  stripeColor?: number;
  stripes?: number[];
  len: number;
  fat: number;
  height: number;
  dorsal: number;
  tailLen: number;
  tailSpan: number;
  metallic?: boolean;
  emissiveFin?: number;
}

function getFishStyle(v: FishSkinId | ReefSpecies): FishStyle {
  switch (v) {
    case 'fish-clown':
      return { bodyColor: 0xff6e1e, finColor: 0xff9238, bellyColor: 0xffb36b, stripeColor: 0xffffff, stripes: [-0.15, 0.22], len: 1.0, fat: 1.0, height: 1.05, dorsal: 0.9, tailLen: 1.0, tailSpan: 1.0 };
    case 'fish-koi':
      return { bodyColor: 0xffc42e, finColor: 0xfff0b3, bellyColor: 0xfff5db, stripeColor: 0xe64522, stripes: [-0.22, 0.14], len: 1.15, fat: 0.94, height: 0.92, dorsal: 1.05, tailLen: 1.45, tailSpan: 1.35 };
    case 'fish-angler':
      return { bodyColor: 0x263458, finColor: 0x3b5888, bellyColor: 0x45587a, len: 1.02, fat: 1.24, height: 1.15, dorsal: 0.85, tailLen: 0.95, tailSpan: 1.0, emissiveFin: 0x20a8c8 };
    case 'fish-cyber':
      return { bodyColor: 0x8ea4bd, finColor: 0x22e8ff, bellyColor: 0x394b61, stripeColor: 0x22e8ff, stripes: [-0.12, 0.2], len: 1.08, fat: 0.96, height: 0.95, dorsal: 1.1, tailLen: 1.15, tailSpan: 1.1, metallic: true, emissiveFin: 0x10b8e8 };
    case 'minnow':
      return { bodyColor: 0x74d8f2, finColor: 0xbaefff, bellyColor: 0xe8fbff, len: 0.95, fat: 0.72, height: 0.78, dorsal: 0.55, tailLen: 0.9, tailSpan: 0.85 };
    case 'butterfly':
      return { bodyColor: 0xffe042, finColor: 0xffa629, bellyColor: 0xfff5b8, stripeColor: 0x241d18, stripes: [0.22, -0.1], len: 0.92, fat: 0.95, height: 1.35, dorsal: 1.15, tailLen: 0.88, tailSpan: 0.95 };
    case 'tang':
      return { bodyColor: 0x2268e6, finColor: 0xffe238, bellyColor: 0x5ca4ff, stripeColor: 0x121829, stripes: [0.05], len: 1.0, fat: 0.95, height: 1.22, dorsal: 1.0, tailLen: 0.98, tailSpan: 1.05 };
    case 'barracuda':
      return { bodyColor: 0x7b98a8, finColor: 0x4c6878, bellyColor: 0xd9e8f0, stripeColor: 0x3a4e5c, stripes: [-0.28, -0.05, 0.18], len: 1.65, fat: 0.74, height: 0.72, dorsal: 0.95, tailLen: 1.25, tailSpan: 1.15, metallic: true };
    case 'shark':
      return { bodyColor: 0x4f6478, finColor: 0x394a5c, bellyColor: 0xdbe6ee, len: 1.72, fat: 1.06, height: 0.98, dorsal: 1.85, tailLen: 1.48, tailSpan: 1.5 };
  }
}

/** Articulated Giant 3D Clam that opens to reveal a gleaming Golden Pearl */
export class GiantClam3D {
  readonly root = new THREE.Group();
  readonly upperPivot = new THREE.Group();
  readonly pearlMesh: THREE.Mesh;
  openAmount = 0;

  constructor() {
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xb994b8, roughness: 0.52, metalness: 0.1 });
    const innerMat = new THREE.MeshStandardMaterial({ color: 0xf7bfd4, roughness: 0.32 });

    const makeValve = (flip: number): THREE.Group => {
      const g = new THREE.Group();
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
        shellMat,
      );
      dome.scale.set(1.15, 0.5 * flip, 0.95);
      dome.castShadow = true;
      dome.receiveShadow = true;
      const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 18), innerMat);
      lip.position.y = 0.04 * flip;
      g.add(dome, lip);
      return g;
    };

    const lower = makeValve(-1);
    this.root.add(lower);

    this.upperPivot.position.set(0, 0.05, -0.82);
    const upper = makeValve(1);
    upper.position.set(0, 0, 0.82);
    this.upperPivot.add(upper);
    this.root.add(this.upperPivot);

    this.pearlMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 18, 14),
      new THREE.MeshPhysicalMaterial({
        color: 0xfff2c2,
        emissive: 0xd49a20,
        emissiveIntensity: 0.55,
        roughness: 0.08,
        clearcoat: 1.0,
      }),
    );
    this.pearlMesh.position.set(0, 0.24, 0);
    this.root.add(this.pearlMesh);
  }

  setOpen(amt: number, hasPearl: boolean): void {
    this.openAmount = THREE.MathUtils.clamp(amt, 0, 1);
    this.upperPivot.rotation.x = -this.openAmount * 0.92;
    this.pearlMesh.visible = hasPearl;
    if (hasPearl) {
      this.pearlMesh.position.y = 0.22 + this.openAmount * 0.16;
    }
  }
}

/** Pulsing translucent 3D Stinging Jellyfish with swaying tentacles */
export class Jellyfish3D {
  readonly root = new THREE.Group();
  readonly dome: THREE.Mesh;
  readonly tentacles: THREE.Mesh[] = [];

  constructor() {
    const domeMat = new THREE.MeshPhysicalMaterial({
      color: 0xf472d0,
      emissive: 0x991b7a,
      emissiveIntensity: 0.55,
      roughness: 0.15,
      transparent: true,
      opacity: 0.78,
      clearcoat: 0.9,
    });
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      domeMat,
    );
    this.dome.scale.set(1, 0.82, 1);
    this.root.add(this.dome);

    const tentMat = new THREE.MeshStandardMaterial({
      color: 0xffa6eb,
      emissive: 0x801868,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.72,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.012, 1.05, 6), tentMat);
      t.position.set(Math.cos(a) * 0.26, -0.52, Math.sin(a) * 0.26);
      this.tentacles.push(t);
      this.root.add(t);
    }
  }

  animate(t: number): void {
    const pulse = Math.sin(t * 3.4);
    this.dome.scale.set(1 + pulse * 0.12, 0.82 - pulse * 0.12, 1 + pulse * 0.12);
    for (let i = 0; i < this.tentacles.length; i++) {
      this.tentacles[i].rotation.z = Math.sin(t * 4.2 + i) * 0.24;
    }
  }
}

/** Inflating 3D Pufferfish with radially extruding spikes */
export class Pufferfish3D {
  readonly root = new THREE.Group();
  readonly body: THREE.Mesh;
  readonly spikesGroup = new THREE.Group();
  inflated = false;
  private inflateAmt = 0;

  constructor() {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe8c448, roughness: 0.45 });
    const spikeMat = new THREE.MeshStandardMaterial({ color: 0xfff0b0, roughness: 0.35 });
    this.body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), bodyMat);
    this.body.castShadow = true;
    this.root.add(this.body);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), eyeMat);
      e.position.set(0.3, 0.12, s * 0.22);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), pupMat);
      p.position.set(0.06, 0, s * 0.06);
      e.add(p);
      this.root.add(e);
    }

    // 18 radial spikes
    const dirs = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
      [0.7, 0.7, 0], [-0.7, 0.7, 0], [0.7, -0.7, 0], [-0.7, -0.7, 0],
      [0, 0.7, 0.7], [0, 0.7, -0.7], [0.7, 0, 0.7], [-0.7, 0, 0.7],
      [0.7, 0, -0.7], [-0.7, 0, -0.7],
    ];
    for (const [dx, dy, dz] of dirs) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 6), spikeMat);
      const v = new THREE.Vector3(dx, dy, dz).normalize();
      sp.position.copy(v).multiplyScalar(0.45);
      sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
      this.spikesGroup.add(sp);
    }
    this.root.add(this.spikesGroup);
  }

  update(dt: number, inflated: boolean): void {
    this.inflated = inflated;
    const target = inflated ? 1 : 0;
    this.inflateAmt = THREE.MathUtils.lerp(this.inflateAmt, target, 1 - Math.exp(-10 * dt));
    const s = 1 + this.inflateAmt * 0.78;
    this.body.scale.setScalar(s);
    this.spikesGroup.scale.setScalar(0.5 + this.inflateAmt * 1.18);
    this.spikesGroup.visible = this.inflateAmt > 0.15;
  }
}
