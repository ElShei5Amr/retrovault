import * as THREE from 'three';
import { audio } from '../../engine/audio';
import { haptics } from '../../engine/haptics';
import { shop } from '../../engine/shop';
import type { GameCallbacks, GameController, GameModule } from '../../engine/types';
import { expSmooth, Feel3D } from '../../engine3d/feel';
import { ParticlePool3D } from '../../engine3d/particles';
import { Stage3D } from '../../engine3d/stage';
import {
  FishRig3D,
  GiantClam3D,
  Jellyfish3D,
  Pufferfish3D,
  type FishSkinId,
  type ReefSpecies,
} from './fishRig';
import { buildReefWorld, type ReefBiomeId } from './reefWorld';
import {
  FF_GAME_ID,
  FF_SHOP_SPEC,
  getEquippedBiome,
  getEquippedFishSkin,
  ownsUpgrade,
} from './shop';

interface NpcFish {
  rig: FishRig3D;
  species: ReefSpecies;
  tier: number; // 0 minnow, 1 butterfly, 2 tang, 3 barracuda, 4 shark
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseSpeed: number;
  radius: number;
  points: number;
  growth: number;
  isBoss?: boolean;
  bossHp?: number;
  ring?: THREE.Mesh;
}

interface ActiveClam {
  mesh: GiantClam3D;
  x: number;
  y: number;
  cycle: number;
  hasPearl: boolean;
}

interface ActiveJelly {
  mesh: Jellyfish3D;
  x: number;
  y: number;
  phase: number;
}

interface ActivePuffer {
  mesh: Pufferfish3D;
  x: number;
  y: number;
  vx: number;
  timer: number;
  inflated: boolean;
}

const WORLD_X = 11.2;
const WORLD_Y = 5.4;

export const feedingFrenzy3DGame: GameModule = {
  shop: FF_SHOP_SPEC,

  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    if (shop.wallet(FF_GAME_ID) === 0 && shop.stat(FF_GAME_ID, 'init') === 0) {
      shop.earn(FF_GAME_ID, 25);
      shop.addStat(FF_GAME_ID, 'init', 1);
    }

    const stage = new Stage3D({
      container,
      fov: 42,
      near: 0.2,
      far: 80,
      background: 0x0b6588,
      exposure: 1.12,
      environmentIntensity: 0.72,
      bloom: { strength: 0.32, radius: 0.48, threshold: 0.86 },
      maxDpr: 1.5,
    });

    stage.camera.position.set(0, 0.2, 14.2);
    stage.camera.lookAt(0, 0, 0);

    // Sunlit underwater light rig
    const hemi = new THREE.HemisphereLight(0x88f0ff, 0x09324a, 1.25);
    stage.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xc8f6ff, 2.65);
    sun.position.set(4, 12, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = -13;
    sc.right = 13;
    sc.top = 9;
    sc.bottom = -9;
    sc.near = 2;
    sc.far = 30;
    stage.scene.add(sun);

    const world = buildReefWorld(stage.scene);
    const particles = new ParticlePool3D(stage.scene, 260);
    const feel = new Feel3D();

    const entityGroup = new THREE.Group();
    stage.scene.add(entityGroup);

    // Player articulated fish rig
    let currentSkin: FishSkinId = getEquippedFishSkin();
    let currentBiome: ReefBiomeId = getEquippedBiome();
    // Readability: a soft gold halo marks YOU; a pulsing red ring marks anything that can eat you.
    const ringGeo = new THREE.RingGeometry(0.86, 1.0, 40);
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide });
    const dangerMat = new THREE.MeshBasicMaterial({ color: 0xff2a3a, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
    const addHalo = (rig: FishRig3D): void => {
      const halo = new THREE.Mesh(ringGeo, haloMat);
      halo.scale.setScalar(1.05);
      halo.position.z = -0.4;
      rig.root.add(halo);
    };
    let playerRig = new FishRig3D(currentSkin, 0.72);
    addHalo(playerRig);
    stage.scene.add(playerRig.root);

    // Bespoke Driftwood & Mother-of-Pearl Reef HUD
    const hud = document.createElement('div');
    hud.style.cssText = `
      position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column;
      justify-content:space-between; padding:10px 12px; font-family:'Lilita One',sans-serif; z-index:8;
    `;
    hud.innerHTML = `
      <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:8px;">
        <div style="background:rgba(7,52,74,0.88); color:#fff8e1; border:2.5px solid #4fd2ec; border-radius:14px; padding:6px 11px; box-shadow:0 4px 0 #031e2c; min-width:155px;">
          <div style="display:flex; justify-content:space-between; font-size:0.78rem; letter-spacing:0.5px;">
            <span id="ff-stage" style="color:#ffd23f;">REEF 1 / 6</span>
            <span id="ff-tier" style="color:#8cf0ff;">TIER 1</span>
          </div>
          <div style="margin-top:4px; height:10px; background:#032233; border:1.5px solid #4fd2ec; border-radius:99px; overflow:hidden; position:relative;">
            <div id="ff-growth-fill" style="height:100%; width:0%; background:linear-gradient(90deg,#38f8c4,#ffd23f,#ff7a22); transition:width 0.18s;"></div>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; align-items:center; gap:4px;">
          <div id="ff-frenzy-pill" style="background:rgba(7,52,74,0.88); color:#ffd23f; border:2.5px solid #ffd23f; border-radius:999px; padding:4px 12px; font-size:0.86rem; box-shadow:0 4px 0 #031e2c; transition:transform 0.2s;">
            FRENZY 1X
          </div>
          <div id="ff-score" style="color:#fff8e1; font-size:0.95rem; text-shadow:0 2px 0 #031e2c;">0 PTS</div>
        </div>

        <div style="display:flex; align-items:center; gap:6px;">
          <div id="ff-lives" style="background:rgba(7,52,74,0.88); color:#ff6b8a; border:2.5px solid #4fd2ec; border-radius:12px; padding:5px 9px; font-size:0.9rem; box-shadow:0 4px 0 #031e2c;">♥♥♥</div>
          <div id="ff-pearls" style="background:#fff2c2; color:#2b1a08; border:2.5px solid #d49a20; border-radius:12px; padding:5px 9px; font-size:0.85rem; box-shadow:0 4px 0 #5c3e08;">0 🦪</div>
        </div>
      </div>

      <div style="display:flex; align-items:flex-end; justify-content:space-between; gap:8px;">
        <div id="ff-banner" style="background:rgba(7,52,74,0.86); color:#fff8e1; border:2px solid #4fd2ec; border-radius:10px; padding:5px 10px; font-family:'Lilita One',sans-serif; font-size:0.74rem; font-weight:600;">
          Eat smaller fish to grow · Click / Space for Suction Dash!
        </div>
        <button id="ff-dash-btn" style="pointer-events:auto; background:linear-gradient(180deg,#ff9a3c,#e65a17); color:#fff8e1; border:2.5px solid #5c2004; border-radius:999px; padding:8px 16px; font-family:inherit; font-size:0.86rem; box-shadow:0 4px 0 #5c2004; cursor:pointer;">DASH ⚡</button>
      </div>
    `;
    container.appendChild(hud);
    const warnV = new THREE.Vector3();
    const warnEls: HTMLElement[] = [];
    for (let i = 0; i < 4; i++) {
      const el = document.createElement('div');
      el.style.cssText =
        'position:absolute;display:none;width:0;height:0;border-top:14px solid transparent;border-bottom:14px solid transparent;border-left:20px solid #ff2a3a;filter:drop-shadow(0 0 6px #ff2a3a);pointer-events:none;z-index:7;animation:none;';
      hud.appendChild(el);
      warnEls.push(el);
    }

    const elStage = hud.querySelector('#ff-stage') as HTMLElement;
    const elTier = hud.querySelector('#ff-tier') as HTMLElement;
    const elGrowth = hud.querySelector('#ff-growth-fill') as HTMLElement;
    const elFrenzy = hud.querySelector('#ff-frenzy-pill') as HTMLElement;
    const elScore = hud.querySelector('#ff-score') as HTMLElement;
    const elLives = hud.querySelector('#ff-lives') as HTMLElement;
    const elPearls = hud.querySelector('#ff-pearls') as HTMLElement;
    const elBanner = hud.querySelector('#ff-banner') as HTMLElement;
    const elDashBtn = hud.querySelector('#ff-dash-btn') as HTMLButtonElement;

    // Game state
    let stageNum = 1;
    let score = 0;
    let pearlsRun = 0;
    let lives = 3;
    let growth = 0; // 0..100
    let playerTier = 1; // 1, 2, 3
    let frenzyCombo = 0;
    let frenzyTimer = 0;
    let dashTimer = 0;
    let dashCooldown = 0;
    let invulnTimer = 1.5;
    let stunTimer = 0;
    let spawnTimer = 0;
    let elapsedTotal = 0;
    let ended = false;

    const pPos = new THREE.Vector2(0, 0);
    const pVel = new THREE.Vector2(0, 0);
    const pointerTarget = new THREE.Vector2(0, 0);
    let pointerActive = false;
    const keys = new Set<string>();

    let npcs: NpcFish[] = [];
    let clams: ActiveClam[] = [];
    let jellies: ActiveJelly[] = [];
    let puffers: ActivePuffer[] = [];

    const playerRadius = (): number => (playerTier === 1 ? 0.56 : playerTier === 2 ? 0.82 : 1.15);
    const playerVisualScale = (): number => (playerTier === 1 ? 0.72 : playerTier === 2 ? 1.06 : 1.48);

    const syncHud = (): void => {
      elStage.textContent = stageNum === 6 ? 'APEX SHOWDOWN!' : `REEF ${stageNum} / 6`;
      elTier.textContent = `TIER ${playerTier}`;
      elGrowth.style.width = `${Math.min(100, growth)}%`;
      const mult = frenzyCombo >= 8 ? 4 : frenzyCombo >= 5 ? 3 : frenzyCombo >= 3 ? 2 : 1;
      elFrenzy.textContent = mult >= 4 ? '🔥 FRENZY MAX 4X!' : `FRENZY ${mult}X`;
      elFrenzy.style.borderColor = mult >= 3 ? '#ff8a2a' : '#ffd23f';
      elFrenzy.style.transform = mult >= 3 ? 'scale(1.08)' : 'scale(1)';
      elScore.textContent = `${score} PTS`;
      elLives.textContent = '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives));
      elPearls.textContent = `${shop.wallet(FF_GAME_ID) + pearlsRun} 🦪`;
    };

    const applyCosmetics = (): void => {
      const nextSkin = getEquippedFishSkin();
      if (nextSkin !== currentSkin) {
        currentSkin = nextSkin;
        stage.scene.remove(playerRig.root);
        playerRig = new FishRig3D(currentSkin, playerVisualScale());
        addHalo(playerRig);
        playerRig.root.position.set(pPos.x, pPos.y, 0);
        stage.scene.add(playerRig.root);
      }
      const nextBiome = getEquippedBiome();
      if (nextBiome !== currentBiome) {
        currentBiome = nextBiome;
        world.applyBiome(currentBiome);
      }
      syncHud();
    };

    const clearEntities = (): void => {
      while (entityGroup.children.length > 0) {
        const ch = entityGroup.children[0];
        entityGroup.remove(ch);
      }
      npcs = [];
      clams = [];
      jellies = [];
      puffers = [];
      particles.clear();
    };

    const spawnFish = (forceSpecies?: ReefSpecies, isBoss = false): void => {
      const r = Math.random();
      let species: ReefSpecies = forceSpecies ?? 'minnow';
      if (!forceSpecies) {
        if (stageNum <= 2) {
          species = r < 0.48 ? 'minnow' : r < 0.78 ? 'butterfly' : r < 0.94 ? 'tang' : 'barracuda';
        } else if (stageNum <= 4) {
          species = r < 0.34 ? 'minnow' : r < 0.6 ? 'butterfly' : r < 0.8 ? 'tang' : r < 0.93 ? 'barracuda' : 'shark';
        } else {
          species = r < 0.26 ? 'minnow' : r < 0.5 ? 'butterfly' : r < 0.72 ? 'tang' : r < 0.88 ? 'barracuda' : 'shark';
        }
      }

      const specs: Record<ReefSpecies, { tier: number; scale: number; rad: number; spd: number; pts: number; grow: number }> = {
        minnow: { tier: 0, scale: 0.44, rad: 0.34, spd: 3.1, pts: 40, grow: 5.5 },
        butterfly: { tier: 1, scale: 0.64, rad: 0.48, spd: 2.8, pts: 75, grow: 8.5 },
        tang: { tier: 2, scale: 0.92, rad: 0.68, spd: 3.2, pts: 140, grow: 12 },
        barracuda: { tier: 3, scale: 1.18, rad: 0.88, spd: 4.5, pts: 240, grow: 16 },
        shark: { tier: 4, scale: isBoss ? 1.72 : 1.46, rad: isBoss ? 1.25 : 1.05, spd: isBoss ? 4.4 : 3.7, pts: isBoss ? 1500 : 400, grow: 22 },
      };
      const sp = specs[species];
      const rig = new FishRig3D(species, sp.scale);
      const fromLeft = Math.random() < 0.5;
      const x = fromLeft ? -WORLD_X - 1.6 : WORLD_X + 1.6;
      const y = (Math.random() - 0.5) * (WORLD_Y * 1.65);
      rig.root.position.set(x, y, 0);
      entityGroup.add(rig.root);
      const ring = new THREE.Mesh(ringGeo, dangerMat);
      ring.position.z = -0.4;
      ring.scale.setScalar(sp.rad * 1.5 / Math.max(0.2, sp.scale));
      ring.visible = false;
      rig.root.add(ring);

      npcs.push({
        rig,
        species,
        tier: sp.tier,
        x,
        y,
        vx: (fromLeft ? 1 : -1) * sp.spd * (0.85 + Math.random() * 0.3),
        vy: (Math.random() - 0.5) * 0.7,
        baseSpeed: sp.spd,
        radius: sp.rad,
        points: sp.pts,
        growth: sp.grow,
        isBoss,
        bossHp: isBoss ? 3 : undefined,
        ring,
      });
    };

    const startStage = (num: number): void => {
      stageNum = Math.max(1, Math.min(6, num));
      clearEntities();
      ended = false;
      growth = 0;
      playerTier = 1;
      frenzyCombo = 0;
      frenzyTimer = 0;
      invulnTimer = 1.6;
      stunTimer = 0;
      pPos.set(0, 0.4);
      pVel.set(0, 0);
      playerRig.setTargetScale(playerVisualScale());
      playerRig.setFrenzy(false);
      playerRig.root.position.set(pPos.x, pPos.y, 0);

      // Giant Clams resting on seabed
      const clamCount = currentBiome === 'bio-wreck' ? 3 : 2;
      for (let i = 0; i < clamCount; i++) {
        const clam = new GiantClam3D();
        const cx = clamCount === 2 ? (i === 0 ? -5.5 : 5.5) : -6.5 + i * 6.5;
        clam.root.position.set(cx, -5.4, 0);
        entityGroup.add(clam.root);
        clams.push({ mesh: clam, x: cx, y: -5.2, cycle: i * 3.1, hasPearl: true });
      }

      // Jellyfish hazards from stage 3+
      if (stageNum >= 3) {
        const jCount = stageNum >= 5 ? 3 : 2;
        for (let i = 0; i < jCount; i++) {
          const j = new Jellyfish3D();
          const x = -6 + i * 6;
          j.root.position.set(x, -1 + i * 1.6, 0);
          entityGroup.add(j.root);
          jellies.push({ mesh: j, x, y: -1 + i * 1.6, phase: i * 2.1 });
        }
      }

      // Inflating Pufferfish from stage 2+
      if (stageNum >= 2) {
        const pCount = stageNum >= 4 ? 2 : 1;
        for (let i = 0; i < pCount; i++) {
          const pf = new Pufferfish3D();
          const x = i === 0 ? -4.5 : 4.5;
          const y = 1.5 - i * 2.8;
          pf.root.position.set(x, y, 0);
          entityGroup.add(pf.root);
          puffers.push({ mesh: pf, x, y, vx: i === 0 ? 1.2 : -1.2, timer: i * 2.5, inflated: false });
        }
      }

      // Initial bustling reef population
      for (let i = 0; i < 12; i++) {
        spawnFish(i < 7 ? 'minnow' : i < 10 ? 'butterfly' : 'tang');
        npcs[npcs.length - 1].x = (Math.random() - 0.5) * 18;
      }

      if (stageNum === 6) {
        spawnFish('shark', true);
        elBanner.textContent = 'APEX SHOWDOWN: Reach Tier 3 & chomp the Tiger Shark 3 times!';
      } else {
        elBanner.textContent = `Reef ${stageNum}: Fill Growth Bar, grab Clam Pearls & dodge big predators!`;
      }
      applyCosmetics();
      syncHud();
    };

    const triggerDash = (): void => {
      if (ended || stunTimer > 0 || dashCooldown > 0) return;
      const hasUp = ownsUpgrade('upg-dash');
      dashTimer = 0.28;
      dashCooldown = hasUp ? 0.62 : 0.9;
      audio.play('boost');
      haptics.light();
      particles.burst({
        x: pPos.x,
        y: pPos.y,
        z: 0,
        count: 14,
        color: 0xa6f6ff,
        colorAlt: 0xffffff,
        gravity: 1.5,
      });
    };

    const dom = stage.renderer.domElement;
    const tmpW = new THREE.Vector3();
    const onPointerMove = (e: PointerEvent): void => {
      stage.screenToWorldZ(e.clientX, e.clientY, 0, tmpW);
      pointerTarget.set(tmpW.x, tmpW.y);
      pointerActive = true;
    };
    const onPointerDown = (e: PointerEvent): void => {
      audio.unlock();
      stage.screenToWorldZ(e.clientX, e.clientY, 0, tmpW);
      pointerTarget.set(tmpW.x, tmpW.y);
      pointerActive = true;
      triggerDash();
    };
    const onKeyDown = (e: KeyboardEvent): void => {
      keys.add(e.code);
      if (e.code === 'Space' || e.code === 'ShiftLeft') {
        e.preventDefault();
        triggerDash();
      }
    };
    const onKeyUp = (e: KeyboardEvent): void => {
      keys.delete(e.code);
    };

    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    elDashBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      audio.unlock();
      triggerDash();
    });

    const stepFixed = (dt: number): void => {
      if (ended) return;
      elapsedTotal += dt;
      if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
      if (stunTimer > 0) stunTimer = Math.max(0, stunTimer - dt);
      if (dashTimer > 0) dashTimer = Math.max(0, dashTimer - dt);
      if (dashCooldown > 0) dashCooldown = Math.max(0, dashCooldown - dt);

      // Frenzy decay
      if (frenzyTimer > 0) {
        frenzyTimer -= dt;
        if (frenzyTimer <= 0) {
          frenzyCombo = 0;
          playerRig.setFrenzy(false);
          syncHud();
        }
      }

      // Player steering (WASD / Arrows OR smooth cursor follow)
      const dashBonus = ownsUpgrade('upg-dash') ? 1.3 : 1.0;
      const maxSpeed = (dashTimer > 0 ? 11.2 * dashBonus : 6.6) * (frenzyCombo >= 5 ? 1.18 : 1.0);
      let ix = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      let iy = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);

      if (ix !== 0 || iy !== 0) {
        pointerActive = false;
        const len = Math.hypot(ix, iy);
        ix /= len;
        iy /= len;
      } else if (pointerActive) {
        const dx = pointerTarget.x - pPos.x;
        const dy = pointerTarget.y - pPos.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.25) {
          const ramp = Math.min(1, dist / 2.2);
          ix = (dx / dist) * ramp;
          iy = (dy / dist) * ramp;
        }
      }

      if (stunTimer > 0) {
        pVel.multiplyScalar(0.88);
      } else {
        const accel = expSmooth(9.5, dt);
        pVel.x = THREE.MathUtils.lerp(pVel.x, ix * maxSpeed, accel);
        pVel.y = THREE.MathUtils.lerp(pVel.y, iy * maxSpeed, accel);
      }
      pPos.x = THREE.MathUtils.clamp(pPos.x + pVel.x * dt, -WORLD_X + 0.8, WORLD_X - 0.8);
      pPos.y = THREE.MathUtils.clamp(pPos.y + pVel.y * dt, -WORLD_Y + 0.5, WORLD_Y - 0.4);

      // Spawner keeps reef lively
      spawnTimer -= dt;
      if (spawnTimer <= 0 && npcs.length < 18) {
        spawnFish();
        spawnTimer = Math.max(0.45, 0.95 - stageNum * 0.08);
      }

      dangerMat.opacity = 0.35 + Math.abs(Math.sin(performance.now() * 0.006)) * 0.45;
      const pRad = playerRadius();
      const biteMult = ownsUpgrade('upg-bite') ? 1.35 : 1.0;
      const edibleTierMax = playerTier; // Tier 1 eats 0..1, Tier 2 eats 0..2, Tier 3 eats 0..3 (+ boss when Frenzy/Tier 3)
      const pearlMult = currentBiome === 'bio-abyss' ? 1.5 : 1.0;

      // Update NPC Fish AI (perceive -> steer prey flee / predator stalk -> collide)
      for (let i = npcs.length - 1; i >= 0; i--) {
        const f = npcs[i];
        const dx = pPos.x - f.x;
        const dy = pPos.y - f.y;
        const dist = Math.hypot(dx, dy) || 1e-4;
        const canEat = f.isBoss ? playerTier >= 3 : f.tier <= edibleTierMax;
        if (f.ring) f.ring.visible = !canEat;

        // Suction-Gulp pull during dash!
        if (dashTimer > 0 && canEat && !f.isBoss && dist < 3.0 * biteMult) {
          f.vx += (dx / dist) * 16 * dt;
          f.vy += (dy / dist) * 16 * dt;
        } else if (canEat && !f.isBoss && dist < 3.4) {
          // Small prey flees player
          f.vx -= (dx / dist) * 5.2 * dt;
          f.vy -= (dy / dist) * 4.5 * dt;
        } else if (!canEat && dist < 4.8 && invulnTimer <= 0) {
          // Larger predator stalks player
          f.vx += (dx / dist) * (f.isBoss ? 5.6 : 4.2) * dt;
          f.vy += (dy / dist) * (f.isBoss ? 4.4 : 3.4) * dt;
        }

        // Speed clamp & gentle vertical wave
        const spd = Math.hypot(f.vx, f.vy) || 1;
        const cap = f.baseSpeed * (dist < 4.5 ? 1.25 : 1.0);
        if (spd > cap) {
          f.vx = (f.vx / spd) * cap;
          f.vy = (f.vy / spd) * cap;
        }
        f.x += f.vx * dt;
        f.y = THREE.MathUtils.clamp(f.y + f.vy * dt, -WORLD_Y + 0.6, WORLD_Y - 0.5);

        if (f.isBoss) {
          if (f.x < -WORLD_X + 1.2) f.vx = Math.abs(f.vx);
          if (f.x > WORLD_X - 1.2) f.vx = -Math.abs(f.vx);
        } else if (Math.abs(f.x) > WORLD_X + 3.2) {
          entityGroup.remove(f.rig.root);
          npcs.splice(i, 1);
          continue;
        }

        // Collision check with player
        if (dist < (pRad + f.radius) * (canEat ? 0.92 * biteMult : 0.78)) {
          if (canEat) {
            playerRig.triggerChomp();
            audio.play('chomp');
            haptics.light();
            frenzyCombo += 1;
            frenzyTimer = ownsUpgrade('upg-frenzy') ? 2.9 : 2.0;
            const mult = frenzyCombo >= 8 ? 4 : frenzyCombo >= 5 ? 3 : frenzyCombo >= 3 ? 2 : 1;
            if (frenzyCombo === 5) {
              playerRig.setFrenzy(true);
              audio.play('combo');
            }

            if (f.isBoss && f.bossHp && f.bossHp > 1) {
              f.bossHp -= 1;
              f.vx = -Math.sign(dx || 1) * 7.5;
              feel.hitStop(0.07, 0.08);
              feel.addTrauma(0.5);
              particles.burst({ x: f.x, y: f.y, z: 0.3, count: 24, color: 0xffd23f, colorAlt: 0xff6b35 });
              elBanner.textContent = `APEX SHARK HIT! ${f.bossHp} bites left!`;
              syncHud();
              continue;
            }

            score += f.points * mult;
            if (mult >= 3 && Math.random() < (ownsUpgrade('upg-frenzy') ? 0.45 : 0.25)) {
              pearlsRun += Math.round(2 * pearlMult);
            }
            particles.burst({
              x: f.x,
              y: f.y,
              z: 0.2,
              count: f.isBoss ? 38 : 14,
              color: 0xffd23f,
              colorAlt: 0x67e8f9,
              gravity: 0.6,
            });
            feel.addTrauma(f.isBoss ? 0.7 : 0.16);

            const prevTier = playerTier;
            growth = Math.min(100, growth + f.growth);
            if (growth >= 66) playerTier = 3;
            else if (growth >= 33) playerTier = 2;
            if (playerTier > prevTier) {
              playerRig.setTargetScale(playerVisualScale());
              audio.play('victory');
              haptics.success();
              feel.addTrauma(0.35);
              particles.burst({ x: pPos.x, y: pPos.y, z: 0.4, count: 28, color: 0xffd23f, colorAlt: 0xffffff, speedMax: 6 });
              elBanner.textContent = `GROWTH SPURT! Tier ${playerTier} — bigger predators are now prey!`;
            }

            const defeatedBoss = Boolean(f.isBoss);
            entityGroup.remove(f.rig.root);
            npcs.splice(i, 1);
            syncHud();

            // Stage completion check
            if ((stageNum < 6 && growth >= 100) || defeatedBoss) {
              ended = true;
              const clearPearls = Math.round((15 + stageNum * 6) * pearlMult) + pearlsRun;
              pearlsRun = 0;
              audio.play('victory');
              haptics.success();
              callbacks.onScore(score);
              callbacks.onGameOver({
                score,
                won: true,
                medal: stageNum === 6 ? 'Apex King 👑' : `Reef ${stageNum} Clear`,
                coins: clearPearls,
                label: `Bigger Fish · Reef ${stageNum}`,
                nextLevel: stageNum < 6 ? () => startStage(stageNum + 1) : undefined,
              });
              return;
            }
          } else if (invulnTimer <= 0) {
            // Chomp by bigger predator!
            f.rig.triggerChomp();
            lives -= 1;
            invulnTimer = 2.0;
            frenzyCombo = 0;
            playerRig.setFrenzy(false);
            audio.play('hurt');
            haptics.error();
            feel.hitStop(0.08, 0.08);
            feel.addTrauma(0.65);
            particles.burst({ x: pPos.x, y: pPos.y, z: 0.2, count: 22, color: 0xff4d6d, colorAlt: 0xffffff });
            pVel.set((pPos.x - f.x) * 4, (pPos.y - f.y) * 4);
            syncHud();
            if (lives <= 0) {
              ended = true;
              audio.play('gameover');
              callbacks.onScore(score);
              callbacks.onGameOver({
                score,
                won: false,
                coins: pearlsRun,
                label: `Eaten in Reef ${stageNum}`,
              });
              return;
            }
          }
        }
      }

      // Giant Clams & Golden Pearls
      const magnetRange = ownsUpgrade('upg-magnet') ? 3.2 : 1.15;
      for (const c of clams) {
        c.cycle += dt;
        const wave = Math.sin(c.cycle * 0.72);
        const open = THREE.MathUtils.clamp((wave - 0.15) * 1.4, 0, 1);
        if (!c.hasPearl && wave < -0.85) c.hasPearl = true;
        c.mesh.setOpen(open, c.hasPearl);
        if (c.hasPearl && open > 0.55) {
          const d = Math.hypot(pPos.x - c.x, pPos.y - (c.y + 0.3));
          if (d < magnetRange) {
            c.hasPearl = false;
            const bonus = Math.round(6 * pearlMult);
            pearlsRun += bonus;
            score += 250;
            audio.play('coin');
            haptics.success();
            particles.burst({ x: c.x, y: c.y + 0.4, z: 0.3, count: 18, color: 0xfff2c2, colorAlt: 0xffd23f });
            syncHud();
          }
        }
      }

      // Stinging Jellyfish
      for (const j of jellies) {
        j.phase += dt;
        j.y = Math.sin(j.phase * 0.9) * 3.1;
        if (invulnTimer <= 0 && stunTimer <= 0 && Math.hypot(pPos.x - j.x, pPos.y - j.y) < pRad + 0.55) {
          stunTimer = 1.1;
          playerRig.setStun(1.1);
          audio.play('laser');
          haptics.error();
          feel.addTrauma(0.3);
          particles.burst({ x: j.x, y: j.y, z: 0.2, count: 14, color: 0xf472d0, colorAlt: 0x80faff });
        }
      }

      // Inflating Pufferfish
      for (const pf of puffers) {
        pf.timer += dt;
        pf.x += pf.vx * dt;
        if (Math.abs(pf.x) > WORLD_X - 1.5) pf.vx *= -1;
        pf.inflated = Math.sin(pf.timer * 1.1) > 0.25;
        if (pf.inflated && invulnTimer <= 0 && Math.hypot(pPos.x - pf.x, pPos.y - pf.y) < pRad + 0.85) {
          const ang = Math.atan2(pPos.y - pf.y, pPos.x - pf.x);
          pVel.set(Math.cos(ang) * 10, Math.sin(ang) * 10);
          stunTimer = 0.45;
          playerRig.setStun(0.45);
          audio.play('spring');
          feel.addTrauma(0.35);
        }
      }
    };

    const renderStep = (realDt: number, elapsed: number): void => {
      const ts = feel.update(realDt, 0.3, 0.035, 2.2);
      stage.setTimeScale(ts);

      playerRig.root.position.set(pPos.x, pPos.y, 0);
      playerRig.root.visible = invulnTimer <= 0 || Math.floor(elapsedTotal * 14) % 2 === 0;
      playerRig.update(realDt, pVel.x, pVel.y, dashTimer > 0);

      for (const f of npcs) {
        f.rig.root.position.set(f.x, f.y, 0);
        f.rig.update(realDt, f.vx, f.vy, false);
      }
      for (const j of jellies) {
        j.mesh.root.position.set(j.x, j.y, 0);
        j.mesh.animate(elapsed + j.phase);
      }
      for (const pf of puffers) {
        pf.mesh.root.position.set(pf.x, pf.y, 0);
        pf.mesh.update(realDt, pf.inflated);
      }

      world.update(realDt, elapsed);
      particles.update(realDt);

      // Dynamic reef camera follows fish gently + zooms slightly out as you grow!
      const targetZ = playerTier === 1 ? 13.8 : playerTier === 2 ? 15.0 : 16.4;
      const k = expSmooth(4.5, realDt);
      // Narrow (portrait) screens see only a slice of the reef: track the player across the full width.
      const halfW = Math.tan(THREE.MathUtils.degToRad(stage.camera.fov / 2)) * stage.camera.position.z * stage.camera.aspect;
      const camSpan = Math.max(0, WORLD_X + 0.8 - halfW);
      const camTx = halfW < WORLD_X * 0.7 ? THREE.MathUtils.clamp(pPos.x, -camSpan, camSpan) : pPos.x * 0.24;
      const lookX = halfW < WORLD_X * 0.7 ? camTx : pPos.x * 0.14;
      stage.camera.position.x = THREE.MathUtils.lerp(stage.camera.position.x, camTx, k) + feel.shakeOffset.x;
      stage.camera.position.y = THREE.MathUtils.lerp(stage.camera.position.y, pPos.y * 0.18 + 0.15, k) + feel.shakeOffset.y;
      stage.camera.position.z = THREE.MathUtils.lerp(stage.camera.position.z, targetZ, k);
      stage.camera.lookAt(lookX, pPos.y * 0.1, 0);

      // Off-screen predator warnings: red arrows on the screen edge.
      let wi = 0;
      for (const f of npcs) {
        if (!f.ring || !f.ring.visible || wi >= warnEls.length) continue;
        warnV.set(f.x, f.y, 0).project(stage.camera);
        if (Math.abs(warnV.x) <= 1 && Math.abs(warnV.y) <= 1) continue;
        if (Math.abs(f.x - pPos.x) > 9) continue;
        const el = warnEls[wi++];
        const left = warnV.x < 0;
        const yPct = THREE.MathUtils.clamp((1 - (warnV.y + 1) / 2) * 100, 18, 82);
        el.style.display = 'block';
        el.style.top = `${yPct}%`;
        el.style.left = left ? '4px' : '';
        el.style.right = left ? '' : '4px';
        el.style.transform = `translateY(-50%) scaleX(${left ? -1 : 1})`;
      }
      for (; wi < warnEls.length; wi++) warnEls[wi].style.display = 'none';
      stage.camera.rotation.z += feel.shakeRoll;
    };

    startStage(1);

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
        lives = 3;
        score = 0;
        pearlsRun = 0;
        startStage(1);
        stage.resume();
      },
      applyCosmetics(): void {
        applyCosmetics();
      },
      destroy(): void {
        dom.removeEventListener('pointermove', onPointerMove);
        dom.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        hud.remove();
        stage.destroy();
      },
    };
  },
};
