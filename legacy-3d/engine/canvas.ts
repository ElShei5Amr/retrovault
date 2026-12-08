export type CanvasFitMode = 'contain' | 'cover' | 'fill';

export interface ResponsiveCanvas {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  logicalWidth: number;
  logicalHeight: number;
  clientToLogical: (clientX: number, clientY: number) => { x: number; y: number };
  resize: () => void;
  destroy: () => void;
}

export function createResponsiveCanvas(
  container: HTMLElement,
  logicalWidth: number,
  logicalHeight: number,
  mode: CanvasFitMode = 'contain',
): ResponsiveCanvas {
  const canvas = document.createElement('canvas');
  canvas.className = 'game-canvas';
  canvas.style.display = 'block';
  canvas.style.touchAction = 'none';
  container.appendChild(canvas);

  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Could not initialize 2D canvas context');
  }

  let cssWidth = logicalWidth;
  let cssHeight = logicalHeight;
  let scaleX = 1;
  let scaleY = 1;
  let offsetX = 0;
  let offsetY = 0;

  const resize = (): void => {
    const rect = container.getBoundingClientRect();
    const cw = Math.max(1, rect.width);
    const ch = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (mode === 'contain') {
      const ratio = Math.min(cw / logicalWidth, ch / logicalHeight);
      cssWidth = Math.floor(logicalWidth * ratio);
      cssHeight = Math.floor(logicalHeight * ratio);
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;
      canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
      canvas.height = Math.max(1, Math.floor(cssHeight * dpr));
      scaleX = cssWidth / logicalWidth;
      scaleY = cssHeight / logicalHeight;
      offsetX = 0;
      offsetY = 0;
      context.setTransform(scaleX * dpr, 0, 0, scaleY * dpr, 0, 0);
    } else if (mode === 'cover') {
      cssWidth = cw;
      cssHeight = ch;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.width = Math.max(1, Math.floor(cw * dpr));
      canvas.height = Math.max(1, Math.floor(ch * dpr));
      const ratio = Math.max(cw / logicalWidth, ch / logicalHeight);
      scaleX = ratio;
      scaleY = ratio;
      offsetX = (cw - logicalWidth * ratio) * 0.5;
      offsetY = (ch - logicalHeight * ratio) * 0.5;
      context.setTransform(ratio * dpr, 0, 0, ratio * dpr, offsetX * dpr, offsetY * dpr);
    } else {
      cssWidth = cw;
      cssHeight = ch;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.width = Math.max(1, Math.floor(cw * dpr));
      canvas.height = Math.max(1, Math.floor(ch * dpr));
      scaleX = cw / logicalWidth;
      scaleY = ch / logicalHeight;
      offsetX = 0;
      offsetY = 0;
      context.setTransform(scaleX * dpr, 0, 0, scaleY * dpr, 0, 0);
    }
  };

  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  const clientToLogical = (clientX: number, clientY: number): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    const localX = clientX - rect.left - offsetX;
    const localY = clientY - rect.top - offsetY;
    return {
      x: localX / (scaleX || 1),
      y: localY / (scaleY || 1),
    };
  };

  const destroy = (): void => {
    observer.disconnect();
    canvas.remove();
  };

  return {
    canvas,
    ctx: context,
    logicalWidth,
    logicalHeight,
    clientToLogical,
    resize,
    destroy,
  };
}

export interface LoopHandle {
  start: () => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  isPaused: () => boolean;
}

export function createGameLoop(
  step: (dt: number) => void,
  render: () => void,
): LoopHandle {
  let rafId = 0;
  let running = false;
  let paused = false;
  let lastTime = 0;

  const tick = (now: number): void => {
    if (!running) return;
    if (!lastTime) lastTime = now;
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;

    if (!paused && !document.hidden) {
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      step(dt);
    }
    render();
    rafId = requestAnimationFrame(tick);
  };

  return {
    start(): void {
      if (running) return;
      running = true;
      paused = false;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    },
    pause(): void {
      paused = true;
    },
    resume(): void {
      paused = false;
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
