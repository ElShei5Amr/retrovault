import { shop } from '../../engine/shop';
import type { ShopItem, ShopSpec } from '../../engine/types';
import type { CurtainSkinId, DuckSkinId, TubSkinId } from './axoRig';

export const WMW_GAME_ID = 'wheres-my-water-3d';

function drawTileBg(g: CanvasRenderingContext2D, w: number, h: number): void {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#2a3a4a');
  grd.addColorStop(1, '#141e28');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(120,255,230,0.6)';
  for (const [x, y] of [[12, 14], [w - 16, 20], [w - 30, h - 12]]) {
    g.beginPath();
    g.moveTo(x, y - 5);
    g.lineTo(x + 2.5, y);
    g.lineTo(x, y + 3);
    g.lineTo(x - 2.5, y);
    g.fill();
  }
}

function drawDuck(g: CanvasRenderingContext2D, w: number, h: number, body: string, acc?: string): void {
  // Glow-shell preview: spiral sea-snail shell
  drawTileBg(g, w, h);
  const cx = w / 2;
  const cy = h / 2 + 4;
  g.fillStyle = 'rgba(56,224,232,0.25)';
  g.beginPath();
  g.arc(cx, cy, 30, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = body;
  g.strokeStyle = acc ?? '#8a6a9a';
  g.lineWidth = 2.5;
  g.beginPath();
  g.ellipse(cx, cy, 22, 18, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  for (let t = 0; t < Math.PI * 5; t += 0.2) {
    const r = 18 - t * 1.05;
    const x = cx + Math.cos(t) * r;
    const y = cy - 2 + Math.sin(t) * r * 0.85;
    if (t === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
}

const ITEMS: ShopItem[] = [
  // === GLOW-SHELLS ===
  {
    id: 'duck-classic',
    cat: 'duck',
    name: 'Moon Shell',
    price: 0,
    desc: 'Pale pearly spiral shell that glows cyan when full.',
    draw(g, w, h) {
      drawDuck(g, w, h, '#f4e6ff');
    },
  },
  {
    id: 'duck-pirate',
    cat: 'duck',
    name: 'Coral Stripe',
    price: 35,
    desc: 'Peach shell banded with cream stripes.',
    draw(g, w, h) {
      drawDuck(g, w, h, '#ff8a5a', '#fff4e0');
    },
  },
  {
    id: 'duck-royal',
    cat: 'duck',
    name: 'Sunken Gold',
    price: 65,
    desc: 'A gilded treasure shell from a lost grotto.',
    draw(g, w, h) {
      drawDuck(g, w, h, '#ffd04a', '#9a6a0a');
    },
  },
  {
    id: 'duck-robo',
    cat: 'duck',
    name: 'Chrome Nautilus',
    price: 95,
    desc: 'Polished mirror-steel nautilus.',
    draw(g, w, h) {
      drawDuck(g, w, h, '#c8d4e0', '#475569');
    },
  },

  // === BASINS ===
  {
    id: 'tub-porcelain',
    cat: 'tub',
    name: 'Mossy Stone',
    price: 0,
    desc: 'Pip’s old mossy rock basin.',
    draw(g, w, h) {
      drawTileBg(g, w, h);
      g.fillStyle = '#8a8478';
      g.strokeStyle = '#64748b';
      g.lineWidth = 3;
      g.fillRect(24, 34, w - 48, 30);
      g.strokeRect(24, 34, w - 48, 30);
    },
  },
  {
    id: 'tub-wooden',
    cat: 'tub',
    name: 'Giant Clam',
    price: 60,
    desc: 'A pearly clam-shell pool.',
    draw(g, w, h) {
      drawTileBg(g, w, h);
      g.fillStyle = '#f0d8c8';
      g.strokeStyle = '#4a2b12';
      g.lineWidth = 3;
      g.fillRect(24, 34, w - 48, 30);
      g.strokeRect(24, 34, w - 48, 30);
    },
  },
  {
    id: 'tub-gold',
    cat: 'tub',
    name: 'Amethyst Geode',
    price: 115,
    desc: 'A cracked-open crystal geode, glittering purple.',
    draw(g, w, h) {
      drawTileBg(g, w, h);
      g.fillStyle = '#9a6aff';
      g.strokeStyle = '#92400e';
      g.lineWidth = 3;
      g.fillRect(24, 34, w - 48, 30);
      g.strokeRect(24, 34, w - 48, 30);
    },
  },

  // === GLOW-MOSS ===
  {
    id: 'curt-mint',
    cat: 'curtain',
    name: 'Mint Moss',
    price: 0,
    desc: 'Soft green glow-moss hanging over the basin.',
    draw(g, w, h) {
      drawTileBg(g, w, h);
      g.fillStyle = '#6ee8b0';
      g.fillRect(24, 14, w - 48, h - 24);
    },
  },
  {
    id: 'curt-ocean',
    cat: 'curtain',
    name: 'Deep Blue Moss',
    price: 45,
    desc: 'Cool blue bioluminescent moss.',
    draw(g, w, h) {
      drawTileBg(g, w, h);
      g.fillStyle = '#5ab8ff';
      g.fillRect(24, 14, w - 48, h - 24);
    },
  },
  {
    id: 'curt-rubber',
    cat: 'curtain',
    name: 'Ember Moss',
    price: 70,
    desc: 'Warm amber moss that glows like lanterns.',
    draw(g, w, h) {
      drawTileBg(g, w, h);
      g.fillStyle = '#ffc85a';
      g.fillRect(24, 14, w - 48, h - 24);
    },
  },

  // === BUBBLES & UTILITIES ===
  {
    id: 'bub-soap',
    cat: 'vfx',
    name: 'Spring Bubbles',
    price: 0,
    desc: 'Clear spring-water bubbles when Pip is happy.',
    draw(g, w, h) {
      drawTileBg(g, w, h);
      g.fillStyle = 'rgba(40,204,255,0.45)';
      for (const [x, y, r] of [[44, 48, 12], [72, 34, 16], [92, 54, 10]]) {
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
    },
  },
  {
    id: 'bub-rainbow',
    cat: 'vfx',
    name: 'Prism Bubbles',
    price: 55,
    desc: 'Pastel rainbow bubbles during the splash.',
    draw(g, w, h) {
      drawTileBg(g, w, h);
      const cols = ['#ff6b9d', '#ffd23f', '#38bdf8'];
      [[42, 48, 12], [68, 34, 15], [92, 50, 11]].forEach(([x, y, r], i) => {
        g.fillStyle = cols[i];
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      });
    },
  },
  {
    id: 'util-hint',
    cat: 'vfx',
    name: 'Dig Blueprint',
    price: 35,
    desc: 'Unlocks the HUD Blueprint Guide showing the optimal tunnel path!',
    draw(g, w, h) {
      g.fillStyle = '#1e3a5f';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#60d8ff';
      g.lineWidth = 3;
      g.setLineDash([6, 4]);
      g.beginPath();
      g.moveTo(22, 18);
      g.quadraticCurveTo(w / 2, 44, w - 24, h - 18);
      g.stroke();
      g.setLineDash([]);
    },
  },
];

export const WMW_SHOP_SPEC: ShopSpec = {
  currency: 'Drops',
  categories: [
    { id: 'duck', label: 'Shells' },
    { id: 'tub', label: 'Basins' },
    { id: 'curtain', label: 'Moss' },
    { id: 'vfx', label: 'Suds & Hints' },
  ],
  items: ITEMS,
  defaults: ['duck-classic', 'tub-porcelain', 'curt-mint', 'bub-soap'],
  roulette: { price: 70 },
};

export function getEquippedDuck(): DuckSkinId {
  return shop.equipped(WMW_GAME_ID, WMW_SHOP_SPEC, 'duck') as DuckSkinId;
}

export function getEquippedTub(): TubSkinId {
  return shop.equipped(WMW_GAME_ID, WMW_SHOP_SPEC, 'tub') as TubSkinId;
}

export function getEquippedCurtain(): CurtainSkinId {
  return shop.equipped(WMW_GAME_ID, WMW_SHOP_SPEC, 'curtain') as CurtainSkinId;
}

export function getEquippedBubbleColor(): number {
  return shop.equipped(WMW_GAME_ID, WMW_SHOP_SPEC, 'vfx') === 'bub-rainbow' ? 0xff78c8 : 0x67e8ff;
}

export function ownsDigHint(): boolean {
  const item = ITEMS.find((i) => i.id === 'util-hint');
  return item ? shop.owns(WMW_GAME_ID, WMW_SHOP_SPEC, item) : false;
}
