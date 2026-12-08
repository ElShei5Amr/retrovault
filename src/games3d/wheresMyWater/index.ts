import * as THREE from 'three';
import { audio } from '../../engine/audio';
import { haptics } from '../../engine/haptics';
import { shop } from '../../engine/shop';
import type { GameCallbacks, GameController, GameModule } from '../../engine/types';
import { Feel3D } from '../../engine3d/feel';
import { ParticlePool3D } from '../../engine3d/particles';
import { Stage3D } from '../../engine3d/stage';
import { WMW_LEVELS, type WmwLevelDef } from './levels';
import {
  getEquippedBubbleColor,
  getEquippedCurtain,
  getEquippedDuck,
  getEquippedTub,
  ownsDigHint,
  WMW_GAME_ID,
  WMW_SHOP_SPEC,
} from './shop';
import { GlowShell3D, AxoGrotto3D } from './axoRig';

// Soil grid cell types
const CELL_EMPTY = 0;
const CELL_DIRT = 1;
const CELL_BEDROCK = 2;
const CELL_ALGAE = 3;

const GRID_W = 46;
const GRID_H = 44;
const X_MIN = -4.6;
const X_MAX = 4.6;
const Y_MIN = -2.6;
const Y_MAX = 5.4;
const CELL_DX = (X_MAX - X_MIN) / GRID_W;
const CELL_DY = (Y_MAX - Y_MIN) / GRID_H;

interface FluidParticle {
  active: boolean;
  kind: 'water' | 'ooze';
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface ActiveDuck {
  x: number;
  y: number;
  hits: number;
  filled: boolean;
  rig: GlowShell3D;
}

interface ActiveSwitch {
  switchX: number;
  switchY: number;
  gateX: number;
  gateY: number;
  gateW: number;
  gateH: number;
  triggered: boolean;
  paddleMesh: THREE.Group;
  gateMesh: THREE.Mesh;
}

interface ActiveValve {
  x: number;
  y: number;
  open: boolean;
  rate: number;
  spawned: number;
  accum: number;
  wheelMesh: THREE.Group;
}

export const wheresMyWater3DGame: GameModule = {
  shop: WMW_SHOP_SPEC,

  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    if (shop.wallet(WMW_GAME_ID) === 0 && shop.stat(WMW_GAME_ID, 'init') === 0) {
      shop.earn(WMW_GAME_ID, 30);
      shop.addStat(WMW_GAME_ID, 'init', 1);
    }

    const stage = new Stage3D({
      container,
      fov: 38,
      near: 0.2,
      far: 60,
      background: 0x14202a,
      exposure: 0.92,
      environmentIntensity: 0.65,
      bloom: { strength: 0.45, radius: 0.45, threshold: 1.0 },
      maxDpr: 1.5,
    });

    stage.camera.position.set(0, -0.05, 17.6);
    stage.camera.lookAt(0, -0.1, 0);

    // Subterranean sewer work-lamp lighting
    stage.scene.add(new THREE.HemisphereLight(0xd8f4ff, 0x2a2018, 1.0));
    const lamp = new THREE.DirectionalLight(0xfff1d8, 1.9);
    lamp.position.set(4.5, 8.5, 11.5);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    const sc = lamp.shadow.camera;
    sc.left = -7;
    sc.right = 7;
    sc.top = 7;
    sc.bottom = -7;
    stage.scene.add(lamp);

    // Dark recessed tunnel backing wall behind carved soil
    const cavityBack = new THREE.Mesh(
      new THREE.PlaneGeometry(10.2, 9.2),
      new THREE.MeshStandardMaterial({ color: 0x3d2515, roughness: 0.96 }),
    );
    cavityBack.position.set(0, 1.4, -0.75);
    cavityBack.receiveShadow = true;
    stage.scene.add(cavityBack);

    // Pip's 3D tiled bathroom recessed at bottom!
    const bathroom = new AxoGrotto3D();
    bathroom.root.position.set(0, -4.25, 0);
    stage.scene.add(bathroom.root);

    // Carveable 3D Soil Cross-Section InstancedMesh (beveled 3D dirt blocks!)
    const totalCells = GRID_W * GRID_H;
    const grid = new Uint8Array(totalCells);
    const soilGeo = new THREE.BoxGeometry(CELL_DX * 1.06, CELL_DY * 1.06, 0.95);
    const soilMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.04 });
    const soilMesh = new THREE.InstancedMesh(soilGeo, soilMat, totalCells);
    soilMesh.castShadow = true;
    soilMesh.receiveShadow = true;
    stage.scene.add(soilMesh);

    // Glossy 3D Fluid Particles InstancedMesh (Water = glowing aqua, Ooze = bioluminescent purple!)
    const MAX_FLUID = 320;
    const fluid: FluidParticle[] = Array.from({ length: MAX_FLUID }, () => ({
      active: false,
      kind: 'water',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
    }));
    const fluidGeo = new THREE.SphereGeometry(0.22, 12, 10);
    const fluidMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const fluidMesh = new THREE.InstancedMesh(fluidGeo, fluidMat, MAX_FLUID);
    fluidMesh.frustumCulled = false;
    stage.scene.add(fluidMesh);

    const levelGroup = new THREE.Group();
    stage.scene.add(levelGroup);

    const particles = new ParticlePool3D(stage.scene, 200);
    const feel = new Feel3D();

    // Brass target intake funnel at bottom of dirt leading to Pip's shower
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc87a3a, metalness: 0.75, roughness: 0.24 });
    const intakeFunnel = new THREE.Group();
    const funnelCone = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.24, 0.45, 16), brassMat);
    const funnelStem = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 12), brassMat);
    funnelStem.position.y = -0.45;
    intakeFunnel.add(funnelCone, funnelStem);
    stage.scene.add(intakeFunnel);

    // Hint dig path glow line
    let hintLine: THREE.Line | null = null;

    // Bespoke Riveted Brass & Ceramic Sewer HUD
    const hud = document.createElement('div');
    hud.style.cssText = `
      position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column;
      justify-content:space-between; padding:10px 12px; font-family:'Baloo 2',sans-serif; z-index:8;
    `;
    hud.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
        <div style="pointer-events:auto; display:flex; align-items:center; gap:5px; background:#182430; color:#dffbff; border:2.5px solid #38e0e8; border-radius:12px; padding:4px 8px; box-shadow:0 4px 0 #05090d;">
          <button id="wmw-prev" style="border:none; background:#24404e; color:#dffbff; width:26px; height:26px; border-radius:7px; font-weight:700; cursor:pointer;">◀</button>
          <div style="text-align:center; min-width:96px; line-height:1.1;">
            <div id="wmw-lv" style="font-size:0.84rem; font-weight:700; color:#5af0c8;">POOL 1 / 6</div>
            <div id="wmw-name" style="font-size:0.68rem; color:#8ab8c8;">First Dig</div>
          </div>
          <button id="wmw-next" style="border:none; background:#24404e; color:#dffbff; width:26px; height:26px; border-radius:7px; font-weight:700; cursor:pointer;">▶</button>
        </div>

        <div id="wmw-ducks" style="display:flex; gap:4px; background:#182430; border:2.5px solid #38e0e8; border-radius:999px; padding:4px 10px; font-size:1.05rem; box-shadow:0 4px 0 #05090d;">
          <span class="wmw-dk" style="opacity:0.35;">🐚</span>
          <span class="wmw-dk" style="opacity:0.35;">🐚</span>
          <span class="wmw-dk" style="opacity:0.35;">🐚</span>
        </div>

        <div style="pointer-events:auto; display:flex; gap:6px; align-items:center;">
          <div id="wmw-fill" style="background:#1ebeff; color:#062333; border:2.5px solid #38e0e8; border-radius:10px; padding:4px 8px; font-weight:700; font-size:0.8rem; box-shadow:0 4px 0 #05090d;">0% 💧</div>
          <button id="wmw-reset" style="width:34px; height:34px; background:#182430; color:#dffbff; border:2.5px solid #38e0e8; border-radius:10px; font-size:1.05rem; box-shadow:0 4px 0 #05090d; cursor:pointer;">↻</button>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:flex-end; gap:8px;">
        <div id="wmw-tip" style="max-width:72%; background:rgba(24,36,48,0.92); color:#dffbff; border:2px solid #38e0e8; border-radius:10px; padding:5px 9px; font-size:0.74rem; font-weight:600;">
          Dig through the soil to guide water to Pip!
        </div>
        <button id="wmw-hint" style="pointer-events:auto; display:none; background:#1e3a5f; color:#67e8ff; border:2.5px solid #67e8ff; border-radius:10px; padding:5px 10px; font-family:inherit; font-weight:700; font-size:0.76rem; cursor:pointer;">💡 Blueprint</button>
      </div>
    `;
    container.appendChild(hud);

    const elLv = hud.querySelector('#wmw-lv') as HTMLElement;
    const elName = hud.querySelector('#wmw-name') as HTMLElement;
    const elTip = hud.querySelector('#wmw-tip') as HTMLElement;
    const elFill = hud.querySelector('#wmw-fill') as HTMLElement;
    const elHintBtn = hud.querySelector('#wmw-hint') as HTMLButtonElement;
    const duckIcons = Array.from(hud.querySelectorAll<HTMLElement>('.wmw-dk'));

    // Simulation state
    let levelIdx = 0;
    let level: WmwLevelDef = WMW_LEVELS[0];
    let waterDelivered = 0;
    const WATER_GOAL = 22;
    let dryTimer = 0;
    let outcome: 'playing' | 'won' | 'lost' = 'playing';
    let outcomeTimer = 0;
    let collectibleMesh: THREE.Mesh | null = null;
    let collectibleFound = false;

    let ducks: ActiveDuck[] = [];
    let switches: ActiveSwitch[] = [];
    let valves: ActiveValve[] = [];

    const dummy = new THREE.Object3D();
    const tmpCol = new THREE.Color();

    const cellIdx = (gx: number, gy: number): number => gy * GRID_W + gx;
    const worldToGrid = (wx: number, wy: number): { gx: number; gy: number } => ({
      gx: Math.floor((wx - X_MIN) / CELL_DX),
      gy: Math.floor((wy - Y_MIN) / CELL_DY),
    });
    const gridToWorld = (gx: number, gy: number): { x: number; y: number } => ({
      x: X_MIN + (gx + 0.5) * CELL_DX,
      y: Y_MIN + (gy + 0.5) * CELL_DY,
    });

    const rebuildSoilInstances = (): void => {
      for (let gy = 0; gy < GRID_H; gy++) {
        for (let gx = 0; gx < GRID_W; gx++) {
          const idx = cellIdx(gx, gy);
          const v = grid[idx];
          if (v === CELL_EMPTY) {
            dummy.scale.set(0, 0, 0);
            dummy.updateMatrix();
            soilMesh.setMatrixAt(idx, dummy.matrix);
          } else {
            const { x, y } = gridToWorld(gx, gy);
            dummy.position.set(x, y, v === CELL_ALGAE ? 0.08 : 0);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, v === CELL_BEDROCK ? 1.1 : 1);
            dummy.updateMatrix();
            soilMesh.setMatrixAt(idx, dummy.matrix);

            if (v === CELL_BEDROCK) {
              tmpCol.setHex((gx + gy) % 2 === 0 ? 0x4d5766 : 0x414a57);
            } else if (v === CELL_ALGAE) {
              tmpCol.setHex((gx + gy) % 2 === 0 ? 0x42c440 : 0x2e9e32);
            } else {
              // Sedimentary warm ochre dirt strata bands!
              const band = Math.sin(gy * 0.45 + gx * 0.08);
              tmpCol.setHex(band > 0.3 ? 0xc28146 : band < -0.3 ? 0x9c622f : 0xb1713b);
            }
            soilMesh.setColorAt(idx, tmpCol);
          }
        }
      }
      soilMesh.instanceMatrix.needsUpdate = true;
      if (soilMesh.instanceColor) soilMesh.instanceColor.needsUpdate = true;
    };

    const carveCircle = (wx: number, wy: number, radius: number, spawnDust = false): boolean => {
      let carved = false;
      const rCellsX = Math.ceil(radius / CELL_DX);
      const rCellsY = Math.ceil(radius / CELL_DY);
      const { gx: cx, gy: cy } = worldToGrid(wx, wy);
      for (let dy = -rCellsY; dy <= rCellsY; dy++) {
        for (let dx = -rCellsX; dx <= rCellsX; dx++) {
          const gx = cx + dx;
          const gy = cy + dy;
          if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) continue;
          const idx = cellIdx(gx, gy);
          if (grid[idx] !== CELL_DIRT) continue;
          const p = gridToWorld(gx, gy);
          if (Math.hypot(p.x - wx, p.y - wy) <= radius) {
            grid[idx] = CELL_EMPTY;
            carved = true;
          }
        }
      }
      if (carved) {
        rebuildSoilInstances();
        if (spawnDust) {
          particles.burst({ x: wx, y: wy, z: 0.4, count: 4, color: 0xb1713b, colorAlt: 0x7a481e, speedMax: 2.2 });
        }
      }
      return carved;
    };

    const spawnParticle = (x: number, y: number, kind: 'water' | 'ooze', vx = 0, vy = 0): void => {
      for (let i = 0; i < MAX_FLUID; i++) {
        if (!fluid[i].active) {
          fluid[i].active = true;
          fluid[i].kind = kind;
          fluid[i].x = x;
          fluid[i].y = y;
          fluid[i].vx = vx;
          fluid[i].vy = vy;
          return;
        }
      }
    };

    const syncHud = (): void => {
      elLv.textContent = `POOL ${level.id} / ${WMW_LEVELS.length}`;
      elName.textContent = level.name;
      elTip.textContent = level.tip;
      const pct = Math.min(100, Math.round((waterDelivered / WATER_GOAL) * 100));
      elFill.textContent = `${pct}% 💧`;
      duckIcons.forEach((el, i) => {
        const filled = ducks[i]?.filled;
        el.style.opacity = filled ? '1' : '0.32';
        el.style.transform = filled ? 'scale(1.18)' : 'scale(1)';
      });
      elHintBtn.style.display = ownsDigHint() ? 'inline-block' : 'none';
    };

    const applyCosmetics = (): void => {
      bathroom.applyStyle(getEquippedTub(), getEquippedCurtain());
      syncHud();
    };

    const loadLevel = (idx: number): void => {
      levelIdx = ((idx % WMW_LEVELS.length) + WMW_LEVELS.length) % WMW_LEVELS.length;
      level = WMW_LEVELS[levelIdx];

      while (levelGroup.children.length > 0) levelGroup.remove(levelGroup.children[0]);
      if (hintLine) {
        stage.scene.remove(hintLine);
        hintLine = null;
      }

      ducks = [];
      switches = [];
      valves = [];
      waterDelivered = 0;
      dryTimer = 0;
      outcome = 'playing';
      outcomeTimer = 0;
      collectibleFound = false;
      particles.clear();
      for (const f of fluid) f.active = false;

      // Fill whole subterranean grid with soft dirt
      grid.fill(CELL_DIRT);

      // Stamp impenetrable concrete bedrock slabs
      for (const b of level.bedrock) {
        for (let gy = 0; gy < GRID_H; gy++) {
          for (let gx = 0; gx < GRID_W; gx++) {
            const p = gridToWorld(gx, gy);
            if (Math.abs(p.x - b.x) <= b.w * 0.5 && Math.abs(p.y - b.y) <= b.h * 0.5) {
              grid[cellIdx(gx, gy)] = CELL_BEDROCK;
            }
          }
        }
      }

      // Pre-carve starting water cavities & duck alcoves
      for (const pc of level.preCarved) carveCircle(pc.x, pc.y, pc.r, false);
      for (const d of level.shells) carveCircle(d.x, d.y, 0.58, false);
      carveCircle(level.pipeTarget.x, level.pipeTarget.y + 0.25, 0.72, false);

      // Seed growing green algae clusters
      for (const alg of level.algaeSeeds ?? []) {
        const { gx, gy } = worldToGrid(alg.x, alg.y);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = gx + dx;
            const ny = gy + dy;
            if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H && grid[cellIdx(nx, ny)] !== CELL_BEDROCK) {
              grid[cellIdx(nx, ny)] = CELL_ALGAE;
            }
          }
        }
      }

      // Build sliding brass gates & paddle switches
      for (const sw of level.switches ?? []) {
        carveCircle(sw.switchX, sw.switchY, 0.65, false);
        const paddleMesh = new THREE.Group();
        paddleMesh.position.set(sw.switchX, sw.switchY, 0.15);
        const sMat = new THREE.MeshStandardMaterial({ color: sw.color, emissive: sw.color, emissiveIntensity: 0.35, roughness: 0.3 });
        for (let k = 0; k < 4; k++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.2), sMat);
          blade.rotation.z = (k * Math.PI) / 4;
          paddleMesh.add(blade);
        }
        const gateMesh = new THREE.Mesh(
          new THREE.BoxGeometry(sw.gateW, sw.gateH, 1.08),
          new THREE.MeshStandardMaterial({ color: sw.color, metalness: 0.72, roughness: 0.28 }),
        );
        gateMesh.position.set(sw.gateX, sw.gateY, 0.05);
        levelGroup.add(paddleMesh, gateMesh);

        // Mark closed gate cells solid in bedrock layer temporarily
        for (let gy = 0; gy < GRID_H; gy++) {
          for (let gx = 0; gx < GRID_W; gx++) {
            const p = gridToWorld(gx, gy);
            if (Math.abs(p.x - sw.gateX) <= sw.gateW * 0.5 && Math.abs(p.y - sw.gateY) <= sw.gateH * 0.5) {
              grid[cellIdx(gx, gy)] = CELL_BEDROCK;
            }
          }
        }
        switches.push({ ...sw, triggered: false, paddleMesh, gateMesh });
      }

      // Build interactive manual brass valves
      for (const vd of level.valves ?? []) {
        const wheel = new THREE.Group();
        wheel.position.set(vd.x, vd.y, 0.35);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 10, 18), brassMat);
        const sp1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8), brassMat);
        const sp2 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8), brassMat);
        sp2.rotation.z = Math.PI / 2;
        wheel.add(rim, sp1, sp2);
        levelGroup.add(wheel);
        valves.push({ ...vd, spawned: 0, accum: 0, wheelMesh: wheel });
      }

      rebuildSoilInstances();

      // Spawn starting fluid pools
      for (const pool of level.pools) {
        for (let i = 0; i < pool.count; i++) {
          const px = pool.x + (Math.random() - 0.5) * pool.w * 0.72;
          const py = pool.y + (Math.random() - 0.5) * pool.h * 0.72;
          spawnParticle(px, py, pool.kind);
        }
      }

      // Place 3 interactive 3D Rubber Ducks
      const duckSkin = getEquippedDuck();
      for (const dd of level.shells) {
        const rig = new GlowShell3D(duckSkin);
        rig.root.position.set(dd.x, dd.y, 0.15);
        levelGroup.add(rig.root);
        ducks.push({ x: dd.x, y: dd.y, hits: 0, filled: false, rig });
      }

      // Buried golden collectible star-soap tucked inside the dirt!
      collectibleMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 0),
        new THREE.MeshStandardMaterial({ color: 0xffd236, emissive: 0xaa6c00, emissiveIntensity: 0.45, metalness: 0.8, roughness: 0.2 }),
      );
      collectibleMesh.position.set(level.collectible.x, level.collectible.y, 0.25);
      levelGroup.add(collectibleMesh);

      intakeFunnel.position.set(level.pipeTarget.x, level.pipeTarget.y, 0.12);
      bathroom.setState('idle');
      applyCosmetics();
      syncHud();
    };

    const dom = stage.renderer.domElement;
    let digging = false;
    const tmpW = new THREE.Vector3();

    const handleDigAt = (clientX: number, clientY: number): void => {
      stage.screenToWorldZ(clientX, clientY, 0, tmpW);
      if (outcome !== 'playing') return;
      // Check brass valve click first
      for (const v of valves) {
        if (Math.hypot(tmpW.x - v.x, tmpW.y - v.y) < 0.78) {
          v.open = !v.open;
          audio.play('mech');
          haptics.light();
          return;
        }
      }
      if (tmpW.y >= Y_MIN - 0.2 && tmpW.y <= Y_MAX + 0.2) {
        if (carveCircle(tmpW.x, tmpW.y, 0.58, true)) {
          audio.play('drift');
        }
      }
      // Check buried collectible uncover!
      if (collectibleMesh && !collectibleFound && Math.hypot(tmpW.x - level.collectible.x, tmpW.y - level.collectible.y) < 0.75) {
        collectibleFound = true;
        collectibleMesh.visible = false;
        shop.earn(WMW_GAME_ID, 12);
        audio.play('combo');
        haptics.success();
        particles.burst({ x: level.collectible.x, y: level.collectible.y, z: 0.4, count: 22, color: 0xffd236, colorAlt: 0xffffff });
      }
    };

    const onPointerDown = (e: PointerEvent): void => {
      audio.unlock();
      digging = true;
      handleDigAt(e.clientX, e.clientY);
      dom.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent): void => {
      if (!digging) return;
      handleDigAt(e.clientX, e.clientY);
    };
    const onPointerUp = (): void => {
      digging = false;
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    hud.querySelector('#wmw-prev')?.addEventListener('click', () => {
      audio.play('tap');
      loadLevel(levelIdx - 1);
    });
    hud.querySelector('#wmw-next')?.addEventListener('click', () => {
      audio.play('tap');
      loadLevel(levelIdx + 1);
    });
    hud.querySelector('#wmw-reset')?.addEventListener('click', () => {
      audio.play('tap');
      loadLevel(levelIdx);
    });
    elHintBtn.addEventListener('click', () => {
      if (!ownsDigHint()) return;
      if (hintLine) stage.scene.remove(hintLine);
      const pts = level.hintPath.map(([x, y]) => new THREE.Vector3(x, y, 0.56));
      hintLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0x67e8ff }),
      );
      stage.scene.add(hintLine);
      audio.play('coin');
    });

    // Fixed 60 Hz SPH-style fluid + dirt collision + ooze/algae chemistry!
    let chemTick = 0;
    const stepFixed = (dt: number): void => {
      if (outcome !== 'playing') {
        outcomeTimer += dt;
        if (outcome === 'won' && outcomeTimer >= 1.45) {
          outcomeTimer = -999;
          const ducksFilled = ducks.filter((d) => d.filled).length;
          const score = 600 + ducksFilled * 350 + (collectibleFound ? 250 : 0);
          const tokens = 16 + ducksFilled * 10 + (collectibleFound ? 10 : 0);
          callbacks.onScore(score);
          callbacks.onGameOver({
            score,
            won: true,
            medal: `${ducksFilled}/3 Shells 🐚`,
            coins: tokens,
            label: `Pool ${level.id} · ${level.name}`,
            nextLevel: () => loadLevel(levelIdx + 1),
          });
        } else if (outcome === 'lost' && outcomeTimer >= 1.35) {
          outcomeTimer = -999;
          loadLevel(levelIdx);
        }
        return;
      }

      chemTick += 1;
      dryTimer += dt;
      if (dryTimer > 7.5 && waterDelivered === 0) bathroom.setState('shiver');

      // Open valves emit pressurized clean water
      for (const v of valves) {
        if (!v.open || v.spawned >= 135) continue;
        v.accum += v.rate * dt;
        while (v.accum >= 1 && v.spawned < 135) {
          v.accum -= 1;
          v.spawned += 1;
          spawnParticle(v.x + (Math.random() - 0.5) * 0.25, v.y - 0.3, 'water', (Math.random() - 0.5) * 1.4, -2.5);
        }
      }

      // Pairwise fluid pressure repulsion & water+ooze contamination reaction!
      let soilDirty = false;
      for (let i = 0; i < MAX_FLUID; i++) {
        const a = fluid[i];
        if (!a.active) continue;
        for (let j = i + 1; j < MAX_FLUID; j++) {
          const b = fluid[j];
          if (!b.active) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 0.11 && d2 > 1e-6) {
            // Toxic ooze vaporizes clean water on contact!
            if (a.kind !== b.kind) {
              a.active = false;
              b.active = false;
              particles.burst({ x: a.x, y: a.y, z: 0.35, count: 6, color: 0xa535ff, colorAlt: 0x44c441, gravity: 1.5 });
              break;
            }
            const d = Math.sqrt(d2);
            const push = (0.33 - d) * 18 * dt;
            const nx = dx / d;
            const ny = dy / d;
            a.vx -= nx * push;
            a.vy -= ny * push;
            b.vx += nx * push;
            b.vy += ny * push;
          }
        }
      }

      // Integrate fluid particles against 3D soil grid, ducks, switches, algae & Pip's pipe!
      for (let i = 0; i < MAX_FLUID; i++) {
        const p = fluid[i];
        if (!p.active) continue;
        p.vy -= 14.5 * dt;
        p.vx *= 0.992;
        p.vy *= 0.992;

        const nx = p.x + p.vx * dt;
        const ny = p.y + p.vy * dt;
        const { gx, gy } = worldToGrid(nx, ny);

        if (gx < 0 || gx >= GRID_W) {
          p.vx *= -0.4;
        } else if (gy < 0) {
          // Near bottom pipe zone
          p.x = nx;
          p.y = ny;
        } else if (gy >= GRID_H) {
          p.vy = Math.min(0, p.vy);
        } else {
          const cell = grid[cellIdx(gx, gy)];
          if (cell === CELL_EMPTY) {
            p.x = nx;
            p.y = ny;
          } else if (cell === CELL_ALGAE) {
            if (p.kind === 'ooze') {
              // Toxic ooze destroys algae!
              grid[cellIdx(gx, gy)] = CELL_EMPTY;
              p.active = false;
              soilDirty = true;
              particles.burst({ x: nx, y: ny, z: 0.35, count: 8, color: 0x44c441, colorAlt: 0xa535ff });
              continue;
            } else {
              // Clean water feeds algae -> grows a neighbor!
              p.active = false;
              const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
              const [ox, oy] = dirs[(i + chemTick) % 4];
              const tx = gx + ox;
              const ty = gy + oy;
              if (tx >= 0 && tx < GRID_W && ty >= 0 && ty < GRID_H && grid[cellIdx(tx, ty)] === CELL_EMPTY) {
                grid[cellIdx(tx, ty)] = CELL_ALGAE;
                soilDirty = true;
              }
              continue;
            }
          } else {
            // Slide along dirt/bedrock slope!
            if (p.kind === 'ooze' && cell === CELL_DIRT && chemTick % 18 === 0 && Math.random() < 0.08) {
              // Toxic ooze slowly corrodes soft dirt!
              grid[cellIdx(gx, gy)] = CELL_EMPTY;
              soilDirty = true;
            }
            const cur = worldToGrid(p.x, p.y);
            const openLeft = cur.gx > 0 && grid[cellIdx(cur.gx - 1, Math.max(0, Math.min(GRID_H - 1, gy)))] === CELL_EMPTY;
            const openRight = cur.gx < GRID_W - 1 && grid[cellIdx(cur.gx + 1, Math.max(0, Math.min(GRID_H - 1, gy)))] === CELL_EMPTY;
            if (openLeft && !openRight) p.vx -= 3.8 * dt * 60 * 0.14;
            else if (openRight && !openLeft) p.vx += 3.8 * dt * 60 * 0.14;
            else p.vx += (Math.random() - 0.5) * 1.4;
            p.vy *= -0.18;
          }
        }

        // Fill interactive 3D Rubber Ducks (clean water only)
        if (p.kind === 'water') {
          for (const d of ducks) {
            if (d.filled) continue;
            if (Math.hypot(p.x - d.x, p.y - d.y) < 0.55) {
              d.hits += 1;
              p.active = false;
              if (d.hits >= 5) {
                d.filled = true;
                audio.play('coin');
                haptics.light();
                particles.burst({ x: d.x, y: d.y, z: 0.35, count: 18, color: 0xffe033, colorAlt: 0x28ccff });
                syncHud();
              }
              break;
            }
          }
        }
        if (!p.active) continue;

        // Pressure-activated paddle switches open linked brass gates!
        for (const sw of switches) {
          if (sw.triggered) continue;
          if (Math.hypot(p.x - sw.switchX, p.y - sw.switchY) < 0.62) {
            sw.triggered = true;
            sw.gateMesh.visible = false;
            for (let gy2 = 0; gy2 < GRID_H; gy2++) {
              for (let gx2 = 0; gx2 < GRID_W; gx2++) {
                const wp = gridToWorld(gx2, gy2);
                if (Math.abs(wp.x - sw.gateX) <= sw.gateW * 0.5 && Math.abs(wp.y - sw.gateY) <= sw.gateH * 0.5) {
                  grid[cellIdx(gx2, gy2)] = CELL_EMPTY;
                }
              }
            }
            soilDirty = true;
            audio.play('mech');
            haptics.light();
            feel.addTrauma(0.22);
          }
        }

        // Reach Pip's broken shower intake pipe!
        if (Math.hypot(p.x - level.pipeTarget.x, p.y - level.pipeTarget.y) < 0.68) {
          p.active = false;
          if (p.kind === 'ooze') {
            outcome = 'lost';
            outcomeTimer = 0;
            bathroom.setState('ooze');
            audio.play('hurt');
            haptics.error();
            feel.addTrauma(0.45);
            return;
          } else {
            waterDelivered += 1;
            dryTimer = 0;
            bathroom.setState('shower');
            audio.play('splash');
            particles.burst({
              x: 0.1,
              y: -3.4,
              z: 0.35,
              count: 4,
              color: getEquippedBubbleColor(),
              colorAlt: 0xffffff,
              gravity: 1.8,
            });
            syncHud();
            if (waterDelivered >= WATER_GOAL) {
              outcome = 'won';
              outcomeTimer = 0;
              bathroom.setState('victory');
              audio.play('victory');
              haptics.success();
              particles.burst({ x: 0.1, y: -3.5, z: 0.5, count: 32, color: getEquippedBubbleColor(), colorAlt: 0xffe033, gravity: 1.2 });
              return;
            }
          }
        }

        if (p.y < -3.4) p.active = false;
      }

      if (soilDirty) rebuildSoilInstances();
    };

    const renderStep = (realDt: number, elapsed: number): void => {
      const ts = feel.update(realDt, 0.24, 0.025, 2.0);
      stage.setTimeScale(ts);

      // Render fluid instances
      for (let i = 0; i < MAX_FLUID; i++) {
        const p = fluid[i];
        if (!p.active) {
          dummy.scale.set(0, 0, 0);
        } else {
          dummy.position.set(p.x, p.y, 0.18);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1.08, 1.08, 0.85);
          tmpCol.setHex(p.kind === 'ooze' ? 0xa535ff : 0x24ccff);
          fluidMesh.setColorAt(i, tmpCol);
        }
        dummy.updateMatrix();
        fluidMesh.setMatrixAt(i, dummy.matrix);
      }
      fluidMesh.instanceMatrix.needsUpdate = true;
      if (fluidMesh.instanceColor) fluidMesh.instanceColor.needsUpdate = true;

      for (const d of ducks) d.rig.setFill(d.hits / 5, elapsed);
      for (const sw of switches) {
        if (sw.triggered) sw.paddleMesh.rotation.z -= realDt * 7;
      }
      for (const v of valves) {
        if (v.open) v.wheelMesh.rotation.z -= realDt * 4.5;
      }
      if (collectibleMesh && !collectibleFound) {
        collectibleMesh.rotation.y = elapsed * 2.4;
      }

      bathroom.update(realDt, elapsed, waterDelivered / WATER_GOAL);
      particles.update(realDt);

      stage.camera.position.set(feel.shakeOffset.x, -0.05 + feel.shakeOffset.y, 17.6);
      stage.camera.lookAt(0, -0.1, 0);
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
        hud.remove();
        stage.destroy();
      },
    };
  },
};
