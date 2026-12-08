import type { AppSettings, ScoreEntry, StoredState } from './types';

const STORAGE_KEY = 'retrovault_state_v2';
const LEGACY_KEY = 'retrovault_state_v1';

const DEFAULT_STATE: StoredState = {
  highScores: {},
  scoreHistory: {},
  favorites: [],
  recentIds: [],
  unlocks: {},
  equipped: {},
  coinsBank: 0,
  wallets: {},
  stats: {},
  settings: {
    soundEnabled: true,
    hapticsEnabled: true,
    reduceMotion: false,
    controlMode: 'dpad',
  },
};

let cachedState: StoredState | null = null;

function loadState(): StoredState {
  if (cachedState) return cachedState;
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY);
    if (!raw) {
      cachedState = structuredClone(DEFAULT_STATE);
      return cachedState;
    }
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    const highScores = { ...(parsed.highScores ?? {}) };
    const scoreHistory: Record<string, ScoreEntry[]> = { ...(parsed.scoreHistory ?? {}) };
    // Migrate legacy single highScores into initial history if missing
    for (const [gid, best] of Object.entries(highScores)) {
      if (best > 0 && (!scoreHistory[gid] || scoreHistory[gid].length === 0)) {
        scoreHistory[gid] = [{ score: best, date: 'Best', label: 'Personal Best' }];
      }
    }
    cachedState = {
      highScores,
      scoreHistory,
      favorites: Array.isArray(parsed.favorites) ? [...parsed.favorites] : [],
      recentIds: Array.isArray(parsed.recentIds) ? [...parsed.recentIds] : [],
      unlocks: { ...(parsed.unlocks ?? {}) },
      equipped: { ...(parsed.equipped ?? {}) },
      coinsBank: typeof parsed.coinsBank === 'number' ? parsed.coinsBank : 0,
      wallets: { ...(parsed.wallets ?? {}) },
      stats: { ...(parsed.stats ?? {}) },
      settings: {
        soundEnabled: parsed.settings?.soundEnabled ?? true,
        hapticsEnabled: parsed.settings?.hapticsEnabled ?? true,
        reduceMotion: parsed.settings?.reduceMotion ?? false,
        controlMode: parsed.settings?.controlMode ?? 'dpad',
      },
    };
    return cachedState;
  } catch {
    cachedState = structuredClone(DEFAULT_STATE);
    return cachedState;
  }
}

function saveState(): void {
  if (!cachedState) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedState));
  } catch {
    // Ignore storage quota issues in WebView
  }
}

export const storage = {
  getHighScore(gameId: string): number {
    return loadState().highScores[gameId] ?? 0;
  },

  recordScoreRun(gameId: string, score: number, label?: string): boolean {
    const state = loadState();
    const cleanScore = Math.max(0, Math.floor(score));
    const prev = state.highScores[gameId] ?? 0;
    const isNewBest = cleanScore > prev;
    if (isNewBest) {
      state.highScores[gameId] = cleanScore;
    }
    if (cleanScore > 0) {
      const list = state.scoreHistory[gameId] ?? [];
      const now = new Date();
      const dateStr = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      list.push({ score: cleanScore, date: dateStr, label });
      list.sort((a, b) => b.score - a.score);
      state.scoreHistory[gameId] = list.slice(0, 8);
    }
    saveState();
    return isNewBest;
  },

  setHighScore(gameId: string, score: number): boolean {
    return this.recordScoreRun(gameId, score);
  },

  getScoreHistory(gameId: string): ScoreEntry[] {
    return [...(loadState().scoreHistory[gameId] ?? [])];
  },

  getAllHighScores(): Record<string, number> {
    return { ...loadState().highScores };
  },

  isFavorite(gameId: string): boolean {
    return loadState().favorites.includes(gameId);
  },

  toggleFavorite(gameId: string): boolean {
    const state = loadState();
    const idx = state.favorites.indexOf(gameId);
    if (idx >= 0) {
      state.favorites.splice(idx, 1);
      saveState();
      return false;
    }
    state.favorites.push(gameId);
    saveState();
    return true;
  },

  getFavorites(): string[] {
    return [...loadState().favorites];
  },

  recordPlayed(gameId: string): void {
    const state = loadState();
    state.recentIds = [gameId, ...state.recentIds.filter((id) => id !== gameId)].slice(0, 6);
    saveState();
  },

  getUnlocks(namespace: string): string[] {
    return [...(loadState().unlocks[namespace] ?? [])];
  },

  addUnlock(namespace: string, itemId: string): void {
    const state = loadState();
    const list = state.unlocks[namespace] ?? [];
    if (!list.includes(itemId)) {
      list.push(itemId);
      state.unlocks[namespace] = list;
      saveState();
    }
  },

  getEquipped(namespace: string, fallback: string): string {
    return loadState().equipped[namespace] ?? fallback;
  },

  setEquipped(namespace: string, itemId: string): void {
    const state = loadState();
    state.equipped[namespace] = itemId;
    saveState();
  },

  getCoinsBank(): number {
    return loadState().coinsBank;
  },

  addCoinsBank(delta: number): number {
    const state = loadState();
    state.coinsBank = Math.max(0, state.coinsBank + Math.floor(delta));
    saveState();
    return state.coinsBank;
  },

  /** Per-game currency wallet */
  getWallet(gameId: string): number {
    return loadState().wallets[gameId] ?? 0;
  },

  addWallet(gameId: string, delta: number): number {
    const state = loadState();
    state.wallets[gameId] = Math.max(0, (state.wallets[gameId] ?? 0) + Math.floor(delta));
    saveState();
    return state.wallets[gameId];
  },

  /** Lifetime stats for challenges, keyed `<gameId>:<stat>` */
  getStat(key: string): number {
    return loadState().stats[key] ?? 0;
  },

  addStat(key: string, delta: number): number {
    const state = loadState();
    state.stats[key] = (state.stats[key] ?? 0) + delta;
    saveState();
    return state.stats[key];
  },

  maxStat(key: string, value: number): number {
    const state = loadState();
    state.stats[key] = Math.max(state.stats[key] ?? 0, value);
    saveState();
    return state.stats[key];
  },

  getSettings(): AppSettings {
    return { ...loadState().settings };
  },

  updateSettings(patch: Partial<AppSettings>): AppSettings {
    const state = loadState();
    state.settings = { ...state.settings, ...patch };
    saveState();
    return { ...state.settings };
  },
};
