import * as THREE from 'three';
import { audio } from '../../engine/audio';
import { haptics } from '../../engine/haptics';
import { shop } from '../../engine/shop';
import type { GameCallbacks, GameController, GameModule } from '../../engine/types';
import { expSmooth, Feel3D } from '../../engine3d/feel';
import { RibbonTrail3D } from '../../engine3d/materials';
import { ParticlePool3D } from '../../engine3d/particles';
import { Stage3D } from '../../engine3d/stage';
import { FancyHeroRig3D, SketchSpider3D, type HeroAnimState } from './heroRig';
import { buildFancyStageMesh, FANCY_STAGES, sampleTerrain, type FancyStageDef } from './levels';
import {
  FP_GAME_ID,
  FP_SHOP_SPEC,
  getEquippedFancyHat,
  getEquippedFancyTrail,
  getEquippedPants,
  getEquippedPencil,
} from './shop';

interface ActiveSpider {
  rig: SketchSpider3D;
  x: number;
  y: number;
  vx: number;
  vy: number;
  patrolMin: number;
  patrolMax: number;
  squashed: boolean;
  kicked: boolean;
}

interface ActiveCollectible {
  x: number;
  y: number;
  collected: boolean;
  mesh: THREE.Mesh;
}

export const fancyPants3DGame: GameModule = {
  shop: FP_SHOP_SPEC,

  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    if (shop.wallet(FP_GAME_ID) === 0 && shop.stat(FP_GAME_ID, 'init') === 0) {
      shop.earn(FP_GAME_ID, 40);
      shop.addStat(FP_GAME_ID, 'init', 1);
    }

    const stage = new Stage3D({
      container,
      fov: 40,
      near: 0.2,
      far: 120,
      background: 0x2a1850,
      exposure: 1.06,
      environmentIntensity: 0.55,
      bloom: { strength: 0.4, radius: 0.45, threshold: 1.0 },
      maxDpr: 1.5,
    });

    stage.camera.position.set(0, 2.2, 15.2);

    // Warm desk-lamp lighting rig with player-tracking directional shadow camera!
    const hemi = new THREE.HemisphereLight(0xffd8c8, 0x3a2050, 1.0);
    stage.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffc89a, 2.2);
    sun.position.set(6, 14, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0006;
    const sc = sun.shadow.camera;
    sc.left = -16;
    sc.right = 16;
    sc.top = 14;
    sc.bottom = -14;
    sc.near = 2;
    sc.far = 36;
    stage.scene.add(sun);
    stage.scene.add(sun.target);

    const hero = new FancyHeroRig3D();
    stage.scene.add(hero.root);

    const particles = new ParticlePool3D(stage.scene, 240);
    const trail = new RibbonTrail3D(stage.scene, 24);
    const feel = new Feel3D();

    const levelGroup = new THREE.Group();
    stage.scene.add(levelGroup);

    // Bespoke Ruled-Notebook Sketchbook HUD + Touch Controls
    const hud = document.createElement('div');
    hud.style.cssText = `
      position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column;
      justify-content:space-between; padding:10px 12px; font-family:'Permanent Marker',cursive; z-index:8;
    `;
    hud.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
        <div style="background:#2a1850; color:#ffe8d0; border:2.5px solid #0e0818; border-radius:8px; padding:4px 10px; box-shadow:4px 4px 0 #0e0818;">
          <div id="fp-stage" style="font-size:0.95rem; color:#ff4a7a;">Roof 1 · Sunset Strip</div>
          <div id="fp-time" style="font-size:0.82rem; color:#ffb88a;">0.0s · Par 22s</div>
        </div>
        <div style="display:flex; gap:6px; align-items:center;">
          <div id="fp-stars" style="background:#2a1850; color:#f59e0b; border:2.5px solid #0e0818; border-radius:8px; padding:4px 9px; font-size:0.95rem; box-shadow:3px 3px 0 #0e0818;">☆☆☆</div>
          <div id="fp-squigs" style="background:#ff4a7a; color:#fff; border:2.5px solid #0e0818; border-radius:8px; padding:4px 10px; font-size:0.95rem; box-shadow:3px 3px 0 #0e0818;">0 ⚡</div>
        </div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:flex-end; gap:8px;">
        <div style="pointer-events:auto; display:flex; gap:6px;">
          <button id="fp-left" style="width:46px;height:46px;background:#2a1850;color:#ffe8d0;border:2.5px solid #0e0818;border-radius:10px;font-family:inherit;font-size:1.25rem;box-shadow:3px 3px 0 #0e0818;">◀</button>
          <button id="fp-right" style="width:46px;height:46px;background:#2a1850;color:#ffe8d0;border:2.5px solid #0e0818;border-radius:10px;font-family:inherit;font-size:1.25rem;box-shadow:3px 3px 0 #0e0818;">▶</button>
        </div>
        <div id="fp-speed" style="background:rgba(42,24,80,0.88); color:#ffe8d0; border:2px solid #0e0818; border-radius:8px; padding:3px 9px; font-size:0.82rem;">Run · Jump · Slide</div>
        <div style="pointer-events:auto; display:flex; gap:6px;">
          <button id="fp-slide" style="height:46px;padding:0 12px;background:#2a1850;color:#ffe8d0;border:2.5px solid #0e0818;border-radius:10px;font-family:inherit;font-size:0.95rem;box-shadow:3px 3px 0 #0e0818;">SLIDE</button>
          <button id="fp-jump" style="height:46px;padding:0 14px;background:#ff4a7a;color:#fff;border:2.5px solid #0e0818;border-radius:10px;font-family:inherit;font-size:0.95rem;box-shadow:3px 3px 0 #0e0818;">JUMP</button>
        </div>
      </div>
    `;
    container.appendChild(hud);

    const elStage = hud.querySelector('#fp-stage') as HTMLElement;
    const elTime = hud.querySelector('#fp-time') as HTMLElement;
    const elStars = hud.querySelector('#fp-stars') as HTMLElement;
    const elSquigs = hud.querySelector('#fp-squigs') as HTMLElement;

    // Platformer physics state (60 Hz tick-stamped feel core!)
    let stageIdx = 0;
    let stageDef: FancyStageDef = FANCY_STAGES[0];
    let px = 0;
    let py = 0;
    let vx = 0;
    let vy = 0;
    let grounded = false;
    let slopeAngle = 0;
    let wallSide = 0; // -1 left wall, +1 right wall
    let wallLock = 0;
    let sliding = false;
    let tick = 0;
    let lastGroundTick = -999;
    let lastJumpPressTick = -999;
    let jumpHeld = false;
    let stageTime = 0;
    let squigglesRun = 0;
    let starsRun = 0;
    let finished = false;
    let inLoopIdx = -1;
    let loopAngle = 0;
    let loopSpeed = 0;

    let spiders: ActiveSpider[] = [];
    let squiggles: ActiveCollectible[] = [];
    let stars: ActiveCollectible[] = [];
    let springMeshes: THREE.Group[] = [];

    const keys = new Set<string>();
    const touch = { left: false, right: false, slide: false, jump: false };

    const syncHud = (): void => {
      elStage.textContent = stageDef.name;
      elTime.textContent = `${stageTime.toFixed(1)}s · Par ${stageDef.parTimeSec}s`;
      elStars.textContent = '★'.repeat(starsRun) + '☆'.repeat(Math.max(0, 3 - starsRun));
      elSquigs.textContent = `${squigglesRun} ⚡`;
    };

    const applyCosmetics = (): void => {
      hero.setPantsSkin(getEquippedPants());
      hero.setHat(getEquippedFancyHat());
      hero.setPencil(getEquippedPencil());
      trail.setStyle(getEquippedFancyTrail());
    };

    const loadStage = (idx: number): void => {
      stageIdx = ((idx % FANCY_STAGES.length) + FANCY_STAGES.length) % FANCY_STAGES.length;
      stageDef = FANCY_STAGES[stageIdx];

      while (levelGroup.children.length > 0) levelGroup.remove(levelGroup.children[0]);
      spiders = [];
      squiggles = [];
      stars = [];
      particles.clear();
      trail.clear();

      const built = buildFancyStageMesh(stageDef);
      levelGroup.add(built.group);
      springMeshes = built.springMeshes;

      // Golden Squiggles (floating wavy 3D gold rings!)
      const sqGeo = new THREE.TorusKnotGeometry(0.22, 0.06, 20, 6, 2, 3);
      const sqMat = new THREE.MeshStandardMaterial({
        color: 0xf7c948,
        emissive: 0x8a5200,
        emissiveIntensity: 0.35,
        metalness: 0.72,
        roughness: 0.22,
      });
      for (const s of stageDef.squiggles) {
        const m = new THREE.Mesh(sqGeo, sqMat);
        m.position.set(s.x, s.y, 0);
        levelGroup.add(m);
        squiggles.push({ x: s.x, y: s.y, collected: false, mesh: m });
      }

      // Hidden 3D Stars
      const stGeo = new THREE.OctahedronGeometry(0.42, 0);
      const stMat = new THREE.MeshStandardMaterial({
        color: 0xffd236,
        emissive: 0xff9a00,
        emissiveIntensity: 0.55,
        metalness: 0.8,
        roughness: 0.18,
      });
      for (const st of stageDef.stars) {
        const m = new THREE.Mesh(stGeo, stMat);
        m.position.set(st.x, st.y, 0);
        levelGroup.add(m);
        stars.push({ x: st.x, y: st.y, collected: false, mesh: m });
      }

      // 3D Squiggly Spiders
      for (const sp of stageDef.spiders) {
        const rig = new SketchSpider3D();
        rig.root.position.set(sp.x, sp.y + 0.42, 0);
        levelGroup.add(rig.root);
        spiders.push({
          rig,
          x: sp.x,
          y: sp.y + 0.42,
          vx: 2.2,
          vy: 0,
          patrolMin: sp.patrolMin,
          patrolMax: sp.patrolMax,
          squashed: false,
          kicked: false,
        });
      }

      const startGround = sampleTerrain(stageDef.terrain, stageDef.startX);
      px = stageDef.startX;
      py = startGround.valid ? startGround.y : 0;
      vx = 0;
      vy = 0;
      grounded = true;
      slopeAngle = 0;
      wallSide = 0;
      wallLock = 0;
      sliding = false;
      inLoopIdx = -1;
      stageTime = 0;
      squigglesRun = 0;
      starsRun = 0;
      finished = false;
      feel.reset();
      applyCosmetics();
      syncHud();
    };

    const pressJump = (): void => {
      lastJumpPressTick = tick;
      jumpHeld = true;
    };

    const bindHold = (sel: string, key: keyof typeof touch, onDown?: () => void): void => {
      const btn = hud.querySelector(sel) as HTMLButtonElement | null;
      if (!btn) return;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        audio.unlock();
        touch[key] = true;
        onDown?.();
      });
      const up = (): void => {
        touch[key] = false;
        if (key === 'jump') jumpHeld = false;
      };
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('pointercancel', up);
    };
    bindHold('#fp-left', 'left');
    bindHold('#fp-right', 'right');
    bindHold('#fp-slide', 'slide');
    bindHold('#fp-jump', 'jump', pressJump);

    const onKeyDown = (e: KeyboardEvent): void => {
      if (!keys.has(e.code) && (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp')) {
        e.preventDefault();
        audio.unlock();
        pressJump();
      }
      if (e.code === 'KeyR') loadStage(stageIdx);
      keys.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent): void => {
      keys.delete(e.code);
      if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
        jumpHeld = false;
        if (vy > 4) vy *= 0.5; // Crisp variable jump cut!
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const stepFixed = (dt: number): void => {
      if (finished) return;
      tick += 1;
      stageTime += dt;
      if (wallLock > 0) wallLock = Math.max(0, wallLock - dt);

      const moveDir =
        (keys.has('KeyD') || keys.has('ArrowRight') || touch.right ? 1 : 0) -
        (keys.has('KeyA') || keys.has('ArrowLeft') || touch.left ? 1 : 0);
      const wantSlide = keys.has('KeyS') || keys.has('ArrowDown') || touch.slide;

      // 360° Curved 3D Loop-de-Loop Mode!
      if (inLoopIdx >= 0) {
        const lp = stageDef.loops[inLoopIdx];
        loopAngle += (loopSpeed / lp.r) * dt;
        px = lp.cx + Math.cos(loopAngle) * (lp.r - 0.35);
        py = lp.cy + Math.sin(loopAngle) * (lp.r - 0.35);
        slopeAngle = loopAngle + Math.PI / 2;
        vx = loopSpeed;
        vy = 0;
        if (loopAngle >= Math.PI * 1.5) {
          inLoopIdx = -1;
          vx = Math.max(12.5, loopSpeed);
          vy = 1.2;
          audio.play('combo');
          feel.addTrauma(0.24);
          particles.burst({ x: px, y: py + 0.6, z: 0.3, count: 18, color: 0xff6a1a, colorAlt: 0xf7c948 });
        }
      } else {
        // Check loop entry at bottom of loop when moving fast!
        for (let li = 0; li < stageDef.loops.length; li++) {
          const lp = stageDef.loops[li];
          if (grounded && vx > 9.2 && Math.abs(px - lp.cx) < 1.3 && Math.abs(py - (lp.cy - lp.r)) < 1.2) {
            inLoopIdx = li;
            loopAngle = -Math.PI * 0.5;
            loopSpeed = Math.max(13.8, vx * 1.15);
            audio.play('boost');
            break;
          }
        }
      }

      if (inLoopIdx < 0) {
        if (grounded && vy <= 0.1) lastGroundTick = tick;

        // Horizontal momentum + downhill slope acceleration!
        sliding = grounded && wantSlide && Math.abs(vx) > 2.5;
        if (wallLock <= 0) {
          if (sliding) {
            vx += -Math.sin(slopeAngle) * 18 * dt;
            vx *= Math.pow(0.985, dt * 60);
          } else {
            const accel = grounded ? 42 : 24;
            if (moveDir !== 0) {
              vx += moveDir * accel * dt;
            } else if (grounded) {
              vx *= Math.pow(0.84, dt * 60);
            }
            if (grounded) {
              // Running downhill builds big momentum!
              vx += -Math.sin(slopeAngle) * 13.5 * dt;
            }
          }
          vx = THREE.MathUtils.clamp(vx, -18.5, 18.5);
        }

        // Tick-stamped Coyote Time (6 ticks) + Jump Buffer (7 ticks) + Wall-Jump!
        const buffered = tick - lastJumpPressTick <= 7;
        if (buffered && tick - lastGroundTick <= 6) {
          vy = 12.6 + Math.min(2.8, Math.abs(vx) * 0.14);
          grounded = false;
          lastGroundTick = -999;
          lastJumpPressTick = -999;
          if (!jumpHeld) vy *= 0.55;
          hero.triggerJumpStretch();
          audio.play('jump');
          haptics.light();
          particles.burst({ x: px, y: py + 0.1, z: 0.2, count: 10, color: 0x18181f, colorAlt: 0xe5dac0 });
        } else if (buffered && !grounded && wallSide !== 0) {
          vy = 12.8;
          vx = -wallSide * 11.2;
          wallLock = 0.15;
          wallSide = 0;
          lastJumpPressTick = -999;
          hero.triggerJumpStretch();
          audio.play('jump');
          haptics.light();
          particles.burst({ x: px, y: py + 0.6, z: 0.2, count: 12, color: 0x18181f, colorAlt: 0xff6a1a });
        }

        // Gravity with heavier fall & apex hang (`platformer` feel core)
        let grav = vy < 0 ? -36 : -24;
        if (jumpHeld && Math.abs(vy) < 3.2) grav *= 0.55;
        vy = Math.max(-24, vy + grav * dt);

        px += vx * dt;
        py += vy * dt;

        // Vertical wall collisions & wall-sliding
        wallSide = 0;
        for (const w of stageDef.walls) {
          if (py + 1.1 > w.yMin && py < w.yMax) {
            const half = w.width * 0.5 + 0.35;
            if (Math.abs(px - w.x) < half) {
              if (px < w.x) {
                px = w.x - half;
                if (vx > 0) vx = 0;
                wallSide = 1;
              } else {
                px = w.x + half;
                if (vx < 0) vx = 0;
                wallSide = -1;
              }
              if (!grounded && vy < -2.6) vy = -2.6;
            }
          }
        }

        // Low crouch-slide overhangs
        for (const c of stageDef.ceilings) {
          if (px > c.xMin - 0.25 && px < c.xMax + 0.25) {
            const headH = sliding ? 0.65 : 1.32;
            if (py + headH > c.y && py < c.y + 1.6) {
              if (!sliding) {
                // Bonk ceiling or push back if trying to stand inside low tunnel
                if (vy > 0) vy = 0;
                if (py + 0.9 > c.y) {
                  sliding = true;
                  vx = Math.sign(vx || 1) * Math.max(6, Math.abs(vx));
                }
              }
            }
          }
        }

        // Terrain ground resolution
        const sample = sampleTerrain(stageDef.terrain, px);
        const wasGrounded = grounded;
        if (sample.valid && py <= sample.y + 0.14 && vy <= 1.2 && py >= sample.y - 1.1) {
          py = sample.y;
          vy = 0;
          grounded = true;
          slopeAngle = sample.slope;
          if (!wasGrounded) {
            hero.triggerLandSquash();
            audio.play('hop');
            particles.burst({ x: px, y: py + 0.05, z: 0.2, count: 8, color: 0x18181f, colorAlt: 0xe6dcc5 });
          }
        } else {
          grounded = false;
          slopeAngle = THREE.MathUtils.lerp(slopeAngle, 0, 0.12);
        }

        // Springboards!
        for (let si = 0; si < stageDef.springs.length; si++) {
          const sp = stageDef.springs[si];
          if (Math.hypot(px - sp.x, py - sp.y) < 1.05 && vy <= 2) {
            vy = sp.power;
            grounded = false;
            hero.triggerJumpStretch();
            springMeshes[si].scale.set(1.25, 0.65, 1.25);
            audio.play('spring');
            haptics.light();
            feel.addTrauma(0.24);
          }
        }

        // Respawn cleanly if fallen in chasm
        if (py < -9.5) {
          audio.play('hurt');
          feel.addTrauma(0.35);
          const safeX = Math.max(stageDef.startX, px - 6);
          const safeS = sampleTerrain(stageDef.terrain, safeX);
          px = safeS.valid ? safeX : stageDef.startX;
          py = (safeS.valid ? safeS.y : 0) + 1.8;
          vx = 0;
          vy = 0;
        }
      }

      // Collect Golden Squiggles
      for (const sq of squiggles) {
        if (sq.collected) continue;
        if (Math.hypot(px - sq.x, py + 0.65 - sq.y) < 0.95) {
          sq.collected = true;
          sq.mesh.visible = false;
          squigglesRun += 1;
          audio.play('coin');
          haptics.light();
          particles.burst({ x: sq.x, y: sq.y, z: 0.2, count: 10, color: 0xf7c948, colorAlt: 0xffffff });
          syncHud();
        }
      }

      // Collect Hidden Stars
      for (const st of stars) {
        if (st.collected) continue;
        if (Math.hypot(px - st.x, py + 0.65 - st.y) < 1.15) {
          st.collected = true;
          st.mesh.visible = false;
          starsRun += 1;
          audio.play('combo');
          haptics.success();
          feel.addTrauma(0.28);
          particles.burst({ x: st.x, y: st.y, z: 0.3, count: 24, color: 0xffd236, colorAlt: 0xff6a1a });
          syncHud();
        }
      }

      // Squiggly Spiders (Stomp → Curl into Soccer Ball → Kick Flying!)
      for (const sp of spiders) {
        if (sp.kicked) {
          sp.vy -= 22 * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          const ts = sampleTerrain(stageDef.terrain, sp.x);
          if (ts.valid && sp.y < ts.y + 0.4) {
            sp.y = ts.y + 0.4;
            sp.vy = Math.abs(sp.vy) * 0.65;
            sp.vx *= 0.92;
          }
          continue;
        }
        if (!sp.squashed) {
          sp.x += sp.vx * dt;
          if (sp.x < sp.patrolMin) sp.vx = Math.abs(sp.vx);
          if (sp.x > sp.patrolMax) sp.vx = -Math.abs(sp.vx);
          const ts = sampleTerrain(stageDef.terrain, sp.x);
          if (ts.valid) sp.y = ts.y + 0.42;
        }

        const d = Math.hypot(px - sp.x, py + 0.55 - sp.y);
        if (d < 0.95) {
          if (sliding || sp.squashed) {
            // Kick spider flying like a soccer ball!
            sp.squashed = true;
            sp.kicked = true;
            sp.vx = Math.sign(vx || 1) * 16.5;
            sp.vy = 8.5;
            squigglesRun += 5;
            audio.play('kick');
            haptics.light();
            feel.hitStop(0.05, 0.08);
            feel.addTrauma(0.32);
            particles.burst({ x: sp.x, y: sp.y, z: 0.3, count: 18, color: 0x181822, colorAlt: 0xff6a1a });
            syncHud();
          } else if (vy < -1.0 && py > sp.y - 0.15) {
            // Stomp spider -> curls into bouncy ball + bounce hero up!
            sp.squashed = true;
            vy = 11.5;
            hero.triggerJumpStretch();
            audio.play('pigPop');
            haptics.light();
            feel.hitStop(0.045, 0.1);
            feel.addTrauma(0.26);
            particles.burst({ x: sp.x, y: sp.y, z: 0.3, count: 16, color: 0x181822, colorAlt: 0xf7c948 });
          } else {
            // Bumped upright spider -> comical knockback
            vx = -Math.sign(sp.x - px || 1) * 7.5;
            vy = 6.5;
            audio.play('hurt');
            haptics.error();
            feel.addTrauma(0.35);
          }
        }
      }

      // Reach 3D Hand-Drawn Exit Door!
      if (Math.abs(px - stageDef.exitX) < 1.35) {
        finished = true;
        const beatPar = stageTime <= stageDef.parTimeSec;
        const totalSquigs = squigglesRun + starsRun * 15 + (beatPar ? 25 : 10);
        const score = totalSquigs * 25 + Math.max(0, Math.round((stageDef.parTimeSec - stageTime) * 40));
        audio.play('victory');
        haptics.success();
        particles.burst({ x: px, y: py + 1.2, z: 0.4, count: 36, color: 0xff6a1a, colorAlt: 0xf7c948, speedMax: 6.5 });
        callbacks.onScore(score);
        callbacks.onGameOver({
          score,
          won: true,
          medal: beatPar ? `Par Beaten! ★×${starsRun}` : `Stage Clear ★×${starsRun}`,
          coins: totalSquigs,
          label: `${stageDef.name} (${stageTime.toFixed(1)}s)`,
          nextLevel: () => loadStage(stageIdx + 1),
        });
      }
    };

    const renderStep = (realDt: number, elapsed: number): void => {
      const ts = feel.update(realDt, 0.3, 0.035, 2.2);
      stage.setTimeScale(ts);

      // Update Hero 3D Rig & flowing orange pants
      const animState: HeroAnimState = finished
        ? 'victory'
        : sliding
          ? 'slide'
          : !grounded && wallSide !== 0
            ? 'wall'
            : !grounded
              ? 'jump'
              : Math.abs(vx) > 0.6
                ? 'run'
                : 'idle';
      hero.root.position.set(px, py, 0);
      hero.update(realDt, vx, vy, animState, slopeAngle, elapsed);

      // Sprint ribbon trail at high speed
      if (Math.hypot(vx, vy) > 8.5) {
        trail.push(px, py + 0.55, -0.15);
      }
      trail.update(realDt);

      // Animate collectibles & spring recovery
      for (let i = 0; i < squiggles.length; i++) {
        if (squiggles[i].collected) continue;
        squiggles[i].mesh.rotation.y = elapsed * 2.6 + i * 0.5;
        squiggles[i].mesh.position.y = squiggles[i].y + Math.sin(elapsed * 3.8 + i) * 0.14;
      }
      for (let i = 0; i < stars.length; i++) {
        if (stars[i].collected) continue;
        stars[i].mesh.rotation.y = elapsed * 2.2 + i;
        stars[i].mesh.rotation.x = Math.sin(elapsed * 2 + i) * 0.35;
      }
      for (const sm of springMeshes) {
        sm.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.exp(-14 * realDt));
      }
      for (const sp of spiders) {
        sp.rig.root.position.set(sp.x, sp.y, 0);
        sp.rig.update(realDt, elapsed, sp.squashed, sp.vx);
      }

      particles.update(realDt);
      if (tick % 6 === 0) syncHud();

      // Speed-scaled look-ahead 3D sketchbook camera + shadow camera tracking
      const lookAhead = THREE.MathUtils.clamp(vx * (stage.camera.aspect < 1 ? 0.2 : 0.32), -3.5, 4.2);
      const targetX = px + lookAhead;
      const targetY = py + 1.85;
      const targetFov = 40 + Math.min(6, Math.abs(vx) * 0.3);
      const k = expSmooth(6.5, realDt);
      stage.camera.position.x = THREE.MathUtils.lerp(stage.camera.position.x, targetX, k) + feel.shakeOffset.x;
      stage.camera.position.y = THREE.MathUtils.lerp(stage.camera.position.y, targetY, k) + feel.shakeOffset.y;
      // Closer on landscape phones so the runner reads; pulled back on portrait to keep look-ahead.
      stage.camera.position.z = (stage.camera.aspect < 1 ? 19 : 12) + feel.shakeOffset.z;
      stage.camera.fov = THREE.MathUtils.lerp(stage.camera.fov, targetFov, k);
      stage.camera.updateProjectionMatrix();
      stage.camera.lookAt(stage.camera.position.x * 0.6 + px * 0.4, py + 1.1, 0);
      stage.camera.rotation.z += feel.shakeRoll;

      sun.position.set(px + 6, py + 14, 10);
      sun.target.position.set(px, py, 0);
      sun.target.updateMatrixWorld();
    };

    loadStage(0);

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
        loadStage(stageIdx);
        stage.resume();
      },
      applyCosmetics(): void {
        applyCosmetics();
      },
      destroy(): void {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        hud.remove();
        stage.destroy();
      },
    };
  },
};
