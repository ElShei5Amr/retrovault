import * as THREE from 'three';
import {
  makeIridescentBubbleMaterial,
  makeSwirlCandyTexture,
  makeWoodTexture,
} from '../../engine3d/materials';

export type CandySkinId =
  | 'candy-swirl'
  | 'candy-donut'
  | 'candy-cupcake'
  | 'candy-melon'
  | 'candy-crystal';

/**
 * Builds the warm miniature 3D corrugated cardboard parcel box interior with
 * shipping tape, wooden corner dowels, postage stamp decals, and Nib's pedestal.
 */
export function buildToyBoxEnvironment(scene: THREE.Scene): { boxGroup: THREE.Group; pedestal: THREE.Group } {
  // Night greenhouse: glass panes over a starry sky, iron mullions, hanging ferns, potting bench.
  const boxGroup = new THREE.Group();
  const woodTex = makeWoodTexture('#8a5a30', '#5a3618');
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.66, metalness: 0.04 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1c3a30, roughness: 0.5, metalness: 0.45 });

  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 640;
  const g = cv.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, '#0b1a36');
  sky.addColorStop(0.6, '#163a4a');
  sky.addColorStop(1, '#1e4a3a');
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 640);
  for (let i = 0; i < 140; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 420;
    g.fillStyle = `rgba(230,240,255,${0.25 + Math.random() * 0.6})`;
    g.fillRect(x, y, Math.random() < 0.15 ? 2.5 : 1.4, Math.random() < 0.15 ? 2.5 : 1.4);
  }
  // Moon
  g.fillStyle = 'rgba(255,248,214,0.95)';
  g.beginPath();
  g.arc(380, 110, 46, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(11,26,54,0.9)';
  g.beginPath();
  g.arc(400, 98, 42, 0, Math.PI * 2);
  g.fill();
  // Distant garden silhouettes
  g.fillStyle = '#0e2a22';
  g.beginPath();
  g.moveTo(0, 640);
  for (let x = 0; x <= 512; x += 16) g.lineTo(x, 520 - Math.abs(Math.sin(x * 0.03)) * 60 - Math.random() * 18);
  g.lineTo(512, 640);
  g.fill();
  // Glass sheen + condensation
  const sheen = g.createLinearGradient(0, 0, 512, 640);
  sheen.addColorStop(0, 'rgba(160,230,255,0.10)');
  sheen.addColorStop(0.5, 'rgba(160,230,255,0)');
  sheen.addColorStop(1, 'rgba(160,230,255,0.08)');
  g.fillStyle = sheen;
  g.fillRect(0, 0, 512, 640);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = 'rgba(200,240,255,0.10)';
    g.beginPath();
    g.arc(Math.random() * 512, 380 + Math.random() * 260, 1 + Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
  const skyTex = new THREE.CanvasTexture(cv);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 14.2), new THREE.MeshBasicMaterial({ map: skyTex }));
  backWall.position.set(0, 0, -1.65);
  boxGroup.add(backWall);

  // Iron mullions across the glass
  for (const x of [-2.4, 0, 2.4]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 14.2, 0.1), ironMat);
    m.position.set(x, 0, -1.55);
    boxGroup.add(m);
  }
  for (const y of [-3.2, 1.2, 5.2]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.1, 0.1), ironMat);
    m.position.set(0, y, -1.55);
    boxGroup.add(m);
  }
  // Side columns and arched roof beam
  for (const sx of [-5.05, 5.05]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.36, 14.4, 0.6), ironMat);
    col.position.set(sx, 0, -0.9);
    boxGroup.add(col);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.36, 0.6), ironMat);
  beam.position.set(0, 6.45, -0.9);
  boxGroup.add(beam);

  // Hanging ferns along the top beam
  const fernMat = new THREE.MeshStandardMaterial({ color: 0x2f7a3a, roughness: 0.7, side: THREE.DoubleSide });
  const basketMat = new THREE.MeshStandardMaterial({ color: 0x6a4424, roughness: 0.9 });
  for (const fx of [-3.9, 3.9]) {
    const basket = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), basketMat);
    basket.position.set(fx, 5.6, -1.1);
    boxGroup.add(basket);
    for (let i = 0; i < 9; i++) {
      const frond = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 1.5), fernMat);
      const a = (i / 9) * Math.PI * 2;
      frond.position.set(fx + Math.cos(a) * 0.34, 5.0, -1.1 + Math.sin(a) * 0.2);
      frond.rotation.z = Math.cos(a) * 0.5;
      boxGroup.add(frond);
    }
  }
  // Fireflies
  const flyMat = new THREE.MeshBasicMaterial({ color: 0xfff07a });
  for (let i = 0; i < 16; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.04 + Math.random() * 0.03, 6, 6), flyMat);
    f.position.set((Math.random() - 0.5) * 9, (Math.random() - 0.4) * 11, -1.2 + Math.random() * 0.6);
    boxGroup.add(f);
  }

  // Potting bench at the bottom
  const bench = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.55, 4.4), woodMat);
  bench.position.set(0, -6.15, 0.25);
  bench.receiveShadow = true;
  boxGroup.add(bench);

  // Saucer under the pot
  const pedestal = new THREE.Group();
  const saucer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.62, 0.12, 24),
    new THREE.MeshStandardMaterial({ color: 0xa8502e, roughness: 0.8 }),
  );
  saucer.position.y = -0.02;
  saucer.receiveShadow = true;
  pedestal.add(saucer);
  boxGroup.add(pedestal);

  scene.add(boxGroup);
  return { boxGroup, pedestal };
}

/**
 * Builds one of the 5 distinct, high-craft 3D Candy Skins.
 */
export function buildCandyMesh(skin: CandySkinId): THREE.Group {
  const g = new THREE.Group();
  if (skin === 'candy-donut') {
    const dough = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.165, 16, 28),
      new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.62 }),
    );
    dough.castShadow = true;
    g.add(dough);
    const icing = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.145, 14, 28),
      new THREE.MeshPhysicalMaterial({ color: 0xff6fa8, roughness: 0.16, clearcoat: 0.9 }),
    );
    icing.position.z = 0.045;
    icing.castShadow = true;
    g.add(icing);
    const sprinkleCols = [0xffe045, 0x38bdf8, 0x72f058, 0xffffff, 0xff4545];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const sp = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.022, 0.06, 4, 6),
        new THREE.MeshStandardMaterial({ color: sprinkleCols[i % sprinkleCols.length], roughness: 0.25 }),
      );
      sp.position.set(Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.18);
      sp.rotation.z = a + 0.7;
      g.add(sp);
    }
  } else if (skin === 'candy-cupcake') {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.23, 0.34, 14),
      new THREE.MeshStandardMaterial({ color: 0xf4b942, roughness: 0.68 }),
    );
    cup.position.y = -0.14;
    cup.castShadow = true;
    g.add(cup);
    const frostMat = new THREE.MeshPhysicalMaterial({ color: 0xffc6df, roughness: 0.22, clearcoat: 0.6 });
    const f1 = new THREE.Mesh(new THREE.SphereGeometry(0.33, 18, 14), frostMat);
    f1.position.y = 0.08;
    f1.scale.set(1.05, 0.72, 1.05);
    f1.castShadow = true;
    const f2 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), frostMat);
    f2.position.y = 0.24;
    const cherry = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 12),
      new THREE.MeshPhysicalMaterial({ color: 0xdc1e34, roughness: 0.1, clearcoat: 1.0 }),
    );
    cherry.position.y = 0.42;
    g.add(f1, f2, cherry);
  } else if (skin === 'candy-melon') {
    const shape = new THREE.Shape();
    shape.moveTo(-0.46, -0.14);
    shape.absarc(0, -0.14, 0.46, Math.PI, 0, true);
    shape.lineTo(0, 0.38);
    shape.closePath();
    const flesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04 }),
      new THREE.MeshPhysicalMaterial({ color: 0xff3b52, roughness: 0.18, clearcoat: 0.85 }),
    );
    flesh.position.z = -0.11;
    flesh.castShadow = true;
    g.add(flesh);
    const rind = new THREE.Mesh(
      new THREE.TorusGeometry(0.47, 0.065, 10, 22, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x2ca83c, roughness: 0.4 }),
    );
    rind.rotation.z = Math.PI;
    rind.position.y = -0.14;
    g.add(rind);
    const seedMat = new THREE.MeshStandardMaterial({ color: 0x1b1512, roughness: 0.3 });
    for (const [sx, sy] of [[-0.18, -0.02], [0, 0.08], [0.18, -0.02], [-0.09, -0.14], [0.1, -0.14]]) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), seedMat);
      s.position.set(sx, sy, 0.14);
      s.scale.set(0.7, 1.3, 0.6);
      g.add(s);
    }
  } else if (skin === 'candy-crystal') {
    const gem = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.45, 0),
      new THREE.MeshPhysicalMaterial({
        color: 0x5be8ff,
        emissive: 0x155e9c,
        emissiveIntensity: 0.45,
        roughness: 0.06,
        metalness: 0.15,
        clearcoat: 1.0,
        flatShading: true,
      }),
    );
    gem.castShadow = true;
    g.add(gem);
  } else {
    // Classic glossy red/cream peppermint swirl
    const swirlTex = makeSwirlCandyTexture('#e8263b', '#fff5e4', 5);
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.44, 24, 18),
      new THREE.MeshPhysicalMaterial({
        map: swirlTex,
        roughness: 0.1,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      }),
    );
    sphere.scale.set(1.0, 1.0, 0.86);
    sphere.castShadow = true;
    g.add(sphere);
  }
  return g;
}

/** Bevelled 3D 5-point Golden Star */
export function buildGoldenStarMesh(): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  const outer = 0.44;
  const inner = 0.2;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.center();
  const star = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color: 0xffd236,
      emissive: 0x8a4e00,
      emissiveIntensity: 0.32,
      roughness: 0.22,
      metalness: 0.72,
    }),
  );
  star.castShadow = true;
  g.add(star);
  return g;
}

/** Wooden anchor peg + optional dotted auto-attach stencil ring */
export function buildAnchorPeg(autoRadius?: number): THREE.Group {
  const g = new THREE.Group();
  const peg = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.42, 16),
    new THREE.MeshStandardMaterial({ color: 0xe6be84, roughness: 0.45 }),
  );
  peg.rotation.x = Math.PI / 2;
  peg.castShadow = true;
  const brass = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.045, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xc98f32, roughness: 0.28, metalness: 0.8 }),
  );
  brass.position.z = 0.14;
  g.add(peg, brass);

  if (autoRadius) {
    const ringGeo = new THREE.RingGeometry(autoRadius - 0.05, autoRadius, 48);
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfff0c4,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      }),
    );
    ring.position.z = -0.08;
    ring.name = 'autoRing';
    g.add(ring);
  }
  return g;
}

/** Sculpted 3D rubber accordion air cushion */
export function buildAirCushionMesh(): { group: THREE.Group; bellows: THREE.Group } {
  const group = new THREE.Group();
  const bellows = new THREE.Group();
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x2b86d6, roughness: 0.42 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a13b, roughness: 0.28, metalness: 0.82 });

  // Accordion pleated bulb
  for (let i = 0; i < 3; i++) {
    const r = 0.36 - i * 0.04;
    const pleat = new THREE.Mesh(new THREE.TorusGeometry(r, 0.11, 10, 18), rubberMat);
    pleat.rotation.y = Math.PI / 2;
    pleat.position.x = -0.3 + i * 0.17;
    pleat.castShadow = true;
    bellows.add(pleat);
  }
  const backCap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), rubberMat);
  backCap.position.x = -0.44;
  backCap.scale.set(0.65, 1, 1);
  bellows.add(backCap);

  // Brass directional nozzle pointing along +X
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 0.36, 14), brassMat);
  nozzle.rotation.z = -Math.PI / 2;
  nozzle.position.x = 0.28;
  nozzle.castShadow = true;
  bellows.add(nozzle);

  group.add(bellows);
  return { group, bellows };
}

/** 3D Magician Teleportation Top Hat */
export function buildMagicHatMesh(bandColor: number): THREE.Group {
  const g = new THREE.Group();
  const feltMat = new THREE.MeshStandardMaterial({ color: 0x1b1926, roughness: 0.65 });
  const bandMat = new THREE.MeshStandardMaterial({
    color: bandColor,
    emissive: bandColor,
    emissiveIntensity: 0.48,
    roughness: 0.3,
  });
  const portalMat = new THREE.MeshBasicMaterial({
    color: bandColor,
    transparent: true,
    opacity: 0.85,
  });

  // Top-hat oriented so opening faces +Y (rotated by level angle)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.38, 0.72, 20), feltMat);
  body.position.y = -0.36;
  body.castShadow = true;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.09, 24), feltMat);
  brim.position.y = -0.02;
  brim.castShadow = true;
  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.46, 0.14, 20), bandMat);
  ribbon.position.y = -0.14;
  const portal = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), portalMat);
  portal.rotation.x = -Math.PI / 2;
  portal.position.y = 0.03;

  g.add(body, brim, ribbon, portal);
  return g;
}

/** 3D Metallic Spike Hazard Rail */
export function buildSpikeBarMesh(width: number): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x3e4450, roughness: 0.42, metalness: 0.75 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xdbe4f0, roughness: 0.22, metalness: 0.88 });

  const rail = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, 0.36), ironMat);
  rail.castShadow = true;
  rail.receiveShadow = true;
  g.add(rail);

  const count = Math.max(3, Math.round(width / 0.34));
  for (let i = 0; i < count; i++) {
    const x = -width / 2 + 0.18 + (i / Math.max(1, count - 1)) * (width - 0.36);
    for (const dir of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 8), steelMat);
      cone.position.set(x, dir * 0.24, 0);
      cone.rotation.z = dir === 1 ? 0 : Math.PI;
      cone.castShadow = true;
      g.add(cone);
    }
  }
  return g;
}

/** 3D Articulated Rope-Crawling Spider (8 animated legs!) */
export class Spider3D {
  readonly root = new THREE.Group();
  private readonly legs: THREE.Group[] = [];

  constructor() {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2b1d3d, roughness: 0.38 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1b1228, roughness: 0.45 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4060 });

    const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), bodyMat);
    abdomen.position.y = 0.12;
    abdomen.scale.set(0.95, 1.1, 0.85);
    abdomen.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), bodyMat);
    head.position.set(0, -0.1, 0.06);
    this.root.add(abdomen, head);

    for (const sx of [-0.065, 0.065]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
      eye.position.set(sx, -0.14, 0.19);
      this.root.add(eye);
    }

    // 8 articulated legs (4 per side)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const legPivot = new THREE.Group();
        legPivot.position.set(side * 0.14, 0.08 - i * 0.075, 0.02);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.24, 6), legMat);
        upper.position.set(side * 0.11, 0.04, 0.04);
        upper.rotation.z = side * -1.1;
        const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.24, 6), legMat);
        lower.position.set(side * 0.22, -0.08, 0.04);
        lower.rotation.z = side * 0.35;
        legPivot.add(upper, lower);
        this.legs.push(legPivot);
        this.root.add(legPivot);
      }
    }
  }

  animateWalk(time: number): void {
    for (let i = 0; i < this.legs.length; i++) {
      const phase = time * 14 + (i % 2 === 0 ? 0 : Math.PI) + i * 0.4;
      this.legs[i].rotation.y = Math.sin(phase) * 0.38;
      this.legs[i].rotation.z = Math.cos(phase) * 0.22;
    }
  }
}

export function buildBubbleMesh(): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const material = makeIridescentBubbleMaterial();
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.76, 26, 20), material);
  return { mesh, material };
}
