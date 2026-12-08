import { shop } from '../../engine/shop';
import type { ShopItem, ShopSpec } from '../../engine/types';
import type { FishSkinId } from './fishRig';
import type { ReefBiomeId } from './reefWorld';

export const FF_GAME_ID = 'feeding-frenzy-3d';

function drawOceanBg(g: CanvasRenderingContext2D, w: number, h: number, top = '#1492b8', bot = '#052b44'): void {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bot);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
}

function drawFishPreview(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  body: string,
  fin: string,
  stripe?: string,
  lure?: boolean,
): void {
  const cx = w / 2 + 4;
  const cy = h / 2;
  g.fillStyle = fin;
  g.beginPath();
  g.moveTo(cx - 22, cy);
  g.lineTo(cx - 38, cy - 16);
  g.lineTo(cx - 35, cy + 16);
  g.closePath();
  g.fill();

  g.fillStyle = body;
  g.beginPath();
  g.ellipse(cx, cy, 24, 15, 0, 0, Math.PI * 2);
  g.fill();

  if (stripe) {
    g.fillStyle = stripe;
    g.fillRect(cx - 6, cy - 14, 5, 28);
    g.fillRect(cx + 6, cy - 12, 4, 24);
  }
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(cx + 12, cy - 4, 4.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#111';
  g.beginPath();
  g.arc(cx + 13.5, cy - 4, 2.2, 0, Math.PI * 2);
  g.fill();

  if (lure) {
    g.strokeStyle = '#60a5fa';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx + 12, cy - 12);
    g.quadraticCurveTo(cx + 28, cy - 24, cx + 32, cy - 10);
    g.stroke();
    g.fillStyle = '#67ffff';
    g.beginPath();
    g.arc(cx + 32, cy - 10, 4.5, 0, Math.PI * 2);
    g.fill();
  }
}

const ITEMS: ShopItem[] = [
  // === PLAYABLE 3D FISH SKINS ===
  {
    id: 'fish-clown',
    cat: 'fish',
    name: 'Coral Clownfish',
    price: 0,
    desc: 'Classic bright orange & white reef hero.',
    draw(g, w, h) {
      drawOceanBg(g, w, h);
      drawFishPreview(g, w, h, '#ff6e1e', '#ff9238', '#ffffff');
    },
  },
  {
    id: 'fish-koi',
    cat: 'fish',
    name: 'Golden Koi',
    price: 45,
    desc: 'Flowing silk tail & shimmering metallic gold scales.',
    draw(g, w, h) {
      drawOceanBg(g, w, h, '#198ca8', '#06314a');
      drawFishPreview(g, w, h, '#ffc42e', '#fff0b3', '#e64522');
    },
  },
  {
    id: 'fish-angler',
    cat: 'fish',
    name: 'Abyssal Angler',
    price: 85,
    desc: 'Toothy deep-sea hunter with glowing forehead lure.',
    draw(g, w, h) {
      drawOceanBg(g, w, h, '#0b224a', '#030a1a');
      drawFishPreview(g, w, h, '#263458', '#38d9f8', undefined, true);
    },
  },
  {
    id: 'fish-cyber',
    cat: 'fish',
    name: 'Cyber-Fin Mk.II',
    price: 130,
    desc: 'Brushed titanium scales with glowing aqua plasma fins.',
    draw(g, w, h) {
      drawOceanBg(g, w, h, '#13314a', '#061422');
      drawFishPreview(g, w, h, '#8ea4bd', '#22e8ff', '#22e8ff');
    },
  },

  // === PERMANENT STAT UPGRADES ===
  {
    id: 'upg-dash',
    cat: 'upgrade',
    name: 'Turbo Tail Dash',
    price: 40,
    desc: '+30% Suction-Dash speed & faster stamina recharge.',
    draw(g, w, h) {
      drawOceanBg(g, w, h, '#0e7490', '#062c3a');
      g.strokeStyle = '#fde047';
      g.lineWidth = 4;
      for (const y of [28, 42, 56]) {
        g.beginPath();
        g.moveTo(22, y);
        g.lineTo(w - 28, y);
        g.stroke();
      }
      g.fillStyle = '#fde047';
      g.beginPath();
      g.moveTo(w - 20, 42);
      g.lineTo(w - 38, 28);
      g.lineTo(w - 38, 56);
      g.closePath();
      g.fill();
    },
  },
  {
    id: 'upg-bite',
    cat: 'upgrade',
    name: 'Mega Suction Gulp',
    price: 50,
    desc: '+35% Bite Radius & stronger suction-vortex pull!',
    draw(g, w, h) {
      drawOceanBg(g, w, h, '#0d6884', '#052838');
      g.strokeStyle = '#67e8f9';
      g.lineWidth = 3;
      for (const r of [14, 24, 34]) {
        g.beginPath();
        g.arc(w / 2, h / 2, r, -0.7, 0.7);
        g.stroke();
      }
    },
  },
  {
    id: 'upg-frenzy',
    cat: 'upgrade',
    name: 'Hyper Frenzy Aura',
    price: 55,
    desc: '+45% Frenzy combo timer & bonus pearl drops!',
    draw(g, w, h) {
      drawOceanBg(g, w, h, '#7c2d12', '#2e1008');
      g.fillStyle = '#ffd23f';
      g.beginPath();
      g.arc(w / 2, h / 2, 22, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff8dc';
      g.font = 'bold 20px sans-serif';
      g.textAlign = 'center';
      g.fillText('2X', w / 2, h / 2 + 7);
    },
  },
  {
    id: 'upg-magnet',
    cat: 'upgrade',
    name: 'Pearl Magnet',
    price: 60,
    desc: 'Automatically pulls nearby clam Golden Pearls to you!',
    draw(g, w, h) {
      drawOceanBg(g, w, h, '#1d4ed8', '#0a1c4d');
      g.fillStyle = '#fff2c2';
      g.beginPath();
      g.arc(w / 2, h / 2, 16, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#facc15';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(w / 2, h / 2, 26, 0, Math.PI * 2);
      g.stroke();
    },
  },

  // === REEF BIOMES ===
  {
    id: 'bio-lagoon',
    cat: 'biome',
    name: 'Coral Lagoon',
    price: 0,
    desc: 'Sunlit turquoise coral reef & bright sunbeams.',
    draw(g, w, h) {
      drawOceanBg(g, w, h, '#1bb4d8', '#084c66');
      g.fillStyle = '#e5d0a1';
      g.fillRect(0, h - 18, w, 18);
      g.fillStyle = '#ff6b8a';
      g.fillRect(22, h - 38, 12, 22);
      g.fillStyle = '#38d9c8';
      g.fillRect(w - 38, h - 42, 14, 26);
    },
  },
  {
    id: 'bio-wreck',
    cat: 'biome',
    name: 'Sunken Shipwreck',
    price: 70,
    desc: 'Amber-lit sunken galleon with extra treasure clams.',
    draw(g, w, h) {
      drawOceanBg(g, w, h, '#0e6670', '#042429');
      g.fillStyle = '#5c3e26';
      g.fillRect(28, h - 38, 76, 22);
      g.fillRect(62, 12, 8, 42);
      g.fillStyle = '#facc15';
      g.beginPath();
      g.arc(46, h - 14, 6, 0, Math.PI * 2);
      g.fill();
    },
  },
  {
    id: 'bio-abyss',
    cat: 'biome',
    name: 'Deep Abyss',
    price: 110,
    desc: 'Bioluminescent deep sea with 1.5x pearl payout!',
    draw(g, w, h) {
      drawOceanBg(g, w, h, '#0b1e48', '#020714');
      g.fillStyle = '#38f8ff';
      for (const [x, y] of [[30, 54], [66, 36], [96, 58]]) {
        g.beginPath();
        g.arc(x, y, 7, 0, Math.PI * 2);
        g.fill();
      }
    },
  },
];

export const FF_SHOP_SPEC: ShopSpec = {
  currency: 'Pearls',
  categories: [
    { id: 'fish', label: 'Fish Skins' },
    { id: 'upgrade', label: 'Upgrades' },
    { id: 'biome', label: 'Reef Biomes' },
  ],
  items: ITEMS,
  defaults: ['fish-clown', 'bio-lagoon'],
  roulette: { price: 75 },
};

export function getEquippedFishSkin(): FishSkinId {
  return shop.equipped(FF_GAME_ID, FF_SHOP_SPEC, 'fish') as FishSkinId;
}

export function getEquippedBiome(): ReefBiomeId {
  return shop.equipped(FF_GAME_ID, FF_SHOP_SPEC, 'biome') as ReefBiomeId;
}

export function ownsUpgrade(id: 'upg-dash' | 'upg-bite' | 'upg-frenzy' | 'upg-magnet'): boolean {
  const item = ITEMS.find((i) => i.id === id);
  return item ? shop.owns(FF_GAME_ID, FF_SHOP_SPEC, item) : false;
}
