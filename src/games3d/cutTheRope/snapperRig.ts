import * as THREE from 'three';
import { SquashSpring3D } from '../../engine3d/feel';

export type OmNomAnimState = 'idle' | 'anticipate' | 'chew' | 'cheer' | 'sad' | 'startled';
export type OmNomHatId = 'om-none' | 'om-party' | 'om-chef' | 'om-wizard';

/**
 * "Nib" — a baby snap-trap plant in a terracotta pot (original character).
 *  - Potted stem with two leaf "hands" that flutter when excited
 *  - Clam-like hinged trap head: lower jaw fixed, upper jaw (jawPivot) swings open toward falling candy
 *  - Bristle teeth on both rims, red inner pad, two stalk eyes riding the upper jaw
 *  - Curly tendril (antennaPivot) and a hat socket on the crown of the upper jaw
 */
export class SnapperRig3D {
  readonly root = new THREE.Group();
  readonly bodyGroup = new THREE.Group();
  readonly headSocket = new THREE.Group();
  readonly antennaPivot = new THREE.Group();
  readonly jawPivot = new THREE.Group();
  readonly mouthInner = new THREE.Group();
  readonly eyeL = new THREE.Group();
  readonly eyeR = new THREE.Group();
  readonly eyelidL = new THREE.Mesh();
  readonly eyelidR = new THREE.Mesh();
  readonly feet: THREE.Group[] = [];
  readonly squash = new SquashSpring3D();

  private state: OmNomAnimState = 'idle';
  private stateTime = 0;
  private blinkTimer = 2.4;
  private blinkAmount = 0;
  private mouthOpen = 0;
  private hatMesh: THREE.Group | null = null;
  private currentHat: OmNomHatId = 'om-none';
  private readonly tmpTarget = new THREE.Vector3();

  constructor() {
    this.root.add(this.bodyGroup);

    const potMat = new THREE.MeshStandardMaterial({ color: 0xc8643a, roughness: 0.78 });
    const potDark = new THREE.MeshStandardMaterial({ color: 0x9a4626, roughness: 0.8 });
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 1 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x3f8f2c, roughness: 0.55 });
    const trapMat = new THREE.MeshStandardMaterial({ color: 0x6cc23c, roughness: 0.42 });
    const innerMat = new THREE.MeshStandardMaterial({ color: 0xd8304a, roughness: 0.5, side: THREE.DoubleSide });
    const spotMat = new THREE.MeshStandardMaterial({ color: 0xb02a40, roughness: 0.5 });
    const toothMat = new THREE.MeshStandardMaterial({ color: 0xfff4d8, roughness: 0.3 });

    // Terracotta pot (sits where the old pedestal was)
    const potProfile = [
      new THREE.Vector2(0.0, -0.84),
      new THREE.Vector2(0.4, -0.84),
      new THREE.Vector2(0.5, -0.42),
      new THREE.Vector2(0.5, -0.4),
    ];
    const pot = new THREE.Mesh(new THREE.LatheGeometry(potProfile, 28), potMat);
    pot.castShadow = true;
    pot.receiveShadow = true;
    this.root.add(pot);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.56, 0.18, 28), potDark);
    rim.position.y = -0.34;
    rim.castShadow = true;
    this.root.add(rim);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.54, 24), soilMat);
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = -0.245;
    this.root.add(soil);

    // Stem
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.26, 0),
      new THREE.Vector3(0.06, -0.08, 0.02),
      new THREE.Vector3(-0.02, 0.06, 0.04),
    ]);
    this.bodyGroup.add(new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 10, 0.085, 8, false), stemMat));

    // Two leaf hands (animated as feet by update())
    for (const side of [-1, 1]) {
      const fg = new THREE.Group();
      fg.position.set(side * 0.16, -0.28, 0.06);
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), trapMat);
      leaf.scale.set(1.5, 0.28, 0.7);
      leaf.position.x = side * 0.22;
      leaf.rotation.z = side * 0.35;
      leaf.castShadow = true;
      fg.add(leaf);
      this.feet.push(fg);
      this.bodyGroup.add(fg);
    }

    // Trap head, tilted toward the camera so we can see into the mouth
    const head = new THREE.Group();
    head.position.set(0, 0.16, 0);
    head.rotation.x = 0.32;
    this.bodyGroup.add(head);

    const RX = 0.62;
    const RZ = 0.5;
    const buildHalf = (upper: boolean): THREE.Group => {
      const g = new THREE.Group();
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, upper ? 0 : Math.PI / 2, Math.PI / 2),
        trapMat,
      );
      shell.scale.set(RX, upper ? 0.36 : 0.32, RZ);
      shell.castShadow = true;
      g.add(shell);
      const pad = new THREE.Mesh(new THREE.CircleGeometry(1, 28), innerMat);
      pad.rotation.x = upper ? Math.PI / 2 : -Math.PI / 2;
      pad.scale.set(RX * 0.96, RZ * 0.96, 1);
      pad.position.y = upper ? -0.005 : 0.005;
      g.add(pad);
      // Bristle teeth around the rim
      const n = 14;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const t = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 6), toothMat);
        t.position.set(Math.cos(a) * RX * 0.98, upper ? -0.07 : 0.07, Math.sin(a) * RZ * 0.98);
        if (upper) t.rotation.x = Math.PI;
        g.add(t);
      }
      if (upper) {
        for (const [sx, sz] of [[-0.25, 0.18], [0.22, 0.24], [0.02, 0.34], [0.3, -0.05]]) {
          const spot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), spotMat);
          spot.position.set(sx, 0.3, sz);
          spot.scale.set(1, 0.35, 1);
          g.add(spot);
        }
      }
      return g;
    };

    // Lower jaw (with the red pad acting as the mouth interior)
    const lower = buildHalf(false);
    this.mouthInner.add(lower);
    head.add(this.mouthInner);

    // Upper jaw hinged at the back edge
    this.jawPivot.position.set(0, 0, -RZ);
    const upper = buildHalf(true);
    upper.position.z = RZ;
    this.jawPivot.add(upper);
    head.add(this.jawPivot);

    // Curly tendril
    this.antennaPivot.position.set(-0.08, -0.12, 0.02);
    const curl = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(-0.22, 0.06, 0),
      new THREE.Vector3(-0.3, 0.22, 0),
      new THREE.Vector3(-0.2, 0.3, 0.02),
      new THREE.Vector3(-0.14, 0.22, 0.03),
    ]);
    this.antennaPivot.add(new THREE.Mesh(new THREE.TubeGeometry(curl, 16, 0.028, 6, false), stemMat));
    this.bodyGroup.add(this.antennaPivot);

    // Hat rides on the crown of the upper jaw
    this.headSocket.position.set(0, 0.3, RZ * 0.8);
    this.jawPivot.add(this.headSocket);

    // Stalk eyes on the upper jaw
    const scleraMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.08, clearcoat: 1.0 });
    const irisMat = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.12 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const lidMat = new THREE.MeshStandardMaterial({ color: 0x5aa832, roughness: 0.45 });
    const buildEye = (side: -1 | 1, eyeGroup: THREE.Group, lidRef: THREE.Mesh): void => {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.2, 8), trapMat);
      stalk.position.set(side * 0.24, 0.38, RZ + 0.12);
      this.jawPivot.add(stalk);
      const socket = new THREE.Group();
      socket.position.set(side * 0.24, 0.52, RZ + 0.16);
      this.jawPivot.add(socket);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), scleraMat);
      ball.castShadow = true;
      eyeGroup.add(ball);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 12), irisMat);
      pupil.position.set(0, 0, 0.13);
      pupil.scale.set(1, 1.2, 0.55);
      eyeGroup.add(pupil);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), glintMat);
      glint.position.set(0.03, 0.04, 0.165);
      eyeGroup.add(glint);
      socket.add(eyeGroup);
      lidRef.geometry = new THREE.SphereGeometry(0.172, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54);
      lidRef.material = lidMat;
      lidRef.rotation.x = -Math.PI * 0.48;
      socket.add(lidRef);
    };
    buildEye(-1, this.eyeL, this.eyelidL);
    buildEye(1, this.eyeR, this.eyelidR);
  }


  setHat(hatId: OmNomHatId): void {
    if (this.currentHat === hatId) return;
    this.currentHat = hatId;
    if (this.hatMesh) {
      this.headSocket.remove(this.hatMesh);
      this.hatMesh.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      this.hatMesh = null;
    }

    this.antennaPivot.visible = hatId === 'om-none';
    if (hatId === 'om-none') return;

    const g = new THREE.Group();
    if (hatId === 'om-party') {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.36, 0.78, 18),
        new THREE.MeshStandardMaterial({ color: 0xff4d79, roughness: 0.45 }),
      );
      cone.position.y = 0.36;
      cone.castShadow = true;
      g.add(cone);

      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.06, 10, 20),
        new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.4 }),
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.02;
      g.add(trim);

      const pom = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.65 }),
      );
      pom.position.y = 0.78;
      g.add(pom);
      g.rotation.z = -0.14;
    } else if (hatId === 'om-chef') {
      const white = new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.55 });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.24, 18), white);
      band.position.y = 0.12;
      band.castShadow = true;
      g.add(band);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), white);
        puff.position.set(Math.cos(a) * 0.22, 0.42, Math.sin(a) * 0.22);
        puff.castShadow = true;
        g.add(puff);
      }
      const topPuff = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), white);
      topPuff.position.y = 0.52;
      g.add(topPuff);
    } else if (hatId === 'om-wizard') {
      const cloth = new THREE.MeshStandardMaterial({ color: 0x1d2b6c, roughness: 0.52 });
      const gold = new THREE.MeshStandardMaterial({
        color: 0xffcf40,
        roughness: 0.25,
        metalness: 0.75,
        emissive: 0x553800,
        emissiveIntensity: 0.4,
      });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.74, 0.07, 24), cloth);
      brim.position.y = 0.04;
      brim.castShadow = true;
      g.add(brim);

      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.98, 20), cloth);
      crown.position.set(-0.04, 0.52, 0);
      crown.rotation.z = 0.16;
      crown.castShadow = true;
      g.add(crown);

      const band = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.055, 8, 20), gold);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.12;
      g.add(band);

      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), gold);
      star.position.set(0.06, 0.46, 0.26);
      g.add(star);
    }
    this.hatMesh = g;
    this.headSocket.add(g);
  }

  setState(next: OmNomAnimState): void {
    if (this.state === next) return;
    this.state = next;
    this.stateTime = 0;
    if (next === 'chew') this.squash.impulse(-2.8);
    else if (next === 'cheer') this.squash.impulse(3.6);
    else if (next === 'sad') this.squash.impulse(-1.8);
  }

  getState(): OmNomAnimState {
    return this.state;
  }

  update(dt: number, candyWorldPos: THREE.Vector3 | null, elapsed: number): void {
    if (dt <= 0) return;
    this.stateTime += dt;
    this.squash.update(dt);

    // Distance to candy drives automatic anticipation mouth-opening
    let candyDist = 99;
    if (candyWorldPos) {
      candyDist = candyWorldPos.distanceTo(this.root.position);
      if (this.state === 'idle' && candyDist < 2.85) {
        this.state = 'anticipate';
      } else if (this.state === 'anticipate' && candyDist > 3.15) {
        this.state = 'idle';
      }
    }

    // Periodic blinking
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0 && this.state !== 'anticipate' && this.state !== 'startled') {
      this.blinkAmount = 1;
      this.blinkTimer = 2.6 + Math.random() * 2.4;
    }
    this.blinkAmount = Math.max(0, this.blinkAmount - dt * 7.5);

    // Target mouth opening & body posture per state
    let targetMouth = 0.08;
    let bodyY = Math.sin(elapsed * 2.8) * 0.03;
    let bodyRotZ = Math.sin(elapsed * 1.4) * 0.035;
    let lidExtra = 0;

    if (this.state === 'anticipate') {
      const prox = THREE.MathUtils.clamp(1 - (candyDist - 0.8) / 2.2, 0, 1);
      targetMouth = 0.35 + prox * 0.95;
      bodyY = Math.abs(Math.sin(elapsed * 14)) * 0.06 * prox;
      bodyRotZ = Math.sin(elapsed * 11) * 0.06 * prox;
      this.feet[0].rotation.z = Math.max(0, Math.sin(elapsed * 18)) * 0.5;
      this.feet[1].rotation.z = -Math.max(0, Math.sin(elapsed * 18 + Math.PI)) * 0.5;
    } else if (this.state === 'chew') {
      const chomp = Math.abs(Math.sin(this.stateTime * 15));
      targetMouth = 0.15 + chomp * 0.72;
      bodyY = chomp * 0.05;
      lidExtra = 0.55; // happy squinting eyes
      if (this.stateTime > 1.05) this.setState('cheer');
    } else if (this.state === 'cheer') {
      const hop = Math.abs(Math.sin(this.stateTime * 8.5));
      targetMouth = 0.85;
      bodyY = hop * 0.36;
      bodyRotZ = Math.sin(this.stateTime * 9) * 0.14;
    } else if (this.state === 'sad') {
      targetMouth = 0.04;
      bodyY = -0.05;
      bodyRotZ = Math.sin(this.stateTime * 18) * 0.03 * Math.exp(-this.stateTime * 2);
      lidExtra = 0.42;
    } else if (this.state === 'startled') {
      targetMouth = 0.68;
      bodyY = Math.sin(this.stateTime * 28) * 0.04;
    } else {
      this.feet[0].rotation.z = Math.sin(elapsed * 2) * 0.08;
      this.feet[1].rotation.z = -Math.sin(elapsed * 2) * 0.08;
    }

    this.mouthOpen = THREE.MathUtils.lerp(this.mouthOpen, targetMouth, 1 - Math.exp(-16 * dt));
    this.jawPivot.rotation.x = -this.mouthOpen * 1.0;

    this.bodyGroup.position.y = bodyY;
    this.bodyGroup.rotation.z = bodyRotZ;
    this.squash.applyTo(this.bodyGroup);

    // Springy antenna & hat sway
    const antSway = this.state === 'sad' ? 0.55 : Math.sin(elapsed * 4.5) * 0.14 + bodyRotZ * 1.4;
    this.antennaPivot.rotation.z = THREE.MathUtils.lerp(this.antennaPivot.rotation.z, antSway, 1 - Math.exp(-10 * dt));
    this.headSocket.rotation.z = THREE.MathUtils.lerp(this.headSocket.rotation.z, bodyRotZ * 0.65, 1 - Math.exp(-10 * dt));

    // Eyelids
    const lidAngle = -Math.PI * 0.48 + (Math.max(this.blinkAmount, lidExtra)) * Math.PI * 0.48;
    this.eyelidL.rotation.x = lidAngle;
    this.eyelidR.rotation.x = lidAngle;

    // Live candy eye tracking!
    if (candyWorldPos && this.state !== 'sad') {
      this.tmpTarget.copy(candyWorldPos);
      this.tmpTarget.z = Math.max(this.tmpTarget.z, 2.5);
      for (const eye of [this.eyeL, this.eyeR]) {
        const dx = THREE.MathUtils.clamp((this.tmpTarget.x - this.root.position.x) * 0.12, -0.45, 0.45);
        const dy = THREE.MathUtils.clamp((this.tmpTarget.y - (this.root.position.y + 0.3)) * 0.1, -0.35, 0.48);
        eye.rotation.y = THREE.MathUtils.lerp(eye.rotation.y, dx, 1 - Math.exp(-14 * dt));
        eye.rotation.x = THREE.MathUtils.lerp(eye.rotation.x, -dy, 1 - Math.exp(-14 * dt));
      }
    } else {
      for (const eye of [this.eyeL, this.eyeR]) {
        eye.rotation.y = THREE.MathUtils.lerp(eye.rotation.y, 0, 1 - Math.exp(-8 * dt));
        eye.rotation.x = THREE.MathUtils.lerp(eye.rotation.x, this.state === 'sad' ? 0.35 : 0, 1 - Math.exp(-8 * dt));
      }
    }
  }
}
