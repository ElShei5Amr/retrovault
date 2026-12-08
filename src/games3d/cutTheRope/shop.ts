import { shop } from '../../engine/shop';
import type { ShopItem, ShopSpec } from '../../engine/types';
import type { OmNomHatId } from './snapperRig';
import type { CandySkinId } from './props3d';

export const CTR_GAME_ID = 'cut-the-rope-3d';

export type SliceTrailStyle = 'silver' | 'rainbow' | 'lightning' | 'sparkles';

function drawBg(g: CanvasRenderingContext2D, w: number, h: number, top = '#d9ab75', bot = '#a67443'): void {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bot);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(84,48,20,0.12)';
  for (let y = 0; y < h; y += 8) g.fillRect(0, y, w, 2);
}

const ITEMS: ShopItem[] = [
  // === CANDY SKINS ===
  {
    id: 'candy-swirl',
    cat: 'candy',
    name: 'Peppermint Swirl',
    price: 0,
    desc: 'Classic glossy red & cream swirled hard candy.',
    draw(g, w, h) {
      drawBg(g, w, h);
      g.save();
      g.translate(w / 2, h / 2);
      g.fillStyle = '#e8263b';
      g.beginPath();
      g.arc(0, 0, 26, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#fff5e4';
      g.lineWidth = 4.5;
      g.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        g.save();
        g.rotate((i * Math.PI) / 2);
        g.beginPath();
        g.arc(9, 0, 12, 0, Math.PI * 1.15);
        g.stroke();
        g.restore();
      }
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.beginPath();
      g.ellipse(-8, -10, 7, 4, -0.5, 0, Math.PI * 2);
      g.fill();
      g.restore();
    },
  },
  {
    id: 'candy-donut',
    cat: 'candy',
    name: 'Frosted Donut',
    price: 60,
    desc: 'Pink glazed 3D donut topped with rainbow sprinkles.',
    draw(g, w, h) {
      drawBg(g, w, h, '#e8c49a', '#b68352');
      g.save();
      g.translate(w / 2, h / 2);
      g.strokeStyle = '#d99b52';
      g.lineWidth = 15;
      g.beginPath();
      g.arc(0, 0, 19, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = '#ff6fa8';
      g.lineWidth = 11;
      g.beginPath();
      g.arc(0, -1, 19, 0, Math.PI * 2);
      g.stroke();
      const cols = ['#ffe045', '#38bdf8', '#72f058', '#ffffff'];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.fillStyle = cols[i % cols.length];
        g.fillRect(Math.cos(a) * 19 - 2, Math.sin(a) * 19 - 2, 5, 2.5);
      }
      g.restore();
    },
  },
  {
    id: 'candy-cupcake',
    cat: 'candy',
    name: 'Berry Cupcake',
    price: 95,
    desc: 'Fluted golden cup, strawberry swirl & cherry on top.',
    draw(g, w, h) {
      drawBg(g, w, h, '#f2d0a8', '#b88254');
      g.save();
      g.translate(w / 2, h / 2 + 6);
      g.fillStyle = '#f4b942';
      g.beginPath();
      g.moveTo(-16, 0);
      g.lineTo(16, 0);
      g.lineTo(11, 20);
      g.lineTo(-11, 20);
      g.closePath();
      g.fill();
      g.fillStyle = '#ffb8d8';
      g.beginPath();
      g.arc(0, -2, 18, Math.PI, 0);
      g.fill();
      g.beginPath();
      g.arc(0, -13, 11, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#dc1e34';
      g.beginPath();
      g.arc(0, -24, 6, 0, Math.PI * 2);
      g.fill();
      g.restore();
    },
  },
  {
    id: 'candy-melon',
    cat: 'candy',
    name: 'Juicy Melon',
    price: 130,
    desc: 'Glossy striped watermelon wedge with dark seeds.',
    draw(g, w, h) {
      drawBg(g, w, h, '#e2be8a', '#9c6e3c');
      g.save();
      g.translate(w / 2, h / 2 + 8);
      g.fillStyle = '#2ca83c';
      g.beginPath();
      g.arc(0, 0, 26, Math.PI, 0, true);
      g.closePath();
      g.fill();
      g.fillStyle = '#ff3b52';
      g.beginPath();
      g.arc(0, -2, 21, Math.PI, 0, true);
      g.closePath();
      g.fill();
      g.fillStyle = '#1b1512';
      for (const [sx, sy] of [[-9, 6], [0, 10], [9, 6], [-4, 2], [5, 2]]) {
        g.beginPath();
        g.ellipse(sx, sy, 2, 3, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    },
  },
  {
    id: 'candy-crystal',
    cat: 'candy',
    name: 'Prism Crystal',
    price: 180,
    desc: 'Faceted glowing gem candy with sparkling bloom.',
    draw(g, w, h) {
      drawBg(g, w, h, '#3d5878', '#1a2738');
      g.save();
      g.translate(w / 2, h / 2);
      g.fillStyle = '#5be8ff';
      g.beginPath();
      g.moveTo(0, -26);
      g.lineTo(22, -8);
      g.lineTo(14, 22);
      g.lineTo(-14, 22);
      g.lineTo(-22, -8);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.beginPath();
      g.moveTo(0, -26);
      g.lineTo(22, -8);
      g.lineTo(0, 4);
      g.closePath();
      g.fill();
      g.restore();
    },
  },

  // === SLICE TRAILS ===
  {
    id: 'slice-silver',
    cat: 'trail',
    name: 'Crisp Ribbon',
    price: 0,
    desc: 'Warm luminous cream-gold slicing arc.',
    draw(g, w, h) {
      drawBg(g, w, h, '#5a3d28', '#2f1e12');
      g.strokeStyle = '#fff5d6';
      g.lineWidth = 6;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(16, h - 18);
      g.quadraticCurveTo(w / 2, 16, w - 16, 22);
      g.stroke();
    },
  },
  {
    id: 'slice-rainbow',
    cat: 'trail',
    name: 'Candy Rainbow',
    price: 75,
    desc: 'Vibrant 6-band rainbow swipe ribbon.',
    draw(g, w, h) {
      drawBg(g, w, h, '#4c345c', '#21152c');
      const cols = ['#ff4d6d', '#ff9e2c', '#ffe045', '#52e062', '#38bdf8', '#a855f7'];
      cols.forEach((c, i) => {
        g.strokeStyle = c;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(14, h - 14 - i * 3);
        g.quadraticCurveTo(w / 2, 18 + i * 2.5, w - 14, 18 + i * 3);
        g.stroke();
      });
    },
  },
  {
    id: 'slice-lightning',
    cat: 'trail',
    name: 'Spark Bolt',
    price: 115,
    desc: 'Jagged electric cyan bolt trail with crackle sparks.',
    draw(g, w, h) {
      drawBg(g, w, h, '#1c2c44', '#0c1522');
      g.strokeStyle = '#5be8ff';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(16, h - 18);
      g.lineTo(44, 44);
      g.lineTo(58, 52);
      g.lineTo(86, 24);
      g.lineTo(w - 16, 20);
      g.stroke();
    },
  },
  {
    id: 'slice-sparkles',
    cat: 'trail',
    name: 'Fairy Dust',
    price: 140,
    desc: 'Gold & rose glitter trail emitting floating sparkles.',
    draw(g, w, h) {
      drawBg(g, w, h, '#4f2848', '#221024');
      g.strokeStyle = '#ffd23f';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(16, h - 20);
      g.quadraticCurveTo(w / 2, 16, w - 16, 26);
      g.stroke();
      g.fillStyle = '#fff5b0';
      for (const [x, y] of [[34, 48], [62, 26], [88, 34], [104, 22]]) {
        g.beginPath();
        g.arc(x, y, 3, 0, Math.PI * 2);
        g.fill();
      }
    },
  },

  // === NIB 3D HATS ===
  {
    id: 'om-none',
    cat: 'hat',
    name: 'Bare Leaf',
    price: 0,
    desc: 'Just Nib and that curly tendril.',
    draw(g, w, h) {
      drawBg(g, w, h);
      g.fillStyle = '#67cc36';
      g.beginPath();
      g.arc(w / 2, h - 14, 24, Math.PI, 0);
      g.fill();
      g.strokeStyle = '#54b428';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(w / 2, h - 38);
      g.quadraticCurveTo(w / 2 + 8, 22, w / 2 - 4, 16);
      g.stroke();
      g.beginPath();
      g.arc(w / 2 - 4, 16, 6, 0, Math.PI * 2);
      g.fill();
    },
  },
  {
    id: 'om-party',
    cat: 'hat',
    name: 'Birthday Cone',
    price: 65,
    desc: 'Festive pink 3D party hat with gold trim & pom-pom.',
    draw(g, w, h) {
      drawBg(g, w, h);
      g.fillStyle = '#67cc36';
      g.beginPath();
      g.arc(w / 2, h - 10, 22, Math.PI, 0);
      g.fill();
      g.fillStyle = '#ff4d79';
      g.beginPath();
      g.moveTo(w / 2 - 18, h - 28);
      g.lineTo(w / 2 + 18, h - 28);
      g.lineTo(w / 2 + 4, 14);
      g.closePath();
      g.fill();
      g.fillStyle = '#38bdf8';
      g.beginPath();
      g.arc(w / 2 + 4, 14, 6, 0, Math.PI * 2);
      g.fill();
    },
  },
  {
    id: 'om-chef',
    cat: 'hat',
    name: 'Pastry Chef Toque',
    price: 110,
    desc: 'Puffy white 3D chef hat that bobs when Nib chomps.',
    draw(g, w, h) {
      drawBg(g, w, h);
      g.fillStyle = '#67cc36';
      g.beginPath();
      g.arc(w / 2, h - 10, 22, Math.PI, 0);
      g.fill();
      g.fillStyle = '#fffaf2';
      g.fillRect(w / 2 - 17, h - 42, 34, 14);
      for (const [x, y] of [[-12, -46], [0, -52], [12, -46]]) {
        g.beginPath();
        g.arc(w / 2 + x, h + y, 12, 0, Math.PI * 2);
        g.fill();
      }
    },
  },
  {
    id: 'om-wizard',
    cat: 'hat',
    name: 'Starry Wizard Hat',
    price: 160,
    desc: 'Midnight-blue 3D wizard hat with gleaming gold band.',
    draw(g, w, h) {
      drawBg(g, w, h, '#485284', '#23284a');
      g.fillStyle = '#67cc36';
      g.beginPath();
      g.arc(w / 2, h - 10, 20, Math.PI, 0);
      g.fill();
      g.fillStyle = '#1d2b6c';
      g.beginPath();
      g.ellipse(w / 2, h - 28, 28, 7, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(w / 2 - 17, h - 28);
      g.lineTo(w / 2 + 17, h - 28);
      g.lineTo(w / 2 - 6, 12);
      g.closePath();
      g.fill();
      g.fillStyle = '#ffcf40';
      g.fillRect(w / 2 - 14, h - 34, 28, 5);
    },
  },

  // === POWER-UPS ===
  {
    id: 'pwr-telekinesis',
    cat: 'power',
    name: 'Telekinesis Nudge',
    price: 45,
    desc: 'Unlocks the HUD Telekinesis wand: nudge the candy gently in mid-air!',
    draw(g, w, h) {
      drawBg(g, w, h, '#3a2c66', '#1c1238');
      g.strokeStyle = '#a855f7';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(w / 2, h / 2, 22, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = '#38bdf8';
      g.beginPath();
      g.arc(w / 2, h / 2, 13, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#e8263b';
      g.beginPath();
      g.arc(w / 2, h / 2, 7, 0, Math.PI * 2);
      g.fill();
    },
  },
  {
    id: 'pwr-fireflies',
    cat: 'power',
    name: 'Hint Fireflies',
    price: 35,
    desc: 'Unlocks glowing 3D fireflies that highlight the target rope or gadget!',
    draw(g, w, h) {
      drawBg(g, w, h, '#284032', '#101d16');
      for (const [x, y, r] of [[42, 46, 5], [68, 28, 7], [94, 48, 5], [64, 56, 4]]) {
        g.fillStyle = 'rgba(255,224,72,0.35)';
        g.beginPath();
        g.arc(x, y, r * 2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fff59d';
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
    },
  },
];

export const CTR_SHOP_SPEC: ShopSpec = {
  currency: 'Candy Coins',
  categories: [
    { id: 'candy', label: 'Candy Skins' },
    { id: 'trail', label: 'Slice Trails' },
    { id: 'hat', label: 'Nib Hats' },
    { id: 'power', label: 'Power-Ups' },
  ],
  items: ITEMS,
  defaults: ['candy-swirl', 'slice-silver', 'om-none'],
  roulette: { price: 85 },
};

export function getEquippedCandySkin(): CandySkinId {
  return shop.equipped(CTR_GAME_ID, CTR_SHOP_SPEC, 'candy') as CandySkinId;
}

export function getEquippedSliceStyle(): SliceTrailStyle {
  const id = shop.equipped(CTR_GAME_ID, CTR_SHOP_SPEC, 'trail');
  if (id === 'slice-rainbow') return 'rainbow';
  if (id === 'slice-lightning') return 'lightning';
  if (id === 'slice-sparkles') return 'sparkles';
  return 'silver';
}

export function getEquippedOmNomHat(): OmNomHatId {
  return shop.equipped(CTR_GAME_ID, CTR_SHOP_SPEC, 'hat') as OmNomHatId;
}

export function ownsPowerUp(id: 'pwr-telekinesis' | 'pwr-fireflies'): boolean {
  const item = ITEMS.find((i) => i.id === id);
  return item ? shop.owns(CTR_GAME_ID, CTR_SHOP_SPEC, item) : false;
}
