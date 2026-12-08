export interface FixedStepLoopHandle {
  start: () => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  isPaused: () => boolean;
}

/**
 * Fixed-rate simulation loop decoupled from variable rAF rendering.
 */
export function createFixedStepLoop(
  fixedDt: number,
  stepFixed: (dt: number) => void,
  render: (realDt: number) => void,
  maxSteps = 5,
): FixedStepLoopHandle {
  let rafId = 0;
  let running = false;
  let paused = false;
  let lastTime = 0;
  let accumulator = 0;

  const tick = (now: number): void => {
    if (!running) return;
    if (!lastTime) lastTime = now;
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (!paused && !document.hidden) {
      accumulator += rawDt;
      let steps = 0;
      while (accumulator >= fixedDt && steps < maxSteps) {
        stepFixed(fixedDt);
        accumulator -= fixedDt;
        steps += 1;
      }
      if (steps >= maxSteps) {
        accumulator = 0;
      }
    }

    render(paused || document.hidden ? 0 : rawDt);
    rafId = requestAnimationFrame(tick);
  };

  return {
    start(): void {
      if (running) return;
      running = true;
      paused = false;
      accumulator = 0;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    },
    pause(): void {
      paused = true;
    },
    resume(): void {
      paused = false;
      accumulator = 0;
      lastTime = performance.now();
    },
    stop(): void {
      running = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    isPaused(): boolean {
      return paused;
    },
  };
}

/**
 * Tick-stamped coyote time & jump buffer (prevents double-jumping on coyote window).
 */
export class JumpFeelTracker {
  private tick = 0;
  private lastGroundTick = -1e9;
  private lastPressTick = -1e9;
  private readonly coyoteTicks: number;
  private readonly bufferTicks: number;

  constructor(coyoteTicks = 6, bufferTicks = 8) {
    this.coyoteTicks = coyoteTicks;
    this.bufferTicks = bufferTicks;
  }

  reset(): void {
    this.tick = 0;
    this.lastGroundTick = -1e9;
    this.lastPressTick = -1e9;
  }

  advance(grounded: boolean, vyDown: number): void {
    this.tick += 1;
    if (grounded && vyDown >= 0) {
      this.lastGroundTick = this.tick;
    }
  }

  pressJump(): void {
    this.lastPressTick = this.tick;
  }

  canConsumeJump(): boolean {
    return (
      this.tick - this.lastPressTick <= this.bufferTicks &&
      this.tick - this.lastGroundTick <= this.coyoteTicks
    );
  }

  consumeJump(): boolean {
    if (!this.canConsumeJump()) return false;
    this.lastPressTick = -1e9;
    this.lastGroundTick = -1e9;
    return true;
  }
}

/**
 * Timestamped action buffer for discrete actions (attacks, dodges, turns).
 */
export class ActionBuffer {
  private readonly pressedAt = new Map<string, number>();

  press(action: string, nowSec: number): void {
    this.pressedAt.set(action, nowSec);
  }

  consume(action: string, nowSec: number, windowSec = 0.16): boolean {
    const t = this.pressedAt.get(action);
    if (t === undefined || nowSec - t > windowSec) return false;
    this.pressedAt.delete(action);
    return true;
  }

  clear(): void {
    this.pressedAt.clear();
  }
}

/**
 * Radial stick deadzone + smooth response curve.
 */
export function applyRadialDeadzone(
  x: number,
  y: number,
  dead = 0.18,
  curve = 1.15,
): { x: number; y: number } {
  const mag = Math.hypot(x, y);
  if (mag <= dead || dead >= 1) return { x: 0, y: 0 };
  const scaled = Math.min(1, (mag - dead) / (1 - dead));
  const out = Math.pow(scaled, curve);
  return {
    x: (x / mag) * out,
    y: (y / mag) * out,
  };
}
