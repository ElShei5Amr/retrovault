import * as THREE from 'three';
import { SquashSpring3D } from '../../engine3d/feel';

export type PantsSkinId = 'pants-orange' | 'pants-flame' | 'pants-galaxy' | 'pants-camo' | 'pants-neon';
export type FancyHatId = 'hat-none' | 'hat-beanie' | 'hat-pirate' | 'hat-crown';
export type PencilSkinId = 'pencil-hb' | 'pencil-brush' | 'pencil-fountain';
export type HeroAnimState = 'idle' | 'run' | 'slide' | 'jump' | 'wall' | 'hit' | 'victory';

function makePantsTexture(skin: PantsSkinId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  if (skin === 'pants-flame') {
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#ff3b14');
    gr.addColorStop(0.55, '#ff8a14');
    gr.addColorStop(1, '#ffe44d');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#fff5b0';
    for (let x = 0; x < 128; x += 24) {
      g.beginPath();
      g.moveTo(x, 128);
      g.quadraticCurveTo(x + 12, 64, x + 24, 128);
      g.fill();
    }
  } else if (skin === 'pants-galaxy') {
    const gr = g.createLinearGradient(0, 0, 128, 128);
    gr.addColorStop(0, '#16113a');
    gr.addColorStop(0.5, '#5b21b6');
    gr.addColorStop(1, '#0ea5e9');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 40; i++) {
      g.fillRect((i * 37) % 126, (i * 53) % 126, 2.5, 2.5);
    }
  } else if (skin === 'pants-camo') {
    g.fillStyle = '#5c7844';
    g.fillRect(0, 0, 128, 128);
    const cols = ['#394f2b', '#879c64', '#2c2920'];
    for (let i = 0; i < 18; i++) {
      g.fillStyle = cols[i % cols.length];
      g.beginPath();
      g.ellipse((i * 43) % 128, (i * 29) % 128, 18, 11, i, 0, Math.PI * 2);
      g.fill();
    }
  } else if (skin === 'pants-neon') {
    const gr = g.createLinearGradient(0, 0, 128, 128);
    gr.addColorStop(0, '#00f5ff');
    gr.addColorStop(0.5, '#ff2ef5');
    gr.addColorStop(1, '#d4ff00');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  } else {
    // Default: teal track pants with twin white side stripes
    g.fillStyle = '#17a8a0';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#f4fffb';
    for (const x of [20, 30, 84, 94]) g.fillRect(x, 0, 5, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Swoosh's hooded rooftop runner: ink-stick limbs, yellow hoodie, flapping track pants,
 * wearable hats and a back-slung gadget.
 */
export class FancyHeroRig3D {
  readonly root = new THREE.Group();
  readonly bodyPivot = new THREE.Group();
  readonly torso = new THREE.Group();
  readonly headGroup = new THREE.Group();
  readonly hairTufts: THREE.Mesh[] = [];
  readonly armL = new THREE.Group();
  readonly armR = new THREE.Group();
  readonly legL = new THREE.Group();
  readonly legR = new THREE.Group();
  readonly pantSkirtL: THREE.Group[] = [];
  readonly pantSkirtR: THREE.Group[] = [];
  readonly hatSocket = new THREE.Group();
  readonly backSocket = new THREE.Group();
  readonly squash = new SquashSpring3D();

  private readonly pantMat: THREE.MeshStandardMaterial;
  private hatMesh: THREE.Group | null = null;
  private pencilMesh: THREE.Group | null = null;
  private runPhase = 0;
  private facing = 1;
  private clothLagX = 0;
  private clothLagY = 0;
  private flipAngle = 0;

  constructor() {
    this.root.add(this.bodyPivot);
    this.bodyPivot.add(this.torso);

    const inkMat = new THREE.MeshStandardMaterial({
      color: 0x14141a,
      roughness: 0.72,
      metalness: 0.05,
    });
    const outlineMat = new THREE.MeshBasicMaterial({ color: 0x101014, side: THREE.BackSide });
    this.pantMat = new THREE.MeshStandardMaterial({
      map: makePantsTexture('pants-orange'),
      roughness: 0.55,
      metalness: 0.05,
    });

    // Tapered ink-brush torso
    const spine = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.54, 6, 12), inkMat);
    spine.position.y = 0.62;
    spine.castShadow = true;
    this.torso.add(spine);
    // Hoodie body
    const hoodie = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.17, 0.32, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xffc83a, roughness: 0.7 }),
    );
    hoodie.position.y = 0.66;
    hoodie.castShadow = true;
    this.torso.add(hoodie);

    // Expressive sketched head + 5 springy spiky hair tufts!
    this.headGroup.position.set(0.02, 1.06, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), inkMat);
    head.scale.set(1.06, 0.96, 0.92);
    head.castShadow = true;
    this.headGroup.add(head);

    // Hood (shown when no hat is worn): back half-shell + a floppy tip
    const hoodMat = new THREE.MeshStandardMaterial({ color: 0xffc83a, roughness: 0.7, side: THREE.DoubleSide });
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 12, -Math.PI / 2, Math.PI), hoodMat);
    hood.position.set(-0.03, 0.02, 0);
    hood.castShadow = true;
    this.hairTufts.push(hood);
    this.headGroup.add(hood);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 8), hoodMat);
    tip.position.set(-0.3, 0.12, 0);
    tip.rotation.z = Math.PI / 2 + 0.5;
    this.hairTufts.push(tip);
    this.headGroup.add(tip);

    this.hatSocket.position.set(0, 0.24, 0);
    this.headGroup.add(this.hatSocket);
    this.torso.add(this.headGroup);

    // Back socket for pencil/brush weapon
    this.backSocket.position.set(-0.16, 0.72, -0.14);
    this.backSocket.rotation.z = -0.45;
    this.torso.add(this.backSocket);

    // Articulated arms
    for (const [grp, zOff] of [[this.armL, -0.14], [this.armR, 0.14]] as const) {
      grp.position.set(0, 0.82, zOff);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.38, 5, 8), inkMat);
      upper.position.y = -0.22;
      upper.castShadow = true;
      grp.add(upper);
      this.torso.add(grp);
    }

    // Articulated legs + multi-ring billowing cloth pants skirts!
    const buildLeg = (grp: THREE.Group, zOff: number, ringsOut: THREE.Group[]): void => {
      grp.position.set(0, 0.44, zOff);
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.36, 5, 8), inkMat);
      shin.position.y = -0.26;
      shin.castShadow = true;
      grp.add(shin);

      // 3-segment physics-billowing baggy pant leg!
      let parent: THREE.Object3D = grp;
      for (let r = 0; r < 3; r++) {
        const seg = new THREE.Group();
        seg.position.set(0, r === 0 ? -0.02 : -0.14, 0);
        const topR = 0.1 + r * 0.018;
        const botR = 0.12 + r * 0.022;
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(topR, botR, 0.16, 12), this.pantMat);
        cyl.position.y = -0.07;
        cyl.castShadow = true;
        // Bold hand-drawn ink silhouette shell
        const hull = new THREE.Mesh(new THREE.CylinderGeometry(topR * 1.12, botR * 1.12, 0.17, 12), outlineMat);
        hull.position.y = -0.07;
        seg.add(cyl, hull);
        parent.add(seg);
        ringsOut.push(seg);
        parent = seg;
      }

      this.torso.add(grp);
    };

    buildLeg(this.legL, -0.11, this.pantSkirtL);
    buildLeg(this.legR, 0.11, this.pantSkirtR);

    // Waistband tie connecting both flowing pant legs
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.14, 14), this.pantMat);
    waist.position.set(0, 0.43, 0);
    waist.castShadow = true;
    this.torso.add(waist);

    this.setPencil('pencil-hb');
  }

  setPantsSkin(skin: PantsSkinId): void {
    this.pantMat.map?.dispose();
    this.pantMat.map = makePantsTexture(skin);
    this.pantMat.emissive.setHex(skin === 'pants-neon' ? 0x661066 : skin === 'pants-flame' ? 0x551800 : 0x000000);
    this.pantMat.emissiveIntensity = skin === 'pants-neon' ? 0.5 : skin === 'pants-flame' ? 0.25 : 0;
    this.pantMat.needsUpdate = true;
  }

  setHat(hat: FancyHatId): void {
    if (this.hatMesh) {
      this.hatSocket.remove(this.hatMesh);
      this.hatMesh = null;
    }
    this.hairTufts.forEach((t) => (t.visible = hat === 'hat-none'));
    if (hat === 'hat-none') return;

    const g = new THREE.Group();
    if (hat === 'hat-beanie') {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.72 }),
      );
      const cuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.055, 8, 16),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.78 }),
      );
      cuff.rotation.x = Math.PI / 2;
      const pom = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 }),
      );
      pom.position.y = 0.28;
      g.add(cap, cuff, pom);
    } else if (hat === 'hat-pirate') {
      const mat = new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.65 });
      const brim = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 3), mat);
      brim.position.y = 0.14;
      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.04, 6, 14),
        new THREE.MeshStandardMaterial({ color: 0xf7c948, metalness: 0.65, roughness: 0.28 }),
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.y = 0.04;
      g.add(brim, trim);
    } else if (hat === 'hat-crown') {
      const gold = new THREE.MeshStandardMaterial({
        color: 0xffd236,
        metalness: 0.8,
        roughness: 0.22,
        emissive: 0x664000,
        emissiveIntensity: 0.3,
      });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.18, 12), gold);
      band.position.y = 0.12;
      g.add(band);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const pt = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 4), gold);
        pt.position.set(Math.cos(a) * 0.2, 0.26, Math.sin(a) * 0.2);
        g.add(pt);
      }
      g.rotation.z = -0.14;
    }
    this.hatMesh = g;
    this.hatSocket.add(g);
  }

  setPencil(skin: PencilSkinId): void {
    if (this.pencilMesh) {
      this.backSocket.remove(this.pencilMesh);
      this.pencilMesh = null;
    }
    const g = new THREE.Group();
    if (skin === 'pencil-brush') {
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.036, 1.05, 8),
        new THREE.MeshStandardMaterial({ color: 0xc99652, roughness: 0.6 }),
      );
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.075, 0.24, 8),
        new THREE.MeshStandardMaterial({ color: 0x141418, roughness: 0.4 }),
      );
      tip.position.y = 0.62;
      g.add(handle, tip);
    } else if (skin === 'pencil-fountain') {
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.04, 1.0, 10),
        new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.25, metalness: 0.6 }),
      );
      const nib = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.24, 6),
        new THREE.MeshStandardMaterial({ color: 0xffd236, metalness: 0.85, roughness: 0.2 }),
      );
      nib.position.y = 0.6;
      g.add(body, nib);
    } else {
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.95, 6),
        new THREE.MeshStandardMaterial({ color: 0xf7c948, roughness: 0.48 }),
      );
      const eraser = new THREE.Mesh(
        new THREE.CylinderGeometry(0.046, 0.046, 0.14, 8),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.6 }),
      );
      eraser.position.y = -0.52;
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.046, 0.18, 6),
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 }),
      );
      tip.position.y = 0.56;
      g.add(shaft, eraser, tip);
    }
    this.pencilMesh = g;
    this.backSocket.add(g);
  }

  triggerLandSquash(): void {
    this.squash.impulse(-3.6);
  }

  triggerJumpStretch(): void {
    this.squash.impulse(3.2);
  }

  update(
    dt: number,
    vx: number,
    vy: number,
    state: HeroAnimState,
    slopeAngle = 0,
    elapsed = 0,
  ): void {
    if (dt <= 0) return;
    this.squash.update(dt, 240, 17);
    if (Math.abs(vx) > 0.35 && state !== 'wall') this.facing = vx >= 0 ? 1 : -1;

    const speed = Math.abs(vx);
    const targetYaw = this.facing === 1 ? 0.18 : Math.PI - 0.18;
    this.bodyPivot.rotation.y = THREE.MathUtils.lerp(this.bodyPivot.rotation.y, targetYaw, 1 - Math.exp(-16 * dt));

    // Cloth wind-drag lag proportional to hero velocity!
    const kCloth = 1 - Math.exp(-11 * dt);
    this.clothLagX = THREE.MathUtils.lerp(this.clothLagX, THREE.MathUtils.clamp(-vx * 0.065, -0.85, 0.85), kCloth);
    this.clothLagY = THREE.MathUtils.lerp(this.clothLagY, THREE.MathUtils.clamp(-vy * 0.035, -0.5, 0.5), kCloth);

    let torsoLean = slopeAngle;
    let torsoY = 0;

    if (state === 'run') {
      this.runPhase += dt * (8 + speed * 1.15);
      const stride = Math.min(1.15, 0.45 + speed * 0.055);
      this.legL.rotation.z = Math.sin(this.runPhase) * stride;
      this.legR.rotation.z = -Math.sin(this.runPhase) * stride;
      this.armL.rotation.z = -Math.sin(this.runPhase) * stride * 0.9;
      this.armR.rotation.z = Math.sin(this.runPhase) * stride * 0.9;
      torsoLean += -Math.min(0.42, speed * 0.028);
      torsoY = Math.abs(Math.sin(this.runPhase)) * 0.08;
      this.flipAngle = 0;
    } else if (state === 'slide') {
      torsoLean = 1.05;
      torsoY = -0.34;
      this.legL.rotation.z = 1.15;
      this.legR.rotation.z = 0.65;
      this.armL.rotation.z = -0.9;
      this.armR.rotation.z = -0.5;
      this.flipAngle = 0;
    } else if (state === 'jump') {
      if (speed > 10.5) this.flipAngle -= dt * 11.5;
      else this.flipAngle = THREE.MathUtils.lerp(this.flipAngle, 0, 1 - Math.exp(-10 * dt));
      this.legL.rotation.z = 0.55;
      this.legR.rotation.z = -0.45;
      this.armL.rotation.z = 1.25;
      this.armR.rotation.z = -0.85;
      torsoLean = this.flipAngle;
    } else if (state === 'wall') {
      torsoLean = 0.12;
      this.legL.rotation.z = 0.35;
      this.legR.rotation.z = -0.2;
      this.armL.rotation.z = 1.1;
      this.armR.rotation.z = 0.9;
      this.flipAngle = 0;
    } else if (state === 'victory') {
      torsoY = Math.abs(Math.sin(elapsed * 9)) * 0.25;
      this.armL.rotation.z = 2.4;
      this.armR.rotation.z = 2.4;
      this.legL.rotation.z = 0.2;
      this.legR.rotation.z = -0.2;
    } else {
      // Bouncy sketchbook idle
      const bob = Math.sin(elapsed * 4.5);
      torsoY = bob * 0.04;
      this.legL.rotation.z = 0.12 + bob * 0.04;
      this.legR.rotation.z = -0.12 - bob * 0.04;
      this.armL.rotation.z = -0.22 + bob * 0.08;
      this.armR.rotation.z = 0.22 - bob * 0.08;
      this.flipAngle = 0;
    }

    this.torso.position.y = torsoY;
    this.torso.rotation.z = THREE.MathUtils.lerp(this.torso.rotation.z, torsoLean, 1 - Math.exp(-18 * dt));
    this.squash.applyTo(this.torso);

    // Apply billowing physics lag to flowing orange pants rings!
    const localWind = this.clothLagX * this.facing;
    for (let r = 0; r < 3; r++) {
      const flutter = Math.sin(elapsed * 18 + r * 1.4) * (0.04 + speed * 0.012);
      const bend = localWind * (0.32 + r * 0.24) + flutter;
      const flare = 1 + Math.abs(localWind) * 0.16 + Math.max(0, this.clothLagY) * 0.28;
      this.pantSkirtL[r].rotation.z = bend;
      this.pantSkirtR[r].rotation.z = bend * 0.92;
      this.pantSkirtL[r].scale.set(flare, 1, flare);
      this.pantSkirtR[r].scale.set(flare, 1, flare);
    }

    // Spiky hair secondary wind flutter
    for (let i = 0; i < this.hairTufts.length; i++) {
      this.hairTufts[i].rotation.x = Math.sin(elapsed * 14 + i) * 0.08 + localWind * 0.22;
    }
  }
}

/** 3D Squiggly Sketchbook Spider — curls into a kickable soccer ball when stomped! */
export class SketchSpider3D {
  readonly root = new THREE.Group();
  readonly legsGroup = new THREE.Group();
  readonly legs: THREE.Group[] = [];
  readonly body: THREE.Mesh;

  constructor() {
    const inkMat = new THREE.MeshStandardMaterial({ color: 0x181822, roughness: 0.65 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pupMat = new THREE.MeshBasicMaterial({ color: 0x101014 });

    this.body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), inkMat);
    this.body.scale.set(1.08, 0.88, 0.95);
    this.body.castShadow = true;
    this.root.add(this.body);

    for (const sx of [-0.14, 0.14]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), eyeMat);
      eye.position.set(sx, 0.08, 0.34);
      const pup = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), pupMat);
      pup.position.set(0, 0, 0.085);
      eye.add(pup);
      this.root.add(eye);
    }

    // 8 articulated bouncy squiggle legs
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const lg = new THREE.Group();
        lg.position.set(side * 0.34, -0.08, (i - 1.5) * 0.16);
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.36, 4, 6), inkMat);
        leg.position.set(side * 0.18, -0.14, 0);
        leg.rotation.z = side * 0.72;
        lg.add(leg);
        this.legs.push(lg);
        this.legsGroup.add(lg);
      }
    }
    this.root.add(this.legsGroup);
  }

  update(dt: number, elapsed: number, squashed: boolean, vx: number): void {
    this.legsGroup.visible = !squashed;
    if (squashed) {
      this.body.scale.set(0.95, 0.95, 0.95);
      this.root.rotation.z -= vx * dt * 2.2;
    } else {
      this.body.scale.set(1.08, 0.88 + Math.sin(elapsed * 8) * 0.05, 0.95);
      this.root.rotation.z = 0;
      for (let i = 0; i < this.legs.length; i++) {
        this.legs[i].rotation.z = Math.sin(elapsed * 16 + i * 1.3) * 0.34;
      }
    }
  }
}
