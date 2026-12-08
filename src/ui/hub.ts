import { GAMES_CATALOG, renderCoverSvg } from '../catalog/games';
import { audio } from '../engine/audio';
import { haptics } from '../engine/haptics';
import { setBackButtonHandler } from '../engine/native';
import { drawText, textWidth } from '../engine/retro';
import { storage } from '../engine/storage';
import type { GameCategory, GameMeta } from '../engine/types';

// Titles are rendered with the shared 5x7 bitmap font so the hub matches the games' pixel type.
const pixCache = new Map<string, string>();
function pixelText(text: string, color: string, scale = 2, shadow = '#000000'): string {
  const key = `${text}|${color}|${scale}|${shadow}`;
  let url = pixCache.get(key);
  const w = textWidth(text, 1) + 2;
  const h = 9;
  if (!url) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    drawText(g, text, 0, 0, { color, shadow });
    url = c.toDataURL();
    pixCache.set(key, url);
  }
  return `<img class="pix-text" src="${url}" width="${w * scale}" height="${h * scale}" alt="${text.replace(/"/g, '&quot;')}" draggable="false" />`;
}

const LOGO_SVG = `<svg width="38" height="38" viewBox="0 0 19 19" shape-rendering="crispEdges" aria-hidden="true">
  <rect x="0" y="0" width="19" height="19" fill="#ffd83a"/><rect x="1" y="1" width="17" height="17" fill="#e83828"/>
  <rect x="8" y="3" width="3" height="3" fill="#ffffff"/><rect x="8" y="4" width="1" height="1" fill="#ffd8d8"/>
  <rect x="9" y="6" width="1" height="6" fill="#101014"/>
  <rect x="4" y="12" width="11" height="4" fill="#101014"/><rect x="5" y="13" width="2" height="1" fill="#3cbcfc"/><rect x="12" y="13" width="2" height="1" fill="#ffd83a"/>
</svg>`;

type FilterValue = 'All' | '3D Games' | 'Playable' | 'Favorites' | GameCategory;

const FILTERS: FilterValue[] = [
  'All',
  '3D Games',
  'Playable',
  'Favorites',
  'Runners',
  'Arcade',
  'Physics',
  'Action',
  'Puzzle',
];

export interface HubMountOptions {
  root: HTMLElement;
  onLaunchGame: (game: GameMeta) => void;
}

export interface HubHandle {
  refresh: () => void;
  destroy: () => void;
}

export function mountHub({ root, onLaunchGame }: HubMountOptions): HubHandle {
  let activeFilter: FilterValue = 'All';
  let searchOpen = false;
  let searchQuery = '';
  let modalGame: GameMeta | null = null;
  let settingsOpen = false;
  let historyOpen = false;

  const container = document.createElement('div');
  container.className = 'hub-shell';
  root.appendChild(container);

  const render = (): void => {
    const scores = storage.getAllHighScores();
    const favs = new Set(storage.getFavorites());
    const settings = storage.getSettings();
    const q = searchQuery.trim().toLowerCase();

    const filtered = GAMES_CATALOG.filter((g) => {
      if (activeFilter === '3D Games' && g.wave !== 4) return false;
      if (activeFilter === 'Playable' && !g.playable) return false;
      if (activeFilter === 'Favorites' && !favs.has(g.id)) return false;
      if (
        activeFilter !== 'All' &&
        activeFilter !== '3D Games' &&
        activeFilter !== 'Playable' &&
        activeFilter !== 'Favorites' &&
        g.category !== activeFilter
      ) {
        return false;
      }
      if (q && !g.title.toLowerCase().includes(q) && !g.subtitle.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    const playableCount = GAMES_CATALOG.filter((g) => g.playable).length;

    container.innerHTML = `
      <header class="hub-header">
        <div class="hub-topbar">
          <div class="hub-brand">
            <div class="hub-logo" aria-hidden="true">${LOGO_SVG}</div>
            <div class="hub-brand-text">
              <h1 aria-label="RetroVault">${pixelText('RETROVAULT', '#ffd83a', 3, '#e83828')}</h1>
              <div class="hub-wave-pill">
                <span class="hub-wave-dot"></span>
                <span>${playableCount} CARTRIDGES LOADED</span>
              </div>
            </div>
          </div>
          <div class="hub-actions">
            <button class="icon-btn" id="btn-open-history" aria-label="Personal Best History">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/>
                <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/>
                <path d="M4 22h16"/>
                <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/>
                <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/>
                <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>
              </svg>
            </button>
            <button class="icon-btn ${searchOpen ? 'active' : ''}" id="btn-toggle-search" aria-label="Search games">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                <circle cx="11" cy="11" r="7"/>
                <path d="m20 20-3.5-3.5"/>
              </svg>
            </button>
            <button class="icon-btn" id="btn-open-settings" aria-label="Settings">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="3"/>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>
              </svg>
            </button>
          </div>
        </div>
        <div class="hub-search-row ${searchOpen ? '' : 'hidden'}">
          <div class="search-input-wrap">
            <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <circle cx="11" cy="11" r="7"/>
              <path d="m20 20-3.5-3.5"/>
            </svg>
            <input id="hub-search-input" class="search-input" type="search" placeholder="SEARCH ${GAMES_CATALOG.length} GAMES..." value="${escapeAttr(searchQuery)}" />
            ${searchQuery ? '<button class="search-clear" id="btn-clear-search" aria-label="Clear">&times;</button>' : ''}
          </div>
        </div>
        <div class="hub-filters-wrap" role="tablist">
          ${FILTERS.map(
            (f) => `<button class="filter-chip ${activeFilter === f ? 'active' : ''}" data-filter="${f}">${f}</button>`,
          ).join('')}
        </div>
      </header>

      <main class="hub-content">
        <div class="hub-section-head">
          <h2>${activeFilter === 'All' ? 'All Cartridges' : activeFilter}</h2>
          <span class="hub-section-count tabular-nums">${filtered.length} ${filtered.length === 1 ? 'game' : 'games'}</span>
        </div>
        ${
          filtered.length === 0
            ? `<div class="empty-state">No games match this filter. Try another category or clear search.</div>`
            : `<div class="games-grid">
                ${filtered
                  .map((game) => {
                    const best = scores[game.id] ?? 0;
                    const faved = favs.has(game.id);
                    return `
                      <div class="game-card ${game.playable ? '' : 'upcoming'}" data-game-id="${game.id}" role="button" tabindex="0" style="--acc:${game.accent};--acc2:${game.accentSecondary}">
                        <div class="game-cover">
                          ${renderCoverSvg(game)}
                          <span class="game-wave-badge live">${escapeHtml(game.eraTag)}</span>
                          <button class="game-fav-btn ${faved ? 'faved' : ''}" data-fav-id="${game.id}" aria-label="Favorite ${escapeAttr(game.title)}">
                            ${faved ? '&#9829;' : '&#9825;'}
                          </button>
                        </div>
                        <div class="game-body">
                          <h3 class="game-title" aria-label="${escapeAttr(game.title)}">${pixelText(game.title.toUpperCase(), '#ffffff', 2)}</h3>
                          <p class="game-sub">${escapeHtml(game.subtitle)}</p>
                          <div class="game-footer">
                            <span class="game-cat">${game.category}</span>
                            ${
                              game.playable
                                ? best > 0
                                  ? `<span class="game-best tabular-nums">BEST ${best}</span>`
                                  : `<span class="game-play-pill">PLAY &#9656;</span>`
                                : `<span class="game-cat">${escapeHtml(game.eraTag)}</span>`
                            }
                          </div>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
        }
      </main>

      <div class="hub-modal-backdrop ${settingsOpen ? '' : 'hidden'}" id="settings-backdrop">
        <div class="hub-modal">
          <h3>Arcade Settings</h3>
          <p>RetroVault &mdash; ${GAMES_CATALOG.length} retro cartridges, fully offline.</p>
          <div class="setting-row">
            <div class="setting-row-label">
              <strong>Sound Effects</strong>
              <span>Procedural arcade audio</span>
            </div>
            <button class="toggle-switch ${settings.soundEnabled ? 'on' : ''}" id="toggle-sound" aria-label="Toggle Sound">
              <span class="toggle-knob"></span>
            </button>
          </div>
          <div class="setting-row">
            <div class="setting-row-label">
              <strong>Haptic Feedback</strong>
              <span>Vibration on impacts &amp; flaps</span>
            </div>
            <button class="toggle-switch ${settings.hapticsEnabled ? 'on' : ''}" id="toggle-haptics" aria-label="Toggle Haptics">
              <span class="toggle-knob"></span>
            </button>
          </div>
          <div class="setting-row">
            <div class="setting-row-label">
              <strong>Reduce Shake / Motion</strong>
              <span>Disable screen shake &amp; hit-stop</span>
            </div>
            <button class="toggle-switch ${settings.reduceMotion ? 'on' : ''}" id="toggle-motion" aria-label="Toggle Reduce Motion">
              <span class="toggle-knob"></span>
            </button>
          </div>
          <div class="setting-row">
            <div class="setting-row-label">
              <strong>Direction Controls</strong>
              <span>+ Controller vs Screen Swipe</span>
            </div>
            <button class="filter-chip active" id="toggle-ctrl-mode">${settings.controlMode === 'dpad' ? 'Controller +' : 'Swipe'}</button>
          </div>
          <button class="modal-primary-btn" id="btn-close-settings">Done</button>
        </div>
      </div>

      <div class="hub-modal-backdrop ${historyOpen ? '' : 'hidden'}" id="history-backdrop">
        <div class="hub-modal" style="max-height:82dvh;overflow-y:auto;">
          <h3>Personal Best History</h3>
          <p>Your recorded top runs across all ${GAMES_CATALOG.length} games.</p>
          ${GAMES_CATALOG.map((g) => {
            const runs = storage.getScoreHistory(g.id).slice(0, 3);
            if (runs.length === 0) return '';
            return `<div class="setting-row" style="flex-direction:column;align-items:stretch;gap:4px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:0.86rem;">${escapeHtml(g.title)}</strong>
                <span style="color:#facc15;font-weight:800;font-size:0.82rem;">BEST ${runs[0].score}</span>
              </div>
              <div style="font-size:0.72rem;color:#94a3b8;">
                ${runs.map((r, idx) => `#${idx + 1}: ${r.score} (${escapeHtml(r.date)})`).join(' &middot; ')}
              </div>
            </div>`;
          }).join('') || '<p style="text-align:center;color:#94a3b8;">No runs recorded yet. Pick a game and play!</p>'}
          <button class="modal-primary-btn" id="btn-close-history">Close</button>
        </div>
      </div>

      <div class="hub-modal-backdrop ${modalGame ? '' : 'hidden'}" id="preview-backdrop">
        ${
          modalGame
            ? `<div class="hub-modal">
                <h3>${escapeHtml(modalGame.title)}</h3>
                <p>${escapeHtml(modalGame.subtitle)}</p>
                <div class="setting-row">
                  <div class="setting-row-label">
                    <strong>Release Schedule</strong>
                    <span>Planned for Wave ${modalGame.wave}</span>
                  </div>
                  <span class="modal-wave-pill">Wave ${modalGame.wave}</span>
                </div>
                <div class="setting-row">
                  <div class="setting-row-label">
                    <strong>Controls</strong>
                    <span>${escapeHtml(modalGame.controlsHint)}</span>
                  </div>
                </div>
                <button class="modal-primary-btn" id="btn-close-preview">Got It</button>
              </div>`
            : ''
        }
      </div>
    `;

    bindEvents();
  };

  const bindEvents = (): void => {
    container.querySelector('#btn-toggle-search')?.addEventListener('click', () => {
      audio.unlock();
      audio.play('tap');
      searchOpen = !searchOpen;
      if (!searchOpen) searchQuery = '';
      render();
      if (searchOpen) {
        const input = container.querySelector('#hub-search-input') as HTMLInputElement | null;
        input?.focus();
      }
    });

    container.querySelector('#hub-search-input')?.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      searchQuery = target.value;
      const selStart = target.selectionStart ?? searchQuery.length;
      render();
      const nextInput = container.querySelector('#hub-search-input') as HTMLInputElement | null;
      if (nextInput) {
        nextInput.focus();
        nextInput.setSelectionRange(selStart, selStart);
      }
    });

    container.querySelector('#btn-clear-search')?.addEventListener('click', () => {
      searchQuery = '';
      render();
    });

    container.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.unlock();
        audio.play('tap');
        activeFilter = btn.dataset.filter as FilterValue;
        render();
      });
    });

    container.querySelectorAll<HTMLButtonElement>('[data-fav-id]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.unlock();
        audio.play('tap');
        haptics.light();
        const id = btn.dataset.favId;
        if (id) {
          storage.toggleFavorite(id);
          render();
        }
      });
    });

    container.querySelectorAll<HTMLElement>('[data-game-id]').forEach((card) => {
      const openCard = (): void => {
        audio.unlock();
        audio.play('tap');
        haptics.light();
        const game = GAMES_CATALOG.find((g) => g.id === card.dataset.gameId);
        if (!game) return;
        if (game.playable) {
          onLaunchGame(game);
        } else {
          modalGame = game;
          render();
        }
      };
      card.addEventListener('click', openCard);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openCard();
        }
      });
    });

    container.querySelector('#btn-open-settings')?.addEventListener('click', () => {
      audio.unlock();
      audio.play('tap');
      settingsOpen = true;
      render();
    });

    container.querySelector('#btn-close-settings')?.addEventListener('click', () => {
      audio.play('tap');
      settingsOpen = false;
      render();
    });

    container.querySelector('#settings-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        settingsOpen = false;
        render();
      }
    });

    container.querySelector('#toggle-sound')?.addEventListener('click', () => {
      const cur = storage.getSettings();
      storage.updateSettings({ soundEnabled: !cur.soundEnabled });
      if (!cur.soundEnabled) {
        audio.unlock();
        audio.play('tap');
      }
      render();
    });

    container.querySelector('#toggle-haptics')?.addEventListener('click', () => {
      const cur = storage.getSettings();
      storage.updateSettings({ hapticsEnabled: !cur.hapticsEnabled });
      if (!cur.hapticsEnabled) haptics.light();
      render();
    });

    container.querySelector('#toggle-motion')?.addEventListener('click', () => {
      const cur = storage.getSettings();
      storage.updateSettings({ reduceMotion: !cur.reduceMotion });
      audio.play('tap');
      render();
    });

    container.querySelector('#toggle-ctrl-mode')?.addEventListener('click', () => {
      const cur = storage.getSettings();
      storage.updateSettings({ controlMode: cur.controlMode === 'dpad' ? 'swipe' : 'dpad' });
      audio.play('tap');
      render();
    });

    container.querySelector('#btn-open-history')?.addEventListener('click', () => {
      audio.unlock();
      audio.play('tap');
      historyOpen = true;
      render();
    });

    container.querySelector('#btn-close-history')?.addEventListener('click', () => {
      audio.play('tap');
      historyOpen = false;
      render();
    });

    container.querySelector('#history-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        historyOpen = false;
        render();
      }
    });

    container.querySelector('#btn-close-preview')?.addEventListener('click', () => {
      audio.play('tap');
      modalGame = null;
      render();
    });

    container.querySelector('#preview-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        modalGame = null;
        render();
      }
    });

    setBackButtonHandler(() => {
      if (historyOpen) {
        historyOpen = false;
        render();
        return true;
      }
      if (settingsOpen) {
        settingsOpen = false;
        render();
        return true;
      }
      if (modalGame) {
        modalGame = null;
        render();
        return true;
      }
      return false;
    });
  };

  render();

  return {
    refresh: render,
    destroy: () => {
      setBackButtonHandler(null);
      container.remove();
    },
  };
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeAttr(text: string): string {
  return escapeHtml(text).replaceAll('"', '&quot;');
}
