import { useMemo, useState } from 'react';
import { useStore } from '../../lib/store';
import { inr } from '../../lib/time';
import { getGate, getHostel } from '../../lib/seed';
import type { Dish } from '../../lib/types';
import { FoodArt } from '../../components/FoodArt';
import { Icon } from '../../components/Icon';
import { Pill } from '../../components/ui';

const CATEGORIES = ['All', 'Meals', 'Combos', 'Wraps', 'Bowls', 'Drinks', 'Desserts'] as const;
type Category = (typeof CATEGORIES)[number];

const SEARCH = 'w-full rounded-full border border-line-strong bg-white py-2.5 pr-3 pl-9 text-[13.5px] text-ink placeholder:text-ink-faint focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent';

function matchesCategory(d: Dish, category: Category): boolean {
  if (category === 'All') return true;
  if (category === 'Meals') return d.category === 'main';
  if (category === 'Combos') return d.category === 'combo';
  if (category === 'Wraps') return /roll|wrap/i.test(d.name);
  if (category === 'Bowls') return /bowl/i.test(d.name);
  if (category === 'Drinks') return d.category === 'drink';
  if (category === 'Desserts') return d.category === 'dessert';
  return true;
}

export function Discover() {
  const { state } = useStore();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('All');
  const [vegOnly, setVegOnly] = useState(false);
  const food = state.restaurants.filter((r) => (r.kind ?? 'food') === 'food');
  const hostel = getHostel(state.profile.hostelId);
  const cartCount = state.foodCart.items.reduce((s, l) => s + l.qty, 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return food.filter((r) => {
      const hay = `${r.name} ${r.cuisine} ${r.dishes.map((d) => `${d.name} ${d.tags.join(' ')}`).join(' ')}`.toLowerCase();
      const qOk = !q || hay.includes(q);
      const cOk = category === 'All' || r.dishes.some((d) => matchesCategory(d, category) && (!vegOnly || d.veg));
      return qOk && cOk;
    });
  }, [food, query, category, vegOnly]);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Discover · {getGate(state.profile.gateId).name}</p>
          <h1>Food outside the mess.</h1>
          <p className="page-sub">Campus kitchens, combos and Swiggy-style ordering. Pickup is batched into your CampusDrop wave.</p>
        </div>
        <Pill tone="neutral">Swiggy Food · simulated</Pill>
      </div>

      <section className="relative mb-4 overflow-hidden rounded-[20px] bg-[linear-gradient(120deg,#202020_0%,#2c2c2c_58%,#3a2414_100%)] px-5 py-5 text-white max-sm:px-4">
        <div className="pointer-events-none absolute -top-9 -right-6 text-white opacity-[0.07]" aria-hidden="true">
          <Icon name="bowl" size={168} />
        </div>
        <div className="relative z-[1] flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10.5px] font-bold tracking-[0.14em] text-[#ffb37a] uppercase">Lunch window is pooled</p>
            <h2 className="mt-1 max-w-[24ch] text-[clamp(1.3rem,2.4vw,1.75rem)] text-white">One kitchen per order. One CampusDrop pickup.</h2>
            <p className="mt-1.5 max-w-[52ch] text-[12.5px] leading-[1.5] text-[#cfcfcf]">
              {hostel.name} · {hostel.walkMin} min to {getGate(state.profile.gateId).name}. Menu prices are demo values and the payment step is simulated.
            </p>
          </div>
          <a className="btn btn-primary btn-sm" href="#/student/instamart">Instamart essentials <Icon name="arrowRight" size={14} /></a>
        </div>
      </section>

      <div className="mb-4 flex flex-col gap-2.5">
        <div className="relative">
          <Icon name="search" size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-faint" />
          <input
            className={SEARCH}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search dosa, roll, bowl, combo…"
            aria-label="Search restaurants and dishes"
            type="search"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Food categories">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                category === c ? 'border-ink bg-ink text-white' : 'border-line-strong bg-white text-ink-soft hover:border-ink hover:text-ink'
              }`}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={vegOnly}
            className={`ml-auto flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold ${
              vegOnly ? 'border-ok bg-ok-wash text-ok' : 'border-line-strong bg-white text-ink-soft'
            }`}
            onClick={() => setVegOnly((v) => !v)}
          >
            <span className="veg-mark" aria-hidden="true" /> Veg only
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 items-start gap-3.5 max-[980px]:grid-cols-2 max-[640px]:grid-cols-1">
        {filtered.map((r) => {
          const signature = r.dishes.find((d) => d.tags.includes('Bestseller')) ?? r.dishes[0];
          const cheapest = Math.min(...r.dishes.filter((d) => d.available).map((d) => d.price));
          return (
            <a
              key={r.id}
              href={`#/student/discover/${r.id}`}
              className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface no-underline shadow-[0_18px_36px_-34px_rgba(0,0,0,0.5)] transition duration-150 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[0_22px_44px_-30px_rgba(0,0,0,0.45)]"
            >
              <div className="relative p-2 pb-0">
                <FoodArt name={signature?.name ?? r.name} size="hero" />
                <span className="absolute top-4 left-4 inline-flex items-center gap-1 rounded-full bg-ink/90 px-2 py-1 text-[10.5px] font-bold text-white backdrop-blur">
                  <Icon name="star" size={11} filled className="text-accent" /> {r.rating.toFixed(1)}
                </span>
                <span className="absolute right-4 bottom-2 rounded-full bg-white/95 px-2 py-1 text-[10.5px] font-bold text-ink shadow-sm">
                  {r.prepMin} min
                </span>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-1 px-3 pt-2.5 pb-3">
                <div className="flex items-start justify-between gap-2">
                  <b className="min-w-0 truncate font-display text-[1.06rem] leading-[1.2] font-semibold">{r.name}</b>
                  <span className="flex-none text-[11.5px] text-ink-faint">from {inr(cheapest)}</span>
                </div>
                <p className="truncate text-[12px] text-ink-soft">{r.cuisine}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {r.dishes.filter((d) => d.available).slice(0, 2).map((d) => (
                    <span key={d.id} className="rounded-full bg-surface-2 px-2 py-0.5 text-[10.5px] text-ink-soft">{d.name}</span>
                  ))}
                  {r.dishes.some((d) => d.category === 'combo') ? <span className="rounded-full bg-accent-wash px-2 py-0.5 text-[10.5px] font-semibold text-accent-ink">Campus combo</span> : null}
                </div>
              </div>
            </a>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="card mt-3">
          <h2 className="text-[1.3rem]">No kitchen matches that search.</h2>
          <p className="muted mt-1.5">Try “dosa”, “roll” or clear the veg filter. Instamart has packaged snacks in a separate cart.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setQuery(''); setCategory('All'); setVegOnly(false); }}>Clear filters</button>
            <a className="btn btn-primary btn-sm" href="#/student/instamart">Open Instamart</a>
          </div>
        </div>
      ) : null}

      {cartCount > 0 ? (
        <a
          href="#/student/cart"
          className="fixed inset-x-3 bottom-[calc(78px+env(safe-area-inset-bottom))] z-[70] mx-auto flex max-w-[620px] items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-white no-underline shadow-[0_22px_44px_-18px_rgba(0,0,0,0.65)] min-[841px]:bottom-5"
        >
          <span className="flex items-center gap-2 text-[13px] font-semibold">
            <span className="grid h-7 min-w-7 place-items-center rounded-full bg-accent px-1 text-[12px] font-bold tabular-nums">{cartCount}</span>
            {state.foodCart.items.length} item{state.foodCart.items.length === 1 ? '' : 's'} in cart
          </span>
          <span className="flex items-center gap-2 text-[12.5px] font-bold">View cart <Icon name="arrowRight" size={14} /></span>
        </a>
      ) : null}
    </div>
  );
}

export function RestaurantMenu({ restaurantId }: { restaurantId: string }) {
  const { state, dispatch, toast } = useStore();
  const restaurant = state.restaurants.find((r) => r.id === restaurantId && (r.kind ?? 'food') === 'food');
  const [vegOnly, setVegOnly] = useState(false);
  const [category, setCategory] = useState<'All' | 'Mains' | 'Combos' | 'Drinks' | 'Desserts'>('All');

  if (!restaurant) {
    return (
      <div className="page">
        <div className="card">
          <h1>Kitchen not found</h1>
          <p className="muted mt-2 mb-3">That restaurant is not part of today’s campus list.</p>
          <a className="btn btn-primary" href="#/student/discover">Back to discover</a>
        </div>
      </div>
    );
  }

  const cart = state.foodCart.restaurantId === restaurant.id ? state.foodCart : { restaurantId: restaurant.id, items: [] };
  const count = cart.items.reduce((s, l) => s + l.qty, 0);
  const subtotal = cart.items.reduce((s, l) => {
    const d = restaurant.dishes.find((x) => x.id === l.dishId);
    return s + (d?.price ?? 0) * l.qty;
  }, 0);
  const shown = restaurant.dishes.filter((d) => {
    if (vegOnly && !d.veg) return false;
    if (category === 'Mains') return d.category === 'main';
    if (category === 'Combos') return d.category === 'combo';
    if (category === 'Drinks') return d.category === 'drink';
    if (category === 'Desserts') return d.category === 'dessert';
    return true;
  });

  function add(dish: Dish, qty: number) {
    if (!dish.available) {
      toast(`${dish.name} is sold out at ${restaurant!.name}.`, 'error');
      return;
    }
    if (state.foodCart.restaurantId && state.foodCart.restaurantId !== restaurant!.id && state.foodCart.items.length) {
      toast(`Cart switched to ${restaurant!.name}. One kitchen per order.`, 'info');
    }
    dispatch({ type: 'cart_add', cart: 'food', restaurantId: restaurant!.id, itemId: dish.id, qty });
  }

  const qtyOf = (id: string) => cart.items.find((l) => l.dishId === id)?.qty ?? 0;

  return (
    <div className="page">
      <a className="back-link" href="#/student/discover">Back to discover</a>

      <section className="relative mb-4 overflow-hidden rounded-[22px] border border-line bg-surface">
        <div className="p-2">
          <FoodArt name={restaurant.dishes[0]?.name ?? restaurant.name} size="hero" />
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4 px-4 pt-1 pb-4">
          <div className="min-w-0">
            <p className="overline">{restaurant.cuisine}</p>
            <h1 className="mt-0.5 text-[clamp(1.7rem,3vw,2.2rem)]">{restaurant.name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-ink-soft">
              <span className="inline-flex items-center gap-1 font-semibold text-ink"><Icon name="star" size={12} filled className="text-accent" /> {restaurant.rating.toFixed(1)}</span>
              <span aria-hidden="true">·</span> {restaurant.prepMin} min prep <span aria-hidden="true">·</span> {restaurant.capacity} covers <span aria-hidden="true">·</span> pickup at {getGate(state.profile.gateId).name}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Pill tone={restaurant.capacityAccepted ? 'ok' : 'risk'}>{restaurant.capacityAccepted ? 'Accepting orders' : 'Paused'}</Pill>
            <Pill tone="neutral">Swiggy Food · simulated</Pill>
          </div>
        </div>
      </section>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {(['All', 'Mains', 'Combos', 'Drinks', 'Desserts'] as const).map((c) => (
          <button key={c} type="button" aria-pressed={category === c} className={`cursor-pointer rounded-full border px-3 py-1.5 text-[12px] font-semibold ${category === c ? 'border-ink bg-ink text-white' : 'border-line-strong bg-white text-ink-soft'}`} onClick={() => setCategory(c)}>{c}</button>
        ))}
        <button type="button" aria-pressed={vegOnly} className={`ml-auto flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-semibold ${vegOnly ? 'border-ok bg-ok-wash text-ok' : 'border-line-strong bg-white text-ink-soft'}`} onClick={() => setVegOnly((v) => !v)}>
          <span className="veg-mark" aria-hidden="true" /> Veg only
        </button>
      </div>

      <ul className="grid grid-cols-2 gap-3 max-[760px]:grid-cols-1">
        {shown.map((d) => {
          const qty = qtyOf(d.id);
          return (
            <li key={d.id} className={`flex min-w-0 gap-3 rounded-2xl border border-line bg-surface p-3 ${d.available ? '' : 'opacity-65'}`}>
              <FoodArt name={d.name} size="md" />
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start gap-1.5">
                  <span className={`veg-mark mt-1 ${d.veg ? '' : 'is-nonveg'}`} aria-label={d.veg ? 'Vegetarian' : 'Non-vegetarian'} />
                  <b className="min-w-0 flex-1 text-[13px] leading-[1.3] font-semibold">{d.name}</b>
                </div>
                <p className="mt-0.5 text-[11.5px] text-ink-faint">{d.tags.join(' · ')}</p>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                  <span className="text-[13.5px] font-bold tabular-nums">{inr(d.price)}</span>
                  {!d.available ? (
                    <span className="text-[11px] font-semibold text-risk">Sold out</span>
                  ) : qty === 0 ? (
                    <button type="button" className="btn btn-primary btn-sm min-w-[70px]" onClick={() => add(d, 1)}>Add</button>
                  ) : (
                    <div className="inline-flex items-center overflow-hidden rounded-lg border border-accent bg-accent text-white">
                      <button type="button" className="grid h-8 w-8 cursor-pointer place-items-center bg-transparent text-[16px] hover:bg-black/10" aria-label={`Remove one ${d.name}`} onClick={() => add(d, -1)}>−</button>
                      <span className="min-w-6 text-center text-[12.5px] font-bold tabular-nums">{qty}</span>
                      <button type="button" className="grid h-8 w-8 cursor-pointer place-items-center bg-transparent text-[16px] hover:bg-black/10" aria-label={`Add one more ${d.name}`} onClick={() => add(d, 1)}>+</button>
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 ? <p className="card mt-3 text-[13px] text-ink-soft">No dishes in this filter. Clear it to see the full menu.</p> : null}

      {count > 0 ? (
        <a href="#/student/cart" className="fixed inset-x-3 bottom-[calc(78px+env(safe-area-inset-bottom))] z-[70] mx-auto flex max-w-[620px] items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-white no-underline shadow-[0_22px_44px_-18px_rgba(0,0,0,0.65)] min-[841px]:bottom-5">
          <span className="flex items-center gap-2 text-[13px] font-semibold"><span className="grid h-7 min-w-7 place-items-center rounded-full bg-accent px-1 text-[12px] font-bold tabular-nums">{count}</span>{inr(subtotal)}</span>
          <span className="flex items-center gap-2 text-[12.5px] font-bold">View cart <Icon name="arrowRight" size={14} /></span>
        </a>
      ) : null}
    </div>
  );
}
