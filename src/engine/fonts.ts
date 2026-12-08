// Offline-bundled typefaces. Every game owns a different face so no two games share an identity.
// Only latin subsets are imported to keep the APK small.
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/silkscreen/latin-400.css';
import '@fontsource/vt323/latin-400.css';
import '@fontsource/kaushan-script/latin-400.css';
import '@fontsource/chewy/latin-400.css';
import '@fontsource/audiowide/latin-400.css';
import '@fontsource/bebas-neue/latin-400.css';
import '@fontsource/bungee/latin-400.css';
import '@fontsource/bangers/latin-400.css';
import '@fontsource/rye/latin-400.css';
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/righteous/latin-400.css';
import '@fontsource/luckiest-guy/latin-400.css';
import '@fontsource/macondo/latin-400.css';
import '@fontsource/gochi-hand/latin-400.css';
import '@fontsource/sniglet/latin-400.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/permanent-marker/latin-400.css';
import '@fontsource/shojumaru/latin-400.css';
import '@fontsource/lilita-one/latin-400.css';

export const PIXEL_FONT = "'Press Start 2P', monospace";

/** CSS font-family stacks, one per game */
export const FONTS = {
  rocket: "'Silkscreen', monospace",
  cave: "'VT323', monospace",
  ink: "'Kaushan Script', cursive",
  pebble: "'Chewy', cursive",
  byte: "'Audiowide', sans-serif",
  freerun: "'Bebas Neue', sans-serif",
  noggin: "'Press Start 2P', monospace",
  crumple: "Tahoma, Verdana, 'Segoe UI', sans-serif",
  glacier: "'Bungee', sans-serif",
  swarm: "'Bangers', cursive",
  mole: "'Rye', serif",
  ruin: "'Cinzel', serif",
  marble: "'Fredoka', sans-serif",
  slime: "'Righteous', sans-serif",
  scamper: "'Luckiest Guy', cursive",
  bead: "'Macondo', serif",
  scribble: "'Gochi Hand', cursive",
  snip: "'Sniglet', sans-serif",
  gulp: "'Lilita One', sans-serif",
  swoosh: "'Permanent Marker', cursive",
  drip: "'Baloo 2', sans-serif",
  duel: "'Shojumaru', serif",
} as const;

/** Canvas text does not wait for webfonts: preload before first draw. */
export function loadFont(css: string): Promise<unknown> {
  try {
    return document.fonts.load(css);
  } catch {
    return Promise.resolve();
  }
}
