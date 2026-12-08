export interface RopeDef {
  x: number;
  y: number;
  length: number;
  /** If set, starts unattached and auto-latches when candy enters this radius */
  autoRadius?: number;
  /** If true, a 3D spider spawns at this anchor and crawls toward the candy */
  hasSpider?: boolean;
}

export interface BubbleDef {
  x: number;
  y: number;
}

export interface CushionDef {
  x: number;
  y: number;
  /** Direction radians the puff shoots (0 = +X, PI/2 = +Y, PI = -X) */
  angle: number;
}

export interface HatPairDef {
  x1: number;
  y1: number;
  /** Exit/entry normal angle in radians */
  a1: number;
  x2: number;
  y2: number;
  a2: number;
  color: number;
}

export interface SpikeDef {
  x: number;
  y: number;
  width: number;
  angle?: number;
}

export interface StarDef {
  x: number;
  y: number;
}

export interface CtrLevelDef {
  id: number;
  boxName: string;
  name: string;
  tip: string;
  candy: { x: number; y: number };
  omNom: { x: number; y: number };
  ropes: RopeDef[];
  stars: [StarDef, StarDef, StarDef];
  bubbles?: BubbleDef[];
  cushions?: CushionDef[];
  hats?: HatPairDef[];
  spikes?: SpikeDef[];
}

/**
 * 12 hand-crafted Snip 3D puzzles across 3 themed parcel boxes.
 * Coordinate frame: X in [-4.2, 4.2], Y in [-5.6, 5.6], Z = 0 playable plane.
 */
export const CTR_LEVELS: CtrLevelDef[] = [
  // === BOX 1: CARDBOARD CLASSICS ===
  {
    id: 1,
    boxName: 'Seedling Shelf',
    name: 'First Slice',
    tip: 'Swipe across the rope to drop the candy into Nib!',
    candy: { x: 0, y: 2.4 },
    omNom: { x: 0, y: -4.2 },
    ropes: [{ x: 0, y: 4.8, length: 2.4 }],
    stars: [
      { x: 0, y: 0.7 },
      { x: 0, y: -0.9 },
      { x: 0, y: -2.4 },
    ],
  },
  {
    id: 2,
    boxName: 'Seedling Shelf',
    name: 'Twin Swing',
    tip: 'Cut the left rope first to swing through the stars!',
    candy: { x: 0, y: 2.3 },
    omNom: { x: 1.9, y: -4.2 },
    ropes: [
      { x: -2.2, y: 4.7, length: 3.1 },
      { x: 2.0, y: 4.7, length: 3.1 },
    ],
    stars: [
      { x: 1.2, y: 1.1 },
      { x: 2.1, y: -0.6 },
      { x: 1.9, y: -2.3 },
    ],
  },
  {
    id: 3,
    boxName: 'Seedling Shelf',
    name: 'Pendulum Arc',
    tip: 'Time the second cut at the peak of the swing.',
    candy: { x: -2.3, y: 2.8 },
    omNom: { x: 2.3, y: -4.2 },
    ropes: [
      { x: -2.6, y: 5.0, length: 2.3 },
      { x: 0.2, y: 4.5, length: 3.1 },
    ],
    stars: [
      { x: -0.9, y: 1.4 },
      { x: 1.3, y: 1.5 },
      { x: 2.3, y: -1.8 },
    ],
  },
  {
    id: 4,
    boxName: 'Seedling Shelf',
    name: 'Catch Ring',
    tip: 'Swing the candy into the dotted auto-attach ring!',
    candy: { x: -2.6, y: 3.0 },
    omNom: { x: 2.2, y: -4.2 },
    ropes: [
      { x: -2.6, y: 5.1, length: 2.1 },
      { x: -0.3, y: 4.2, length: 2.6 },
      { x: 2.2, y: 2.2, length: 2.2, autoRadius: 2.2 },
    ],
    stars: [
      { x: -0.7, y: 1.5 },
      { x: 1.4, y: 0.6 },
      { x: 2.2, y: -2.0 },
    ],
  },

  // === BOX 2: BUBBLES & BELLOWS ===
  {
    id: 5,
    boxName: 'Misting Bay',
    name: 'Float Up',
    tip: 'Let the iridescent bubble lift the candy, then tap it to pop!',
    candy: { x: 0, y: -1.2 },
    omNom: { x: 0, y: -4.3 },
    ropes: [{ x: 0, y: 1.6, length: 2.8 }],
    bubbles: [{ x: 0, y: -1.2 }],
    stars: [
      { x: 0, y: 1.4 },
      { x: 0, y: 3.1 },
      { x: 0, y: -2.7 },
    ],
  },
  {
    id: 6,
    boxName: 'Misting Bay',
    name: 'Puff & Pop',
    tip: 'Tap the rubber air cushion to push the floating candy across!',
    candy: { x: -2.3, y: -1.6 },
    omNom: { x: 2.2, y: -4.2 },
    ropes: [{ x: -2.3, y: 1.1, length: 2.7 }],
    bubbles: [{ x: -2.3, y: -1.6 }],
    cushions: [{ x: -3.4, y: 2.6, angle: 0 }],
    stars: [
      { x: -2.3, y: 1.2 },
      { x: 0.2, y: 2.7 },
      { x: 2.2, y: -1.4 },
    ],
  },
  {
    id: 7,
    boxName: 'Misting Bay',
    name: 'Spike Alley',
    tip: 'Squeeze the bellows to steer the candy cleanly past the spikes.',
    candy: { x: -2.2, y: 3.0 },
    omNom: { x: 2.1, y: -4.2 },
    ropes: [
      { x: -2.2, y: 5.1, length: 2.1 },
      { x: 0.0, y: 4.8, length: 2.8 },
    ],
    cushions: [{ x: -3.5, y: 1.1, angle: -0.15 }],
    spikes: [{ x: -0.5, y: -1.4, width: 2.2 }],
    stars: [
      { x: -0.6, y: 1.8 },
      { x: 1.8, y: 0.8 },
      { x: 2.1, y: -2.1 },
    ],
  },
  {
    id: 8,
    boxName: 'Misting Bay',
    name: 'Double Drift',
    tip: 'Catch the upper bubble, nudge right, then pop over Nib!',
    candy: { x: -2.4, y: -2.0 },
    omNom: { x: 2.3, y: -4.2 },
    ropes: [
      { x: -2.4, y: 0.5, length: 2.5 },
      { x: 2.3, y: 4.4, length: 2.2, autoRadius: 2.0 },
    ],
    bubbles: [
      { x: -2.4, y: -2.0 },
      { x: 0.1, y: 1.2 },
    ],
    cushions: [{ x: -3.5, y: 2.1, angle: -0.1 }],
    spikes: [{ x: 0.0, y: -2.4, width: 1.9 }],
    stars: [
      { x: -2.4, y: 0.9 },
      { x: 0.1, y: 2.6 },
      { x: 2.3, y: -1.5 },
    ],
  },

  // === BOX 3: MAGIC & SPIDERS ===
  {
    id: 9,
    boxName: 'Moonlit Orchids',
    name: 'Spider Dash',
    tip: 'A 3D spider is crawling down the rope! Cut before it reaches the candy!',
    candy: { x: 0.0, y: 1.9 },
    omNom: { x: 2.0, y: -4.2 },
    ropes: [
      { x: -2.4, y: 4.8, length: 3.7, hasSpider: true },
      { x: 2.1, y: 4.8, length: 3.6 },
    ],
    stars: [
      { x: 1.1, y: 0.9 },
      { x: 2.1, y: -0.7 },
      { x: 2.0, y: -2.4 },
    ],
  },
  {
    id: 10,
    boxName: 'Moonlit Orchids',
    name: 'Top Hat Trick',
    tip: 'Drop the candy into the purple magician hat to warp above Nib!',
    candy: { x: -2.2, y: 3.1 },
    omNom: { x: 2.1, y: -4.2 },
    ropes: [{ x: -2.2, y: 5.1, length: 2.0 }],
    hats: [
      {
        x1: -2.2,
        y1: -1.8,
        a1: Math.PI / 2,
        x2: 2.1,
        y2: 3.8,
        a2: -Math.PI / 2,
        color: 0x9b51ff,
      },
    ],
    spikes: [{ x: 0.0, y: -0.8, width: 1.7, angle: Math.PI / 2 }],
    stars: [
      { x: -2.2, y: 0.7 },
      { x: 2.1, y: 1.4 },
      { x: 2.1, y: -1.8 },
    ],
  },
  {
    id: 11,
    boxName: 'Moonlit Orchids',
    name: 'Bellows Portal',
    tip: 'Float up, puff into the cyan hat, and land right on target.',
    candy: { x: -2.3, y: -2.0 },
    omNom: { x: 2.2, y: -4.2 },
    ropes: [{ x: -2.3, y: 0.5, length: 2.5, hasSpider: true }],
    bubbles: [{ x: -2.3, y: -2.0 }],
    cushions: [{ x: -3.5, y: 2.8, angle: 0 }],
    hats: [
      {
        x1: 0.5,
        y1: 2.8,
        a1: Math.PI,
        x2: 2.2,
        y2: 0.8,
        a2: -Math.PI / 2,
        color: 0x22d3ee,
      },
    ],
    spikes: [{ x: 0.1, y: -1.9, width: 1.9 }],
    stars: [
      { x: -2.3, y: 1.3 },
      { x: -0.8, y: 2.8 },
      { x: 2.2, y: -1.9 },
    ],
  },
  {
    id: 12,
    boxName: 'Moonlit Orchids',
    name: 'Midnight Bloom',
    tip: 'Beat the spider, ride the bubble, warp through the hat, and feast!',
    candy: { x: -2.4, y: 2.8 },
    omNom: { x: 2.3, y: -4.2 },
    ropes: [
      { x: -2.7, y: 5.0, length: 2.3, hasSpider: true },
      { x: -0.1, y: 4.5, length: 3.1 },
    ],
    bubbles: [{ x: 1.6, y: 0.1 }],
    cushions: [{ x: 3.4, y: 3.0, angle: Math.PI }],
    hats: [
      {
        x1: -1.6,
        y1: 3.0,
        a1: 0,
        x2: 2.3,
        y2: -0.4,
        a2: -Math.PI / 2,
        color: 0xffb020,
      },
    ],
    spikes: [{ x: -0.3, y: -2.5, width: 2.0 }],
    stars: [
      { x: 0.0, y: 1.4 },
      { x: 1.6, y: 2.5 },
      { x: 2.3, y: -2.3 },
    ],
  },
];
