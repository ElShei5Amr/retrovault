import { audio } from '../engine/audio';
import { haptics } from '../engine/haptics';
import { resetOrientation, setBackButtonHandler, setGameOrientation } from '../engine/native';
import { shop } from '../engine/shop';
import { storage } from '../engine/storage';
import type { ControlMode, GameController, GameMeta, GameModule, GameOverResult } from '../engine/types';
import { openShop } from './shop';

export interface GameShellOptions {
  root: HTMLElement;
  game: GameMeta;
  module: GameModule;
  onExit: () => void;
}

const ICON_BACK = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>`;
const ICON_PAUSE = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16"/><rect x="14" y="4" width="5" height="16"/></svg>`;
const ICON_SHOP = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>`;

/**
 * The shell never draws on top of the game: navigation lives in a bar (portrait) or rail (landscape)
 * and the D-pad lives in its own dock, so the stage shrinks instead of being covered.
 */
export function launchGameShell({ root, game, module, onExit }: GameShellOptions): () => void {
  storage.recordPlayed(game.id);
  void setGameOrientation(game.orientation);

  let paused = false;
  let ended = false;
  let shopOpen = false;
  let controller: GameController | null = null;
  let hintTimer = 0;

  const supportsCtrlToggle = Boolean(game.supportsControlToggle);
  const th = game.theme;

  const shell = document.createElement('div');
  shell.className = 'game-shell';
  const vars: Record<string, string> = {
    '--t-font': th.font,
    '--t-bg': th.bg,
    '--t-panel': th.panel,
    '--t-text': th.text,
    '--t-muted': th.muted,
    '--t-acc': th.accent,
    '--t-acc-text': th.accentText,
    '--t-border': th.border,
    '--t-radius': `${th.radius}px`,
    '--t-shadow': th.shadow,
    '--t-pattern': th.pattern ?? th.bg,
    '--t-case': th.upper ? 'uppercase' : 'none',
  };
  for (const [k, v] of Object.entries(vars)) shell.style.setProperty(k, v);

  shell.innerHTML = `
    <div class="shell-bar">
      <button class="bar-btn" id="hud-back" aria-label="Back to Hub">${ICON_BACK}</button>
      <div class="bar-title">
        <span class="bar-name">${game.title}</span>
        <span class="bar-hint" id="bar-hint">${game.controlsHint}</span>
      </div>
      ${supportsCtrlToggle ? `<button class="bar-pill" id="hud-ctrl-toggle" aria-label="Toggle Control Mode"></button>` : ''}
      ${module.shop ? `<button class="bar-btn" id="hud-shop" aria-label="Shop">${ICON_SHOP}</button>` : ''}
      <button class="bar-btn" id="hud-pause" aria-label="Pause">${ICON_PAUSE}</button>
    </div>

    <div class="game-stage-wrap">
      <div class="game-canvas-host" id="game-canvas-host"></div>
      <div class="stage-hint" id="stage-hint">${game.controlsHint}</div>
    </div>

    <div class="shell-dock hidden" id="controller-dock">
      <div class="controller-dpad">
        <button class="dpad-cross-arm dpad-up" data-dir="up" aria-label="Up">&#9650;</button>
        <button class="dpad-cross-arm dpad-left" data-dir="left" aria-label="Left">&#9664;</button>
        <div class="dpad-center-hub"></div>
        <button class="dpad-cross-arm dpad-right" data-dir="right" aria-label="Right">&#9654;</button>
        <button class="dpad-cross-arm dpad-down" data-dir="down" aria-label="Down">&#9660;</button>
      </div>
    </div>

    <div class="shell-overlay hidden" id="pause-overlay">
      <div class="shell-card">
        <h2>Paused</h2>
        <p class="shell-card-sub">${game.controlsHint}</p>
        <div class="setting-row">
          <div class="setting-row-label"><strong>Sound</strong></div>
          <button class="toggle-switch" id="pause-toggle-sound" aria-label="Toggle Sound"><span class="toggle-knob"></span></button>
        </div>
        <div class="setting-row">
          <div class="setting-row-label"><strong>Haptics</strong></div>
          <button class="toggle-switch" id="pause-toggle-haptics" aria-label="Toggle Haptics"><span class="toggle-knob"></span></button>
        </div>
        <div class="setting-row">
          <div class="setting-row-label"><strong>Reduce motion</strong><span>No screen shake</span></div>
          <button class="toggle-switch" id="pause-toggle-motion" aria-label="Toggle Reduce Motion"><span class="toggle-knob"></span></button>
        </div>
        ${
          supportsCtrlToggle
            ? `<div class="setting-row">
                <div class="setting-row-label"><strong>Controls</strong><span>D-pad or swipe</span></div>
                <button class="bar-pill" id="pause-toggle-ctrl"></button>
              </div>`
            : ''
        }
        <div class="shell-btn-stack">
          <button class="shell-btn primary" id="btn-resume">Resume</button>
          ${module.shop ? '<button class="shell-btn" id="btn-shop-pause">Shop</button>' : ''}
          <button class="shell-btn" id="btn-restart-pause">Restart</button>
          <button class="shell-btn danger" id="btn-exit-pause">Exit</button>
        </div>
      </div>
    </div>

    <div class="shell-overlay hidden" id="gameover-overlay">
      <div class="shell-card">
        <h2 id="go-title">Game Over</h2>
        <p class="shell-card-sub" id="go-sub"></p>
        <div class="shell-score-display">
          <div class="shell-score-label" id="go-score-label">Final Score</div>
          <div class="shell-score-num tabular-nums" id="go-score">0</div>
          <div class="shell-new-best hidden" id="go-new-best">New personal best!</div>
          <div class="shell-coins hidden" id="go-coins"></div>
        </div>
        <div class="history-list" id="go-history-list"></div>
        <div class="shell-btn-stack">
          <button class="shell-btn emerald hidden" id="btn-next-level">Next Level</button>
          <button class="shell-btn primary" id="btn-play-again">Play Again</button>
          ${module.shop ? '<button class="shell-btn" id="btn-shop-go">Shop</button>' : ''}
          <button class="shell-btn" id="btn-exit-go">Exit</button>
        </div>
      </div>
    </div>
  `;

  root.appendChild(shell);

  const $ = <T extends HTMLElement>(sel: string): T => shell.querySelector(sel) as T;
  const barHint = $<HTMLElement>('#bar-hint');
  const stageHint = $<HTMLElement>('#stage-hint');
  const host = $<HTMLElement>('#game-canvas-host');
  const dock = $<HTMLElement>('#controller-dock');
  const ctrlToggleBtn = shell.querySelector('#hud-ctrl-toggle') as HTMLButtonElement | null;
  const pauseCtrlBtn = shell.querySelector('#pause-toggle-ctrl') as HTMLButtonElement | null;
  const pauseOverlay = $<HTMLElement>('#pause-overlay');
  const goOverlay = $<HTMLElement>('#gameover-overlay');
  const goTitle = $<HTMLElement>('#go-title');
  const goSub = $<HTMLElement>('#go-sub');
  const goScore = $<HTMLElement>('#go-score');
  const goScoreLabel = $<HTMLElement>('#go-score-label');
  const goNewBest = $<HTMLElement>('#go-new-best');
  const goCoins = $<HTMLElement>('#go-coins');
  const goHistory = $<HTMLElement>('#go-history-list');
  const nextLevelBtn = $<HTMLButtonElement>('#btn-next-level');
  const soundToggle = $<HTMLButtonElement>('#pause-toggle-sound');
  const hapticsToggle = $<HTMLButtonElement>('#pause-toggle-haptics');
  const motionToggle = $<HTMLButtonElement>('#pause-toggle-motion');

  let pendingNextLevel: (() => void) | undefined;

  const syncControlMode = (): void => {
    const mode: ControlMode = storage.getSettings().controlMode;
    dock.classList.toggle('hidden', !(supportsCtrlToggle && mode === 'dpad'));
    if (ctrlToggleBtn) ctrlToggleBtn.textContent = mode === 'dpad' ? 'D-pad' : 'Swipe';
    if (pauseCtrlBtn) pauseCtrlBtn.textContent = mode === 'dpad' ? 'D-pad' : 'Swipe';
    controller?.onControlModeChange?.(mode);
  };

  const syncToggles = (): void => {
    const s = storage.getSettings();
    soundToggle.classList.toggle('on', s.soundEnabled);
    hapticsToggle.classList.toggle('on', s.hapticsEnabled);
    motionToggle.classList.toggle('on', s.reduceMotion);
    syncControlMode();
  };

  const toggleControlMode = (): void => {
    const cur = storage.getSettings().controlMode;
    storage.updateSettings({ controlMode: cur === 'dpad' ? 'swipe' : 'dpad' });
    audio.play('tap');
    haptics.light();
    syncControlMode();
  };

  const showPause = (): void => {
    if (ended || paused || shopOpen) return;
    paused = true;
    audio.stopAll();
    controller?.pause();
    syncToggles();
    pauseOverlay.classList.remove('hidden');
  };

  const hidePause = (): void => {
    if (!paused) return;
    paused = false;
    pauseOverlay.classList.add('hidden');
    controller?.resume();
  };

  const showShop = (): void => {
    if (!module.shop || shopOpen) return;
    shopOpen = true;
    const wasRunning = !paused && !ended;
    if (wasRunning) controller?.pause();
    audio.play('tap');
    openShop(shell, game, module.shop, () => {
      shopOpen = false;
      controller?.applyCosmetics?.();
      if (wasRunning) controller?.resume();
      if (ended) goCoins.innerHTML = goCoins.innerHTML.replace(/wallet \d+/, `wallet ${shop.wallet(game.id)}`);
    });
  };

  const handleGameOver = (result: GameOverResult): void => {
    if (ended) return;
    ended = true;
    paused = false;
    pauseOverlay.classList.add('hidden');

    const finalScore = Math.max(0, Math.floor(result.score));
    const isNewBest = storage.recordScoreRun(game.id, finalScore, result.label);
    const bestScore = storage.getHighScore(game.id);
    const history = storage.getScoreHistory(game.id).slice(0, 5);
    const coins = Math.max(0, Math.floor(result.coins ?? 0));
    if (coins > 0) shop.earn(game.id, coins);

    goTitle.textContent = result.won ? 'Stage Clear!' : 'Game Over';
    goSub.textContent = result.medal ? `Medal: ${result.medal} · Best ${bestScore}` : `Best ${bestScore}`;
    goScoreLabel.textContent = result.label ?? 'Final Score';
    goScore.textContent = String(finalScore);
    goNewBest.classList.toggle('hidden', !isNewBest || finalScore === 0);
    goCoins.classList.toggle('hidden', !module.shop);
    goCoins.innerHTML = `+${coins} ${module.shop?.currency ?? ''} &middot; wallet ${shop.wallet(game.id)}`;

    if (history.length > 0) {
      goHistory.classList.remove('hidden');
      goHistory.innerHTML = `
        <div class="history-list-title">Best runs</div>
        ${history
          .map((entry, i) => `<div class="history-row"><span class="history-rank">#${i + 1} &middot; ${entry.score}</span><span class="history-meta">${entry.date}</span></div>`)
          .join('')}`;
    } else goHistory.classList.add('hidden');

    pendingNextLevel = result.nextLevel;
    nextLevelBtn.classList.toggle('hidden', !pendingNextLevel);
    goOverlay.classList.remove('hidden');
  };

  const restartGame = (): void => {
    audio.stopAll();
    audio.play('tap');
    ended = false;
    paused = false;
    pauseOverlay.classList.add('hidden');
    goOverlay.classList.add('hidden');
    controller?.restart();
    syncControlMode();
  };

  const cleanup = (): void => {
    window.clearTimeout(hintTimer);
    audio.stopAll();
    setBackButtonHandler(null);
    controller?.destroy();
    controller = null;
    shell.remove();
    void resetOrientation();
  };

  const exitToHub = (): void => {
    audio.play('tap');
    cleanup();
    onExit();
  };

  const on = (sel: string, fn: () => void): void => shell.querySelector(sel)?.addEventListener('click', fn);
  on('#hud-pause', () => {
    audio.play('tap');
    if (paused) hidePause();
    else showPause();
  });
  on('#hud-shop', showShop);
  on('#btn-shop-pause', showShop);
  on('#btn-shop-go', showShop);
  ctrlToggleBtn?.addEventListener('click', toggleControlMode);
  pauseCtrlBtn?.addEventListener('click', toggleControlMode);
  on('#hud-back', exitToHub);
  on('#btn-resume', () => {
    audio.play('tap');
    hidePause();
  });
  on('#btn-restart-pause', restartGame);
  on('#btn-exit-pause', exitToHub);
  on('#btn-play-again', restartGame);
  on('#btn-exit-go', exitToHub);

  nextLevelBtn.addEventListener('click', () => {
    audio.play('tap');
    if (pendingNextLevel) {
      ended = false;
      paused = false;
      goOverlay.classList.add('hidden');
      const fn = pendingNextLevel;
      pendingNextLevel = undefined;
      fn();
      syncControlMode();
    }
  });

  soundToggle.addEventListener('click', () => {
    const cur = storage.getSettings();
    storage.updateSettings({ soundEnabled: !cur.soundEnabled });
    if (cur.soundEnabled) audio.stopAll();
    else audio.play('tap');
    syncToggles();
  });
  hapticsToggle.addEventListener('click', () => {
    const cur = storage.getSettings();
    storage.updateSettings({ hapticsEnabled: !cur.hapticsEnabled });
    if (!cur.hapticsEnabled) haptics.light();
    syncToggles();
  });
  motionToggle.addEventListener('click', () => {
    const cur = storage.getSettings();
    storage.updateSettings({ reduceMotion: !cur.reduceMotion });
    audio.play('tap');
    syncToggles();
  });

  shell.querySelectorAll<HTMLButtonElement>('.dpad-cross-arm').forEach((btn) => {
    const dir = btn.dataset.dir as 'up' | 'down' | 'left' | 'right';
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      audio.unlock();
      haptics.light();
      controller?.sendDirection?.(dir);
    });
  });

  setBackButtonHandler(() => {
    if (shopOpen) return true;
    if (ended || paused) {
      exitToHub();
      return true;
    }
    showPause();
    return true;
  });

  hintTimer = window.setTimeout(() => {
    barHint.classList.add('faded');
    stageHint.classList.add('faded');
  }, 4200);

  controller = module.mount(host, {
    onScore: () => {},
    onHudUpdate: () => {},
    onGameOver: handleGameOver,
  });

  syncToggles();
  controller.start();

  return cleanup;
}
