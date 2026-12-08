import { FONTS } from '../engine/fonts';
import type { GameMeta, GameTheme } from '../engine/types';

// One UI skin per game (shell bar, pause / results cards, shop). No two share a look.
const T: Record<string, GameTheme> = {
  'jetpack-joyride': { font: FONTS.rocket, bg: '#141a33', panel: '#24305c', text: '#fcfcfc', muted: '#9ab0e8', accent: '#f8b800', accentText: '#1a1000', border: '#000000', radius: 2, shadow: '0 4px 0 #000', upper: true, pattern: 'repeating-linear-gradient(90deg,#1c2448 0 32px,#202a52 32px 33px)' },
  'flappy-bird': { font: FONTS.cave, bg: '#0f380f', panel: '#306230', text: '#9bbc0f', muted: '#8bac0f', accent: '#9bbc0f', accentText: '#0f380f', border: '#0f380f', radius: 0, shadow: 'none', upper: true },
  'fruit-ninja': { font: FONTS.ink, bg: '#efe2c4', panel: '#f8eed8', text: '#22202a', muted: '#6a5e50', accent: '#c8302a', accentText: '#fff6e6', border: '#22202a', radius: 4, shadow: '3px 3px 0 #22202a', pattern: 'radial-gradient(circle at 80% 20%, #e0b8a0 0 60px, transparent 61px), #efe2c4' },
  'angry-birds': { font: FONTS.pebble, bg: '#9ad0e0', panel: '#fbf3e0', text: '#3a2a1e', muted: '#7a6450', accent: '#e0703a', accentText: '#ffffff', border: '#3a2a1e', radius: 14, shadow: '4px 5px 0 rgba(58,42,30,0.55)' },
  pacman: { font: FONTS.byte, bg: '#05030f', panel: '#120c2a', text: '#f4f0ff', muted: '#8a7ec0', accent: '#ffd23a', accentText: '#05030f', border: '#3a2cff', radius: 10, shadow: '0 0 0 2px #3a2cff', upper: true },
  vector: { font: FONTS.freerun, bg: '#1b1220', panel: '#2a1c2e', text: '#ffe8d0', muted: '#c89a80', accent: '#ff6a2a', accentText: '#1b1220', border: '#ff6a2a', radius: 0, shadow: '6px 6px 0 #0a060c', upper: true },
  'head-soccer': { font: FONTS.noggin, bg: '#0058f8', panel: '#000000', text: '#fcfcfc', muted: '#bcbcbc', accent: '#00a800', accentText: '#fcfcfc', border: '#fcfcfc', radius: 0, shadow: '4px 4px 0 #000000', upper: true },
  'paper-toss': { font: FONTS.crumple, bg: '#008080', panel: '#c0c0c0', text: '#000000', muted: '#404040', accent: '#000080', accentText: '#ffffff', border: '#000000', radius: 0, shadow: 'inset -2px -2px 0 #404040, inset 2px 2px 0 #ffffff' },
  'icy-tower': { font: FONTS.glacier, bg: '#0c2a44', panel: '#123a5c', text: '#eafaff', muted: '#8ac8e8', accent: '#58d8f8', accentText: '#062030', border: '#eafaff', radius: 18, shadow: '0 5px 0 #061a2a', upper: true },
  'chicken-invaders': { font: FONTS.swarm, bg: '#ffd400', panel: '#ffffff', text: '#111111', muted: '#555555', accent: '#ff2a6a', accentText: '#ffffff', border: '#111111', radius: 6, shadow: '5px 5px 0 #111111', upper: true, pattern: 'radial-gradient(#e8b800 1.5px, transparent 2px) 0 0/9px 9px, #ffd400' },
  'digging-jim': { font: FONTS.mole, bg: '#2a1a10', panel: '#4a3020', text: '#f2dcb4', muted: '#b89870', accent: '#e8a040', accentText: '#2a1a10', border: '#120a04', radius: 4, shadow: '0 4px 0 #120a04' },
  'temple-run': { font: FONTS.ruin, bg: '#12261a', panel: '#2a3a26', text: '#f0e4c0', muted: '#a8b088', accent: '#d8a038', accentText: '#1a1008', border: '#d8a038', radius: 2, shadow: '0 4px 0 #0a140c', upper: true },
  'hamster-ball': { font: FONTS.marble, bg: '#2b2050', panel: '#3e2f6e', text: '#fff3e0', muted: '#c8b8f0', accent: '#ffb35c', accentText: '#2b1a08', border: '#ffb35c', radius: 20, shadow: '0 6px 0 #1a1234' },
  'snail-mail': { font: FONTS.slime, bg: '#0d0626', panel: '#1e1046', text: '#f6eaff', muted: '#a898d0', accent: '#6cff4a', accentText: '#0d0626', border: '#c04cff', radius: 16, shadow: '0 0 0 3px #c04cff', upper: true },
  varmintz: { font: FONTS.scamper, bg: '#6cc04a', panel: '#fff8e0', text: '#3a2410', muted: '#8a6a40', accent: '#ff7a2a', accentText: '#ffffff', border: '#3a2410', radius: 22, shadow: '0 6px 0 #3a2410' },
  zuma: { font: FONTS.bead, bg: '#1c2a14', panel: '#3a3020', text: '#f6e8c0', muted: '#c0a878', accent: '#e8b838', accentText: '#2a1a00', border: '#a07830', radius: 12, shadow: '0 0 0 2px #a07830, 0 6px 0 #0e1408' },
  'raft-wars': { font: FONTS.scribble, bg: '#f6f1e1', panel: '#fffdf4', text: '#2b2b33', muted: '#7a7a88', accent: '#2f6fd0', accentText: '#ffffff', border: '#2b2b33', radius: 8, shadow: '3px 3px 0 #2b2b33', pattern: 'repeating-linear-gradient(0deg,#f6f1e1 0 23px,#b8cde6 23px 24px)' },
  // === WAVE 4: ORIGINAL 3D GAMES ===
  'cut-the-rope-3d': { font: FONTS.snip, bg: '#0b1a36', panel: '#eaf6e0', text: '#12261e', muted: '#3f6a4a', accent: '#d8304a', accentText: '#ffffff', border: '#1c3a30', radius: 16, shadow: '0 5px 0 #1c3a30', pattern: 'radial-gradient(circle at 20% 15%, #fff07a 0 2px, transparent 3px) 0 0/60px 70px, linear-gradient(#0b1a36,#1e4a3a)' },

  'feeding-frenzy-3d': {
    font: FONTS.gulp,
    bg: '#084c66',
    panel: '#0e6985',
    text: '#fff8e1',
    muted: '#9ce0f2',
    accent: '#ff8a2a',
    accentText: '#1e1004',
    border: '#4fd2ec',
    radius: 16,
    shadow: '0 5px 0 #042838',
    pattern: 'radial-gradient(circle at 25% 15%, rgba(110,235,255,0.22), transparent 55%), #084c66',
  },
  'fancy-pants-3d': { font: FONTS.swoosh, bg: '#2a1850', panel: '#3a2060', text: '#ffe8d0', muted: '#ffb88a', accent: '#ff4a7a', accentText: '#ffffff', border: '#ffc83a', radius: 6, shadow: '4px 4px 0 #0e0818', pattern: 'linear-gradient(180deg,#2a1850 0%,#c8406a 70%,#ff9a4a 100%)' },

  'wheres-my-water-3d': { font: FONTS.drip, bg: '#14202a', panel: '#182430', text: '#dffbff', muted: '#8ab8c8', accent: '#38e0e8', accentText: '#06202a', border: '#38e0e8', radius: 14, shadow: '0 4px 0 #05090d', pattern: 'radial-gradient(ellipse at 50% 110%, #2a5a5a 0, transparent 60%), #14202a' },

  'shadow-fight-2-3d': { font: FONTS.duel, bg: '#140806', panel: '#3a0e0a', text: '#ffe8c0', muted: '#d8a070', accent: '#d8a040', accentText: '#200804', border: '#d8a040', radius: 2, shadow: '0 0 0 2px #9a1420, 0 6px 0 #000', pattern: 'radial-gradient(ellipse at 50% 45%, #f6b860 0, #7a3a18 45%, #140806 75%)' },

};

// Internal ids are kept from v1 so saved scores, unlocks and equipped items survive the restyle.
export const GAMES_CATALOG: GameMeta[] = [
  // === WAVE 1 ===
  {
    id: 'jetpack-joyride',
    title: 'Rocket Lab',
    subtitle: 'Strap on a test rocket and dodge zappers, missiles & laser grids.',
    category: 'Runners',
    wave: 1,
    accent: '#f8b800',
    accentSecondary: '#e83828',
    orientation: 'landscape',
    controlsHint: 'Hold to fly · tap gear on the ready screen to shop',
    playable: true,
    eraTag: '16-BIT ARCADE',
    theme: T['jetpack-joyride'],
  },
  {
    id: 'flappy-bird',
    title: 'Cave Flutter',
    subtitle: 'Steer a tiny bat between dripping stalactites.',
    category: 'Arcade',
    wave: 1,
    accent: '#9bbc0f',
    accentSecondary: '#306230',
    orientation: 'portrait',
    controlsHint: 'Tap to flap',
    playable: true,
    eraTag: '4-SHADE HANDHELD',
    theme: T['flappy-bird'],
  },
  {
    id: 'fruit-ninja',
    title: 'Inkblade',
    subtitle: 'Slice fruit across a woodblock print. Never cut the firecrackers.',
    category: 'Action',
    wave: 1,
    accent: '#d8382c',
    accentSecondary: '#24346c',
    orientation: 'any',
    controlsHint: 'Swipe to slice · avoid firecrackers',
    playable: true,
    eraTag: 'WOODBLOCK PRINT',
    theme: T['fruit-ninja'],
  },
  {
    id: 'angry-birds',
    title: 'Pebble Siege',
    subtitle: 'Sling stones at cardboard goblin forts across 5 stages.',
    category: 'Physics',
    wave: 1,
    accent: '#e0703a',
    accentSecondary: '#5a9a3a',
    orientation: 'landscape',
    controlsHint: 'Drag the stone back & release · tap mid-air for power',
    playable: true,
    eraTag: 'CUT-PAPER',
    theme: T['angry-birds'],
  },
  {
    id: 'pacman',
    title: 'Byte Maze',
    subtitle: 'Eat every byte in the maze and outrun four glitch bugs.',
    category: 'Arcade',
    wave: 1,
    accent: '#ffb000',
    accentSecondary: '#6a3a00',
    orientation: 'portrait',
    controlsHint: 'Swipe, D-pad or arrow keys',
    playable: true,
    eraTag: 'NEON ARCADE',
    theme: T['pacman'],
    supportsControlToggle: true,
  },

  // === WAVE 2 ===
  {
    id: 'vector',
    title: 'Freerun',
    subtitle: 'Vault and slide across dusk rooftops with the hunter on your heels.',
    category: 'Runners',
    wave: 2,
    accent: '#f87838',
    accentSecondary: '#382048',
    orientation: 'landscape',
    controlsHint: 'Tap right side to jump · left side to slide',
    playable: true,
    eraTag: 'DUSK SILHOUETTE',
    theme: T['vector'],
  },
  {
    id: 'head-soccer',
    title: 'Noggin Cup',
    subtitle: 'Big-head 1v1 football with 20 unlockable strikers and power shots.',
    category: 'Action',
    wave: 2,
    accent: '#00a800',
    accentSecondary: '#3cbcfc',
    orientation: 'landscape',
    controlsHint: 'On-screen buttons: move, jump, kick, power',
    playable: true,
    eraTag: 'NES 8-BIT',
    theme: T['head-soccer'],
  },
  {
    id: 'paper-toss',
    title: 'Crumple.exe',
    subtitle: 'Read the desk fan and flick paper balls into the bin.',
    category: 'Physics',
    wave: 2,
    accent: '#008080',
    accentSecondary: '#c0c0c0',
    orientation: 'portrait',
    controlsHint: 'Pull up to power · let go in the green · mind the fan',
    playable: true,
    eraTag: 'DESKTOP OS',
    theme: T['paper-toss'],
  },
  {
    id: 'icy-tower',
    title: 'Glacier Hop',
    subtitle: 'Build wall-bounce speed and combo up a frozen tower.',
    category: 'Arcade',
    wave: 2,
    accent: '#58d8f8',
    accentSecondary: '#c83878',
    orientation: 'portrait',
    controlsHint: 'Left / right thirds to run · middle or JUMP to hop',
    playable: true,
    eraTag: 'STYLE-SHIFT TOWER',
    theme: T['icy-tower'],
  },
  {
    id: 'chicken-invaders',
    title: 'Udder Chaos',
    subtitle: 'Cosmic cows have invaded. Blast the herd before the milk hits you.',
    category: 'Action',
    wave: 2,
    accent: '#40ff80',
    accentSecondary: '#40c0ff',
    orientation: 'portrait',
    controlsHint: 'Drag to steer · auto-fire',
    playable: true,
    eraTag: 'COMIC BOOK',
    theme: T['chicken-invaders'],
  },
  {
    id: 'digging-jim',
    title: 'Mole Mine',
    subtitle: 'Dig for gems under falling boulders and creeping beetles.',
    category: 'Puzzle',
    wave: 2,
    accent: '#d8a040',
    accentSecondary: '#7a3a10',
    orientation: 'portrait',
    controlsHint: 'Swipe or D-pad to dig',
    playable: true,
    eraTag: 'DEEP MINE',
    theme: T['digging-jim'],
    supportsControlToggle: true,
  },

  // === WAVE 3 ===
  {
    id: 'temple-run',
    title: 'Ruin Rush',
    subtitle: 'Sprint the jungle causeway: jump logs, slide arches, swipe turns.',
    category: 'Runners',
    wave: 3,
    accent: '#d89838',
    accentSecondary: '#287848',
    orientation: 'portrait',
    controlsHint: 'Swipe or D-pad to dodge & turn',
    playable: true,
    eraTag: 'SUPER-SCALER',
    theme: T['temple-run'],
    supportsControlToggle: true,
  },
  {
    id: 'hamster-ball',
    title: 'Marble Drift',
    subtitle: 'Roll a critter-in-a-bubble across floating checker courses.',
    category: 'Physics',
    wave: 3,
    accent: '#f8b878',
    accentSecondary: '#7858c8',
    orientation: 'landscape',
    controlsHint: 'Drag anywhere to roll',
    playable: true,
    eraTag: 'ISO PIXEL',
    theme: T['hamster-ball'],
  },
  {
    id: 'snail-mail',
    title: 'Slime Courier',
    subtitle: 'Race a cosmic mail snail along a floating space road. Deliver before the clock runs out.',
    category: 'Runners',
    wave: 3,
    accent: '#e07028',
    accentSecondary: '#2828a0',
    orientation: 'landscape',
    controlsHint: 'Drag left / right to steer · BOOST button · hit ramps to jump gaps',
    playable: true,
    eraTag: 'COSMIC TRACK RACER',
    theme: T['snail-mail'],
  },
  {
    id: 'varmintz',
    title: 'Scamper',
    subtitle: 'Pick a critter and hop across traffic and rivers.',
    category: 'Arcade',
    wave: 3,
    accent: '#a8b890',
    accentSecondary: '#d84848',
    orientation: 'portrait',
    controlsHint: 'Swipe or D-pad to hop',
    playable: true,
    eraTag: 'SATURDAY CARTOON',
    theme: T['varmintz'],
    supportsControlToggle: true,
  },
  {
    id: 'zuma',
    title: 'Bead Serpent',
    subtitle: 'Match three or more beads before the chain slides into the serpent jaws.',
    category: 'Puzzle',
    wave: 3,
    accent: '#55ffff',
    accentSecondary: '#0000aa',
    orientation: 'any',
    controlsHint: 'Drag to aim, release to fire · tap idol to swap',
    playable: true,
    eraTag: 'JUNGLE TEMPLE',
    theme: T['zuma'],
  },
  {
    id: 'raft-wars',
    title: 'Scribble Seas',
    subtitle: 'Turn-based raft artillery in the margins of a notebook.',
    category: 'Physics',
    wave: 3,
    accent: '#2f6fd0',
    accentSecondary: '#d83a3a',
    orientation: 'landscape',
    controlsHint: 'Drag back & release · weapons bottom-left',
    playable: true,
    eraTag: 'NOTEBOOK DOODLE',
    theme: T['raft-wars'],
  },

  // === WAVE 4: ORIGINAL 3D GAMES ===
  {
    id: 'cut-the-rope-3d',
    title: 'Snip Snack',
    subtitle: 'Snip vines and pop bubbles to swing candy into the jaws of Nib, a hungry baby snap-trap in a moonlit greenhouse.',
    category: 'Puzzle',
    wave: 4,
    accent: '#d8304a',
    accentSecondary: '#6cc23c',
    orientation: 'portrait',
    controlsHint: 'Swipe to snip · tap bubbles & air puffers',
    playable: true,
    eraTag: 'MOONLIT GREENHOUSE',
    theme: T['cut-the-rope-3d'],
  },
  {
    id: 'feeding-frenzy-3d',
    title: 'Bigger Fish',
    subtitle: 'Eat anything smaller than you, flee anything bigger, and grow from minnow-snack to top of the reef.',
    category: 'Arcade',
    wave: 4,
    accent: '#ff8a2a',
    accentSecondary: '#22c4e8',
    orientation: 'landscape',
    controlsHint: 'Drag to swim · tap DASH to lunge',
    playable: true,
    eraTag: 'SUNLIT REEF',
    theme: T['feeding-frenzy-3d'],
  },
  {
    id: 'fancy-pants-3d',
    title: 'Swoosh',
    subtitle: 'A hooded rooftop runner carving momentum across sunset skylines: slopes, loops, wall-jumps and slides.',
    category: 'Runners',
    wave: 4,
    accent: '#ff4a7a',
    accentSecondary: '#ffc83a',
    orientation: 'landscape',
    controlsHint: '◀ ▶ run · JUMP (wall-jump) · SLIDE under ledges',
    playable: true,
    eraTag: 'SUNSET ROOFTOPS',
    theme: T['fancy-pants-3d'],
  },
  {
    id: 'wheres-my-water-3d',
    title: 'Drip Dig',
    subtitle: 'Dig tunnels through the soil so spring water reaches Pip the axolotl, filling glow-shells and dodging ooze on the way.',
    category: 'Puzzle',
    wave: 4,
    accent: '#38e0e8',
    accentSecondary: '#ff8ab8',
    orientation: 'portrait',
    controlsHint: 'Drag to dig · tap valves · fill all 3 glow-shells',
    playable: true,
    eraTag: 'CRYSTAL GROTTO',
    theme: T['wheres-my-water-3d'],
  },
  {
    id: 'shadow-fight-2-3d',
    title: 'Curtain Call',
    subtitle: 'Shadow-puppet duels behind a candle-lit paper screen. Climb the playbill, buy weapons and spirit arts, and steal the show.',
    category: 'Action',
    wave: 4,
    accent: '#ff6b35',
    accentSecondary: '#d49a45',
    orientation: 'landscape',
    controlsHint: 'Move · PUNCH · KICK · WEAPON · STAR · MAGIC',
    playable: true,
    eraTag: 'PUPPET THEATRE',
    theme: T['shadow-fight-2-3d'],
  },
];

// ---------------------------------------------------------------------------------------------
// Pixel-art covers: 80x50 grids rendered as crisp SVG rects (no gradients, no filters)
// ---------------------------------------------------------------------------------------------
type Pal = Record<string, string>;

const R = (x: number, y: number, w: number, h: number, c: string): string => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;

/** ASCII art → merged horizontal rect runs. `sx` lets a sprite use double-wide pixels. */
function px(art: string[], pal: Pal, ox: number, oy: number, s = 1, sx = s): string {
  let out = '';
  art.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const col = pal[row[x]];
      if (!col) {
        x++;
        continue;
      }
      let e = x + 1;
      while (e < row.length && row[e] === row[x]) e++;
      out += R(ox + x * sx, oy + y * s, (e - x) * sx, s, col);
      x = e;
    }
  });
  return out;
}
const bands = (cols: string[], h: number, y0 = 0): string => cols.map((c, i) => R(0, y0 + i * h, 80, h, c)).join('');
const dither = (id: string, a: string, b: string): string =>
  `<pattern id="${id}" width="2" height="2" patternUnits="userSpaceOnUse">${R(0, 0, 2, 2, a)}${R(0, 0, 1, 1, b)}${R(1, 1, 1, 1, b)}</pattern>`;
const svg = (body: string, defs = ''): string =>
  `<svg viewBox="0 0 80 50" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>`;

export function renderCoverSvg(game: GameMeta): string {
  switch (game.id) {
    case 'jetpack-joyride':
      return svg(
        R(0, 0, 80, 50, '#202848') +
          [0, 16, 32, 48, 64].map((x) => R(x, 0, 1, 40, '#2c3864')).join('') +
          R(0, 40, 80, 10, '#383848') +
          [2, 12, 22, 32, 42, 52, 62, 72].map((x) => R(x, 41, 6, 1, '#f8b800')).join('') +
          R(54, 6, 3, 3, '#f83800') + R(54, 28, 3, 3, '#f83800') +
          [9, 11, 13, 15, 17, 19, 21, 23, 25].map((y, i) => R(55 + (i % 2), y, 1, 2, '#fcfc54')).join('') +
          px(['.cc.', 'cCCc', 'cCCc', '.cc.'], { c: '#f8b800', C: '#fcfc54' }, 36, 10) +
          px(['.cc.', 'cCCc', 'cCCc', '.cc.'], { c: '#f8b800', C: '#fcfc54' }, 42, 14) +
          px(
            ['...hhh..', '..hssss.', '..sseses', '..ssss..', '.pbbbb..', '.pbbbbb.', '.pbbbb..', '..ll.l..', '..l..l..'],
            { h: '#a04010', s: '#fcbcb0', e: '#000', b: '#3cbcfc', p: '#9c9c9c', l: '#203080' },
            16,
            12,
            2,
          ) +
          px(['y.', 'Yy', 'y.', 'Y.'], { y: '#fcfc54', Y: '#f83800' }, 18, 30, 2),
      );
    case 'flappy-bird': {
      const a = '#0f380f';
      const b = '#306230';
      const d = '#9bbc0f';
      return svg(
        R(0, 0, 80, 50, d) +
          R(0, 0, 80, 4, a) +
          R(0, 44, 80, 6, b) + R(0, 44, 80, 1, a) +
          R(52, 4, 10, 10, b) + R(54, 14, 6, 3, b) + R(56, 17, 2, 3, b) +
          R(52, 32, 10, 12, b) + R(54, 28, 6, 4, b) + R(56, 25, 2, 3, b) +
          px(['a.....a', 'aa.a.aa', 'aaaaaaa', '.aadaa.', '..a.a..'], { a, d }, 18, 20, 2) +
          R(10, 34, 1, 1, b) + R(30, 10, 1, 1, b) + R(40, 38, 1, 1, b),
      );
    }
    case 'fruit-ninja':
      return svg(
        R(0, 0, 80, 50, '#f0e4c8') +
          R(0, 36, 80, 14, '#24346c') +
          [0, 10, 20, 30, 40, 50, 60, 70].map((x) => px(['..ww..', '.w..w.', 'w....w'], { w: '#f0e4c8' }, x + 2, 37)).join('') +
          px(['..rrrr..', '.rrrrrr.', 'rrrrrrrr', 'rrrrrrrr', 'rrrrrrrr', '.rrrrrr.', '..rrrr..'], { r: '#d8382c' }, 58, 6, 2) +
          px(['...gg', '..ggg', '.yyyy', 'yyyyy', 'yyyy.', '.yy..'], { g: '#4a8a2a', y: '#f0b828' }, 14, 14, 2) +
          px(['oooo.', 'ooooo', '.ooo.'], { o: '#e89820' }, 28, 24, 2) +
          Array.from({ length: 16 }, (_, i) => R(6 + i * 3, 34 - i * 2, 4, 2, '#181818')).join(''),
      );
    case 'angry-birds':
      return svg(
        R(0, 0, 80, 50, '#a8d8e8') +
          R(0, 38, 80, 12, '#5a9a3a') + R(0, 38, 80, 1, '#3a6a2a') +
          R(53, 31, 4, 8, '#5a3a1a') + R(65, 31, 4, 8, '#5a3a1a') + R(51, 27, 20, 4, '#5a3a1a') +
          R(52, 30, 4, 8, '#c89858') + R(64, 30, 4, 8, '#c89858') + R(50, 26, 20, 4, '#c89858') + R(58, 18, 4, 8, '#a8b8c8') + R(54, 14, 12, 4, '#c89858') +
          px(['.gg.', 'gege', 'gggg', '.g.g'], { g: '#6aa83a', e: '#fff' }, 58, 32) +
          px(['.gg.', 'gege', 'gggg'], { g: '#6aa83a', e: '#fff' }, 58, 10) +
          px(['y...y', 'y...y', '.y.y.', '..y..', '..y..', '..y..'], { y: '#7a4a20' }, 10, 26, 2) +
          px(['.ss.', 'ssss', 'ssss', '.ss.'], { s: '#7a7a88' }, 28, 12, 2) +
          [0, 1, 2, 3].map((i) => R(20 + i * 2, 24 - i * 2, 1, 1, '#ffffff')).join(''),
      );
    case 'pacman': {
      const A = '#ffb000';
      return svg(
        R(0, 0, 80, 50, '#140a00') +
          R(4, 4, 72, 2, A) + R(4, 44, 72, 2, A) + R(4, 4, 2, 42, A) + R(74, 4, 2, 42, A) +
          R(14, 12, 20, 2, A) + R(46, 12, 20, 2, A) + R(14, 36, 20, 2, A) + R(46, 36, 20, 2, A) + R(38, 12, 4, 26, A) +
          [10, 16, 28, 52, 58, 64, 70].map((x) => R(x, 24, 1, 1, A)).join('') +
          [16, 22, 30].map((y) => R(10, y, 1, 1, A)).join('') +
          px(['.aaaa.', 'a.aa.a', 'aaaaaa', 'a....a', 'aaaaaa', '.a..a.'], { a: A }, 19, 21) +
          px(['a.a.a', '.aaa.', 'aa.aa', '.aaa.', 'a...a'], { a: A }, 46, 21) +
          Array.from({ length: 25 }, (_, i) => R(0, i * 2, 80, 1, 'rgba(0,0,0,0.35)')).join(''),
      );
    }
    case 'vector': {
      const k = '#141018';
      return svg(
        bands(['#382048', '#583058', '#884060', '#c05860', '#f87838', '#f8a848'], 5) +
          R(0, 30, 80, 20, '#f8c860') +
          R(0, 28, 26, 22, k) + R(34, 24, 22, 26, k) + R(64, 32, 16, 18, k) +
          R(4, 22, 3, 6, k) + R(40, 18, 6, 1, k) + R(42, 18, 1, 6, k) +
          px(['..hh..', '..hh..', '.bbbb.', 'b.bb.b', '..bb..', '.b..b.', 'b....b'], { h: k, b: k }, 26, 8, 2) +
          px(['.hh', '.hh', 'bbb', '.b.', 'b.b'], { h: k, b: k }, 8, 12, 2),
      );
    }
    case 'head-soccer':
      return svg(
        R(0, 0, 80, 30, '#3cbcfc') +
          R(0, 30, 80, 20, '#00a800') + [0, 16, 32, 48, 64].map((x) => R(x, 31, 8, 19, '#00b800')).join('') + R(0, 30, 80, 1, '#ffffff') +
          R(0, 14, 10, 1, '#fcfcfc') + R(9, 14, 1, 16, '#fcfcfc') + [18, 22, 26].map((y) => R(0, y, 9, 1, '#bcbcbc')).join('') +
          px(['..kkkk..', '.kssssk.', 'kssssssk', 'ksessesk', 'kssssssk', 'kssmmssk', '.kssssk.', '..jjjj..', '..l..l..'], { k: '#000', s: '#fcd8a8', e: '#000', m: '#a81000', j: '#e40058', l: '#000' }, 14, 12, 2) +
          px(['..hhhh..', '.hhhhhh.', 'hssssssh', 'hseessek', 'kssssssk', 'kssmmssk', '.kssssk.', '..jjjj..', '..l..l..'], { k: '#000', h: '#a04010', s: '#c87830', e: '#000', m: '#a81000', j: '#0058f8', l: '#000' }, 50, 12, 2) +
          px(['.ww.', 'wkkw', 'wkkw', '.ww.'], { w: '#fcfcfc', k: '#000' }, 38, 8),
      );
    case 'paper-toss':
      return svg(
        R(0, 0, 80, 50, '#008080') +
          R(10, 6, 60, 38, '#c0c0c0') + R(10, 6, 60, 1, '#ffffff') + R(10, 6, 1, 38, '#ffffff') + R(69, 6, 1, 38, '#404040') + R(10, 43, 60, 1, '#404040') +
          R(12, 8, 56, 5, '#000080') + R(14, 9, 18, 3, '#ffffff') + R(63, 9, 4, 3, '#c0c0c0') +
          R(12, 14, 56, 28, '#ffffff') + R(12, 32, 56, 10, '#b89868') +
          px(['gggggg', 'gGGGGg', '.gggg.', '.gggg.', '.gggg.', '.gggg.'], { g: '#606060', G: '#909090' }, 50, 26) +
          px(['.ww.', 'wvww', 'wwvw', '.ww.'], { w: '#f0f0f0', v: '#a0a0a0' }, 22, 20, 2) +
          [0, 1, 2, 3, 4, 5, 6].map((i) => R(32 + i * 3, 18 + Math.round((i - 4) ** 2 / 2), 1, 1, '#808080')).join('') +
          R(0, 46, 80, 4, '#c0c0c0') + R(1, 47, 10, 2, '#008000'),
      );
    case 'icy-tower':
      return svg(
        bands(['#100828', '#281048', '#481868', '#702080', '#a02878', '#c83878', '#e05868', '#f88858', '#f8b848', '#f8e078'], 5) +
          R(0, 0, 6, 50, '#3878a8') + R(74, 0, 6, 50, '#3878a8') + R(5, 0, 1, 50, '#58d8f8') + R(74, 0, 1, 50, '#58d8f8') +
          R(12, 40, 26, 3, '#d8f8ff') + R(12, 43, 26, 1, '#58a8d8') +
          R(42, 26, 24, 3, '#d8f8ff') + R(42, 29, 24, 1, '#58a8d8') +
          R(16, 12, 22, 3, '#d8f8ff') + R(16, 15, 22, 1, '#58a8d8') +
          px(['.rrr.', '.sss.', 'bbbbb', '.bbb.', '.b.b.'], { r: '#e83828', s: '#f8c8a0', b: '#2858c8' }, 46, 14, 2) +
          R(38, 20, 3, 1, '#ffffff') + R(34, 22, 3, 1, '#ffffff'),
      );
    case 'chicken-invaders': {
      const G = '#40ff80';
      const hen = (x: number, y: number): string => px(['.g.g.', 'g...g', 'g.g.g', '.g.g.', '..g..'], { g: G }, x, y);
      return svg(
        R(0, 0, 80, 50, '#000008') +
          [3, 17, 29, 44, 61, 72, 9, 55].map((x, i) => R(x, (i * 13) % 46, 1, 1, '#406080')).join('') +
          [12, 24, 36, 48, 60].map((x) => hen(x, 6)).join('') +
          [18, 30, 42, 54].map((x) => hen(x, 14)).join('') +
          px(['...c...', '..c.c..', '..c.c..', '.c...c.', 'c..c..c', 'cc...cc'], { c: '#40c0ff' }, 36, 38) +
          R(39, 26, 1, 3, '#ffffff') + R(39, 31, 1, 3, '#ffffff') + R(28, 22, 1, 2, '#f8f840'),
      );
    }
    case 'digging-jim': {
      let body = '';
      for (let y = 0; y < 50; y += 10) for (let x = 0; x < 80; x += 10) body += px(['bbbbo', 'bobbb', 'bbbob', 'obbbb', 'bbobb'], { b: '#7a3a10', o: '#a86030' }, x, y, 2);
      return svg(
        body +
          R(0, 20, 50, 10, '#100808') + R(40, 20, 10, 30, '#100808') +
          px(['.gg.', 'gGGg', 'gGGg', '.gg.'], { g: '#40c8f8', G: '#a8f0ff' }, 62, 6, 2, 3) +
          px(['.gg.', 'gGGg', 'gGGg', '.gg.'], { g: '#f84898', G: '#f8b8d8' }, 10, 38, 2, 3) +
          px(['.ssss.', 'ssSsss', 'sssssS', 'sSssss', '.ssss.'], { s: '#888888', S: '#b8b8b8' }, 20, 6, 2) +
          px(['.mmmm.', 'mmmmmm', 'meemem', 'mmmmmm', '.mppm.'], { m: '#584030', e: '#ffffff', p: '#f8a0a0' }, 16, 20, 2, 2) +
          R(0, 0, 80, 2, '#d8a040'),
      );
    }
    case 'temple-run':
      return svg(
        bands(['#284858', '#306060', '#387868'], 6) +
          R(0, 18, 80, 32, '#1c4828') +
          '<polygon points="30,18 50,18 76,50 4,50" fill="#a87848"/>' +
          '<polygon points="34,18 46,18 60,50 20,50" fill="#c89858"/>' +
          [22, 28, 36, 46].map((y, i) => R(34 - i * 4, y, 12 + i * 8, 1, '#88603a')).join('') +
          R(0, 10, 8, 40, '#103818') + R(72, 10, 8, 40, '#103818') + R(4, 6, 8, 10, '#287848') + R(68, 6, 8, 10, '#287848') +
          px(['.hh.', '.ss.', 'tttt', 't.tt', '.tt.', '.l.l', 'l...'], { h: '#5a3010', s: '#e0a878', t: '#d8d0a8', l: '#5a3010' }, 36, 30, 2) +
          px(['.y.', 'yyy', '.y.'], { y: '#f8d838' }, 52, 30) + px(['.y.', 'yyy', '.y.'], { y: '#f8d838' }, 48, 24),
      );
    case 'hamster-ball': {
      const tile = (x: number, y: number, c: string): string =>
        R(x, y + 2, 10, 3, '#784818') + R(x, y + 2, 5, 4, '#a86838') + R(x + 5, y + 2, 5, 4, '#784818') +
        px(['....cc....', '..cccccc..', 'cccccccccc', '..cccccc..', '....cc....'], { c }, x, y - 1);
      let body = R(0, 0, 80, 50, '#2a1a4a');
      for (let i = -50; i < 80; i += 10) for (let k = 0; k < 50; k++) body += R(i + k, k, 3, 1, '#3a2a6a');
      const tiles: [number, number][] = [[20, 18], [25, 21], [30, 24], [35, 27], [40, 30], [45, 33], [30, 18], [35, 21], [40, 24], [45, 27], [50, 30], [55, 33]];
      tiles.sort((p, q) => p[1] - q[1]).forEach(([x, y], i) => (body += tile(x, y, i % 2 ? '#f8d8a8' : '#e8b878')));
      return svg(
        body +
          px(['..wwww..', '.w....w.', 'w..oo..w', 'w.oeeo.w', 'w..oo..w', '.w....w.', '..wwww..'], { w: '#c8f0ff', o: '#d87830', e: '#000' }, 34, 12) +
          R(36, 14, 1, 1, '#ffffff') +
          R(62, 22, 1, 10, '#ffffff') + R(63, 22, 4, 3, '#ff3a3a'),
      );
    }
    case 'snail-mail':
      return svg(
        R(0, 0, 80, 50, '#000000') +
          bands(['#2828a0', '#4848c0', '#8050c8', '#c05890', '#e07860', '#f0a048'], 2, 4) +
          [0, 16, 32, 48, 64].map((x, i) => R(x + 2, 12 - (i % 3) * 2, 10, 4 + (i % 3) * 2, '#181848')).join('') +
          R(0, 16, 80, 2, '#2c7c2c') +
          [0, 1, 2, 3].map((l) => R(0, 18 + l * 7, 80, 7, l % 2 ? '#545454' : '#4a4a4a')).join('') +
          [1, 2, 3].map((l) => [0, 16, 32, 48, 64].map((x) => R(x + 4, 18 + l * 7, 6, 1, '#d0d050')).join('')).join('') +
          R(0, 46, 80, 4, '#2c7c2c') +
          R(0, 31, 10, 1, '#90c060') +
          px(['...sss....', '..sSSSs...', '.sSsssSs..', '.sSsSSsS.e', '.sSsSsSs.b', '..sSSSs.bb', 'bbbbbbbbbb'], { s: '#e07028', S: '#a04010', b: '#b8e050', e: '#000' }, 10, 25, 1, 2) +
          px(['cccccc', 'cDccDc', 'ccDDcc', 'cDccDc', 'cccccc'], { c: '#a86828', D: '#6c4010' }, 52, 19, 1, 2) +
          px(['wwwwww', 'wrwwrw', 'wwrrww', 'wwwwww'], { w: '#ececec', r: '#d84040' }, 56, 40, 1, 2),
      );
    case 'varmintz': {
      const g = '#98a882';
      const k = '#1c2418';
      const car = ['.kkk.', 'kkkkk', '.k.k.'];
      return svg(
        R(0, 0, 80, 50, '#2a2a32') +
          R(8, 3, 64, 44, '#121216') + R(9, 4, 62, 42, '#a8b890') +
          [12, 22, 32, 42, 52, 62].map((x) => px(car, { k: g }, x, 32) + px(car, { k: g }, x, 39)).join('') +
          px(car, { k }, 22, 32) + px(car, { k }, 52, 39) + px(['kkkkkkkk', 'kkkkkkkk', '.k....k.'], { k }, 38, 32) +
          [12, 18, 24].map((x) => R(x, 14, 6, 3, k)).join('') + [44, 50].map((x) => R(x, 20, 6, 3, k)).join('') + [32, 56, 62].map((x) => R(x, 20, 6, 3, g)).join('') +
          [12, 24, 36, 48, 60].map((x) => px(['.kkk.', 'k...k', 'kkkkk'], { k }, x, 6)).join('') +
          px(['.k....k.', '.kkkkkk.', 'kk.kk.kk', 'k..kk..k', '.kkkkkk.', '.k.kk.k.'], { k }, 36, 24),
      );
    }
    case 'zuma': {
      const cols: [string, string][] = [['#ff5555', '#aa0000'], ['#55ff55', '#00aa00'], ['#55ffff', '#00aaaa'], ['#ffff55', '#aa5500']];
      let chain = '';
      for (let i = 0; i < 16; i++) {
        const a = Math.PI * 0.9 + (i / 16) * Math.PI * 1.5;
        const r = 20 - i * 0.4;
        const c = cols[Math.floor(i / 2) % 4];
        chain += px(['.kkk.', 'kLWLk', 'kLLDk', 'kLDDk', '.kkk.'], { k: '#000', L: c[0], D: c[1], W: '#fff' }, Math.round(40 + Math.cos(a) * r * 1.4) - 2, Math.round(25 + Math.sin(a) * r) - 2);
      }
      return svg(
        `<rect width="80" height="50" fill="url(#egad)"/>` +
          chain +
          px(['.ggg.', 'gwgwg', 'ggggg', '.g.g.'], { g: '#aaaaaa', w: '#000' }, 60, 4) +
          px(['..ddd..', '.dllld.', 'dlrlrld', 'dllllld', '.dllld.', '..ddd..'], { d: '#555555', l: '#aaaaaa', r: '#ff5555' }, 36, 22) +
          R(0, 0, 80, 2, '#55ffff') + R(0, 48, 80, 2, '#55ffff'),
        dither('egad', '#000000', '#0000aa'),
      );
    }
    case 'raft-wars':
      return `<svg viewBox="0 0 80 50" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <rect width="80" height="50" fill="#f6f1e1"/>
        ${[6, 12, 18, 24, 30, 36, 42, 48].map((y) => `<line x1="0" y1="${y}" x2="80" y2="${y}" stroke="#b8cde6" stroke-width="0.3"/>`).join('')}
        <line x1="70" y1="0" x2="70" y2="50" stroke="#e48a8a" stroke-width="0.4"/>
        <circle cx="40" cy="9" r="4" fill="none" stroke="#e0a020" stroke-width="0.7"/>
        <path d="M0 38 Q5 36 10 38 T20 38 T30 38 T40 38 T50 38 T60 38 T70 38 T80 38" fill="none" stroke="#2f6fd0" stroke-width="0.9"/>
        <path d="M0 43 Q5 41 10 43 T20 43 T30 43 T40 43 T50 43 T60 43 T70 43 T80 43" fill="none" stroke="#2f6fd0" stroke-width="0.6"/>
        <rect x="6" y="34" width="22" height="3" fill="#e9c98a" stroke="#2b2b33" stroke-width="0.5"/>
        <rect x="52" y="34" width="22" height="3" fill="#e9c98a" stroke="#2b2b33" stroke-width="0.5"/>
        <g stroke="#2b2b33" stroke-width="0.6" fill="none" stroke-linecap="round">
          <circle cx="15" cy="24" r="2" fill="#f6f1e1"/><path d="M15 26 V30 M15 30 L13 34 M15 30 L17 34 M15 27 L19 25 M15 27 L12 29"/>
          <circle cx="62" cy="24" r="2" fill="#f6f1e1"/><path d="M62 26 V30 M62 30 L60 34 M62 30 L64 34 M62 27 L58 28 M62 27 L65 29"/>
          <path d="M8 34 V16"/><path d="M72 34 V16"/>
        </g>
        <path d="M13 23 A2 2 0 0 1 17 23 Z" fill="#2f6fd0"/><path d="M60 23 A2 2 0 0 1 64 23 Z" fill="#d83a3a"/>
        <path d="M8 16 L14 18 L8 20 Z" fill="#f2c230" stroke="#2b2b33" stroke-width="0.4"/><path d="M72 16 L66 18 L72 20 Z" fill="#2b2b33"/>
        <path d="M20 24 Q38 4 56 22" fill="none" stroke="#2b2b33" stroke-width="0.5" stroke-dasharray="1 1.5"/>
        <circle cx="38" cy="13" r="1.4" fill="#c8e83a" stroke="#2b2b33" stroke-width="0.4"/>
      </svg>`;
    case 'cut-the-rope-3d':
      return `<svg viewBox="0 0 80 50" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="sn-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0b1a36"/><stop offset="100%" stop-color="#1e4a3a"/></linearGradient></defs>
        <rect width="80" height="50" fill="url(#sn-sky)"/>
        <path d="M66,8 a6,6 0 1 0 6,7 a5,5 0 1 1 -6,-7 Z" fill="#fff6d0"/>
        <g stroke="#1c3a30" stroke-width="1"><line x1="27" y1="0" x2="27" y2="50"/><line x1="54" y1="0" x2="54" y2="50"/><line x1="0" y1="20" x2="80" y2="20"/></g>
        ${[[8, 6], [18, 30], [60, 26], [72, 36], [44, 8]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.9" fill="#fff07a"/>`).join('')}
        <path d="M40,0 Q43,8 40,15" fill="none" stroke="#3f8f2c" stroke-width="1.4"/>
        <circle cx="40" cy="17" r="3.6" fill="#ff5a6a" stroke="#fff" stroke-width="0.8"/>
        <path d="M37.5,16 Q40,13.5 42.5,16" fill="none" stroke="#fff" stroke-width="1"/>
        <rect x="30" y="44" width="20" height="6" fill="#a8502e"/>
        <path d="M31,44 L33,36 L47,36 L49,44 Z" fill="#c8643a"/>
        <path d="M40,36 L40,33" stroke="#3f8f2c" stroke-width="1.6"/>
        <path d="M30,30 Q40,20 50,30 Z" fill="#6cc23c"/><path d="M30,30 Q40,38 50,30 Z" fill="#6cc23c"/>
        <path d="M31.5,29 Q40,23 48.5,29 L48.5,31 Q40,36 31.5,31 Z" fill="#d8304a"/>
        ${[32, 35, 38, 41, 44, 47].map((x) => `<path d="M${x},29 l1,1.6 l1,-1.6" fill="#fff4d8"/>`).join('')}
        <circle cx="36" cy="23" r="2" fill="#fff"/><circle cx="44" cy="23" r="2" fill="#fff"/>
        <circle cx="36.3" cy="22.4" r="0.9" fill="#2a1a10"/><circle cx="43.7" cy="22.4" r="0.9" fill="#2a1a10"/>
      </svg>`;
    case 'feeding-frenzy-3d':
      return `<svg viewBox="0 0 80 50" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="bf-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2ab8d8"/><stop offset="100%" stop-color="#0a4a66"/></linearGradient></defs>
        <rect width="80" height="50" fill="url(#bf-sea)"/>
        <polygon points="14,0 26,0 16,50 6,50" fill="#c8f6ff" opacity="0.13"/>
        <polygon points="52,0 66,0 54,50 42,50" fill="#c8f6ff" opacity="0.1"/>
        <path d="M0,46 Q20,40 40,45 T80,44 L80,50 L0,50 Z" fill="#e8d8a8"/>
        <ellipse cx="62" cy="18" rx="13" ry="7" fill="#3a5a8a"/><polygon points="49,18 42,12 42,24" fill="#2a4a7a"/>
        <circle cx="70" cy="16" r="1.6" fill="#fff"/><path d="M71,21 l3,-1" stroke="#fff" stroke-width="0.8"/>
        <circle cx="62" cy="18" r="16" fill="none" stroke="#ff2a3a" stroke-width="1" opacity="0.8"/>
        <ellipse cx="28" cy="30" rx="7" ry="4.5" fill="#ff8a5a"/><polygon points="21,30 16,26 16,34" fill="#ffb07a"/>
        <circle cx="31" cy="29" r="1.2" fill="#111"/>
        <circle cx="28" cy="30" r="10" fill="none" stroke="#ffe27a" stroke-width="0.8" opacity="0.8"/>
        <ellipse cx="44" cy="36" rx="2.5" ry="1.5" fill="#ffe045"/><ellipse cx="10" cy="20" rx="2.5" ry="1.5" fill="#c8f0ff"/>
      </svg>`;
    case 'fancy-pants-3d':
      return `<svg viewBox="0 0 80 50" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs><linearGradient id="sw-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2a1850"/><stop offset="55%" stop-color="#c8406a"/><stop offset="100%" stop-color="#ffb05a"/></linearGradient></defs>
        <rect width="80" height="50" fill="url(#sw-sky)"/>
        <circle cx="58" cy="30" r="8" fill="#ffecaa"/>
        <path d="M0,34 h8 v-10 h6 v6 h7 v-14 h6 v10 h8 v-6 h5 v12 h9 v-8 h7 v6 h8 v-10 h6 v14 h4 V50 H0 Z" fill="#3a1a48"/>
        <path d="M0,42 Q22,40 38,30 Q50,22 80,28 L80,50 L0,50 Z" fill="#4a2a5e"/>
        <path d="M0,42 Q22,40 38,30 Q50,22 80,28" fill="none" stroke="#ff7a5a" stroke-width="1.6"/>
        <g transform="translate(34 15) rotate(-12)">
          <path d="M0,4 Q2,0 5,2 L5,9 L0,9 Z" fill="#ffc83a"/><circle cx="3.2" cy="5.5" r="2" fill="#16161d"/>
          <rect x="0" y="9" width="5" height="6" rx="1.5" fill="#ffc83a"/>
          <path d="M1,15 l-3,6 M4,15 l4,5" stroke="#17a8a0" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M5,10 l5,-2 M0,10 l-4,3" stroke="#16161d" stroke-width="1" stroke-linecap="round"/>
        </g>
        <path d="M20,26 l-8,1 M22,30 l-10,2" stroke="#fff" stroke-width="0.7" opacity="0.7"/>
      </svg>`;
    case 'wheres-my-water-3d':
      return `<svg viewBox="0 0 80 50" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <rect width="80" height="50" fill="#b07a42"/>
        <path d="M0,10 Q20,14 40,10 T80,12 M0,22 Q30,26 50,22 T80,24" stroke="#8a5a2a" stroke-width="2" fill="none"/>
        <path d="M14,0 Q20,12 34,14 Q48,16 44,30 L38,30 Q40,22 30,22 Q16,20 8,4 Z" fill="#2a1a10"/>
        <circle cx="22" cy="12" r="2.6" fill="#38e0e8"/><circle cx="29" cy="17" r="2.4" fill="#38e0e8"/><circle cx="37" cy="18" r="2.6" fill="#38e0e8"/><circle cx="41" cy="25" r="2.2" fill="#38e0e8"/>
        <circle cx="62" cy="14" r="4" fill="#c8b0e8" stroke="#38e0e8" stroke-width="0.8"/><path d="M62,10.5 a3,3 0 1 1 -2,5" fill="none" stroke="#8a6a9a" stroke-width="0.6"/>
        <rect x="0" y="33" width="80" height="17" fill="#1a2632"/>
        <path d="M22,48 L24,38 L56,38 L58,48 Z" fill="#8a8478"/><rect x="23" y="37" width="34" height="2" fill="#4a9a3a"/>
        <ellipse cx="40" cy="38" rx="13" ry="2" fill="#38e0e8"/>
        <ellipse cx="40" cy="34" rx="6" ry="4" fill="#ffa8c8"/>
        <path d="M33,31 l-3,-2 M33,33 l-4,0 M33,35 l-3,2 M47,31 l3,-2 M47,33 l4,0 M47,35 l3,2" stroke="#ff4a8a" stroke-width="1.1" stroke-linecap="round"/>
        <circle cx="38" cy="33.5" r="0.7" fill="#1a1020"/><circle cx="42" cy="33.5" r="0.7" fill="#1a1020"/>
        <path d="M38.8,35.2 Q40,36.2 41.2,35.2" stroke="#1a1020" stroke-width="0.5" fill="none"/>
        <path d="M62,40 l1.5,-3 l1.5,3 l-1.5,1.5 Z" fill="#78ffe6"/>
      </svg>`;
    case 'shadow-fight-2-3d':
      return `<svg viewBox="0 0 80 50" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs><radialGradient id="cc-scr" cx="50%" cy="55%" r="65%"><stop offset="0%" stop-color="#fff0c0"/><stop offset="55%" stop-color="#f6b860"/><stop offset="100%" stop-color="#5a2a10"/></radialGradient></defs>
        <rect width="80" height="50" fill="#140806"/>
        <rect x="8" y="6" width="64" height="36" fill="url(#cc-scr)"/>
        <path d="M8,6 H72 V10 Q68,13 64,10 Q60,13 56,10 Q52,13 48,10 Q44,13 40,10 Q36,13 32,10 Q28,13 24,10 Q20,13 16,10 Q12,13 8,10 Z" fill="#9a1420"/>
        <path d="M0,0 H10 Q8,20 12,42 H0 Z" fill="#7a0e18"/><path d="M80,0 H70 Q72,20 68,42 H80 Z" fill="#7a0e18"/>
        <rect x="0" y="42" width="80" height="8" fill="#2a0a06"/><rect x="0" y="42" width="80" height="0.8" fill="#d8a040"/>
        <g fill="#0c0806">
          <circle cx="30" cy="21" r="2.6"/><path d="M28.5,23.5 h3 l1,8 h-5 Z"/><path d="M28.5,31 l-3,10 h1.6 l3,-8 Z M31.5,31 l3,10 h-1.6 l-3,-8 Z"/>
          <path d="M31,25 l7,-3 l0.4,1 l-7,3.4 Z"/>
          <circle cx="51" cy="21" r="2.6"/><path d="M49.5,23.5 h3 l1,8 h-5 Z"/><path d="M49.5,31 l-4,10 h1.6 l3.8,-8 Z M52.5,31 l2,10 h-1.6 l-2,-8 Z"/>
          <path d="M49.5,25 l-6,2 l0.4,1 l6,-1.6 Z"/>
        </g>
        <path d="M38,22 l6,-6" stroke="#fffbe8" stroke-width="0.8"/>
        <path d="M37.8,23 V42 M43.5,27.5 V42 M25,26 V42 M56,26 V42" stroke="#3a2414" stroke-width="0.4"/>
      </svg>`;
    default:
      return svg(R(0, 0, 80, 50, '#202020'));
  }
}
