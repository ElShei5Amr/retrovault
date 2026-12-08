export interface WaterPoolDef {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'water' | 'ooze';
  count: number;
}

export interface BedrockRectDef {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SwitchGateDef {
  switchX: number;
  switchY: number;
  gateX: number;
  gateY: number;
  gateW: number;
  gateH: number;
  color: number;
}

export interface ValveDef {
  x: number;
  y: number;
  open: boolean;
  rate: number;
}

export interface WmwLevelDef {
  id: number;
  name: string;
  tip: string;
  pools: WaterPoolDef[];
  bedrock: BedrockRectDef[];
  preCarved: Array<{ x: number; y: number; r: number }>;
  shells: Array<{ x: number; y: number }>;
  pipeTarget: { x: number; y: number };
  collectible: { x: number; y: number };
  switches?: SwitchGateDef[];
  valves?: ValveDef[];
  algaeSeeds?: Array<{ x: number; y: number }>;
  hintPath: Array<[number, number]>;
}

/**
 * 6 hand-crafted underground 3D Sewer & Pipe-Works puzzles.
 * Dirt playfield spans X in [-4.4, 4.4], Y in [-2.6, 5.4].
 * Pip's bathroom sits below Y = -2.6 (from -5.6 to -2.6).
 */
export const WMW_LEVELS: WmwLevelDef[] = [
  {
    id: 1,
    name: 'First Dig',
    tip: 'Drag through the 3D soil to channel clean water through all 3 glow-shells into Pip’s pipe!',
    pools: [{ x: 0, y: 4.1, w: 3.0, h: 1.4, kind: 'water', count: 110 }],
    bedrock: [],
    preCarved: [{ x: 0, y: 4.1, r: 1.45 }],
    shells: [
      { x: -1.1, y: 1.8 },
      { x: 1.0, y: 0.2 },
      { x: -0.4, y: -1.4 },
    ],
    pipeTarget: { x: 0.0, y: -2.4 },
    collectible: { x: 3.0, y: 1.5 },
    hintPath: [[0, 3.4], [-1.1, 1.8], [1.0, 0.2], [-0.4, -1.4], [0, -2.4]],
  },
  {
    id: 2,
    name: 'Bedrock Zigzag',
    tip: 'Concrete bedrock cannot be dug — carve tunnels around the slabs!',
    pools: [{ x: -2.3, y: 4.2, w: 2.2, h: 1.3, kind: 'water', count: 115 }],
    bedrock: [
      { x: -1.2, y: 2.1, w: 4.6, h: 0.55 },
      { x: 1.3, y: -0.3, w: 4.6, h: 0.55 },
    ],
    preCarved: [{ x: -2.3, y: 4.2, r: 1.25 }],
    shells: [
      { x: 2.3, y: 2.4 },
      { x: -2.2, y: 0.0 },
      { x: 0.4, y: -1.6 },
    ],
    pipeTarget: { x: 1.4, y: -2.4 },
    collectible: { x: -3.2, y: -1.4 },
    hintPath: [[-2.3, 3.6], [2.3, 2.4], [1.8, 1.0], [-2.2, 0.0], [0.4, -1.6], [1.4, -2.4]],
  },
  {
    id: 3,
    name: 'Brass Spigot Valve',
    tip: 'Tap the glowing brass valve to unleash pressurized clean water!',
    pools: [],
    valves: [{ x: -2.6, y: 4.4, open: false, rate: 48 }],
    bedrock: [{ x: 0.0, y: 1.2, w: 3.4, h: 0.55 }],
    preCarved: [{ x: -2.6, y: 4.0, r: 0.9 }],
    shells: [
      { x: -2.5, y: 2.2 },
      { x: 2.4, y: 1.2 },
      { x: 0.0, y: -1.3 },
    ],
    pipeTarget: { x: 0.0, y: -2.4 },
    collectible: { x: 3.2, y: 3.6 },
    hintPath: [[-2.6, 3.8], [-2.5, 2.2], [2.4, 1.2], [0, -1.3], [0, -2.4]],
  },
  {
    id: 4,
    name: 'Pressure Switch Gate',
    tip: 'Splash water onto the orange paddle switch to open the brass gate!',
    pools: [{ x: -2.4, y: 4.2, w: 2.4, h: 1.3, kind: 'water', count: 135 }],
    bedrock: [
      { x: -2.4, y: -0.7, w: 3.6, h: 0.55 },
      { x: 2.4, y: -0.7, w: 3.4, h: 0.55 },
    ],
    preCarved: [{ x: -2.4, y: 4.2, r: 1.3 }],
    switches: [
      { switchX: 2.5, switchY: 2.2, gateX: 0.0, gateY: -0.7, gateW: 1.8, gateH: 0.55, color: 0xff7a1a },
    ],
    shells: [
      { x: 0.0, y: 3.0 },
      { x: 2.5, y: 0.7 },
      { x: 0.0, y: -1.6 },
    ],
    pipeTarget: { x: 0.0, y: -2.4 },
    collectible: { x: -3.2, y: -1.8 },
    hintPath: [[-2.4, 3.5], [0, 3.0], [2.5, 2.2], [0, -0.7], [0, -2.4]],
  },
  {
    id: 5,
    name: 'Toxic Purple Ooze',
    tip: 'Keep toxic purple ooze AWAY from Pip & clean water — drain it safely aside!',
    pools: [
      { x: -2.4, y: 4.2, w: 2.2, h: 1.2, kind: 'water', count: 120 },
      { x: 2.4, y: 4.2, w: 2.0, h: 1.1, kind: 'ooze', count: 65 },
    ],
    bedrock: [{ x: 0.0, y: 2.9, w: 0.6, h: 3.6 }],
    preCarved: [
      { x: -2.4, y: 4.2, r: 1.25 },
      { x: 2.4, y: 4.2, r: 1.15 },
    ],
    shells: [
      { x: -2.4, y: 1.6 },
      { x: -0.6, y: 0.0 },
      { x: -1.4, y: -1.5 },
    ],
    pipeTarget: { x: -1.2, y: -2.4 },
    collectible: { x: 2.8, y: 0.8 },
    hintPath: [[-2.4, 3.5], [-2.4, 1.6], [-0.6, 0.0], [-1.4, -1.5], [-1.2, -2.4]],
  },
  {
    id: 6,
    name: 'Algae & Chemistry',
    tip: 'Green algae grows when wet! Burn algae with toxic ooze first, then route clean water!',
    pools: [
      { x: -2.5, y: 4.2, w: 2.2, h: 1.2, kind: 'water', count: 135 },
      { x: 2.4, y: 4.2, w: 2.0, h: 1.1, kind: 'ooze', count: 70 },
    ],
    bedrock: [
      { x: -2.3, y: -0.5, w: 3.2, h: 0.55 },
      { x: 2.5, y: -0.5, w: 3.2, h: 0.55 },
    ],
    preCarved: [
      { x: -2.5, y: 4.2, r: 1.25 },
      { x: 2.4, y: 4.2, r: 1.15 },
    ],
    algaeSeeds: [
      { x: 0.0, y: 0.6 },
      { x: 0.4, y: 0.6 },
      { x: -0.4, y: 0.6 },
    ],
    shells: [
      { x: -2.2, y: 1.8 },
      { x: 0.0, y: -0.5 },
      { x: 0.2, y: -1.6 },
    ],
    pipeTarget: { x: 0.2, y: -2.4 },
    collectible: { x: -3.2, y: -1.8 },
    hintPath: [[2.4, 3.5], [0, 0.6], [-2.5, 3.5], [-2.2, 1.8], [0, -0.5], [0.2, -2.4]],
  },
];
