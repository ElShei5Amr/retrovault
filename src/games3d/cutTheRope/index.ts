import * as THREE from 'three';
import { audio } from '../../engine/audio';
import { haptics } from '../../engine/haptics';
import { shop } from '../../engine/shop';
import type { GameCallbacks, GameController, GameModule } from '../../engine/types';
import { expSmooth, Feel3D } from '../../engine3d/feel';
import { RibbonTrail3D } from '../../engine3d/materials';
import { ParticlePool3D } from '../../engine3d/particles';
import { Stage3D } from '../../engine3d/stage';
import { CTR_LEVELS, type CtrLevelDef } from './levels';
import { SnapperRig3D } from './snapperRig';
import {
  buildAirCushionMesh,
  buildAnchorPeg,
  buildBubbleMesh,
  buildCandyMesh,
  buildGoldenStarMesh,
  buildMagicHatMesh,
  buildSpikeBarMesh,
  buildToyBoxEnvironment,
  Spider3D,
  type CandySkinId,
} from './props3d';
import {
  CTR_GAME_ID,
  CTR_SHOP_SPEC,
  getEquippedCandySkin,
  getEquippedOmNomHat,
  getEquippedSliceStyle,
  ownsPowerUp,
} from './shop';

interface RopeNode {
  x: number;
  y: number;
  px: number;
  py: number;
}

interface ActiveRope {
  anchorX: number;
  anchorY: number;
  length: number;
  autoRadius?: number;
  attached: boolean;
  cut: boolean;
  nodes: RopeNode[];
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  peg: THREE.Group;
  spider?: {
    rig: Spider3D;
    t: number; // 0 at anchor -> 1 at candy
    falling: boolean;
    vx: number;
    vy: number;
  };
}

interface CutRopeHalf {
  nodes: RopeNode[];
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  age: number;
}

interface ActiveBubble {
  x: number;
  y: number;
  captured: boolean;
  popped: boolean;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

interface ActiveCushion {
  x: number;
  y: number;
  angle: number;
  group: THREE.Group;
  bellows: THREE.Group;
  squeeze: number;
}

interface ActiveHatPair {
  x1: number;
  y1: number;
  a1: number;
  x2: number;
  y2: number;
  a2: number;
  color: number;
  mesh1: THREE.Group;
  mesh2: THREE.Group;
  cooldown: number;
}

interface ActiveSpike {
  x: number;
  y: number;
  width: number;
  angle: number;
  mesh: THREE.Group;
}

interface ActiveStar {
  x: number;
  y: number;
  collected: boolean;
  collectAnim: number;
  mesh: THREE.Group;
}

const GRAVITY = -16.5;
const CANDY_RADIUS = 0.44;
const ROPE_SEGMENTS = 10;

function segsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const ccw = (p1x: number, p1y: number, p2x: number, p2y: number, p3x: number, p3y: number): boolean =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  return (
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
  );
}

function makeRopeMesh(nodes: RopeNode[], mat: THREE.MeshStandardMaterial): THREE.Mesh {
  const pts = nodes.map((n) => new THREE.Vector3(n.x, n.y, 0));
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, Math.max(8, nodes.length * 2), 0.055, 7, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

function updateRopeGeometry(mesh: THREE.Mesh, nodes: RopeNode[]): void {
  const pts = nodes.map((n) => new THREE.Vector3(n.x, n.y, 0));
  const curve = new THREE.CatmullRomCurve3(pts);
  const nextGeo = new THREE.TubeGeometry(curve, Math.max(8, nodes.length * 2), 0.055, 7, false);
  mesh.geometry.dispose();
  mesh.geometry = nextGeo;
}

export const cutTheRope3DGame: GameModule = {
  shop: CTR_SHOP_SPEC,

  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    // Give brand-new players a small starter coin pouch if completely empty
    if (shop.wallet(CTR_GAME_ID) === 0 && shop.stat(CTR_GAME_ID, 'init') === 0) {
      shop.earn(CTR_GAME_ID, 40);
      shop.addStat(CTR_GAME_ID, 'init', 1);
    }

    const stage = new Stage3D({
      container,
      fov: 38,
      near: 0.2,
      far: 60,
      background: 0x0b1a36,
      exposure: 1.08,
      environmentIntensity: 0.65,
      bloom: { strength: 0.5, radius: 0.5, threshold: 1.05 },
      maxDpr: 1.5,
    });

    // Camera positioned looking warmly into the miniature cardboard toy-box
    const baseCamPos = new THREE.Vector3(0, 0.05, 17.6);
    stage.camera.position.copy(baseCamPos);
    stage.camera.lookAt(0, -0.1, 0);

    // Warm studio toy-box light rig (1 shadow-casting directional key + warm hemisphere + rim)
    const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x1c3a30, 0.95);
    stage.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xe4f0ff, 2.3);
    key.position.set(5.2, 8.8, 10.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.025;
    const sc = key.shadow.camera;
    sc.near = 2;
    sc.far = 28;
    sc.left = -7.5;
    sc.right = 7.5;
    sc.top = 8.0;
    sc.bottom = -8.0;
    stage.scene.add(key);

    const rim = new THREE.DirectionalLight(0xffc870, 1.3);
    rim.position.set(-7, 2.5, 4.5);
    stage.scene.add(rim);

    // Miniature cardboard diorama & Nib rig
    const { pedestal } = buildToyBoxEnvironment(stage.scene);
    const omNom = new SnapperRig3D();
    stage.scene.add(omNom.root);

    // Pooled 3D burst particles & swipe ribbon trail
    const particles = new ParticlePool3D(stage.scene, 260);
    const sliceTrail = new RibbonTrail3D(stage.scene, 22);
    const feel = new Feel3D();

    // Dynamic level container
    const levelGroup = new THREE.Group();
    stage.scene.add(levelGroup);

    // Candy container (rebuilt when skin swaps)
    const candyRoot = new THREE.Group();
    stage.scene.add(candyRoot);
    let currentCandySkin: CandySkinId = getEquippedCandySkin();
    let candyVisual = buildCandyMesh(currentCandySkin);
    candyRoot.add(candyVisual);

    // Hint Fireflies 3D visual (when player triggers Hint Power-Up)
    const fireflyGroup = new THREE.Group();
    fireflyGroup.visible = false;
    const fireflyMeshes: THREE.Mesh[] = [];
    const ffMat = new THREE.MeshBasicMaterial({ color: 0xffe860 });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), ffMat);
      fireflyMeshes.push(m);
      fireflyGroup.add(m);
    }
    stage.scene.add(fireflyGroup);

    // Bespoke Kraft-Paper Toy-Box HUD Overlay (world-styled, zero generic dark cards!)
    const hud = document.createElement('div');
    hud.style.cssText = `
      position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column;
      justify-content:space-between; padding:10px 12px; font-family:'Sniglet',sans-serif; z-index:8;
    `;
    hud.innerHTML = `
      <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:8px; pointer-events:none;">
        <div style="pointer-events:auto; display:flex; align-items:center; gap:6px; background:#eaf6e0; color:#12261e; border:2.5px solid #1c3a30; border-radius:12px; padding:4px 8px; box-shadow:0 4px 0 #1c3a30;">
          <button id="ctr-prev" style="border:none; background:#bfe0a8; color:#12261e; font-family:inherit; font-size:0.95rem; width:26px; height:26px; border-radius:7px; cursor:pointer;">&#9664;</button>
          <div style="line-height:1.1; min-width:86px; text-align:center;">
            <div id="ctr-lv-tag" style="font-size:0.86rem; color:#d8304a;">LV 1 / 12</div>
            <div id="ctr-lv-name" style="font-size:0.68rem; color:#3f6a4a; font-family:'Sniglet',sans-serif; font-weight:600;">First Slice</div>
          </div>
          <button id="ctr-next" style="border:none; background:#bfe0a8; color:#12261e; font-family:inherit; font-size:0.95rem; width:26px; height:26px; border-radius:7px; cursor:pointer;">&#9654;</button>
        </div>

        <div id="ctr-stars" style="display:flex; gap:5px; background:#eaf6e0; border:2.5px solid #1c3a30; border-radius:999px; padding:5px 10px; box-shadow:0 4px 0 #1c3a30;">
          <span class="ctr-st" data-i="0" style="font-size:1.25rem; color:#9ab8a0; transition:transform 0.25s cubic-bezier(.34,1.56,.64,1);">★</span>
          <span class="ctr-st" data-i="1" style="font-size:1.25rem; color:#9ab8a0; transition:transform 0.25s cubic-bezier(.34,1.56,.64,1);">★</span>
          <span class="ctr-st" data-i="2" style="font-size:1.25rem; color:#9ab8a0; transition:transform 0.25s cubic-bezier(.34,1.56,.64,1);">★</span>
        </div>

        <div style="pointer-events:auto; display:flex; align-items:center; gap:6px;">
          <div id="ctr-coins" style="background:#ffd23f; color:#12261e; border:2.5px solid #1c3a30; border-radius:10px; padding:4px 9px; font-size:0.85rem; box-shadow:0 4px 0 #1c3a30;">40 🍬</div>
          <button id="ctr-reset" title="Restart (R)" style="width:36px; height:36px; background:#eaf6e0; color:#12261e; border:2.5px solid #1c3a30; border-radius:10px; font-size:1.1rem; box-shadow:0 4px 0 #1c3a30; cursor:pointer;">↻</button>
        </div>
      </div>

      <div style="display:flex; align-items:flex-end; justify-content:space-between; gap:8px; pointer-events:none;">
        <div id="ctr-tip" style="max-width:68%; background:rgba(234,246,224,0.94); color:#12261e; border:2px solid #1c3a30; border-radius:10px; padding:5px 10px; font-family:'Sniglet',sans-serif; font-size:0.75rem; font-weight:600; box-shadow:0 3px 0 rgba(28,58,48,0.65);">
          Swipe across the rope to drop the candy!
        </div>
        <div style="pointer-events:auto; display:flex; gap:6px;">
          <button id="ctr-tele" style="display:none; background:#a855f7; color:#fff; border:2.5px solid #3d1866; border-radius:10px; padding:5px 9px; font-family:inherit; font-size:0.78rem; box-shadow:0 4px 0 #3d1866; cursor:pointer;">✨ Nudge</button>
          <button id="ctr-hint" style="display:none; background:#ffbe2e; color:#12261e; border:2.5px solid #1c3a30; border-radius:10px; padding:5px 9px; font-family:inherit; font-size:0.78rem; box-shadow:0 4px 0 #1c3a30; cursor:pointer;">💡 Hint</button>
        </div>
      </div>
    `;
    container.appendChild(hud);

    const elLvTag = hud.querySelector('#ctr-lv-tag') as HTMLElement;
    const elLvName = hud.querySelector('#ctr-lv-name') as HTMLElement;
    const elTip = hud.querySelector('#ctr-tip') as HTMLElement;
    const elCoins = hud.querySelector('#ctr-coins') as HTMLElement;
    const elTele = hud.querySelector('#ctr-tele') as HTMLButtonElement;
    const elHint = hud.querySelector('#ctr-hint') as HTMLButtonElement;
    const starEls = Array.from(hud.querySelectorAll<HTMLElement>('.ctr-st'));

    // Simulation state
    let levelIdx = 0;
    let level: CtrLevelDef = CTR_LEVELS[0];
    let candyPos = new THREE.Vector2();
    let candyVel = new THREE.Vector2();
    let candyRotZ = 0;
    let candyAngVel = 0;
    let candyAlive = true;
    let outcome: 'playing' | 'won' | 'lost' = 'playing';
    let outcomeTimer = 0;
    let levelElapsed = 0;
    let starsCollected = 0;
    let telekinesisTimer = 0;
    let hintTimer = 0;
    let pointerParallaxX = 0;
    let pointerParallaxY = 0;

    let ropes: ActiveRope[] = [];
    let cutHalves: CutRopeHalf[] = [];
    let bubbles: ActiveBubble[] = [];
    let cushions: ActiveCushion[] = [];
    let hats: ActiveHatPair[] = [];
    let spikes: ActiveSpike[] = [];
    let stars: ActiveStar[] = [];

    const syncHud = (): void => {
      elLvTag.textContent = `LV ${level.id} / ${CTR_LEVELS.length}`;
      elLvName.textContent = `${level.boxName} · ${level.name}`;
      elTip.textContent = level.tip;
      elCoins.textContent = `${shop.wallet(CTR_GAME_ID)} 🍬`;
      starEls.forEach((s, i) => {
        const on = i < starsCollected;
        s.style.color = on ? '#ffbe18' : '#9ab8a0';
        s.style.transform = on ? 'scale(1.24)' : 'scale(1)';
        s.style.textShadow = on ? '0 2px 0 #7a4200' : 'none';
      });
      elTele.style.display = ownsPowerUp('pwr-telekinesis') ? 'inline-block' : 'none';
      elHint.style.display = ownsPowerUp('pwr-fireflies') ? 'inline-block' : 'none';
      elTele.style.opacity = telekinesisTimer > 0 ? '1' : '0.92';
      elTele.textContent = telekinesisTimer > 0 ? `✨ ${telekinesisTimer.toFixed(1)}s` : '✨ Nudge';
    };

    const applyCosmetics = (): void => {
      const nextCandy = getEquippedCandySkin();
      if (nextCandy !== currentCandySkin) {
        currentCandySkin = nextCandy;
        candyRoot.remove(candyVisual);
        candyVisual.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.geometry.dispose();
            (o.material as THREE.Material).dispose();
          }
        });
        candyVisual = buildCandyMesh(currentCandySkin);
        candyRoot.add(candyVisual);
      }
      omNom.setHat(getEquippedOmNomHat());
      sliceTrail.setStyle(getEquippedSliceStyle());
      syncHud();
    };

    const clearLevelObjects = (): void => {
      while (levelGroup.children.length > 0) {
        const ch = levelGroup.children[0];
        levelGroup.remove(ch);
        ch.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.geometry.dispose();
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach((m) => m.dispose());
          }
        });
      }
      ropes = [];
      cutHalves = [];
      bubbles = [];
      cushions = [];
      hats = [];
      spikes = [];
      stars = [];
      particles.clear();
      sliceTrail.clear();
      fireflyGroup.visible = false;
      hintTimer = 0;
      telekinesisTimer = 0;
    };

    const loadLevel = (idx: number): void => {
      levelIdx = ((idx % CTR_LEVELS.length) + CTR_LEVELS.length) % CTR_LEVELS.length;
      level = CTR_LEVELS[levelIdx];
      clearLevelObjects();

      candyPos.set(level.candy.x, level.candy.y);
      candyVel.set(0, 0);
      candyRotZ = 0;
      candyAngVel = 0;
      candyAlive = true;
      candyRoot.visible = true;
      candyRoot.position.set(candyPos.x, candyPos.y, 0);
      outcome = 'playing';
      outcomeTimer = 0;
      levelElapsed = 0;
      starsCollected = 0;
      feel.reset();

      // Place Nib & his pedestal
      omNom.root.position.set(level.omNom.x, level.omNom.y, 0);
      pedestal.position.set(level.omNom.x, level.omNom.y - 0.84, 0);
      omNom.setState('idle');

      // Build ropes & anchor pegs
      for (const rd of level.ropes) {
        const peg = buildAnchorPeg(rd.autoRadius);
        peg.position.set(rd.x, rd.y, -0.04);
        levelGroup.add(peg);

        const attached = !rd.autoRadius;
        const nodes: RopeNode[] = [];
        for (let i = 0; i <= ROPE_SEGMENTS; i++) {
          const t = i / ROPE_SEGMENTS;
          const nx = THREE.MathUtils.lerp(rd.x, candyPos.x, t);
          const ny = THREE.MathUtils.lerp(rd.y, candyPos.y, t);
          nodes.push({ x: nx, y: ny, px: nx, py: ny });
        }

        const mat = new THREE.MeshStandardMaterial({
          color: 0x3f8f2c,
          roughness: 0.82,
          metalness: 0.05,
        });
        const mesh = makeRopeMesh(nodes, mat);
        mesh.visible = attached;
        levelGroup.add(mesh);

        const rope: ActiveRope = {
          anchorX: rd.x,
          anchorY: rd.y,
          length: rd.length,
          autoRadius: rd.autoRadius,
          attached,
          cut: false,
          nodes,
          mesh,
          mat,
          peg,
        };

        if (rd.hasSpider && attached) {
          const rig = new Spider3D();
          rig.root.position.set(rd.x, rd.y, 0.14);
          levelGroup.add(rig.root);
          rope.spider = { rig, t: 0.05, falling: false, vx: 0, vy: 0 };
        }
        ropes.push(rope);
      }

      // Build 3 Golden Stars
      for (const sd of level.stars) {
        const mesh = buildGoldenStarMesh();
        mesh.position.set(sd.x, sd.y, 0);
        levelGroup.add(mesh);
        stars.push({ x: sd.x, y: sd.y, collected: false, collectAnim: 0, mesh });
      }

      // Build Iridescent Bubbles
      for (const bd of level.bubbles ?? []) {
        const { mesh, material } = buildBubbleMesh();
        mesh.position.set(bd.x, bd.y, 0);
        levelGroup.add(mesh);
        bubbles.push({ x: bd.x, y: bd.y, captured: false, popped: false, mesh, mat: material });
      }

      // Build Rubber Air Cushions
      for (const cd of level.cushions ?? []) {
        const { group, bellows } = buildAirCushionMesh();
        group.position.set(cd.x, cd.y, 0);
        group.rotation.z = cd.angle;
        levelGroup.add(group);
        cushions.push({ x: cd.x, y: cd.y, angle: cd.angle, group, bellows, squeeze: 0 });
      }

      // Build Linked Teleportation Hats
      for (const hd of level.hats ?? []) {
        const mesh1 = buildMagicHatMesh(hd.color);
        mesh1.position.set(hd.x1, hd.y1, 0);
        mesh1.rotation.z = hd.a1 - Math.PI / 2;
        const mesh2 = buildMagicHatMesh(hd.color);
        mesh2.position.set(hd.x2, hd.y2, 0);
        mesh2.rotation.z = hd.a2 - Math.PI / 2;
        levelGroup.add(mesh1, mesh2);
        hats.push({
          ...hd,
          mesh1,
          mesh2,
          cooldown: 0,
        });
      }

      // Build Spike Rails
      for (const sp of level.spikes ?? []) {
        const mesh = buildSpikeBarMesh(sp.width);
        mesh.position.set(sp.x, sp.y, 0);
        mesh.rotation.z = sp.angle ?? 0;
        levelGroup.add(mesh);
        spikes.push({ x: sp.x, y: sp.y, width: sp.width, angle: sp.angle ?? 0, mesh });
      }

      applyCosmetics();
      syncHud();
    };

    const spawnCutHalves = (rope: ActiveRope, cutSegIdx: number): void => {
      const split = Math.max(1, Math.min(rope.nodes.length - 2, cutSegIdx));
      const topNodes = rope.nodes.slice(0, split + 1).map((n) => ({ ...n }));
      const botNodes = rope.nodes.slice(split).map((n) => ({ ...n }));
      for (const part of [topNodes, botNodes]) {
        if (part.length < 2) continue;
        const mat = new THREE.MeshStandardMaterial({
          color: 0x3f8f2c,
          roughness: 0.84,
          transparent: true,
          opacity: 1,
        });
        const mesh = makeRopeMesh(part, mat);
        levelGroup.add(mesh);
        cutHalves.push({ nodes: part, mesh, mat, age: 0 });
      }
    };

    const triggerFail = (reason: 'drop' | 'spike' | 'spider'): void => {
      if (outcome !== 'playing') return;
      outcome = 'lost';
      outcomeTimer = 0;
      candyAlive = false;
      candyRoot.visible = false;
      audio.play(reason === 'spike' ? 'crack' : 'hurt');
      haptics.error();
      feel.addTrauma(reason === 'spike' ? 0.5 : 0.25);
      if (reason === 'spike') feel.hitStop(0.06, 0.08);
      omNom.setState(reason === 'spider' ? 'startled' : 'sad');
      particles.burst({
        x: candyPos.x,
        y: candyPos.y,
        z: 0.2,
        count: reason === 'spike' ? 28 : 14,
        color: reason === 'spike' ? 0xe8263b : 0xffd23f,
        colorAlt: 0xfff5e4,
      });
    };

    const triggerWin = (): void => {
      if (outcome !== 'playing') return;
      outcome = 'won';
      outcomeTimer = 0;
      candyAlive = false;
      candyRoot.visible = false;
      omNom.setState('chew');
      audio.play('chomp');
      window.setTimeout(() => audio.play('victory'), 240);
      haptics.success();
      feel.addTrauma(0.28);
      particles.burst({
        x: omNom.root.position.x,
        y: omNom.root.position.y + 0.35,
        z: 0.4,
        count: 30,
        color: 0xffd23f,
        colorAlt: 0x67cc36,
        speedMax: 5.5,
      });
    };

    // Pointer slicing & gadget tapping
    let slicing = false;
    let lastWorld = new THREE.Vector3();
    let curWorld = new THREE.Vector3();

    const tryTapGadgets = (wx: number, wy: number): boolean => {
      // 1. Pop bubbles
      for (const b of bubbles) {
        if (b.popped) continue;
        if (Math.hypot(wx - b.x, wy - b.y) < 1.05) {
          b.popped = true;
          b.mesh.visible = false;
          audio.play('marblePop');
          haptics.light();
          particles.burst({
            x: b.x,
            y: b.y,
            z: 0.2,
            count: 20,
            color: 0x8ae8ff,
            colorAlt: 0xffb8f0,
            gravity: -2.0,
          });
          return true;
        }
      }
      // 2. Squeeze rubber air cushions
      for (const c of cushions) {
        if (Math.hypot(wx - c.x, wy - c.y) < 1.0) {
          c.squeeze = 1;
          audio.play('swish');
          haptics.light();
          const dx = Math.cos(c.angle);
          const dy = Math.sin(c.angle);
          particles.burst({
            x: c.x + dx * 0.55,
            y: c.y + dy * 0.55,
            z: 0.1,
            count: 14,
            color: 0xe6f8ff,
            colorAlt: 0xffffff,
            speedMin: 2.2,
            speedMax: 4.5,
            gravity: 0,
          });
          // Apply directional impulse if candy is in the puff cone
          const relX = candyPos.x - c.x;
          const relY = candyPos.y - c.y;
          const along = relX * dx + relY * dy;
          const perp = Math.abs(-relX * dy + relY * dx);
          if (along > -0.3 && along < 6.4 && perp < 1.85) {
            const strength = (1 - Math.max(0, along) / 7.2) * 11.2;
            candyVel.x += dx * strength;
            candyVel.y += dy * strength;
            candyAngVel += (Math.random() - 0.5) * 6;
            feel.addTrauma(0.18);
          }
          return true;
        }
      }
      return false;
    };

    const cutRopesAlongSegment = (ax: number, ay: number, bx: number, by: number): void => {
      if (Math.hypot(bx - ax, by - ay) < 0.04) return;
      for (const rope of ropes) {
        if (!rope.attached || rope.cut) continue;
        for (let i = 0; i < rope.nodes.length - 1; i++) {
          const n0 = rope.nodes[i];
          const n1 = rope.nodes[i + 1];
          if (segsIntersect(ax, ay, bx, by, n0.x, n0.y, n1.x, n1.y)) {
            rope.cut = true;
            rope.attached = false;
            rope.mesh.visible = false;
            spawnCutHalves(rope, i);
            audio.play('slice');
            haptics.light();
            feel.addTrauma(0.12);
            const mx = (n0.x + n1.x) * 0.5;
            const my = (n0.y + n1.y) * 0.5;
            particles.burst({
              x: mx,
              y: my,
              z: 0.2,
              count: 12,
              color: 0xffe4a0,
              colorAlt: 0x3f8f2c,
              speedMax: 3.6,
            });
            if (rope.spider && !rope.spider.falling) {
              rope.spider.falling = true;
              rope.spider.vx = (Math.random() - 0.5) * 3.2;
              rope.spider.vy = 2.4;
            }
            break;
          }
        }
      }
    };

    const dom = stage.renderer.domElement;
    const onPointerDown = (e: PointerEvent): void => {
      audio.unlock();
      stage.screenToWorldZ(e.clientX, e.clientY, 0, curWorld);
      lastWorld.copy(curWorld);
      if (outcome !== 'playing') return;

      if (telekinesisTimer > 0) {
        const dx = curWorld.x - candyPos.x;
        const dy = curWorld.y - candyPos.y;
        const len = Math.hypot(dx, dy) || 1;
        candyVel.x += (dx / len) * 6.5;
        candyVel.y += (dy / len) * 6.5;
        particles.burst({ x: candyPos.x, y: candyPos.y, z: 0.3, count: 14, color: 0xa855f7, colorAlt: 0x38bdf8 });
        audio.play('boost');
        return;
      }

      if (tryTapGadgets(curWorld.x, curWorld.y)) return;
      slicing = true;
      sliceTrail.push(curWorld.x, curWorld.y, 0.35);
      dom.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent): void => {
      const rect = dom.getBoundingClientRect();
      pointerParallaxX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      pointerParallaxY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;

      if (!slicing || outcome !== 'playing') return;
      stage.screenToWorldZ(e.clientX, e.clientY, 0, curWorld);
      sliceTrail.push(curWorld.x, curWorld.y, 0.35);
      cutRopesAlongSegment(lastWorld.x, lastWorld.y, curWorld.x, curWorld.y);
      lastWorld.copy(curWorld);
    };

    const onPointerUp = (): void => {
      slicing = false;
    };

    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.code === 'KeyR') {
        audio.play('tap');
        loadLevel(levelIdx);
      } else if (e.code === 'ArrowRight') {
        audio.play('tap');
        loadLevel(levelIdx + 1);
      } else if (e.code === 'ArrowLeft') {
        audio.play('tap');
        loadLevel(levelIdx - 1);
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);

    // HUD button listeners
    hud.querySelector('#ctr-prev')?.addEventListener('click', () => {
      audio.play('tap');
      loadLevel(levelIdx - 1);
    });
    hud.querySelector('#ctr-next')?.addEventListener('click', () => {
      audio.play('tap');
      loadLevel(levelIdx + 1);
    });
    hud.querySelector('#ctr-reset')?.addEventListener('click', () => {
      audio.play('tap');
      loadLevel(levelIdx);
    });
    elTele.addEventListener('click', () => {
      if (!ownsPowerUp('pwr-telekinesis')) return;
      telekinesisTimer = 3.0;
      audio.play('powerPellet');
      syncHud();
    });
    elHint.addEventListener('click', () => {
      if (!ownsPowerUp('pwr-fireflies')) return;
      hintTimer = 4.5;
      fireflyGroup.visible = true;
      audio.play('coin');
    });

    // Fixed 60 Hz XPBD physics simulation
    const stepFixed = (dt: number): void => {
      if (outcome !== 'playing') {
        outcomeTimer += dt;
        if (outcome === 'won' && outcomeTimer >= 1.35) {
          outcomeTimer = -999;
          const timeBonus = Math.max(0, Math.round(180 - levelElapsed * 6));
          const score = 500 + starsCollected * 350 + timeBonus;
          const coinsEarned = 18 + starsCollected * 12;
          const medal = starsCollected === 3 ? '3 Stars ★' : `${starsCollected}/3 Stars`;
          callbacks.onScore(score);
          callbacks.onGameOver({
            score,
            won: true,
            medal,
            coins: coinsEarned,
            label: `${level.boxName} · Lv ${level.id}`,
            nextLevel: () => loadLevel(levelIdx + 1),
          });
        } else if (outcome === 'lost' && outcomeTimer >= 1.05) {
          outcomeTimer = -999;
          // Auto-reset cleanly so puzzle flow stays snappy, or allow retry
          loadLevel(levelIdx);
        }
        return;
      }

      levelElapsed += dt;
      if (telekinesisTimer > 0) {
        telekinesisTimer = Math.max(0, telekinesisTimer - dt);
        if (telekinesisTimer === 0) syncHud();
      }
      if (hintTimer > 0) {
        hintTimer = Math.max(0, hintTimer - dt);
        if (hintTimer === 0) fireflyGroup.visible = false;
      }

      if (!candyAlive) return;

      // Check active bubble capture & buoyancy
      let inBubble: ActiveBubble | null = null;
      for (const b of bubbles) {
        if (b.popped) continue;
        if (!b.captured && Math.hypot(candyPos.x - b.x, candyPos.y - b.y) < 0.96) {
          b.captured = true;
          audio.play('hop');
          haptics.light();
        }
        if (b.captured) inBubble = b;
      }

      // Integrate candy forces
      const ay = inBubble ? -GRAVITY * 0.48 : GRAVITY;
      candyVel.y += ay * dt;
      if (inBubble) {
        candyVel.x *= Math.pow(0.955, dt * 60);
        candyVel.y = THREE.MathUtils.clamp(candyVel.y, -2.2, 3.35);
      } else {
        candyVel.x *= Math.pow(0.996, dt * 60);
        candyVel.y *= Math.pow(0.996, dt * 60);
      }
      candyPos.x += candyVel.x * dt;
      candyPos.y += candyVel.y * dt;
      candyRotZ += candyAngVel * dt;
      candyAngVel *= 0.985;

      // Auto-attach rings
      for (const rope of ropes) {
        if (!rope.attached && !rope.cut && rope.autoRadius) {
          const d = Math.hypot(candyPos.x - rope.anchorX, candyPos.y - rope.anchorY);
          if (d <= rope.autoRadius) {
            rope.attached = true;
            rope.length = Math.max(1.2, d);
            rope.mesh.visible = true;
            const ring = rope.peg.getObjectByName('autoRing');
            if (ring) ring.visible = false;
            for (let i = 0; i <= ROPE_SEGMENTS; i++) {
              const t = i / ROPE_SEGMENTS;
              const nx = THREE.MathUtils.lerp(rope.anchorX, candyPos.x, t);
              const ny = THREE.MathUtils.lerp(rope.anchorY, candyPos.y, t);
              rope.nodes[i].x = rope.nodes[i].px = nx;
              rope.nodes[i].y = rope.nodes[i].py = ny;
            }
            audio.play('marbleClick');
            haptics.light();
          }
        }
      }

      // XPBD multi-rope taut constraint & realistic pendulum swing
      const prevCandyX = candyPos.x;
      const prevCandyY = candyPos.y;
      for (let iter = 0; iter < 10; iter++) {
        for (const rope of ropes) {
          if (!rope.attached) continue;
          const dx = candyPos.x - rope.anchorX;
          const dy = candyPos.y - rope.anchorY;
          const dist = Math.hypot(dx, dy) || 1e-5;
          if (dist > rope.length) {
            const corr = dist - rope.length;
            const nx = dx / dist;
            const ny = dy / dist;
            candyPos.x -= nx * corr;
            candyPos.y -= ny * corr;
          }
        }
      }

      // Project velocity tangentially onto taut ropes (eliminates artificial bounce/energy drift)
      for (const rope of ropes) {
        if (!rope.attached) continue;
        const dx = candyPos.x - rope.anchorX;
        const dy = candyPos.y - rope.anchorY;
        const dist = Math.hypot(dx, dy) || 1e-5;
        if (dist >= rope.length - 0.02) {
          const nx = dx / dist;
          const ny = dy / dist;
          const vn = candyVel.x * nx + candyVel.y * ny;
          if (vn > 0) {
            candyVel.x -= vn * nx;
            candyVel.y -= vn * ny;
            candyAngVel += (candyVel.x * 0.08 - candyAngVel) * 0.1;
          }
        }
      }

      // Keep candy gently inside left/right cardboard walls
      if (candyPos.x < -4.35) {
        candyPos.x = -4.35;
        candyVel.x = Math.abs(candyVel.x) * 0.55;
      } else if (candyPos.x > 4.35) {
        candyPos.x = 4.35;
        candyVel.x = -Math.abs(candyVel.x) * 0.55;
      }
      if (candyPos.y > 5.75 && inBubble) {
        candyPos.y = 5.75;
        candyVel.y = Math.min(0, candyVel.y);
      }

      // Sync captured bubble position
      if (inBubble) {
        inBubble.x = candyPos.x;
        inBubble.y = candyPos.y;
      }

      // Update rope visual node chains (Verlet sag + taut color shift)
      const tensionColor = new THREE.Color();
      const hempColor = new THREE.Color(0xb98a52);
      const redColor = new THREE.Color(0xe6362c);

      for (const rope of ropes) {
        if (!rope.attached) continue;
        const segLen = rope.length / ROPE_SEGMENTS;
        for (let i = 1; i < ROPE_SEGMENTS; i++) {
          const n = rope.nodes[i];
          const vx = (n.x - n.px) * 0.92;
          const vy = (n.y - n.py) * 0.92;
          n.px = n.x;
          n.py = n.y;
          n.x += vx;
          n.y += vy + GRAVITY * 0.35 * dt * dt;
        }
        rope.nodes[0].x = rope.anchorX;
        rope.nodes[0].y = rope.anchorY;
        rope.nodes[ROPE_SEGMENTS].x = candyPos.x;
        rope.nodes[ROPE_SEGMENTS].y = candyPos.y;

        for (let k = 0; k < 8; k++) {
          for (let i = 0; i < ROPE_SEGMENTS; i++) {
            const a = rope.nodes[i];
            const b = rope.nodes[i + 1];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy) || 1e-5;
            const diff = (d - segLen) / d;
            if (i === 0) {
              b.x -= dx * diff;
              b.y -= dy * diff;
            } else if (i === ROPE_SEGMENTS - 1) {
              a.x += dx * diff;
              a.y += dy * diff;
            } else {
              a.x += dx * diff * 0.5;
              a.y += dy * diff * 0.5;
              b.x -= dx * diff * 0.5;
              b.y -= dy * diff * 0.5;
            }
          }
        }

        // Tension-reactive hemp → crimson tint
        const actualDist = Math.hypot(candyPos.x - rope.anchorX, candyPos.y - rope.anchorY);
        const tension = THREE.MathUtils.clamp((actualDist / rope.length - 0.92) / 0.12, 0, 1);
        tensionColor.copy(hempColor).lerp(redColor, tension * 0.85);
        rope.mat.color.copy(tensionColor);

        // Spider climbing toward candy
        if (rope.spider && !rope.spider.falling) {
          rope.spider.t += dt * 0.21;
          const idxF = Math.min(ROPE_SEGMENTS - 0.001, rope.spider.t * ROPE_SEGMENTS);
          const idx = Math.floor(idxF);
          const frac = idxF - idx;
          const n0 = rope.nodes[idx];
          const n1 = rope.nodes[Math.min(ROPE_SEGMENTS, idx + 1)];
          rope.spider.rig.root.position.set(
            THREE.MathUtils.lerp(n0.x, n1.x, frac),
            THREE.MathUtils.lerp(n0.y, n1.y, frac),
            0.14,
          );
          rope.spider.rig.animateWalk(levelElapsed);
          if (rope.spider.t >= 0.94) {
            triggerFail('spider');
            return;
          }
        }
      }

      // Falling cut spiders
      for (const rope of ropes) {
        if (rope.spider && rope.spider.falling) {
          rope.spider.vy += GRAVITY * dt;
          rope.spider.rig.root.position.x += rope.spider.vx * dt;
          rope.spider.rig.root.position.y += rope.spider.vy * dt;
          rope.spider.rig.root.rotation.z += dt * 7;
        }
      }

      // Recoiling cut rope halves
      for (let h = cutHalves.length - 1; h >= 0; h--) {
        const ch = cutHalves[h];
        ch.age += dt;
        for (const n of ch.nodes) {
          const vx = (n.x - n.px) * 0.94;
          const vy = (n.y - n.py) * 0.94;
          n.px = n.x;
          n.py = n.y;
          n.x += vx;
          n.y += vy + GRAVITY * 0.6 * dt * dt;
        }
        ch.mat.opacity = Math.max(0, 1 - ch.age / 0.55);
        if (ch.age >= 0.55) {
          levelGroup.remove(ch.mesh);
          ch.mesh.geometry.dispose();
          ch.mat.dispose();
          cutHalves.splice(h, 1);
        }
      }

      // Collect Golden Stars
      for (const st of stars) {
        if (st.collected) {
          st.collectAnim = Math.min(1, st.collectAnim + dt * 4.5);
          continue;
        }
        if (Math.hypot(candyPos.x - st.x, candyPos.y - st.y) < 0.88) {
          st.collected = true;
          starsCollected += 1;
          audio.play('coin');
          haptics.light();
          particles.burst({
            x: st.x,
            y: st.y,
            z: 0.25,
            count: 22,
            color: 0xffd236,
            colorAlt: 0xfff8c8,
            speedMax: 4.8,
          });
          syncHud();
        }
      }

      // Linked Magician Teleportation Hats
      for (const hp of hats) {
        if (hp.cooldown > 0) {
          hp.cooldown = Math.max(0, hp.cooldown - dt);
          continue;
        }
        const d1 = Math.hypot(candyPos.x - hp.x1, candyPos.y - hp.y1);
        const d2 = Math.hypot(candyPos.x - hp.x2, candyPos.y - hp.y2);
        const speed = Math.max(3.8, candyVel.length());
        if (d1 < 0.72) {
          candyPos.set(hp.x2 + Math.cos(hp.a2) * 0.72, hp.y2 + Math.sin(hp.a2) * 0.72);
          candyVel.set(Math.cos(hp.a2) * speed, Math.sin(hp.a2) * speed);
          hp.cooldown = 0.45;
          audio.play('yahoo');
          haptics.light();
          particles.burst({ x: hp.x1, y: hp.y1, z: 0.2, count: 16, color: hp.color, colorAlt: 0xffffff });
          particles.burst({ x: hp.x2, y: hp.y2, z: 0.2, count: 16, color: hp.color, colorAlt: 0xffffff });
        } else if (d2 < 0.72) {
          candyPos.set(hp.x1 + Math.cos(hp.a1) * 0.72, hp.y1 + Math.sin(hp.a1) * 0.72);
          candyVel.set(Math.cos(hp.a1) * speed, Math.sin(hp.a1) * speed);
          hp.cooldown = 0.45;
          audio.play('yahoo');
          haptics.light();
          particles.burst({ x: hp.x2, y: hp.y2, z: 0.2, count: 16, color: hp.color, colorAlt: 0xffffff });
          particles.burst({ x: hp.x1, y: hp.y1, z: 0.2, count: 16, color: hp.color, colorAlt: 0xffffff });
        }
      }

      // Spike Rail Hazard Collision (oriented box check)
      for (const sp of spikes) {
        const dx = candyPos.x - sp.x;
        const dy = candyPos.y - sp.y;
        const c = Math.cos(-sp.angle);
        const s = Math.sin(-sp.angle);
        const lx = dx * c - dy * s;
        const ly = dx * s + dy * c;
        if (Math.abs(lx) < sp.width * 0.5 + CANDY_RADIUS * 0.65 && Math.abs(ly) < 0.36 + CANDY_RADIUS * 0.65) {
          triggerFail('spike');
          return;
        }
      }

      // Nib Mouth Catch!
      const distOm = Math.hypot(candyPos.x - level.omNom.x, candyPos.y - (level.omNom.y + 0.15));
      if (distOm < 1.05) {
        triggerWin();
        return;
      }

      // Dropped out of toy-box
      if (candyPos.y < -6.35 || candyPos.y > 7.4 || Math.abs(candyPos.x) > 5.8) {
        triggerFail('drop');
        return;
      }

      // Subtle velocity polish when constraint snapped candy position
      if (Math.hypot(candyPos.x - prevCandyX, candyPos.y - prevCandyY) > 1.8) {
        candyVel.multiplyScalar(0.85);
      }
    };

    // Variable-rate visual rendering & animation step
    const renderStep = (realDt: number, elapsed: number): void => {
      const timeScale = feel.update(realDt, 0.26, 0.032, 2.1);
      stage.setTimeScale(timeScale);

      // Update 3D Candy transform
      candyRoot.position.set(candyPos.x, candyPos.y, 0);
      candyRoot.rotation.z = candyRotZ;
      candyRoot.rotation.y = Math.sin(elapsed * 1.8) * 0.25;

      // Update rope tube meshes & cut halves
      for (const rope of ropes) {
        if (rope.attached) updateRopeGeometry(rope.mesh, rope.nodes);
      }
      for (const ch of cutHalves) updateRopeGeometry(ch.mesh, ch.nodes);

      // Animate Golden Stars
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        if (!st.collected) {
          st.mesh.position.y = st.y + Math.sin(elapsed * 3.1 + i * 1.4) * 0.12;
          st.mesh.rotation.y = elapsed * 1.8 + i;
        } else {
          const s = Math.max(0, 1 - st.collectAnim);
          st.mesh.scale.setScalar(s * (1 + st.collectAnim * 0.6));
          st.mesh.rotation.y += realDt * 12;
          st.mesh.visible = s > 0.02;
        }
      }

      // Animate Iridescent Bubbles
      for (const b of bubbles) {
        if (b.popped) continue;
        b.mat.uniforms.uTime.value = elapsed;
        b.mesh.position.set(b.x, b.y + (b.captured ? 0 : Math.sin(elapsed * 2.4) * 0.08), 0);
      }

      // Animate Air Cushion bellows squash-spring
      for (const c of cushions) {
        c.squeeze = Math.max(0, c.squeeze - realDt * 5.2);
        const sq = Math.sin(c.squeeze * Math.PI);
        c.bellows.scale.set(1 - sq * 0.34, 1 + sq * 0.2, 1 + sq * 0.2);
      }

      // Animate Hint Fireflies orbiting first attached rope or active bubble
      if (fireflyGroup.visible) {
        const targetRope = ropes.find((r) => r.attached && !r.cut);
        const tx = targetRope ? (targetRope.anchorX + candyPos.x) * 0.5 : candyPos.x;
        const ty = targetRope ? (targetRope.anchorY + candyPos.y) * 0.5 : candyPos.y;
        for (let i = 0; i < fireflyMeshes.length; i++) {
          const a = elapsed * 4.2 + (i / fireflyMeshes.length) * Math.PI * 2;
          fireflyMeshes[i].position.set(
            tx + Math.cos(a) * 0.72,
            ty + Math.sin(a * 1.3) * 0.45,
            0.45 + Math.sin(a) * 0.18,
          );
        }
      }

      // Expressive 3D Nib animation & live candy eye tracking
      omNom.update(realDt, candyAlive ? candyRoot.position : null, elapsed);
      particles.update(realDt);
      sliceTrail.update(realDt);

      // Subtle warm toy-box pointer parallax + trauma² camera shake
      const targetCamX = baseCamPos.x + pointerParallaxX * 0.42;
      const targetCamY = baseCamPos.y - pointerParallaxY * 0.28;
      const k = expSmooth(6, realDt);
      stage.camera.position.x = THREE.MathUtils.lerp(stage.camera.position.x, targetCamX, k) + feel.shakeOffset.x;
      stage.camera.position.y = THREE.MathUtils.lerp(stage.camera.position.y, targetCamY, k) + feel.shakeOffset.y;
      stage.camera.position.z = baseCamPos.z + feel.shakeOffset.z;
      stage.camera.lookAt(0, -0.1, 0);
      stage.camera.rotation.z += feel.shakeRoll;
    };

    loadLevel(0);

    return {
      start(): void {
        stage.startLoop({ fixedStep: stepFixed, renderStep }, 1 / 60, 5);
      },
      pause(): void {
        stage.pause();
      },
      resume(): void {
        stage.resume();
      },
      restart(): void {
        loadLevel(levelIdx);
        stage.resume();
      },
      applyCosmetics(): void {
        applyCosmetics();
      },
      destroy(): void {
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('keydown', onKeyDown);
        hud.remove();
        stage.destroy();
      },
    };
  },
};
