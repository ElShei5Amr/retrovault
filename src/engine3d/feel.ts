import * as THREE from 'three';
import { storage } from '../engine/storage';

/**
 * Trauma-based 3D camera shake + overlap-safe hit-stop + volume-preserving squash/stretch.
 * Follows awesome-gamedev-agent-skills `game-feel` and `camera-systems` rules:
 * - Shake decays in REAL unscaled time so it never freezes off-center during hit-stop.
 * - Overlapping hit-stops only allow the newest stop to restore timeScale = 1.
 */
export class Feel3D {
  private trauma = 0;
  private shakeClock = 0;
  private hitStopId = 0;
  private hitStopRemain = 0;
  private hitStopScale = 1;

  readonly shakeOffset = new THREE.Vector3();
  shakeRoll = 0;

  addTrauma(amount: number): void {
    if (storage.getSettings().reduceMotion) return;
    this.trauma = Math.min(1, this.trauma + Math.max(0, amount));
  }

  hitStop(durationSec = 0.06, slowScale = 0.05): void {
    if (storage.getSettings().reduceMotion) return;
    this.hitStopId += 1;
    this.hitStopRemain = Math.max(this.hitStopRemain, durationSec);
    this.hitStopScale = slowScale;
  }

  /** Advance in REAL unscaled seconds; returns current timeScale for Stage3D. */
  update(realDt: number, maxOffset = 0.32, maxRoll = 0.045, decay = 1.8): number {
    if (realDt <= 0) return this.hitStopRemain > 0 ? this.hitStopScale : 1;

    if (this.hitStopRemain > 0) {
      const id = this.hitStopId;
      this.hitStopRemain -= realDt;
      if (this.hitStopRemain <= 0 && id === this.hitStopId) {
        this.hitStopRemain = 0;
        this.hitStopScale = 1;
      }
    }

    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - decay * realDt);
      const s = this.trauma * this.trauma;
      this.shakeClock += realDt * 32;
      this.shakeOffset.set(
        maxOffset * s * Math.sin(this.shakeClock * 1.73),
        maxOffset * s * Math.sin(this.shakeClock * 2.31),
        maxOffset * 0.35 * s * Math.sin(this.shakeClock * 1.37),
      );
      this.shakeRoll = maxRoll * s * Math.sin(this.shakeClock * 1.13);
      if (this.trauma === 0) {
        this.shakeOffset.set(0, 0, 0);
        this.shakeRoll = 0;
      }
    } else {
      this.shakeOffset.set(0, 0, 0);
      this.shakeRoll = 0;
    }

    return this.hitStopRemain > 0 ? this.hitStopScale : 1;
  }

  reset(): void {
    this.trauma = 0;
    this.hitStopRemain = 0;
    this.hitStopScale = 1;
    this.shakeOffset.set(0, 0, 0);
    this.shakeRoll = 0;
  }
}

/**
 * Critically/underdamped spring for volume-preserving squash & stretch on 3D characters.
 * `val` = 0 at rest, >0 = stretch vertically, <0 = squash vertically.
 */
export class SquashSpring3D {
  private val = 0;
  private vel = 0;

  impulse(delta: number): void {
    this.vel += delta;
  }

  snap(value: number): void {
    this.val = value;
    this.vel = 0;
  }

  update(dt: number, stiffness = 220, damping = 16): void {
    const clamped = Math.min(dt, 0.04);
    const acc = -stiffness * this.val - damping * this.vel;
    this.vel += acc * clamped;
    this.val += this.vel * clamped;
    if (Math.abs(this.val) < 0.0005 && Math.abs(this.vel) < 0.001) {
      this.val = 0;
      this.vel = 0;
    }
  }

  applyTo(target: THREE.Object3D, baseX = 1, baseY = 1, baseZ = 1): void {
    const sy = Math.max(0.55, Math.min(1.55, 1 + this.val));
    const inv = 1 / Math.sqrt(sy);
    target.scale.set(baseX * inv, baseY * sy, baseZ * inv);
  }
}

/** Frame-rate independent exponential smoothing factor: 1 - exp(-rate * dt). */
export function expSmooth(rate: number, dt: number): number {
  return 1 - Math.exp(-rate * Math.max(0, dt));
}
