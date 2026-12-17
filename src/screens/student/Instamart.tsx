import { useMemo, useState } from 'react';
import { useStore } from '../../lib/store';
import { inr } from '../../lib/time';
import { INSTAMART_CATEGORIES, INSTAMART_PRODUCTS, productSavings } from '../../lib/instamart';
import { FoodArt } from '../../components/FoodArt';
import { Icon } from '../../components/Icon';
import { Pill } from '../../components/ui';

const CAT = 'cursor-pointer rounded-full border px-3 py-1.5 text-[12px] font-semibold transition-colors';

export function Instamart() {
  const { state, dispatch, toast } = useStore();
  const [category, setCategory] = useState<(typeof INSTAMART_CATEGORIES)[number]>('All');
  const [query, setQuery] = useState('');
  const cart = state.instamartCart;
  const count = cart.reduce((s, l) => s + l.qty, 0);
  const total = cart.reduce((s, l) => s + (INSTAMART_PRODUCTS.find((p) => p.id === l.dishId)?.price ?? 0) * l.qty, 0);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INSTAMART_PRODUCTS.filter((p) => {
      const catOk = category === 'All' || p.category === category;
      const qOk = !q || `${p.name} ${p.category} ${p.tags.join(' ')}`.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [category, query]);

  function add(id: string, qty: number) {
    dispatch({ type: 'cart_add', cart: 'instamart', itemId: id, qty });
  }

  const qtyOf = (id: string) => cart.find((l) => l.dishId === id)?.qty ?? 0;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Instamart · separate session</p>
          <h1>Snacks, drinks, essentials.</h1>
          <p className="page-sub">A separate Instamart cart from food orders, collected from the CampusDrop lockers.</p>
        </div>
        <Pill tone="neutral">Instamart MCP · simulated</Pill>
      </div>

      <section className="mb-4 overflow-hidden rounded-[20px] bg-[linear-gradient(120deg,#f4c430_0%,#ffe9a8_48%,#fff6dd_100%)] p-4 text-[#2a2105]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10.5px] font-bold tracking-[0.14em] uppercase opacity-70">10-minute campus essentials</p>
            <h2 className="mt-1 max-w-[26ch] text-[clamp(1.3rem,2.5vw,1.8rem)] text-[#201a04]">Late-night study fuel, delivered to a locker.</h2>
            <p className="mt-1 max-w-[52ch] text-[12.5px] leading-[1.5] opacity-80">Mock catalogue, mock payment. Library porch lockers keep the handoff contactless.</p>
          </div>
          <span className="rounded-full border border-black/15 bg-white/50 px-3 py-1.5 text-[11.5px] font-bold">session instamart-demo-01</span>
        </div>
      </section>

      <div className="mb-3 flex flex-col gap-2.5">
        <input
          type="search"
          className="w-full rounded-full border border-line-strong bg-white px-3.5 py-2.5 text-[13.5px] placeholder:text-ink-faint focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
          placeholder="Search chips, coffee, milk, chocolate…"
          aria-label="Search Instamart products"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Instamart categories">
          {INSTAMART_CATEGORIES.map((c) => (
            <button key={c} type="button" aria-pressed={category === c} className={`${CAT} ${category === c ? 'border-ink bg-ink text-white' : 'border-line-strong bg-white text-ink-soft hover:border-ink hover:text-ink'}`} onClick={() => setCategory(c)}>{c}</button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3 max-[980px]:grid-cols-3 max-[760px]:grid-cols-2">
        {shown.map((p) => {
          const qty = qtyOf(p.id);
          const save = productSavings(p);
          return (
            <article key={p.id} className={`flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface ${p.inStock ? '' : 'opacity-65'}`}>
              <div className="relative p-2 pb-0">
                <FoodArt name={p.name} size="lg" />
                {save > 0 ? <span className="absolute top-4 left-4 rounded-full bg-ok px-1.5 py-0.5 text-[9.5px] font-bold text-white">Save {inr(save)}</span> : null}
              </div>
              <div className="flex flex-1 flex-col gap-1 p-2.5">
                <b className="min-w-0 text-[12px] leading-[1.3] font-semibold">{p.name}</b>
                <span className="text-[10.5px] text-ink-faint">{p.unit} · {p.category}</span>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-1.5 pt-1.5">
                  <span className="flex items-baseline gap-1">
                    <b className="text-[12.5px] tabular-nums">{inr(p.price)}</b>
                    <s className="text-[10px] text-ink-faint">{inr(p.mrp)}</s>
                  </span>
                  {!p.inStock ? (
                    <span className="text-[10.5px] font-semibold text-risk">Out of stock</span>
                  ) : qty === 0 ? (
                    <button type="button" className="btn btn-primary btn-sm min-w-[62px]" onClick={() => { add(p.id, 1); toast(`${p.name} added to the Instamart cart.`); }}>Add</button>
                  ) : (
                    <div className="inline-flex items-center overflow-hidden rounded-lg border border-accent bg-accent text-ink">
                      <button type="button" className="grid h-7 w-7 cursor-pointer place-items-center bg-transparent hover:bg-black/10" aria-label={`Remove one ${p.name}`} onClick={() => add(p.id, -1)}><Icon name="minus" size={14} /></button>
                      <span className="min-w-5 text-center text-[11.5px] font-bold tabular-nums">{qty}</span>
                      <button type="button" className="grid h-7 w-7 cursor-pointer place-items-center bg-transparent hover:bg-black/10" aria-label={`Add one more ${p.name}`} onClick={() => add(p.id, 1)}><Icon name="plus" size={14} /></button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {shown.length === 0 ? <p className="card mt-3 text-[13px] text-ink-soft">Nothing matches that search. Try “coffee”, “chips” or clear the category.</p> : null}

      {count > 0 ? (
        <a href="#/student/instamart/cart" className="fixed inset-x-3 bottom-[calc(78px+env(safe-area-inset-bottom))] z-[70] mx-auto flex max-w-[620px] items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-white no-underline shadow-[0_22px_44px_-18px_rgba(0,0,0,0.65)] min-[841px]:bottom-5">
          <span className="flex items-center gap-2 text-[13px] font-semibold"><span className="grid h-7 min-w-7 place-items-center rounded-full bg-accent px-1 text-[12px] font-bold tabular-nums">{count}</span>{inr(total)} · Instamart cart</span>
          <span className="flex items-center gap-2 text-[12.5px] font-bold">Checkout <Icon name="arrowRight" size={14} /></span>
        </a>
      ) : null}
    </div>
  );
}
