// Shop state helpers shared by every game: wallet, ownership, equipped cosmetics, challenge stats.
// Each game owns its own currency, items and look; only the bookkeeping is shared.
import { storage } from './storage';
import type { ShopItem, ShopSpec } from './types';

const ownedNs = (gameId: string): string => `shop:${gameId}`;
const equipKey = (gameId: string, cat: string): string => `${gameId}:${cat}`;

export const shop = {
  wallet: (gameId: string): number => storage.getWallet(gameId),
  earn: (gameId: string, n: number): number => storage.addWallet(gameId, n),

  stat: (gameId: string, stat: string): number => storage.getStat(`${gameId}:${stat}`),
  addStat: (gameId: string, stat: string, n = 1): number => storage.addStat(`${gameId}:${stat}`, n),
  maxStat: (gameId: string, stat: string, v: number): number => storage.maxStat(`${gameId}:${stat}`, v),

  owns(gameId: string, spec: ShopSpec, item: ShopItem): boolean {
    if (spec.defaults.includes(item.id)) return true;
    if (storage.getUnlocks(ownedNs(gameId)).includes(item.id)) return true;
    if (item.challenge && item.price <= 0) return storage.getStat(`${gameId}:${item.challenge.stat}`) >= item.challenge.target;
    return false;
  },

  grant(gameId: string, itemId: string): void {
    storage.addUnlock(ownedNs(gameId), itemId);
  },

  buy(gameId: string, spec: ShopSpec, item: ShopItem): boolean {
    if (shop.owns(gameId, spec, item)) return true;
    if (item.challenge && item.price <= 0) return false;
    if (storage.getWallet(gameId) < item.price) return false;
    storage.addWallet(gameId, -item.price);
    shop.grant(gameId, item.id);
    return true;
  },

  /** id of the equipped item in a category (falls back to the first default in that category) */
  equipped(gameId: string, spec: ShopSpec, cat: string): string {
    const fallback = spec.items.find((i) => i.cat === cat && spec.defaults.includes(i.id))?.id ?? spec.items.find((i) => i.cat === cat)?.id ?? '';
    const id = storage.getEquipped(equipKey(gameId, cat), fallback);
    const item = spec.items.find((i) => i.id === id);
    return item && shop.owns(gameId, spec, item) ? id : fallback;
  },

  equip(gameId: string, cat: string, itemId: string): void {
    storage.setEquipped(equipKey(gameId, cat), itemId);
  },

  /** Roulette pool: every item not owned yet that can be bought (challenge-only items excluded) */
  roulettePool(gameId: string, spec: ShopSpec): ShopItem[] {
    return spec.items.filter((i) => !shop.owns(gameId, spec, i) && !(i.challenge && i.price <= 0));
  },
};

/** Convenience: look up the equipped item object */
export function equippedItem(gameId: string, spec: ShopSpec, cat: string): ShopItem {
  const id = shop.equipped(gameId, spec, cat);
  return spec.items.find((i) => i.id === id)!;
}
