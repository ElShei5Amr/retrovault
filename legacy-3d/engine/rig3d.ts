import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type AnimState = 'idle' | 'move' | 'action' | 'hit' | 'defeat';

/** Volume-conserving 3D squash & stretch spring (sx * sy * sz ≈ 1) */
export class SquashSpring3D {
  private yScale = 1;
  private vel = 0;

  trigger(squashY = 0.72, impulse = 0): void {
    this.yScale = squashY;
    this.vel = impulse;
  }

  update(dt: number, stiffness = 220, damping = 16): THREE.Vector3 {
    const force = (1 - this.yScale) * stiffness;
    this.vel = (this.vel + force * dt) * Math.exp(-damping * dt);
    this.yScale = Math.max(0.45, Math.min(1.55, this.yScale + this.vel * dt));
    const xz = 1 / Math.sqrt(this.yScale);
    return new THREE.Vector3(xz, this.yScale, xz);
  }
}

/** Analytical 2-bone limb IK angles (in-plane shoulder/hip pitch & elbow/knee bend) */
export function solveTwoBoneAngles(
  dx: number,
  dy: number,
  len1: number,
  len2: number,
  bendPositive = true,
): { rootAngle: number; midAngle: number } {
  const minD = Math.abs(len1 - len2) + 0.001;
  const maxD = len1 + len2 - 0.001;
  const dist = Math.max(minD, Math.min(maxD, Math.hypot(dx, dy)));

  const cosMid = THREE.MathUtils.clamp((len1 * len1 + len2 * len2 - dist * dist) / (2 * len1 * len2), -1, 1);
  const interior = Math.acos(cosMid);
  const midAngle = (bendPositive ? 1 : -1) * (Math.PI - interior);

  const baseAngle = Math.atan2(dx, -dy);
  const cosRoot = THREE.MathUtils.clamp((dist * dist + len1 * len1 - len2 * len2) / (2 * dist * len1), -1, 1);
  const offset = Math.acos(cosRoot);
  const rootAngle = baseAngle - (bendPositive ? 1 : -1) * offset;

  return { rootAngle, midAngle };
}

export interface ArticulatedLimb {
  upperPivot: THREE.Group;
  lowerPivot: THREE.Group;
  endPivot: THREE.Group;
}

export function buildArticulatedLimb(
  len1: number,
  len2: number,
  radius1: number,
  radius2: number,
  upperMat: THREE.Material,
  lowerMat: THREE.Material,
  handOrFootGeo?: THREE.BufferGeometry,
  handOrFootMat?: THREE.Material,
): ArticulatedLimb {
  const upperPivot = new THREE.Group();
  const upperMesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius1, Math.max(0.05, len1 - radius1 * 1.4), 6, 10), upperMat);
  upperMesh.position.y = -len1 * 0.5;
  upperMesh.castShadow = true;
  upperPivot.add(upperMesh);

  const lowerPivot = new THREE.Group();
  lowerPivot.position.y = -len1;
  const lowerMesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius2, Math.max(0.05, len2 - radius2 * 1.4), 6, 10), lowerMat);
  lowerMesh.position.y = -len2 * 0.5;
  lowerMesh.castShadow = true;
  lowerPivot.add(lowerMesh);
  upperPivot.add(lowerPivot);

  const endPivot = new THREE.Group();
  endPivot.position.y = -len2;
  if (handOrFootGeo && handOrFootMat) {
    const endMesh = new THREE.Mesh(handOrFootGeo, handOrFootMat);
    endMesh.castShadow = true;
    endPivot.add(endMesh);
  }
  lowerPivot.add(endPivot);

  return { upperPivot, lowerPivot, endPivot };
}

export interface HumanoidRigOptions {
  suitColor: number;
  trimColor: number;
  skinColor: number;
  shoeColor?: number;
  toonGradient?: THREE.DataTexture;
  torsoScale?: [number, number, number];
  headRadius?: number;
  limbScale?: number;
}

export interface HumanoidRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  headPivot: THREE.Group;
  eyeL: THREE.Mesh;
  eyeR: THREE.Mesh;
  armL: ArticulatedLimb;
  armR: ArticulatedLimb;
  legL: ArticulatedLimb;
  legR: ArticulatedLimb;
  squash: SquashSpring3D;
  updateBlink: (time: number) => void;
}

/** Build a sculpted, multi-jointed 3D humanoid rig with true joint pivots (never spheres/boxes sliding!) */
export function createHumanoidRig(opts: HumanoidRigOptions): HumanoidRig {
  const makeMat = (color: number, rough = 0.48, metal = 0.05): THREE.Material =>
    opts.toonGradient
      ? new THREE.MeshToonMaterial({ color, gradientMap: opts.toonGradient })
      : new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

  const suitMat = makeMat(opts.suitColor, 0.45);
  const trimMat = makeMat(opts.trimColor, 0.4);
  const skinMat = makeMat(opts.skinColor, 0.58);
  const shoeMat = makeMat(opts.shoeColor ?? 0x18181b, 0.5);

  const ls = opts.limbScale ?? 1;
  const [tw, th, td] = opts.torsoScale ?? [0.54, 0.68, 0.34];
  const headR = opts.headRadius ?? 0.28;

  const root = new THREE.Group();
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.76 * ls;
  root.add(pelvis);

  const hipBlock = new THREE.Mesh(new RoundedBoxGeometry(tw * 0.88, 0.22, td * 0.9, 3, 0.06), trimMat);
  hipBlock.castShadow = true;
  pelvis.add(hipBlock);

  const torso = new THREE.Group();
  torso.position.y = 0.08;
  const chestMesh = new THREE.Mesh(new RoundedBoxGeometry(tw, th, td, 4, 0.1), suitMat);
  chestMesh.position.y = th * 0.5;
  chestMesh.castShadow = true;
  torso.add(chestMesh);
  pelvis.add(torso);

  const headPivot = new THREE.Group();
  headPivot.position.y = th + 0.06;
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(headR, 18, 16), skinMat);
  headMesh.position.y = headR * 0.82;
  headMesh.castShadow = true;
  headPivot.add(headMesh);

  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
  const makeEye = (side: number): THREE.Mesh => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.2, 10, 10), eyeWhiteMat);
    eye.position.set(side * headR * 0.36, headR * 0.88, headR * 0.84);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.11, 8, 8), pupilMat);
    pupil.position.z = headR * 0.13;
    eye.add(pupil);
    return eye;
  };
  const eyeL = makeEye(-1);
  const eyeR = makeEye(1);
  headPivot.add(eyeL, eyeR);
  torso.add(headPivot);

  const handGeo = new THREE.SphereGeometry(0.095 * ls, 8, 8);
  const armL = buildArticulatedLimb(0.32 * ls, 0.3 * ls, 0.085 * ls, 0.075 * ls, suitMat, skinMat, handGeo, skinMat);
  armL.upperPivot.position.set(-(tw * 0.5 + 0.09), th - 0.08, 0);
  const armR = buildArticulatedLimb(0.32 * ls, 0.3 * ls, 0.085 * ls, 0.075 * ls, suitMat, skinMat, handGeo, skinMat);
  armR.upperPivot.position.set(tw * 0.5 + 0.09, th - 0.08, 0);
  torso.add(armL.upperPivot, armR.upperPivot);

  const shoeGeo = new RoundedBoxGeometry(0.2 * ls, 0.14 * ls, 0.34 * ls, 3, 0.04);
  shoeGeo.translate(0, -0.04 * ls, 0.07 * ls);
  const legL = buildArticulatedLimb(0.36 * ls, 0.36 * ls, 0.105 * ls, 0.09 * ls, trimMat, suitMat, shoeGeo, shoeMat);
  legL.upperPivot.position.set(-tw * 0.26, -0.04, 0);
  const legR = buildArticulatedLimb(0.36 * ls, 0.36 * ls, 0.105 * ls, 0.09 * ls, trimMat, suitMat, shoeGeo, shoeMat);
  legR.upperPivot.position.set(tw * 0.26, -0.04, 0);
  pelvis.add(legL.upperPivot, legR.upperPivot);

  const squash = new SquashSpring3D();

  const updateBlink = (time: number): void => {
    const cycle = time % 3.6;
    const blink = cycle > 3.46 ? 0.1 : 1;
    eyeL.scale.y = blink;
    eyeR.scale.y = blink;
  };

  return {
    root,
    pelvis,
    torso,
    headPivot,
    eyeL,
    eyeR,
    armL,
    armR,
    legL,
    legR,
    squash,
    updateBlink,
  };
}
