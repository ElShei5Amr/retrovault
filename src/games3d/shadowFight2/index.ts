import * as THREE from 'three';
import { audio } from '../../engine/audio';
import { haptics } from '../../engine/haptics';
import { shop } from '../../engine/shop';
import type { GameCallbacks, GameController, GameModule } from '../../engine/types';
import { expSmooth, Feel3D } from '../../engine3d/feel';
import { RibbonTrail3D } from '../../engine3d/materials';
import { ParticlePool3D } from '../../engine3d/particles';
import { Stage3D } from '../../engine3d/stage';
import { buildDojoWorld, type DojoArenaId } from './dojoWorld';
import {
  buildWeaponMesh,
  ShadowFighterRig3D,
  type ArmorId,
  type EnchantId,
  type FighterPoseState,
  type HelmId,
  type WeaponId,
} from './fighterRig';
import {
  getEquippedArmor,
  getEquippedEnchant,
  getEquippedHelm,
  getEquippedMagic,
  getEquippedRanged,
  getEquippedWeapon,
  SF2_GAME_ID,
  SF2_SHOP_SPEC,
  WEAPON_STATS,
} from './shop';

interface OpponentDef {
  name: string;
  title: string;
  arena: DojoArenaId;
  weapon: WeaponId;
  armor: ArmorId;
  helm: HelmId;
  enchant: EnchantId;
  hp: number;
  aggression: number;
  rewardCoins: number;
}

const TOURNAMENT_LADDER: OpponentDef[] = [
  { name: 'KENJI', title: 'Lotus Pond Novice', arena: 'bamboo', weapon: 'wpn-knives', armor: 'arm-gi', helm: 'hlm-headband', enchant: 'enc-none', hp: 100, aggression: 0.45, rewardCoins: 95 },
  { name: 'SHIN', title: 'Sai Sentinel', arena: 'bamboo', weapon: 'wpn-sai', armor: 'arm-gi', helm: 'hlm-kasa', enchant: 'enc-none', hp: 120, aggression: 0.56, rewardCoins: 130 },
  { name: 'TOBI', title: 'Moon Peak Guard', arena: 'snow', weapon: 'wpn-nunchucks', armor: 'arm-ronin', helm: 'hlm-kasa', enchant: 'enc-bleed', hp: 145, aggression: 0.66, rewardCoins: 175 },
  { name: 'TAKEDA', title: 'Boss Bodyguard', arena: 'snow', weapon: 'wpn-katana', armor: 'arm-ronin', helm: 'hlm-kabuto', enchant: 'enc-lifesteal', hp: 170, aggression: 0.74, rewardCoins: 230 },
  { name: 'KUROKAGE', title: 'FINAL ACT · EMBER RONIN', arena: 'temple', weapon: 'wpn-kusarigama', armor: 'arm-shogun', helm: 'hlm-kabuto', enchant: 'enc-fire', hp: 215, aggression: 0.84, rewardCoins: 380 },
];

interface FighterEntity {
  rig: ShadowFighterRig3D;
  trail: RibbonTrail3D;
  x: number;
  vx: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  magic: number; // 0..100
  rangedCd: number;
  disarmedTimer: number;
  burnTimer: number;
  pose: FighterPoseState;
  poseTimer: number;
  poseDuration: number;
  attackHitApplied: boolean;
  weapon: WeaponId;
  enchant: EnchantId;
  defenseMult: number;
  comboCount: number;
  comboResetTimer: number;
}

interface ActiveProjectile {
  mesh: THREE.Mesh;
  owner: 'player' | 'enemy';
  kind: 'ranged' | 'magic';
  x: number;
  y: number;
  vx: number;
  dmg: number;
  age: number;
}

interface DroppedWeapon {
  mesh: THREE.Group;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}

export const shadowFight23DGame: GameModule = {
  shop: SF2_SHOP_SPEC,

  mount(container: HTMLElement, callbacks: GameCallbacks): GameController {
    if (shop.wallet(SF2_GAME_ID) === 0 && shop.stat(SF2_GAME_ID, 'init') === 0) {
      shop.earn(SF2_GAME_ID, 80);
      shop.addStat(SF2_GAME_ID, 'init', 1);
    }

    const stage = new Stage3D({
      container,
      fov: 35,
      near: 0.2,
      far: 80,
      background: 0x3b1820,
      exposure: 1.1,
      environmentIntensity: 0.35,
      bloom: { strength: 0.45, radius: 0.45, threshold: 1.0 },
      maxDpr: 1.5,
    });

    stage.camera.position.set(0, 2.35, 11.2);
    stage.camera.lookAt(0, 1.5, 0);

    // Dramatic backlit Japanese dojo lighting!
    stage.scene.add(new THREE.HemisphereLight(0xffcf94, 0x1a0b0e, 0.45));
    const backSun = new THREE.DirectionalLight(0xff9b54, 3.2);
    backSun.position.set(0, 5.5, -10);
    backSun.castShadow = true;
    backSun.shadow.mapSize.set(1024, 1024);
    const sc = backSun.shadow.camera;
    sc.left = -10;
    sc.right = 10;
    sc.top = 7;
    sc.bottom = -4;
    stage.scene.add(backSun);

    const dojo = buildDojoWorld(stage.scene);
    const particles = new ParticlePool3D(stage.scene, 240);
    const feel = new Feel3D();

    const pRig = new ShadowFighterRig3D(0xff9e4a);
    const eRig = new ShadowFighterRig3D(0xff6b35);
    stage.scene.add(pRig.root, eRig.root);

    const pTrail = new RibbonTrail3D(stage.scene, 14);
    const eTrail = new RibbonTrail3D(stage.scene, 14);

    // Bespoke Lacquered Wood & Gold-Leaf Sumi-e Dojo HUD + Combat Controls
    const hud = document.createElement('div');
    hud.style.cssText = `
      position:absolute; inset:0; pointer-events:none; display:flex; flex-direction:column;
      justify-content:space-between; padding:10px 12px; font-family:'Shojumaru',serif; z-index:8;
    `;
    hud.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
        <div style="flex:1; max-width:41%;">
          <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:#f5e6cc; margin-bottom:3px;">
            <span>YOU</span><span id="sf-p-wins" style="color:#ff6b35;">○○</span>
          </div>
          <div style="height:12px; background:#14080a; border:2px solid #d49a45; overflow:hidden;">
            <div id="sf-p-hp" style="height:100%; width:100%; background:linear-gradient(90deg,#dc2626,#ff6b35); transition:width 0.14s;"></div>
          </div>
          <div style="margin-top:4px; height:6px; background:#14080a; border:1px solid #93c5fd; overflow:hidden;">
            <div id="sf-p-mag" style="height:100%; width:0%; background:linear-gradient(90deg,#38bdf8,#c084fc);"></div>
          </div>
        </div>

        <div style="text-align:center; background:rgba(20,8,10,0.86); border:2px solid #d49a45; padding:4px 10px; color:#f5e6cc;">
          <div id="sf-timer" style="font-size:1.1rem; font-weight:700; color:#ffd27a;">99</div>
          <div id="sf-round" style="font-size:0.62rem; color:#c79a7e;">MATCH 1/5</div>
        </div>

        <div style="flex:1; max-width:41%;">
          <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:#f5e6cc; margin-bottom:3px;">
            <span id="sf-e-wins" style="color:#ff6b35;">○○</span><span id="sf-e-name">KENJI</span>
          </div>
          <div style="height:12px; background:#14080a; border:2px solid #d49a45; overflow:hidden;">
            <div id="sf-e-hp" style="height:100%; width:100%; margin-left:auto; background:linear-gradient(270deg,#dc2626,#ff6b35); transition:width 0.14s;"></div>
          </div>
          <div id="sf-e-title" style="margin-top:3px; text-align:right; font-size:0.62rem; color:#c79a7e;">Bamboo Disciple</div>
        </div>
      </div>

      <div id="sf-callout" style="align-self:center; font-family:'Shojumaru',serif; font-size:2.1rem; color:#ffd27a; text-shadow:0 4px 14px #000, 0 0 18px #ff5a1f; opacity:0; transition:opacity 0.2s, transform 0.2s;">
        FIGHT!
      </div>

      <div style="display:flex; justify-content:space-between; align-items:flex-end; gap:8px;">
        <div style="pointer-events:auto; display:flex; gap:5px;">
          <button id="sf-left" style="width:44px;height:44px;background:rgba(28,11,14,0.88);color:#f5e6cc;border:2px solid #d49a45;font-size:1.1rem;">◀</button>
          <button id="sf-down" style="width:44px;height:44px;background:rgba(28,11,14,0.88);color:#f5e6cc;border:2px solid #d49a45;font-size:0.9rem;">▼</button>
          <button id="sf-right" style="width:44px;height:44px;background:rgba(28,11,14,0.88);color:#f5e6cc;border:2px solid #d49a45;font-size:1.1rem;">▶</button>
          <button id="sf-roll" style="height:44px;padding:0 9px;background:rgba(28,11,14,0.88);color:#ffd27a;border:2px solid #d49a45;font-family:inherit;font-size:0.7rem;">ROLL</button>
        </div>

        <div style="pointer-events:auto; display:flex; flex-wrap:wrap; justify-content:flex-end; gap:5px;">
          <button id="sf-punch" style="height:42px;padding:0 10px;background:#2d1418;color:#f5e6cc;border:2px solid #d49a45;font-family:inherit;font-size:0.74rem;">PUNCH (J)</button>
          <button id="sf-kick" style="height:42px;padding:0 10px;background:#2d1418;color:#f5e6cc;border:2px solid #d49a45;font-family:inherit;font-size:0.74rem;">KICK (K)</button>
          <button id="sf-wpn" style="height:42px;padding:0 11px;background:#ff6b35;color:#1a0908;border:2px solid #ffd27a;font-family:inherit;font-size:0.74rem;font-weight:700;">WEAPON (L)</button>
          <button id="sf-rng" style="height:42px;padding:0 9px;background:#2d1418;color:#93c5fd;border:2px solid #93c5fd;font-family:inherit;font-size:0.72rem;">STAR (U)</button>
          <button id="sf-mag" style="height:42px;padding:0 9px;background:#3b1654;color:#e9d5ff;border:2px solid #c084fc;font-family:inherit;font-size:0.72rem;">MAGIC (I)</button>
        </div>
      </div>
    `;
    container.appendChild(hud);

    const elPHp = hud.querySelector('#sf-p-hp') as HTMLElement;
    const elPMag = hud.querySelector('#sf-p-mag') as HTMLElement;
    const elPWins = hud.querySelector('#sf-p-wins') as HTMLElement;
    const elEHp = hud.querySelector('#sf-e-hp') as HTMLElement;
    const elEWins = hud.querySelector('#sf-e-wins') as HTMLElement;
    const elEName = hud.querySelector('#sf-e-name') as HTMLElement;
    const elETitle = hud.querySelector('#sf-e-title') as HTMLElement;
    const elTimer = hud.querySelector('#sf-timer') as HTMLElement;
    const elRound = hud.querySelector('#sf-round') as HTMLElement;
    const elCallout = hud.querySelector('#sf-callout') as HTMLElement;

    let matchIdx = 0;
    let pRoundWins = 0;
    let eRoundWins = 0;
    let roundClock = 99;
    let roundState: 'fight' | 'ko_slowmo' | 'done' = 'fight';
    let koTimer = 0;
    let calloutTimer = 0;
    let aiThinkTimer = 0.35;
    let totalScore = 0;

    const projectiles: ActiveProjectile[] = [];
    const droppedWeapons: DroppedWeapon[] = [];

    const makeFighter = (rig: ShadowFighterRig3D, trail: RibbonTrail3D, x: number, facing: 1 | -1): FighterEntity => ({
      rig,
      trail,
      x,
      vx: 0,
      facing,
      hp: 100,
      maxHp: 100,
      magic: 0,
      rangedCd: 0,
      disarmedTimer: 0,
      burnTimer: 0,
      pose: 'idle',
      poseTimer: 0,
      poseDuration: 0.3,
      attackHitApplied: false,
      weapon: 'wpn-knives',
      enchant: 'enc-none',
      defenseMult: 1,
      comboCount: 0,
      comboResetTimer: 0,
    });

    const player = makeFighter(pRig, pTrail, -2.8, 1);
    const enemy = makeFighter(eRig, eTrail, 2.8, -1);

    const showCallout = (text: string, color = '#ffd27a'): void => {
      elCallout.textContent = text;
      elCallout.style.color = color;
      elCallout.style.opacity = '1';
      elCallout.style.transform = 'scale(1.12)';
      calloutTimer = 1.15;
    };

    const syncHud = (): void => {
      const opp = TOURNAMENT_LADDER[matchIdx];
      elPHp.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
      elPMag.style.width = `${Math.min(100, player.magic)}%`;
      elPWins.textContent = '●'.repeat(pRoundWins) + '○'.repeat(Math.max(0, 2 - pRoundWins));
      elEHp.style.width = `${Math.max(0, (enemy.hp / enemy.maxHp) * 100)}%`;
      elEWins.textContent = '●'.repeat(eRoundWins) + '○'.repeat(Math.max(0, 2 - eRoundWins));
      elEName.textContent = opp.name;
      elETitle.textContent = opp.title;
      elTimer.textContent = String(Math.max(0, Math.ceil(roundClock)));
      elRound.textContent = `MATCH ${matchIdx + 1}/${TOURNAMENT_LADDER.length}`;
    };

    const applyCosmetics = (): void => {
      const wpn = getEquippedWeapon();
      const arm = getEquippedArmor();
      const hlm = getEquippedHelm();
      const enc = getEquippedEnchant();
      player.weapon = wpn;
      player.enchant = enc;
      player.defenseMult = arm === 'arm-shogun' ? 0.62 : arm === 'arm-ronin' ? 0.8 : 1.0;
      pRig.equip(wpn, arm, hlm, enc);
      pTrail.setStyle(enc === 'enc-fire' ? 'sparkles' : enc === 'enc-lifesteal' ? 'rainbow' : enc === 'enc-bleed' ? 'lightning' : 'silver');
    };

    const clearTempEntities = (): void => {
      for (const pr of projectiles) stage.scene.remove(pr.mesh);
      projectiles.length = 0;
      for (const dw of droppedWeapons) stage.scene.remove(dw.mesh);
      droppedWeapons.length = 0;
      pTrail.clear();
      eTrail.clear();
      particles.clear();
    };

    const startRound = (): void => {
      const opp = TOURNAMENT_LADDER[matchIdx];
      const { rimColor } = dojo.applyArena(opp.arena);
      pRig.setRimColor(rimColor);
      eRig.setRimColor(rimColor);
      clearTempEntities();

      applyCosmetics();
      enemy.weapon = opp.weapon;
      enemy.enchant = opp.enchant;
      enemy.defenseMult = opp.armor === 'arm-shogun' ? 0.72 : opp.armor === 'arm-ronin' ? 0.85 : 1.0;
      eRig.equip(opp.weapon, opp.armor, opp.helm, opp.enchant);
      eTrail.setStyle(opp.enchant === 'enc-fire' ? 'sparkles' : 'silver');

      player.x = -2.7;
      player.vx = 0;
      player.hp = player.maxHp = 120;
      player.magic = 25;
      player.rangedCd = 0;
      player.disarmedTimer = 0;
      player.burnTimer = 0;
      player.pose = 'idle';
      player.comboCount = 0;
      pRig.setWeaponVisible(true);

      enemy.x = 2.7;
      enemy.vx = 0;
      enemy.hp = enemy.maxHp = opp.hp;
      enemy.magic = 0;
      enemy.rangedCd = 1.5;
      enemy.disarmedTimer = 0;
      enemy.burnTimer = 0;
      enemy.pose = 'idle';
      enemy.comboCount = 0;
      eRig.setWeaponVisible(true);

      roundClock = 99;
      roundState = 'fight';
      koTimer = 0;
      feel.reset();
      showCallout(`ROUND ${pRoundWins + eRoundWins + 1} · FIGHT!`);
      audio.play('whistle');
      syncHud();
    };

    const startMatch = (idx: number): void => {
      matchIdx = ((idx % TOURNAMENT_LADDER.length) + TOURNAMENT_LADDER.length) % TOURNAMENT_LADDER.length;
      pRoundWins = 0;
      eRoundWins = 0;
      startRound();
    };

    const startAction = (f: FighterEntity, pose: FighterPoseState, duration: number): void => {
      if (f.pose !== 'idle' && f.pose !== 'walk' && f.pose !== 'block') return;
      f.pose = pose;
      f.poseTimer = 0;
      f.poseDuration = duration;
      f.attackHitApplied = false;
      if (pose === 'roll') f.vx = f.facing * 7.8;
      if (pose === 'weapon_slash' || pose === 'weapon_heavy') audio.play('swish');
      else if (pose === 'punch' || pose === 'kick_high' || pose === 'kick_sweep') audio.play('hop');
    };

    const fireProjectile = (f: FighterEntity, owner: 'player' | 'enemy', kind: 'ranged' | 'magic'): void => {
      const isKunai = owner === 'player' && getEquippedRanged() === 'rng-kunai';
      const isBolt = owner === 'player' && getEquippedMagic() === 'mag-lightning';
      const col = kind === 'magic' ? (isBolt ? 0x38bdf8 : 0xff5a1f) : isKunai ? 0xffd27a : 0xe2e8f0;
      const mesh = new THREE.Mesh(
        kind === 'magic' ? new THREE.IcosahedronGeometry(0.28, 1) : new THREE.OctahedronGeometry(0.18, 0),
        new THREE.MeshBasicMaterial({ color: col }),
      );
      mesh.position.set(f.x + f.facing * 0.75, 1.45, 0);
      stage.scene.add(mesh);
      projectiles.push({
        mesh,
        owner,
        kind,
        x: f.x + f.facing * 0.75,
        y: 1.45,
        vx: f.facing * (kind === 'magic' ? 12.5 : isKunai ? 15.0 : 12.2),
        dmg: kind === 'magic' ? (isBolt ? 32 : 24) : isKunai ? 15 : 10,
        age: 0,
      });
      audio.play(kind === 'magic' ? 'laser' : 'slice');
    };

    const applyHit = (
      attacker: FighterEntity,
      defender: FighterEntity,
      baseDmg: number,
      isLow: boolean,
      isWeapon: boolean,
      isThrow = false,
    ): void => {
      if (roundState !== 'fight') return;
      const blocking = !isLow && !isThrow && (defender.pose === 'block' || (defender.pose === 'walk' && Math.sign(defender.vx) === -defender.facing));

      if (blocking) {
        const chip = Math.max(2, Math.round(baseDmg * 0.22 * defender.defenseMult));
        defender.hp = Math.max(0, defender.hp - chip);
        defender.vx = attacker.facing * 3.5;
        audio.play('woodHit');
        feel.addTrauma(0.16);
        particles.burst({ x: defender.x, y: 1.4, z: 0.3, count: 10, color: 0xffd27a, colorAlt: 0xffffff });
      } else {
        const dmg = Math.max(4, Math.round(baseDmg * defender.defenseMult));
        defender.hp = Math.max(0, defender.hp - dmg);
        attacker.magic = Math.min(100, attacker.magic + 18);
        defender.magic = Math.min(100, defender.magic + 10);

        attacker.comboCount += 1;
        attacker.comboResetTimer = 2.4;
        if (attacker === player) totalScore += dmg * 12 * attacker.comboCount;

        // Weapon Enchantments!
        if (isWeapon && attacker.disarmedTimer <= 0) {
          if (attacker.enchant === 'enc-fire' || attacker.enchant === 'enc-bleed') {
            defender.burnTimer = 2.8;
          } else if (attacker.enchant === 'enc-lifesteal') {
            attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.round(dmg * 0.22));
          }
        }

        // "SHOCK!" Weapon Disarm chance on heavy hits!
        const wStats = WEAPON_STATS[attacker.weapon];
        if (isWeapon && defender.disarmedTimer <= 0 && defender.hp > 0 && Math.random() < wStats.shockChance) {
          defender.disarmedTimer = 5.5;
          defender.rig.setWeaponVisible(false);
          const dropped = buildWeaponMesh(defender.weapon, defender.enchant).group;
          dropped.position.set(defender.x, 1.5, 0.2);
          stage.scene.add(dropped);
          droppedWeapons.push({ mesh: dropped, x: defender.x, y: 1.5, vx: attacker.facing * 4.5, vy: 6.8, age: 0 });
          showCallout('SHOCK! DISARMED!', '#ff5a1f');
          audio.play('crack');
          feel.hitStop(0.11, 0.05);
          feel.addTrauma(0.65);
        } else {
          if (attacker === player && attacker.comboCount >= 2) {
            const label = attacker.comboCount >= 5 ? 'FANTASTIC!' : attacker.comboCount >= 3 ? 'BRUTAL!' : 'GREAT!';
            showCallout(`${label} ×${attacker.comboCount}`);
          }
          audio.play(isWeapon ? 'slice' : 'kick');
          feel.hitStop(isWeapon || isThrow ? 0.075 : 0.045, 0.06);
          feel.addTrauma(isWeapon || isThrow ? 0.45 : 0.26);
        }

        haptics.light();
        defender.vx = attacker.facing * (isThrow ? 8.2 : isLow ? 5.6 : 4.8);
        defender.pose = isLow || isThrow ? 'knockdown' : 'hitstun';
        defender.poseTimer = 0;
        defender.poseDuration = isLow || isThrow ? 0.65 : 0.34;

        particles.burst({
          x: defender.x,
          y: isLow ? 0.55 : 1.45,
          z: 0.3,
          count: isWeapon ? 24 : 16,
          color: attacker.enchant === 'enc-lifesteal' ? 0xc084fc : 0xff6b35,
          colorAlt: 0xffe484,
        });
      }

      // Check Knockout! Trigger dramatic slow-motion orbiting KO camera!
      if (defender.hp <= 0) {
        roundState = 'ko_slowmo';
        koTimer = 0;
        defender.pose = 'knockdown';
        defender.poseTimer = 0;
        defender.poseDuration = 2.0;
        attacker.pose = 'victory';
        if (defender === enemy) {
          pRoundWins += 1;
          showCallout(player.hp === player.maxHp ? 'PERFECT K.O.!' : 'KNOCKOUT!', '#ffd27a');
        } else {
          eRoundWins += 1;
          showCallout('DEFEATED', '#ef4444');
        }
        audio.play('bomb');
        haptics.success();
        feel.addTrauma(0.75);
      }
      syncHud();
    };

    const keys = new Set<string>();
    const touch = { left: false, right: false, down: false };

    const playerAttack = (btn: 'punch' | 'kick' | 'weapon' | 'ranged' | 'magic' | 'roll'): void => {
      if (roundState !== 'fight') return;
      audio.unlock();
      const down = keys.has('KeyS') || keys.has('ArrowDown') || touch.down;
      const dist = Math.abs(enemy.x - player.x);

      if (btn === 'roll') {
        startAction(player, 'roll', 0.38);
      } else if (btn === 'punch') {
        if (dist < 1.35) startAction(player, 'throw', 0.44);
        else startAction(player, 'punch', 0.3);
      } else if (btn === 'kick') {
        startAction(player, down ? 'kick_sweep' : 'kick_high', down ? 0.44 : 0.36);
      } else if (btn === 'weapon') {
        if (player.disarmedTimer > 0) {
          startAction(player, 'punch', 0.3);
        } else {
          const spd = WEAPON_STATS[player.weapon].speed;
          startAction(player, down ? 'weapon_heavy' : 'weapon_slash', (down ? 0.52 : 0.38) / spd);
        }
      } else if (btn === 'ranged' && player.rangedCd <= 0) {
        player.rangedCd = 2.6;
        startAction(player, 'ranged', 0.34);
        fireProjectile(player, 'player', 'ranged');
      } else if (btn === 'magic' && player.magic >= 100) {
        player.magic = 0;
        startAction(player, 'magic', 0.48);
        fireProjectile(player, 'player', 'magic');
        showCallout('SPIRIT ART!', '#c084fc');
        syncHud();
      }
    };

    const onKeyDown = (e: KeyboardEvent): void => {
      keys.add(e.code);
      if (e.code === 'KeyJ') playerAttack('punch');
      else if (e.code === 'KeyK') playerAttack('kick');
      else if (e.code === 'KeyL' || e.code === 'Space') {
        e.preventDefault();
        playerAttack('weapon');
      } else if (e.code === 'KeyU') playerAttack('ranged');
      else if (e.code === 'KeyI') playerAttack('magic');
      else if (e.code === 'ShiftLeft') playerAttack('roll');
    };
    const onKeyUp = (e: KeyboardEvent): void => {
      keys.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const bindHold = (sel: string, key: keyof typeof touch): void => {
      const b = hud.querySelector(sel);
      if (!b) return;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        touch[key] = true;
      });
      const up = (): void => {
        touch[key] = false;
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointerleave', up);
      b.addEventListener('pointercancel', up);
    };
    bindHold('#sf-left', 'left');
    bindHold('#sf-right', 'right');
    bindHold('#sf-down', 'down');
    hud.querySelector('#sf-roll')?.addEventListener('pointerdown', (e) => { e.preventDefault(); playerAttack('roll'); });
    hud.querySelector('#sf-punch')?.addEventListener('pointerdown', (e) => { e.preventDefault(); playerAttack('punch'); });
    hud.querySelector('#sf-kick')?.addEventListener('pointerdown', (e) => { e.preventDefault(); playerAttack('kick'); });
    hud.querySelector('#sf-wpn')?.addEventListener('pointerdown', (e) => { e.preventDefault(); playerAttack('weapon'); });
    hud.querySelector('#sf-rng')?.addEventListener('pointerdown', (e) => { e.preventDefault(); playerAttack('ranged'); });
    hud.querySelector('#sf-mag')?.addEventListener('pointerdown', (e) => { e.preventDefault(); playerAttack('magic'); });

    const stepFighter = (f: FighterEntity, other: FighterEntity, dt: number): void => {
      f.facing = other.x >= f.x ? 1 : -1;
      if (f.rangedCd > 0) f.rangedCd = Math.max(0, f.rangedCd - dt);
      if (f.disarmedTimer > 0) {
        f.disarmedTimer -= dt;
        if (f.disarmedTimer <= 0) f.rig.setWeaponVisible(true);
      }
      if (f.comboResetTimer > 0) {
        f.comboResetTimer -= dt;
        if (f.comboResetTimer <= 0) f.comboCount = 0;
      }
      if (f.burnTimer > 0) {
        f.burnTimer -= dt;
        f.hp = Math.max(1, f.hp - 4.5 * dt);
      }

      if (f.pose !== 'idle' && f.pose !== 'walk' && f.pose !== 'block') {
        f.poseTimer += dt;
        const prog = f.poseTimer / Math.max(0.05, f.poseDuration);
        // Active hit window between 35% and 65% of animation!
        if (!f.attackHitApplied && prog >= 0.35 && prog <= 0.68) {
          const dist = Math.abs(other.x - f.x);
          const wStats = WEAPON_STATS[f.weapon];
          if (f.pose === 'punch' && dist < 1.65) {
            f.attackHitApplied = true;
            applyHit(f, other, 10, false, false);
          } else if (f.pose === 'kick_high' && dist < 1.95) {
            f.attackHitApplied = true;
            applyHit(f, other, 13, false, false);
          } else if (f.pose === 'kick_sweep' && dist < 2.0) {
            f.attackHitApplied = true;
            applyHit(f, other, 12, true, false);
          } else if (f.pose === 'throw' && dist < 1.55) {
            f.attackHitApplied = true;
            applyHit(f, other, 18, false, false, true);
          } else if ((f.pose === 'weapon_slash' || f.pose === 'weapon_heavy') && dist < wStats.range) {
            f.attackHitApplied = true;
            applyHit(f, other, f.pose === 'weapon_heavy' ? wStats.dmg * 1.35 : wStats.dmg, false, true);
          }
        }
        if (f.poseTimer >= f.poseDuration && roundState === 'fight') {
          f.pose = 'idle';
          f.poseTimer = 0;
        }
      }

      f.x = THREE.MathUtils.clamp(f.x + f.vx * dt, -6.2, 6.2);
      f.vx *= Math.pow(0.84, dt * 60);
    };

    const stepFixed = (dt: number): void => {
      if (calloutTimer > 0) {
        calloutTimer -= dt;
        if (calloutTimer <= 0) {
          elCallout.style.opacity = '0';
          elCallout.style.transform = 'scale(0.95)';
        }
      }

      if (roundState === 'ko_slowmo') {
        koTimer += dt;
        if (koTimer >= 1.5) {
          if (pRoundWins >= 2 || eRoundWins >= 2) {
            roundState = 'done';
            const opp = TOURNAMENT_LADDER[matchIdx];
            const won = pRoundWins >= 2;
            const coins = won ? opp.rewardCoins : Math.round(opp.rewardCoins * 0.25);
            const score = totalScore + (won ? 1000 * (matchIdx + 1) : 250);
            callbacks.onScore(score);
            callbacks.onGameOver({
              score,
              won,
              medal: won ? (matchIdx === TOURNAMENT_LADDER.length - 1 ? 'Star of the Stage ⚔' : `Defeated ${opp.name}`) : 'Train in Armory',
              coins,
              label: `Curtain Call · vs ${opp.name}`,
              nextLevel: won && matchIdx < TOURNAMENT_LADDER.length - 1 ? () => startMatch(matchIdx + 1) : undefined,
            });
          } else {
            startRound();
          }
        }
        return;
      }
      if (roundState !== 'fight') return;

      roundClock = Math.max(0, roundClock - dt);
      if (roundClock <= 0) {
        if (player.hp >= enemy.hp) pRoundWins += 1;
        else eRoundWins += 1;
        roundState = 'ko_slowmo';
        koTimer = 0;
        showCallout('TIME UP!');
        return;
      }

      // Player movement
      const move =
        (keys.has('KeyD') || keys.has('ArrowRight') || touch.right ? 1 : 0) -
        (keys.has('KeyA') || keys.has('ArrowLeft') || touch.left ? 1 : 0);
      if (player.pose === 'idle' || player.pose === 'walk' || player.pose === 'block') {
        if (move !== 0) {
          player.vx = move * 4.4;
          player.pose = 'walk';
        } else {
          player.pose = 'idle';
        }
      }

      // Tactical Opponent AI (layered perception + spacing + fair reaction timer!)
      const opp = TOURNAMENT_LADDER[matchIdx];
      const dist = Math.abs(player.x - enemy.x);
      aiThinkTimer -= dt;
      if (aiThinkTimer <= 0 && (enemy.pose === 'idle' || enemy.pose === 'walk' || enemy.pose === 'block')) {
        aiThinkTimer = 0.26 + (1 - opp.aggression) * 0.28;
        const wRange = WEAPON_STATS[enemy.weapon].range;
        if (dist > wRange + 0.4) {
          if (enemy.rangedCd <= 0 && dist > 4.2 && Math.random() < 0.28) {
            enemy.rangedCd = 4.0;
            startAction(enemy, 'ranged', 0.36);
            fireProjectile(enemy, 'enemy', 'ranged');
          } else {
            enemy.vx = enemy.facing * 4.0;
            enemy.pose = 'walk';
          }
        } else {
          const r = Math.random();
          if (player.pose === 'weapon_slash' && r < opp.aggression * 0.5) {
            enemy.pose = 'block';
            enemy.vx = -enemy.facing * 1.2;
          } else if (r < 0.38) {
            startAction(enemy, enemy.disarmedTimer > 0 ? 'punch' : 'weapon_slash', 0.44);
          } else if (r < 0.62) {
            startAction(enemy, 'kick_sweep', 0.46);
          } else if (r < 0.8) {
            startAction(enemy, 'kick_high', 0.4);
          } else if (r < 0.92 && enemy.disarmedTimer <= 0) {
            startAction(enemy, 'weapon_heavy', 0.58);
          } else {
            startAction(enemy, 'roll', 0.4);
          }
        }
      } else if (enemy.pose === 'walk' && dist > 2.2) {
        enemy.vx = enemy.facing * 3.8;
      }

      stepFighter(player, enemy, dt);
      stepFighter(enemy, player, dt);

      // Prevent fighters overlapping body-to-body
      const sep = enemy.x - player.x;
      if (Math.abs(sep) < 0.85) {
        const push = (0.85 - Math.abs(sep)) * 0.5 * (sep >= 0 ? 1 : -1);
        player.x -= push;
        enemy.x += push;
      }

      // Update projectiles
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const pr = projectiles[i];
        pr.age += dt;
        pr.x += pr.vx * dt;
        pr.mesh.position.set(pr.x, pr.y, 0);
        pr.mesh.rotation.z += dt * 16;
        const target = pr.owner === 'player' ? enemy : player;
        const att = pr.owner === 'player' ? player : enemy;
        if (Math.abs(pr.x - target.x) < 0.68 && target.pose !== 'roll') {
          applyHit(att, target, pr.dmg, false, false);
          stage.scene.remove(pr.mesh);
          projectiles.splice(i, 1);
          continue;
        }
        if (pr.age > 2.2 || Math.abs(pr.x) > 9) {
          stage.scene.remove(pr.mesh);
          projectiles.splice(i, 1);
        }
      }

      // Physics for dropped Shock-disarmed weapons clattering to dojo floor!
      for (const dw of droppedWeapons) {
        dw.age += dt;
        if (dw.y > 0.14) {
          dw.vy -= 18 * dt;
          dw.x += dw.vx * dt;
          dw.y = Math.max(0.14, dw.y + dw.vy * dt);
          dw.mesh.position.set(dw.x, dw.y, 0.25);
          dw.mesh.rotation.z += dt * 11;
        }
      }

      if (Math.floor(roundClock * 4) !== Math.floor((roundClock + dt) * 4)) syncHud();
    };

    const renderStep = (realDt: number, elapsed: number): void => {
      const feelScale = feel.update(realDt, 0.28, 0.03, 2.2);
      stage.setTimeScale(roundState === 'ko_slowmo' ? 0.22 : feelScale);

      player.rig.root.position.set(player.x, 0, 0);
      enemy.rig.root.position.set(enemy.x, 0, 0);
      player.rig.update(realDt, elapsed, player.facing, player.pose, player.poseTimer / Math.max(0.05, player.poseDuration), player.vx);
      enemy.rig.update(realDt, elapsed, enemy.facing, enemy.pose, enemy.poseTimer / Math.max(0.05, enemy.poseDuration), enemy.vx);

      // Bright weapon-arc smear trails during weapon swings!
      if ((player.pose === 'weapon_slash' || player.pose === 'weapon_heavy') && player.disarmedTimer <= 0) {
        const tip = player.rig.getWeaponTipWorld();
        pTrail.push(tip.x, tip.y, tip.z);
      }
      if ((enemy.pose === 'weapon_slash' || enemy.pose === 'weapon_heavy') && enemy.disarmedTimer <= 0) {
        const tip = enemy.rig.getWeaponTipWorld();
        eTrail.push(tip.x, tip.y, tip.z);
      }
      pTrail.update(realDt);
      eTrail.update(realDt);

      dojo.update(realDt, elapsed);
      particles.update(realDt);

      // Dynamic duel framing camera + Dramatic Orbiting Slow-Motion KO Camera!
      const midX = (player.x + enemy.x) * 0.5;
      const sep = Math.abs(player.x - enemy.x);
      // Portrait screens need the camera further back so both puppets and the gap between them fit.
      const narrow = Math.min(1, stage.camera.aspect / 1.6);
      const targetZ = THREE.MathUtils.clamp(sep * 1.18 + 6.4, 8.2, 13.4) / Math.max(0.45, narrow);
      const k = expSmooth(5.5, realDt);

      if (roundState === 'ko_slowmo') {
        const orbit = koTimer * 0.42;
        stage.camera.position.x = midX + Math.sin(orbit) * 6.8 + feel.shakeOffset.x;
        stage.camera.position.y = 2.0 + feel.shakeOffset.y;
        stage.camera.position.z = Math.cos(orbit) * 6.8;
        stage.camera.lookAt(midX, 1.15, 0);
      } else {
        stage.camera.position.x = THREE.MathUtils.lerp(stage.camera.position.x, midX, k) + feel.shakeOffset.x;
        stage.camera.position.y = THREE.MathUtils.lerp(stage.camera.position.y, 2.25 + (1 - narrow) * 2.2, k) + feel.shakeOffset.y;
        stage.camera.position.z = THREE.MathUtils.lerp(stage.camera.position.z, targetZ, k);
        stage.camera.lookAt(midX, 1.45, 0);
      }
      stage.camera.rotation.z += feel.shakeRoll;
    };

    startMatch(0);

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
        totalScore = 0;
        startMatch(matchIdx);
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
