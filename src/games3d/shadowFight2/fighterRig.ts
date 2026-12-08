import * as THREE from 'three';

export type WeaponId =
  | 'wpn-knives'
  | 'wpn-sai'
  | 'wpn-nunchucks'
  | 'wpn-tonfa'
  | 'wpn-katana'
  | 'wpn-kusarigama';
export type ArmorId = 'arm-gi' | 'arm-ronin' | 'arm-shogun';
export type HelmId = 'hlm-headband' | 'hlm-kasa' | 'hlm-kabuto';
export type EnchantId = 'enc-none' | 'enc-fire' | 'enc-bleed' | 'enc-lifesteal';

export type FighterPoseState =
  | 'idle'
  | 'walk'
  | 'roll'
  | 'block'
  | 'punch'
  | 'kick_high'
  | 'kick_sweep'
  | 'weapon_slash'
  | 'weapon_heavy'
  | 'throw'
  | 'ranged'
  | 'magic'
  | 'hitstun'
  | 'knockdown'
  | 'victory';

/**
 * Custom GLSL Fresnel Rim-Light Silhouette Material for backlit Japanese ink-wash fighters.
 */
export function makeShadowSilhouetteMaterial(rimHex = 0xff8c42): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uCoreColor: { value: new THREE.Color(0x09090e) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uRimPower: { value: 2.6 },
      uRimIntensity: { value: 0.6 },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform float uRimPower;
      uniform float uRimIntensity;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float rim = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), uRimPower);
        vec3 col = uCoreColor + uRimColor * rim * uRimIntensity;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function buildWeaponMesh(weapon: WeaponId, enchant: EnchantId): { group: THREE.Group; tipMarker: THREE.Object3D } {
  const group = new THREE.Group();
  const bladeCol =
    enchant === 'enc-fire'
      ? 0xff5a1a
      : enchant === 'enc-bleed'
        ? 0xdc143c
        : enchant === 'enc-lifesteal'
          ? 0xa855f7
          : 0xdbe6f4;
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x161822,
    emissive: bladeCol,
    emissiveIntensity: enchant === 'enc-none' ? 0.42 : 1.15,
    metalness: 0.85,
    roughness: 0.2,
  });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x101016, roughness: 0.6 });
  const tipMarker = new THREE.Object3D();

  if (weapon === 'wpn-katana') {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 8), handleMat);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 12), bladeMat);
    guard.position.y = 0.17;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.38, 0.022), bladeMat);
    blade.position.y = 0.86;
    tipMarker.position.set(0, 1.54, 0);
    group.add(hilt, guard, blade, tipMarker);
  } else if (weapon === 'wpn-nunchucks') {
    const stick1 = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.44, 8), handleMat);
    stick1.position.y = 0.18;
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 6), bladeMat);
    chain.position.y = 0.52;
    const stick2 = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.44, 8), bladeMat);
    stick2.position.set(0.12, 0.82, 0);
    stick2.rotation.z = -0.35;
    tipMarker.position.set(0.2, 1.04, 0);
    group.add(stick1, chain, stick2, tipMarker);
  } else if (weapon === 'wpn-sai') {
    const main = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.85, 6), bladeMat);
    main.position.y = 0.45;
    const prongL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.03), bladeMat);
    prongL.position.set(-0.1, 0.22, 0);
    prongL.rotation.z = 0.42;
    const prongR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.03), bladeMat);
    prongR.position.set(0.1, 0.22, 0);
    prongR.rotation.z = -0.42;
    tipMarker.position.set(0, 0.88, 0);
    group.add(main, prongL, prongR, tipMarker);
  } else if (weapon === 'wpn-tonfa') {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.82, 10), bladeMat);
    bar.position.y = 0.3;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.24, 8), handleMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(-0.1, 0.08, 0);
    tipMarker.position.set(0, 0.72, 0);
    group.add(bar, grip, tipMarker);
  } else if (weapon === 'wpn-kusarigama') {
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.56, 8), handleMat);
    staff.position.y = 0.22;
    const sickle = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.075, 0.025), bladeMat);
    sickle.position.set(0.22, 0.48, 0);
    sickle.rotation.z = -0.25;
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.05, 6), bladeMat);
    chain.position.set(0.32, 0.96, 0);
    chain.rotation.z = -0.35;
    const weight = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), bladeMat);
    weight.position.set(0.52, 1.44, 0);
    tipMarker.position.set(0.52, 1.44, 0);
    group.add(staff, sickle, chain, weight, tipMarker);
  } else {
    // Twin starter iron knives
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.62, 4), bladeMat);
    blade.position.y = 0.34;
    tipMarker.position.set(0, 0.66, 0);
    group.add(blade, tipMarker);
  }

  return { group, tipMarker };
}

/**
 * Razor-sharp articulated 3D Martial-Arts Silhouette Fighter with glowing Fresnel rim,
 * flowing cloth headband & waist sashes, swappable armor/helm/weapons, and live weapon-tip tracker!
 */
export class ShadowFighterRig3D {
  readonly root = new THREE.Group();
  readonly bodyPivot = new THREE.Group();
  readonly pelvis = new THREE.Group();
  readonly torso = new THREE.Group();
  readonly head = new THREE.Group();
  readonly helmSocket = new THREE.Group();
  readonly armorSocket = new THREE.Group();
  readonly armL = new THREE.Group();
  readonly forearmL = new THREE.Group();
  readonly armR = new THREE.Group();
  readonly forearmR = new THREE.Group();
  readonly weaponSocket = new THREE.Group();
  readonly legL = new THREE.Group();
  readonly shinL = new THREE.Group();
  readonly legR = new THREE.Group();
  readonly shinR = new THREE.Group();
  readonly sashSegments: THREE.Mesh[] = [];
  readonly ribbonTails: THREE.Mesh[] = [];

  readonly silMat: THREE.ShaderMaterial;
  private weaponMesh: THREE.Group | null = null;
  private weaponTip: THREE.Object3D | null = null;
  private helmMesh: THREE.Group | null = null;
  private armorMesh: THREE.Group | null = null;
  private readonly tipWorld = new THREE.Vector3();
  private readonly rodTmp = new THREE.Vector3();
  private readonly rodL: THREE.Mesh;
  private readonly rodR: THREE.Mesh;

  constructor(rimHex = 0xff8c42) {
    this.silMat = makeShadowSilhouetteMaterial(rimHex);
    this.root.add(this.bodyPivot);
    this.bodyPivot.add(this.pelvis);
    this.pelvis.position.y = 1.05;

    // Sculpted athletic martial-arts pelvis & torso
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.24, 12), this.silMat);
    hips.castShadow = true;
    this.pelvis.add(hips);

    this.torso.position.y = 0.14;
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.2, 0.64, 14), this.silMat);
    chest.position.y = 0.32;
    chest.scale.set(1.0, 1.0, 0.78);
    chest.castShadow = true;
    this.torso.add(chest, this.armorSocket);
    this.pelvis.add(this.torso);

    // Head + Helm socket + twin flowing headband ribbons
    this.head.position.set(0, 0.78, 0);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), this.silMat);
    skull.scale.set(0.95, 1.08, 0.92);
    skull.castShadow = true;
    this.head.add(skull, this.helmSocket);
    this.torso.add(this.head);

    const clothMat = new THREE.MeshStandardMaterial({ color: 0x0b0b10, emissive: rimHex, emissiveIntensity: 0.25, side: THREE.DoubleSide });
    for (let i = 0; i < 2; i++) {
      const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.085), clothMat);
      tail.position.set(-0.34, 0.06 - i * 0.05, (i - 0.5) * 0.08);
      this.ribbonTails.push(tail);
      this.head.add(tail);
    }

    // Flowing waist obi sash tails
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.14), clothMat);
      s.position.set(-0.2 - i * 0.07, -0.14 - i * 0.18, 0);
      this.sashSegments.push(s);
      this.pelvis.add(s);
    }

    // Articulated arms (upper + forearm)
    const buildArm = (shoulder: THREE.Group, forearm: THREE.Group, zSide: number, withWeapon: boolean): void => {
      shoulder.position.set(0, 0.58, zSide * 0.26);
      const u = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 6, 10), this.silMat);
      u.position.y = -0.2;
      u.castShadow = true;
      shoulder.add(u);

      forearm.position.set(0, -0.42, 0);
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.32, 6, 10), this.silMat);
      f.position.y = -0.18;
      f.castShadow = true;
      forearm.add(f);
      if (withWeapon) {
        this.weaponSocket.position.set(0, -0.38, 0);
        this.weaponSocket.rotation.z = -Math.PI / 2;
        forearm.add(this.weaponSocket);
      }
      shoulder.add(forearm);
      this.torso.add(shoulder);
    };

    buildArm(this.armL, this.forearmL, -1, false);
    buildArm(this.armR, this.forearmR, 1, true);

    const rodMat = new THREE.MeshBasicMaterial({ color: 0x2a1a10, transparent: true, opacity: 0.85 });
    const rodGeo = new THREE.CylinderGeometry(0.016, 0.016, 1, 5);
    this.rodL = new THREE.Mesh(rodGeo, rodMat);
    this.rodR = new THREE.Mesh(rodGeo, rodMat);
    this.root.add(this.rodL, this.rodR);

    // Articulated legs (thigh + shin + martial-arts tabi foot)
    const buildLeg = (hip: THREE.Group, shin: THREE.Group, zSide: number): void => {
      hip.position.set(0, -0.08, zSide * 0.14);
      const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.42, 6, 10), this.silMat);
      t.position.y = -0.24;
      t.castShadow = true;
      hip.add(t);

      shin.position.set(0, -0.5, 0);
      const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.4, 6, 10), this.silMat);
      s.position.y = -0.22;
      s.castShadow = true;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.14), this.silMat);
      foot.position.set(0.08, -0.45, 0);
      shin.add(s, foot);
      hip.add(shin);
      this.pelvis.add(hip);
    };

    buildLeg(this.legL, this.shinL, -1);
    buildLeg(this.legR, this.shinR, 1);

    this.equip('wpn-knives', 'arm-gi', 'hlm-headband', 'enc-none');
  }

  setRimColor(hex: number): void {
    this.silMat.uniforms.uRimColor.value.setHex(hex);
  }

  equip(weapon: WeaponId, armor: ArmorId, helm: HelmId, enchant: EnchantId): void {
    // Weapon
    if (this.weaponMesh) this.weaponSocket.remove(this.weaponMesh);
    const builtW = buildWeaponMesh(weapon, enchant);
    this.weaponMesh = builtW.group;
    this.weaponTip = builtW.tipMarker;
    this.weaponSocket.add(this.weaponMesh);

    // Helm silhouette
    if (this.helmMesh) this.helmSocket.remove(this.helmMesh);
    this.helmMesh = new THREE.Group();
    if (helm === 'hlm-kasa') {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.24, 18), this.silMat);
      cone.position.y = 0.2;
      this.helmMesh.add(cone);
    } else if (helm === 'hlm-kabuto') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), this.silMat);
      dome.position.y = 0.05;
      const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.34, 6), this.silMat);
      hornL.position.set(0.12, 0.28, -0.14);
      hornL.rotation.set(-0.4, 0, -0.4);
      const hornR = hornL.clone();
      hornR.position.z = 0.14;
      hornR.rotation.x = 0.4;
      this.helmMesh.add(dome, hornL, hornR);
    }
    this.helmSocket.add(this.helmMesh);

    // Armor shoulder pauldrons
    if (this.armorMesh) this.armorSocket.remove(this.armorMesh);
    this.armorMesh = new THREE.Group();
    if (armor === 'arm-ronin' || armor === 'arm-shogun') {
      const sz = armor === 'arm-shogun' ? 0.24 : 0.17;
      for (const s of [-1, 1]) {
        const pauldron = new THREE.Mesh(new THREE.BoxGeometry(sz * 1.4, sz, sz * 1.1), this.silMat);
        pauldron.position.set(0, 0.56, s * 0.33);
        pauldron.rotation.x = s * 0.28;
        this.armorMesh.add(pauldron);
      }
    }
    this.armorSocket.add(this.armorMesh);
  }

  setWeaponVisible(visible: boolean): void {
    if (this.weaponMesh) this.weaponMesh.visible = visible;
  }

  getWeaponTipWorld(): THREE.Vector3 {
    if (this.weaponTip) {
      this.weaponTip.getWorldPosition(this.tipWorld);
      return this.tipWorld;
    }
    return this.tipWorld.copy(this.root.position);
  }

  update(dt: number, elapsed: number, facing: 1 | -1, pose: FighterPoseState, poseProg: number, vx: number): void {
    this.bodyPivot.rotation.y = facing === 1 ? 0 : Math.PI;
    const p = THREE.MathUtils.clamp(poseProg, 0, 1);
    const swing = Math.sin(p * Math.PI);

    // Default martial-arts guard baseline
    let pelY = 1.02 + Math.sin(elapsed * 4.2) * 0.03;
    let torsoLean = -0.1;
    let aLZ = 0.75;
    let faLZ = 1.1;
    let aRZ = 0.55;
    let faRZ = 0.95;
    let lLZ = 0.28;
    let sLZ = -0.35;
    let lRZ = -0.32;
    let sRZ = -0.35;
    let rootRotZ = 0;

    if (pose === 'walk') {
      const w = elapsed * 10;
      lLZ = Math.sin(w) * 0.62;
      lRZ = -Math.sin(w) * 0.62;
      sLZ = -Math.max(0, -Math.cos(w)) * 0.65;
      sRZ = -Math.max(0, Math.cos(w)) * 0.65;
      aLZ = 0.65 - Math.sin(w) * 0.3;
      aRZ = 0.5 + Math.sin(w) * 0.3;
    } else if (pose === 'roll') {
      pelY = 0.62;
      rootRotZ = -p * Math.PI * 2;
    } else if (pose === 'block') {
      pelY = 0.94;
      torsoLean = 0.14;
      aLZ = 1.35;
      faLZ = 1.45;
      aRZ = 1.2;
      faRZ = 1.3;
    } else if (pose === 'punch') {
      torsoLean = -0.25 * swing;
      aRZ = 0.4 + swing * 1.35;
      faRZ = 0.95 * (1 - swing);
      aLZ = 0.2 - swing * 0.4;
    } else if (pose === 'kick_high') {
      pelY = 1.08 + swing * 0.18;
      torsoLean = 0.45 * swing;
      lRZ = -0.2 + swing * 2.15;
      sRZ = -0.15;
      lLZ = -0.15;
    } else if (pose === 'kick_sweep') {
      pelY = 0.58;
      torsoLean = 0.55 * swing;
      lRZ = 1.45 * swing;
      sRZ = -0.08;
      lLZ = -0.95;
      sLZ = -1.1;
    } else if (pose === 'weapon_slash') {
      torsoLean = -0.32 * swing;
      aRZ = 2.2 - p * 3.1;
      faRZ = 0.25;
      aLZ = -0.4;
    } else if (pose === 'weapon_heavy') {
      pelY = 1.02 + Math.sin(p * Math.PI) * 0.32;
      torsoLean = -0.45 * swing;
      aRZ = 2.75 - p * 3.6;
      faRZ = 0.15;
    } else if (pose === 'throw') {
      torsoLean = -0.5 * swing;
      aLZ = 1.6 * swing;
      aRZ = 1.6 * swing;
    } else if (pose === 'ranged' || pose === 'magic') {
      torsoLean = -0.28 * swing;
      aLZ = 1.5 * swing;
      aRZ = 1.45 * swing;
      faRZ = 0.15;
    } else if (pose === 'hitstun') {
      torsoLean = 0.45 * swing;
      aLZ = -0.5;
      aRZ = -0.4;
    } else if (pose === 'knockdown') {
      pelY = 0.34;
      rootRotZ = 1.42;
    } else if (pose === 'victory') {
      torsoLean = 0.05;
      aRZ = 2.4;
      faRZ = 0.2;
      aLZ = -0.35;
    }

    const k = 1 - Math.exp(-22 * Math.max(dt, 0.001));
    this.pelvis.position.y = THREE.MathUtils.lerp(this.pelvis.position.y, pelY, k);
    this.pelvis.rotation.z = THREE.MathUtils.lerp(this.pelvis.rotation.z, rootRotZ, k);
    this.torso.rotation.z = THREE.MathUtils.lerp(this.torso.rotation.z, torsoLean, k);
    this.armL.rotation.z = THREE.MathUtils.lerp(this.armL.rotation.z, aLZ, k);
    this.forearmL.rotation.z = THREE.MathUtils.lerp(this.forearmL.rotation.z, faLZ, k);
    this.armR.rotation.z = THREE.MathUtils.lerp(this.armR.rotation.z, aRZ, k);
    this.forearmR.rotation.z = THREE.MathUtils.lerp(this.forearmR.rotation.z, faRZ, k);
    this.legL.rotation.z = THREE.MathUtils.lerp(this.legL.rotation.z, lLZ, k);
    this.shinL.rotation.z = THREE.MathUtils.lerp(this.shinL.rotation.z, sLZ, k);
    this.legR.rotation.z = THREE.MathUtils.lerp(this.legR.rotation.z, lRZ, k);
    this.shinR.rotation.z = THREE.MathUtils.lerp(this.shinR.rotation.z, sRZ, k);

    // Flowing headband ribbons & waist cloth sash physics flutter!
    const wind = Math.abs(vx) * 0.08 + 0.18;
    for (let i = 0; i < this.ribbonTails.length; i++) {
      this.ribbonTails[i].rotation.z = Math.sin(elapsed * 10 + i * 1.4) * (0.16 + wind * 0.45);
    }
    for (let i = 0; i < this.sashSegments.length; i++) {
      this.sashSegments[i].rotation.z = -0.25 - wind * 0.4 + Math.sin(elapsed * 8 + i) * 0.14;
    }
    // Puppet rods: from each hand straight down to the stage rail
    for (const [fa, rod] of [[this.forearmL, this.rodL], [this.forearmR, this.rodR]] as const) {
      fa.updateWorldMatrix(true, false);
      this.rodTmp.set(0, -0.36, 0);
      fa.localToWorld(this.rodTmp);
      this.root.worldToLocal(this.rodTmp);
      const bottom = -0.5;
      const len = Math.max(0.05, this.rodTmp.y - bottom);
      rod.position.set(this.rodTmp.x, bottom + len / 2, this.rodTmp.z);
      rod.scale.set(1, len, 1);
    }
  }
}
