import { shop } from '../../engine/shop';
import type { ShopItem, ShopSpec } from '../../engine/types';
import type { FancyHatId, PantsSkinId, PencilSkinId } from './heroRig';

export const FP_GAME_ID = 'fancy-pants-3d';

function drawPaperBg(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#f6f1e3';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c4d8ee';
  g.lineWidth = 1;
  for (let y = 14; y < h; y += 16) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(w, y);
    g.stroke();
  }
}

function drawPantsSwatch(g: CanvasRenderingContext2D, w: number, h: number, fill: string | CanvasGradient): void {
  drawPaperBg(g, w, h);
  g.save();
  g.translate(w / 2, h / 2);
  g.fillStyle = fill;
  g.strokeStyle = '#141418';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-18, -22);
  g.lineTo(18, -22);
  g.lineTo(28, 24);
  g.lineTo(6, 24);
  g.lineTo(0, 2);
  g.lineTo(-6, 24);
  g.lineTo(-28, 24);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}

const ITEMS: ShopItem[] = [
  // === FLOWING 3D PANTS ===
  {
    id: 'pants-orange',
    cat: 'pants',
    name: 'Teal Track',
    price: 0,
    desc: 'Teal track pants with twin white stripes.',
    draw(g, w, h) {
      drawPantsSwatch(g, w, h, '#ff6a1a');
    },
  },
  {
    id: 'pants-flame',
    cat: 'pants',
    name: 'Heat Wave',
    price: 65,
    desc: 'Blazing orange-to-gold flame cloth weave.',
    draw(g, w, h) {
      const gr = g.createLinearGradient(0, 16, 0, h - 16);
      gr.addColorStop(0, '#ff2e14');
      gr.addColorStop(0.6, '#ff8a14');
      gr.addColorStop(1, '#ffe44d');
      drawPantsSwatch(g, w, h, gr);
    },
  },
  {
    id: 'pants-camo',
    cat: 'pants',
    name: 'Urban Camo',
    price: 90,
    desc: 'Olive & sage cargo camo.',
    draw(g, w, h) {
      drawPantsSwatch(g, w, h, '#5c7844');
    },
  },
  {
    id: 'pants-galaxy',
    cat: 'pants',
    name: 'Night Sky',
    price: 130,
    desc: 'Starfield indigo & violet cosmos fabric.',
    draw(g, w, h) {
      const gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, '#16113a');
      gr.addColorStop(0.5, '#6d28d9');
      gr.addColorStop(1, '#0ea5e9');
      drawPantsSwatch(g, w, h, gr);
    },
  },
  {
    id: 'pants-neon',
    cat: 'pants',
    name: 'Neon Rave',
    price: 175,
    desc: 'Glowing cyan & magenta club print.',
    draw(g, w, h) {
      const gr = g.createLinearGradient(0, 0, w, h);
      gr.addColorStop(0, '#00f5ff');
      gr.addColorStop(0.5, '#ff2ef5');
      gr.addColorStop(1, '#d4ff00');
      drawPantsSwatch(g, w, h, gr);
    },
  },

  // === WEARABLE 3D HATS ===
  {
    id: 'hat-none',
    cat: 'hat',
    name: 'Hoodie Up',
    price: 0,
    desc: 'The trusty yellow hood.',
    draw(g, w, h) {
      drawPaperBg(g, w, h);
      g.fillStyle = '#141418';
      g.beginPath();
      g.arc(w / 2, h / 2 + 12, 16, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(w / 2 - 14, h / 2);
      g.lineTo(w / 2 - 6, 16);
      g.lineTo(w / 2 + 2, h / 2 - 4);
      g.lineTo(w / 2 + 10, 14);
      g.lineTo(w / 2 + 16, h / 2);
      g.fill();
    },
  },
  {
    id: 'hat-beanie',
    cat: 'hat',
    name: 'Slouch Beanie',
    price: 60,
    desc: 'Cozy cobalt knit 3D beanie with gold pom.',
    draw(g, w, h) {
      drawPaperBg(g, w, h);
      g.fillStyle = '#2563eb';
      g.beginPath();
      g.arc(w / 2, h / 2 + 12, 22, Math.PI, 0);
      g.fill();
      g.fillStyle = '#facc15';
      g.beginPath();
      g.arc(w / 2, h / 2 - 14, 7, 0, Math.PI * 2);
      g.fill();
    },
  },
  {
    id: 'hat-pirate',
    cat: 'hat',
    name: 'Tricorn Pirate',
    price: 110,
    desc: 'Black tricorn with gold trim.',
    draw(g, w, h) {
      drawPaperBg(g, w, h);
      g.fillStyle = '#18181f';
      g.beginPath();
      g.moveTo(w / 2 - 28, h / 2 + 14);
      g.lineTo(w / 2, 18);
      g.lineTo(w / 2 + 28, h / 2 + 14);
      g.closePath();
      g.fill();
      g.fillStyle = '#f7c948';
      g.fillRect(w / 2 - 20, h / 2 + 8, 40, 5);
    },
  },
  {
    id: 'hat-crown',
    cat: 'hat',
    name: 'Rooftop Crown',
    price: 185,
    desc: 'A tilted gold crown for the king of the skyline.',
    draw(g, w, h) {
      drawPaperBg(g, w, h);
      g.fillStyle = '#ffd236';
      g.strokeStyle = '#141418';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(w / 2 - 22, h / 2 + 16);
      g.lineTo(w / 2 - 24, 22);
      g.lineTo(w / 2 - 10, 36);
      g.lineTo(w / 2, 18);
      g.lineTo(w / 2 + 10, 36);
      g.lineTo(w / 2 + 24, 22);
      g.lineTo(w / 2 + 22, h / 2 + 16);
      g.closePath();
      g.fill();
      g.stroke();
    },
  },

  // === SPRINT INK TRAILS ===
  {
    id: 'trail-ink',
    cat: 'trail',
    name: 'Paint Drips',
    price: 0,
    desc: 'Paint droplets trailing high-speed runs.',
    draw(g, w, h) {
      drawPaperBg(g, w, h);
      g.strokeStyle = '#141418';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(16, h - 22);
      g.quadraticCurveTo(w / 2, 18, w - 16, 26);
      g.stroke();
    },
  },
  {
    id: 'trail-gold',
    cat: 'trail',
    name: 'Golden Ribbon',
    price: 95,
    desc: 'Luminous gold speed ribbon.',
    draw(g, w, h) {
      drawPaperBg(g, w, h);
      g.strokeStyle = '#f59e0b';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(16, h - 22);
      g.quadraticCurveTo(w / 2, 18, w - 16, 26);
      g.stroke();
    },
  },
  {
    id: 'trail-rainbow',
    cat: 'trail',
    name: 'Prism Marker',
    price: 145,
    desc: 'Rainbow chisel-marker streaks when carving slopes.',
    draw(g, w, h) {
      drawPaperBg(g, w, h);
      ['#ff4d6d', '#ff9e2c', '#38bdf8', '#a855f7'].forEach((c, i) => {
        g.strokeStyle = c;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(14, h - 14 - i * 4);
        g.quadraticCurveTo(w / 2, 16 + i * 3, w - 14, 20 + i * 4);
        g.stroke();
      });
    },
  },

  // === PENCIL / WEAPON SKINS ===
  {
    id: 'pencil-hb',
    cat: 'pencil',
    name: 'Paint Marker',
    price: 0,
    desc: 'Fat yellow paint marker slung on your back.',
    draw(g, w, h) {
      drawPaperBg(g, w, h);
      g.save();
      g.translate(w / 2, h / 2);
      g.rotate(-0.45);
      g.fillStyle = '#f7c948';
      g.fillRect(-34, -6, 56, 12);
      g.fillStyle = '#f472b6';
      g.fillRect(-44, -6, 10, 12);
      g.fillStyle = '#141418';
      g.beginPath();
      g.moveTo(22, -6);
      g.lineTo(38, 0);
      g.lineTo(22, 6);
      g.closePath();
      g.fill();
      g.restore();
    },
  },
  {
    id: 'pencil-brush',
    cat: 'pencil',
    name: 'Mural Brush',
    price: 110,
    desc: 'A long mural brush strapped to your back.',
    draw(g, w, h) {
      drawPaperBg(g, w, h);
      g.save();
      g.translate(w / 2, h / 2);
      g.rotate(-0.45);
      g.fillStyle = '#c99652';
      g.fillRect(-38, -5, 58, 10);
      g.fillStyle = '#141418';
      g.beginPath();
      g.moveTo(20, -7);
      g.quadraticCurveTo(42, 0, 20, 7);
      g.closePath();
      g.fill();
      g.restore();
    },
  },
  {
    id: 'pencil-fountain',
    cat: 'pencil',
    name: 'Gold Tagger',
    price: 165,
    desc: 'Sleek charcoal & gleaming brass fountain pen.',
    draw(g, w, h) {
      drawPaperBg(g, w, h);
      g.save();
      g.translate(w / 2, h / 2);
      g.rotate(-0.45);
      g.fillStyle = '#1f2937';
      g.fillRect(-38, -6, 58, 12);
      g.fillStyle = '#ffd236';
      g.beginPath();
      g.moveTo(20, -6);
      g.lineTo(40, 0);
      g.lineTo(20, 6);
      g.closePath();
      g.fill();
      g.restore();
    },
  },
];

export const FP_SHOP_SPEC: ShopSpec = {
  currency: 'Sparks',
  categories: [
    { id: 'pants', label: 'Pants' },
    { id: 'hat', label: '3D Hats' },
    { id: 'trail', label: 'Trails' },
    { id: 'pencil', label: 'Back Gear' },
  ],
  items: ITEMS,
  defaults: ['pants-orange', 'hat-none', 'trail-ink', 'pencil-hb'],
  roulette: { price: 80 },
};

export function getEquippedPants(): PantsSkinId {
  return shop.equipped(FP_GAME_ID, FP_SHOP_SPEC, 'pants') as PantsSkinId;
}

export function getEquippedFancyHat(): FancyHatId {
  return shop.equipped(FP_GAME_ID, FP_SHOP_SPEC, 'hat') as FancyHatId;
}

export function getEquippedFancyTrail(): 'silver' | 'rainbow' | 'sparkles' {
  const id = shop.equipped(FP_GAME_ID, FP_SHOP_SPEC, 'trail');
  if (id === 'trail-rainbow') return 'rainbow';
  if (id === 'trail-gold') return 'sparkles';
  return 'silver';
}

export function getEquippedPencil(): PencilSkinId {
  return shop.equipped(FP_GAME_ID, FP_SHOP_SPEC, 'pencil') as PencilSkinId;
}
