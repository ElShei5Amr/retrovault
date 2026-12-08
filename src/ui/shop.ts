// In-game shop overlay. Layout is shared, but every colour, font, corner and shadow comes from the
// game's own theme, and every item preview is drawn by the game itself.
import { audio } from '../engine/audio';
import { haptics } from '../engine/haptics';
import { shop } from '../engine/shop';
import type { GameMeta, ShopItem, ShopSpec } from '../engine/types';

export function openShop(root: HTMLElement, game: GameMeta, spec: ShopSpec, onClose: () => void): void {
  const el = document.createElement('div');
  el.className = 'shop-overlay';
  root.appendChild(el);
  const ROULETTE = '__spin';
  let tab = spec.categories[0]?.id ?? '';
  let spinning = false;
  let spinResult: ShopItem | null = null;
  let toast = '';
  let toastTimer = 0;

  const close = (): void => {
    if (spinning) return;
    window.clearTimeout(toastTimer);
    audio.play('tap');
    el.remove();
    onClose();
  };

  const say = (msg: string): void => {
    toast = msg;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast = '';
      render();
    }, 1600);
  };

  const preview = (item: ShopItem, w = 132, h = 84): HTMLCanvasElement => {
    const c = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = w * dpr;
    c.height = h * dpr;
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
    const g = c.getContext('2d')!;
    g.scale(dpr, dpr);
    if (item.draw) {
      try {
        item.draw(g, w, h);
      } catch {
        /* preview failures never break the shop */
      }
    } else {
      const cols = item.colors ?? ['#888'];
      cols.forEach((col, i) => {
        g.fillStyle = col;
        g.fillRect((i * w) / cols.length, 0, w / cols.length + 1, h);
      });
    }
    return c;
  };

  const card = (item: ShopItem): HTMLElement => {
    const owned = shop.owns(game.id, spec, item);
    const isEq = shop.equipped(game.id, spec, item.cat) === item.id;
    const d = document.createElement('div');
    d.className = `shop-card${isEq ? ' equipped' : ''}${owned ? '' : ' locked'}`;
    const pv = document.createElement('div');
    pv.className = 'shop-preview';
    pv.appendChild(preview(item));
    d.appendChild(pv);
    const name = document.createElement('div');
    name.className = 'shop-name';
    name.textContent = item.name;
    d.appendChild(name);
    if (item.desc) {
      const ds = document.createElement('div');
      ds.className = 'shop-desc';
      ds.textContent = item.desc;
      d.appendChild(ds);
    }
    const btn = document.createElement('button');
    btn.className = 'shop-btn';
    if (isEq) {
      btn.textContent = 'Equipped';
      btn.disabled = true;
    } else if (owned) {
      btn.textContent = 'Equip';
      btn.classList.add('primary');
      btn.onclick = () => {
        shop.equip(game.id, item.cat, item.id);
        audio.play('tap');
        haptics.light();
        render();
      };
    } else if (item.challenge && item.price <= 0) {
      const cur = Math.min(item.challenge.target, shop.stat(game.id, item.challenge.stat));
      btn.innerHTML = `<span class="shop-chal">${item.challenge.text}</span><span class="shop-bar"><i style="width:${(cur / item.challenge.target) * 100}%"></i></span><span class="shop-chal-n">${cur} / ${item.challenge.target}</span>`;
      btn.classList.add('challenge');
      btn.disabled = true;
    } else {
      const afford = shop.wallet(game.id) >= item.price;
      btn.innerHTML = `Buy &middot; ${item.price} ${spec.currency}`;
      btn.classList.add(afford ? 'buy' : 'poor');
      btn.onclick = () => {
        if (!shop.buy(game.id, spec, item)) {
          audio.play('hurt');
          haptics.error();
          say(`Need ${item.price - shop.wallet(game.id)} more ${spec.currency}`);
          render();
          return;
        }
        shop.equip(game.id, item.cat, item.id);
        audio.play('coin');
        haptics.success();
        say(`${item.name} unlocked!`);
        render();
      };
    }
    d.appendChild(btn);
    return d;
  };

  const spin = (): void => {
    if (!spec.roulette || spinning) return;
    const pool = shop.roulettePool(game.id, spec);
    if (!pool.length) return;
    if (shop.wallet(game.id) < spec.roulette.price) {
      audio.play('hurt');
      say(`Need ${spec.roulette.price - shop.wallet(game.id)} more ${spec.currency}`);
      render();
      return;
    }
    shop.earn(game.id, -spec.roulette.price);
    const win = pool[(Math.random() * pool.length) | 0];
    spinning = true;
    spinResult = null;
    render();
    const reel = el.querySelector('.shop-reel') as HTMLElement;
    let n = 0;
    const steps = 22 + ((Math.random() * 6) | 0);
    const tick = (): void => {
      n++;
      const show = n >= steps ? win : pool[(Math.random() * pool.length) | 0];
      reel.innerHTML = '';
      reel.appendChild(preview(show, 220, 130));
      const label = document.createElement('div');
      label.className = 'shop-name';
      label.textContent = show.name;
      reel.appendChild(label);
      audio.play('marbleClick');
      if (n < steps) window.setTimeout(tick, 40 + n * n * 0.5);
      else {
        shop.grant(game.id, win.id);
        shop.equip(game.id, win.cat, win.id);
        spinning = false;
        spinResult = win;
        audio.play('victory');
        haptics.success();
        render();
      }
    };
    tick();
  };

  const render = (): void => {
    const catTabs = [...spec.categories];
    if (spec.roulette) catTabs.push({ id: ROULETTE, label: 'Lucky Spin' });
    el.innerHTML = `
      <div class="shop-head">
        <button class="shop-close" aria-label="Close shop">&times;</button>
        <div class="shop-title">${game.title} Shop</div>
        <div class="shop-wallet"><b>${shop.wallet(game.id)}</b> ${spec.currency}</div>
      </div>
      <div class="shop-tabs">${catTabs.map((c) => `<button class="shop-tab${c.id === tab ? ' on' : ''}" data-tab="${c.id}">${c.label}</button>`).join('')}</div>
      <div class="shop-body"></div>
      <div class="shop-toast${toast ? '' : ' hidden'}">${toast}</div>
    `;
    el.querySelector('.shop-close')!.addEventListener('click', close);
    el.querySelectorAll<HTMLButtonElement>('.shop-tab').forEach((b) =>
      b.addEventListener('click', () => {
        if (spinning) return;
        tab = b.dataset.tab!;
        spinResult = null;
        audio.play('tap');
        render();
      }),
    );
    const body = el.querySelector('.shop-body') as HTMLElement;
    if (tab === ROULETTE && spec.roulette) {
      const pool = shop.roulettePool(game.id, spec);
      body.innerHTML = `
        <div class="shop-spin">
          <div class="shop-reel"></div>
          <p class="shop-odds">${
            pool.length
              ? `Wins 1 random item you don't own yet. Each of the ${pool.length} remaining items has an equal ${(100 / pool.length).toFixed(1)}% chance. Never a duplicate.`
              : 'You own everything the wheel can give. Nice!'
          }</p>
          <button class="shop-btn buy shop-spin-btn" ${pool.length && !spinning ? '' : 'disabled'}>Spin &middot; ${spec.roulette.price} ${spec.currency}</button>
        </div>`;
      const reel = body.querySelector('.shop-reel') as HTMLElement;
      if (spinResult) {
        reel.appendChild(preview(spinResult, 220, 130));
        const l = document.createElement('div');
        l.className = 'shop-name';
        l.textContent = `You won: ${spinResult.name}!`;
        reel.appendChild(l);
      } else reel.innerHTML = '<div class="shop-reel-q">?</div>';
      body.querySelector('.shop-spin-btn')!.addEventListener('click', spin);
      return;
    }
    const grid = document.createElement('div');
    grid.className = 'shop-grid';
    for (const item of spec.items.filter((i) => i.cat === tab)) grid.appendChild(card(item));
    body.appendChild(grid);
  };

  render();
}
