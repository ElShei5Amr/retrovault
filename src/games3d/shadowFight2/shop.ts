import { shop } from '../../engine/shop';
import type { ShopItem, ShopSpec } from '../../engine/types';
import type { ArmorId, EnchantId, HelmId, WeaponId } from './fighterRig';

export const SF2_GAME_ID = 'shadow-fight-2-3d';

export type RangedId = 'rng-shuriken' | 'rng-kunai';
export type MagicId = 'mag-fireball' | 'mag-lightning';

export interface WeaponStats {
  dmg: number;
  range: number;
  speed: number;
  shockChance: number;
}

export const WEAPON_STATS: Record<WeaponId, WeaponStats> = {
  'wpn-knives': { dmg: 12, range: 1.75, speed: 1.15, shockChance: 0.1 },
  'wpn-sai': { dmg: 15, range: 1.95, speed: 1.32, shockChance: 0.16 },
  'wpn-nunchucks': { dmg: 18, range: 2.15, speed: 1.28, shockChance: 0.24 },
  'wpn-tonfa': { dmg: 21, range: 2.0, speed: 1.08, shockChance: 0.22 },
  'wpn-katana': { dmg: 25, range: 2.55, speed: 1.02, shockChance: 0.2 },
  'wpn-kusarigama': { dmg: 28, range: 3.15, speed: 0.94, shockChance: 0.26 },
};

function drawScrollBg(g: CanvasRenderingContext2D, w: number, h: number, glow = '#ff6b35'): void {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#3a1419');
  gr.addColorStop(1, '#120709');
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  g.fillStyle = glow;
  g.globalAlpha = 0.25;
  g.beginPath();
  g.arc(w / 2, h / 2, 28, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
}

const ITEMS: ShopItem[] = [
  // === WEAPONS ===
  {
    id: 'wpn-knives',
    cat: 'weapon',
    name: 'Iron Knives',
    price: 0,
    desc: 'Fast close-quarters starter blades. DMG 12.',
    draw(g, w, h) {
      drawScrollBg(g, w, h);
      g.strokeStyle = '#ffd29a';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(34, 62);
      g.lineTo(94, 22);
      g.stroke();
    },
  },
  {
    id: 'wpn-sai',
    cat: 'weapon',
    name: 'Twin Sai',
    price: 120,
    desc: 'Rapid piercing twin prongs. DMG 15 · Fast.',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#38bdf8');
      g.strokeStyle = '#e0f2fe';
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(30, 58);
      g.lineTo(98, 22);
      g.moveTo(52, 34);
      g.lineTo(66, 56);
      g.stroke();
    },
  },
  {
    id: 'wpn-nunchucks',
    cat: 'weapon',
    name: 'Dragon Nunchucks',
    price: 210,
    desc: 'Blistering flurry combos & high Shock disarm! DMG 18.',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#facc15');
      g.strokeStyle = '#fde68a';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(28, 60);
      g.lineTo(54, 24);
      g.moveTo(78, 24);
      g.lineTo(104, 60);
      g.stroke();
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(54, 24);
      g.lineTo(78, 24);
      g.stroke();
    },
  },
  {
    id: 'wpn-tonfa',
    cat: 'weapon',
    name: 'Ironwood Tonfa',
    price: 300,
    desc: 'Heavy guard-breaking batons. DMG 21.',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#fb923c');
      g.strokeStyle = '#fed7aa';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(28, 46);
      g.lineTo(104, 46);
      g.moveTo(46, 46);
      g.lineTo(46, 66);
      g.stroke();
    },
  },
  {
    id: 'wpn-katana',
    cat: 'weapon',
    name: 'Night Katana',
    price: 420,
    desc: 'Razor-long sweeping arcs & high crit power! DMG 25.',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#ff5a1f');
      g.strokeStyle = '#fff5e4';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(22, 64);
      g.quadraticCurveTo(66, 36, 112, 18);
      g.stroke();
    },
  },
  {
    id: 'wpn-kusarigama',
    cat: 'weapon',
    name: 'Chain Kusarigama',
    price: 560,
    desc: 'Longest reach sickle-and-chain whip! DMG 28.',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#a855f7');
      g.strokeStyle = '#e9d5ff';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(26, 60);
      g.lineTo(54, 28);
      g.lineTo(72, 34);
      g.quadraticCurveTo(92, 54, 108, 26);
      g.stroke();
    },
  },

  // === ARMOR ===
  {
    id: 'arm-gi',
    cat: 'armor',
    name: 'Apprentice Gi',
    price: 0,
    desc: 'Balanced lightweight martial silhouette.',
    draw(g, w, h) {
      drawScrollBg(g, w, h);
      g.fillStyle = '#09090e';
      g.strokeStyle = '#ff8c42';
      g.lineWidth = 2;
      g.fillRect(46, 22, 40, 44);
      g.strokeRect(46, 22, 40, 44);
    },
  },
  {
    id: 'arm-ronin',
    cat: 'armor',
    name: 'Ronin Brigandine',
    price: 190,
    desc: 'Layered shoulder plates (+20% defense).',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#f59e0b');
      g.fillStyle = '#0a0a10';
      g.strokeStyle = '#f59e0b';
      g.lineWidth = 2.5;
      g.fillRect(36, 22, 60, 44);
      g.strokeRect(36, 22, 60, 44);
    },
  },
  {
    id: 'arm-shogun',
    cat: 'armor',
    name: 'Demon Shogun Plate',
    price: 380,
    desc: 'Heavy warlord pauldrons (+40% defense).',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#ef4444');
      g.fillStyle = '#0a0a10';
      g.strokeStyle = '#ef4444';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(26, 28);
      g.lineTo(106, 28);
      g.lineTo(94, 68);
      g.lineTo(38, 68);
      g.closePath();
      g.fill();
      g.stroke();
    },
  },

  // === HELMS ===
  {
    id: 'hlm-headband',
    cat: 'helm',
    name: 'Cloth Headband',
    price: 0,
    desc: 'Flowing twin cloth tails.',
    draw(g, w, h) {
      drawScrollBg(g, w, h);
      g.fillStyle = '#0a0a10';
      g.strokeStyle = '#ff8c42';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(w / 2, h / 2, 18, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    },
  },
  {
    id: 'hlm-kasa',
    cat: 'helm',
    name: 'Bamboo Kasa',
    price: 160,
    desc: 'Wide conical ronin hat (+15% Shock resist).',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#fbbf24');
      g.fillStyle = '#0a0a10';
      g.strokeStyle = '#fbbf24';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(20, 56);
      g.lineTo(w / 2, 22);
      g.lineTo(w - 20, 56);
      g.closePath();
      g.fill();
      g.stroke();
    },
  },
  {
    id: 'hlm-kabuto',
    cat: 'helm',
    name: 'Crescent Kabuto',
    price: 340,
    desc: 'Horned samurai war crest (+35% head defense).',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#ff5a1f');
      g.fillStyle = '#0a0a10';
      g.strokeStyle = '#ff8c42';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(w / 2, 50, 20, Math.PI, 0);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(w / 2 - 14, 34);
      g.lineTo(w / 2 - 26, 14);
      g.moveTo(w / 2 + 14, 34);
      g.lineTo(w / 2 + 26, 14);
      g.stroke();
    },
  },

  // === RANGED & MAGIC ===
  {
    id: 'rng-shuriken',
    cat: 'ranged',
    name: 'Steel Shurikens',
    price: 0,
    desc: 'Fast spinning 4-point throwing stars.',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#94a3b8');
      g.fillStyle = '#e2e8f0';
      g.beginPath();
      g.moveTo(w / 2, 16);
      g.lineTo(w / 2 + 8, 36);
      g.lineTo(w / 2 + 26, 42);
      g.lineTo(w / 2 + 8, 48);
      g.lineTo(w / 2, 68);
      g.lineTo(w / 2 - 8, 48);
      g.lineTo(w / 2 - 26, 42);
      g.lineTo(w / 2 - 8, 36);
      g.closePath();
      g.fill();
    },
  },
  {
    id: 'rng-kunai',
    cat: 'ranged',
    name: 'Twin Kunai',
    price: 220,
    desc: 'High-velocity piercing kunai (+40% ranged dmg).',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#ff6b35');
      g.fillStyle = '#ffd29a';
      g.beginPath();
      g.moveTo(28, 42);
      g.lineTo(86, 28);
      g.lineTo(106, 42);
      g.lineTo(86, 56);
      g.closePath();
      g.fill();
    },
  },
  {
    id: 'mag-fireball',
    cat: 'magic',
    name: 'Ember Orb',
    price: 0,
    desc: 'Blazing fireball spell when the meter is full.',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#ff5a1f');
      g.fillStyle = '#ff6b24';
      g.beginPath();
      g.arc(w / 2, h / 2, 20, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fef08a';
      g.beginPath();
      g.arc(w / 2, h / 2, 10, 0, Math.PI * 2);
      g.fill();
    },
  },
  {
    id: 'mag-lightning',
    cat: 'magic',
    name: 'Storm Pillar',
    price: 290,
    desc: 'Sky-bolt strike that stuns and deals massive damage!',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#38bdf8');
      g.strokeStyle = '#7dd3fc';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(w / 2 + 8, 12);
      g.lineTo(w / 2 - 10, 42);
      g.lineTo(w / 2 + 8, 42);
      g.lineTo(w / 2 - 8, 72);
      g.stroke();
    },
  },

  // === WEAPON ENCHANTMENTS ===
  {
    id: 'enc-none',
    cat: 'enchant',
    name: 'Pure Steel',
    price: 0,
    desc: 'Clean glowing silver weapon-arc smear.',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#cbd5e1');
      g.strokeStyle = '#f8fafc';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(w / 2, h / 2, 20, 0.2, 4.4);
      g.stroke();
    },
  },
  {
    id: 'enc-fire',
    cat: 'enchant',
    name: 'Blaze Seal',
    price: 240,
    desc: 'Flaming weapon trail + scorching burn damage!',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#ff5a1f');
      g.strokeStyle = '#ff7a1a';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(w / 2, h / 2, 22, 0.2, 4.6);
      g.stroke();
    },
  },
  {
    id: 'enc-bleed',
    cat: 'enchant',
    name: 'Crimson Edge',
    price: 280,
    desc: 'Scarlet arc trails + heavy bleeding damage!',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#dc143c');
      g.strokeStyle = '#f43f5e';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(w / 2, h / 2, 22, 0.2, 4.6);
      g.stroke();
    },
  },
  {
    id: 'enc-lifesteal',
    cat: 'enchant',
    name: 'Soul Siphon',
    price: 350,
    desc: 'Violet spirit trails that heal 20% of weapon damage!',
    draw(g, w, h) {
      drawScrollBg(g, w, h, '#a855f7');
      g.strokeStyle = '#c084fc';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(w / 2, h / 2, 22, 0.2, 4.6);
      g.stroke();
    },
  },
];

export const SF2_SHOP_SPEC: ShopSpec = {
  currency: 'Tickets',
  categories: [
    { id: 'weapon', label: 'Weapons' },
    { id: 'armor', label: 'Armor' },
    { id: 'helm', label: 'Helms' },
    { id: 'ranged', label: 'Ranged' },
    { id: 'magic', label: 'Magic' },
    { id: 'enchant', label: 'Enchants' },
  ],
  items: ITEMS,
  defaults: ['wpn-knives', 'arm-gi', 'hlm-headband', 'rng-shuriken', 'mag-fireball', 'enc-none'],
  roulette: { price: 200 },
};

export function getEquippedWeapon(): WeaponId {
  return shop.equipped(SF2_GAME_ID, SF2_SHOP_SPEC, 'weapon') as WeaponId;
}
export function getEquippedArmor(): ArmorId {
  return shop.equipped(SF2_GAME_ID, SF2_SHOP_SPEC, 'armor') as ArmorId;
}
export function getEquippedHelm(): HelmId {
  return shop.equipped(SF2_GAME_ID, SF2_SHOP_SPEC, 'helm') as HelmId;
}
export function getEquippedRanged(): RangedId {
  return shop.equipped(SF2_GAME_ID, SF2_SHOP_SPEC, 'ranged') as RangedId;
}
export function getEquippedMagic(): MagicId {
  return shop.equipped(SF2_GAME_ID, SF2_SHOP_SPEC, 'magic') as MagicId;
}
export function getEquippedEnchant(): EnchantId {
  return shop.equipped(SF2_GAME_ID, SF2_SHOP_SPEC, 'enchant') as EnchantId;
}
