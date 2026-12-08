import { storage } from './storage';

/**
 * Trauma-based smooth screen shake (summed sines under decaying trauma^2).
 */
export class TraumaShake {
  private trauma = 0;
  private time = 0;
  private readonly decay: number;
  private readonly maxX: number;
  private readonly maxY: number;
  private readonly maxRoll: number;

  constructor(maxX = 11, maxY = 8, maxRoll = 0.035, decay = 1.65) {
    this.maxX = maxX;
    this.maxY = maxY;
    this.maxRoll = maxRoll;
    this.decay = decay;
  }

  add(amount: number): void {
    this.trauma = Math.min(1, Math.max(0, this.trauma + amount));
  }

  reset(): void {
    this.trauma = 0;
  }

  update(realDt: number): { x: number; y: number; roll: number } {
    if (this.trauma <= 0) return { x: 0, y: 0, roll: 0 };
    this.trauma = Math.max(0, this.trauma - this.decay * realDt);
    if (storage.getSettings().reduceMotion) {
      return { x: 0, y: 0, roll: 0 };
    }
    this.time += realDt * 30;
    const shake = this.trauma * this.trauma;
    return {
      x: this.maxX * shake * Math.sin(this.time * 1.7),
      y: this.maxY * shake * Math.sin(this.time * 2.3),
      roll: this.maxRoll * shake * Math.sin(this.time * 1.1),
    };
  }
}

/**
 * Overlapping-safe hit-stop timer running in real time.
 */
export class HitStop {
  private remaining = 0;
  private slowScale = 0.06;

  trigger(durationSec: number, slowScale = 0.06): void {
    if (storage.getSettings().reduceMotion) return;
    if (durationSec > this.remaining) {
      this.remaining = durationSec;
      this.slowScale = slowScale;
    }
  }

  reset(): void {
    this.remaining = 0;
  }

  getScale(realDt: number): number {
    if (this.remaining <= 0) return 1;
    this.remaining -= realDt;
    if (this.remaining <= 0) {
      this.remaining = 0;
      return 1;
    }
    return this.slowScale;
  }
}

/**
 * Area-preserving squash & stretch spring that always settles to (1, 1).
 */
export class SquashPop {
  scaleX = 1;
  scaleY = 1;
  private vx = 0;
  private vy = 0;

  trigger(sx: number, sy: number): void {
    this.scaleX = sx;
    this.scaleY = sy;
    this.vx = 0;
    this.vy = 0;
  }

  update(dt: number): void {
    const stiffness = 190;
    const damping = 16;
    this.vx += ((1 - this.scaleX) * stiffness - this.vx * damping) * dt;
    this.vy += ((1 - this.scaleY) * stiffness - this.vy * damping) * dt;
    this.scaleX += this.vx * dt;
    this.scaleY += this.vy * dt;
    if (Math.abs(1 - this.scaleX) < 0.004 && Math.abs(this.vx) < 0.02) {
      this.scaleX = 1;
      this.vx = 0;
    }
    if (Math.abs(1 - this.scaleY) < 0.004 && Math.abs(this.vy) < 0.02) {
      this.scaleY = 1;
      this.vy = 0;
    }
  }
}
