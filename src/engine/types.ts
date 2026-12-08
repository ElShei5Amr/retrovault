export type GameCategory = 'Runners' | 'Arcade' | 'Physics' | 'Action' | 'Puzzle';

export type GameOrientation = 'portrait' | 'landscape' | 'any';

export type ControlMode = 'swipe' | 'dpad';

export interface GameMeta {
  id: string;
  title: string;
  subtitle: string;
  category: GameCategory;
  wave: 1 | 2 | 3 | 4;
  accent: string;
  accentSecondary: string;
  orientation: GameOrientation;
  controlsHint: string;
  playable: boolean;
  eraTag: string;
  supportsControlToggle?: boolean;
  /** Per-game UI skin for the shell bar, pause / game-over cards and the shop */
  theme: GameTheme;
}

export interface GameTheme {
  font: string;
  /** shell bar / overlay backdrop colour */
  bg: string;
  panel: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
  border: string;
  radius: number;
  /** CSS box-shadow for panels and buttons */
  shadow: string;
  /** optional CSS background for the shop page */
  pattern?: string;
  upper?: boolean;
}

export interface HudUpdate {
  label?: string;
  value?: string;
  lives?: number;
  maxLives?: number;
  level?: string;
}

export interface GameOverResult {
  score: number;
  label?: string;
  medal?: string;
  won?: boolean;
  nextLevel?: () => void;
  /** game currency earned this run; the shell banks it into the game's wallet */
  coins?: number;
}

export interface GameCallbacks {
  onScore: (score: number) => void;
  onHudUpdate: (info: HudUpdate) => void;
  onGameOver: (result: GameOverResult) => void;
}

export interface GameController {
  start: () => void;
  pause: () => void;
  resume: () => void;
  restart: () => void;
  destroy: () => void;
  sendDirection?: (dir: 'up' | 'down' | 'left' | 'right') => void;
  onControlModeChange?: (mode: ControlMode) => void;
  /** called when the shop closes so equipped cosmetics apply immediately */
  applyCosmetics?: () => void;
}

export interface GameModule {
  mount: (container: HTMLElement, callbacks: GameCallbacks) => GameController;
  shop?: ShopSpec;
}

export interface ShopItem {
  id: string;
  cat: string;
  name: string;
  price: number;
  desc?: string;
  /** colour swatches used for the preview when no draw() is given */
  colors?: string[];
  draw?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  /** challenge unlock instead of (or as well as) a price */
  challenge?: { text: string; stat: string; target: number };
}

export interface ShopSpec {
  currency: string;
  categories: { id: string; label: string }[];
  items: ShopItem[];
  /** item ids owned from the start, one per category at least */
  defaults: string[];
  roulette?: { price: number };
}

export interface ScoreEntry {
  score: number;
  date: string;
  label?: string;
}

export interface AppSettings {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  reduceMotion: boolean;
  controlMode: ControlMode;
}

export interface StoredState {
  highScores: Record<string, number>;
  scoreHistory: Record<string, ScoreEntry[]>;
  favorites: string[];
  recentIds: string[];
  unlocks: Record<string, string[]>;
  equipped: Record<string, string>;
  coinsBank: number;
  wallets: Record<string, number>;
  stats: Record<string, number>;
  settings: AppSettings;
}
