import { useMemo, useState } from 'react';
import { useStore } from '../../lib/store';
import { getGate } from '../../lib/seed';
import { buildOrder, newClientKey, newTxnId, orderWindow } from '../../lib/logic';
import { fmtTime, inr } from '../../lib/time';
import { getProduct } from '../../lib/instamart';
import { FoodArt } from '../../components/FoodArt';
import { EmptyState, Pill } from '../../components/ui';

type CartMode = 'food' | 'instamart';

export function Cart({ mode }: { mode: CartMode }) {
  const { state, dispatch, toast } = useStore();
  const [stage, setStage] = useState<'review' | 'confirm'>('review');
  const [method, setMethod] = useState('UPI');
  const [placing, setPlacing] = useState(false);
  const [pickupId, setPickupId] = useState(() => {
    const preferred = state.pickupPoints.find((p) => p.open && (mode === 'instamart' ? p.id === 'pp3' : p.gateId === state.profile.gateId));
    return preferred?.id ?? state.pickupPoints.find((p) => p.open)?.id ?? '';
  });
  const isInstamart = mode === 'instamart';
  const foodRestaurant = state.restaurants.find((r) => r.id === state.foodCart.restaurantId);
  const pickup = state.pickupPoints.find((p) => p.id === pickupId);
  const openPoints = state.pickupPoints.filter((p) => p.open);
  const win = orderWindow(state);

  const lines = useMemo(() => {
    if (isInstamart) {
      return state.instamartCart
        .map((l) => {
          const product = getProduct(l.dishId);
          return product ? { id: product.id, name: product.name, price: product.price, qty: l.qty, available: product.inStock } : null;
        })
        .filter((l): l is NonNullable<typeof l> => Boolean(l));
    }
    return state.foodCart.items
      .map((l) => {
        const dish = foodRestaurant?.dishes.find((d) => d.id === l.dishId);
        return dish ? { id: dish.id, name: dish.name, price: dish.price, qty: l.qty, available: dish.available } : null;
      })
      .filter((l): l is NonNullable<typeof l> => Boolean(l));
  }, [isInstamart, state.instamartCart, state.foodCart.items, foodRestaurant]);

  const count = lines.reduce((s, l) => s + l.qty, 0);
  const itemTotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const delivery = lines.length ? 9 : 0;
  const packaging = lines.length ? 5 : 0;
  const gst = Math.round(itemTotal * 0.05);
  const total = itemTotal + delivery + packaging + gst;
  const soldOut = lines.some((l) => !l.available);

  function change(id: string, qty: number) {
    dispatch({
      type: 'cart_add',
      cart: mode,
      restaurantId: isInstamart ? undefined : state.foodCart.restaurantId ?? undefined,
      itemId: id,
      qty,
    });
  }

  function pay() {
    if (placing || !lines.length || soldOut || !pickup) return;
    setPlacing(true);
    const payment = {
      method: `${method} · simulated`,
      status: 'paid' as const,
      txnId: newTxnId(),
      simulated: true,
    };
    try {
      const order = buildOrder(state, {
        window: win,
        restaurantId: isInstamart ? 'r4' : (foodRestaurant?.id ?? ''),
        gateId: state.profile.gateId,
        hostelId: state.profile.hostelId,
        items: lines.map((l) => ({ dishId: l.id, qty: l.qty, name: l.name, price: l.price })),
        channel: isInstamart ? 'instamart' : 'swiggy_food',
        pickupPointId: pickup.id,
        payment,
        windowLabel: isInstamart ? 'Instamart · CampusDrop pickup' : `${win.meal[0].toUpperCase()}${win.meal.slice(1)} · Swiggy (simulated)`,
        clientKey: newClientKey(),
      });
      dispatch({ type: 'place_order', order });
      dispatch({ type: 'cart_clear', cart: mode });
      toast(`${order.id} confirmed. ${inr(total)} paid in the simulation.`, 'ok');
      window.location.hash = `/student/pass/${order.id}`;
    } catch {
      setPlacing(false);
      toast('Could not place the simulated order. Nothing was charged.', 'error');
    }
  }

  if (!lines.length) {
    return (
      <div className="page mx-auto max-w-[820px]">
        <a className="back-link" href={isInstamart ? '#/student/instamart' : '#/student/discover'}>
          Back to {isInstamart ? 'Instamart' : 'discover'}
        </a>
        <div className="card">
          <p className="overline">{isInstamart ? 'Instamart cart' : 'Food cart'}</p>
          <h1 className="mt-1">Your {isInstamart ? 'Instamart' : 'food'} cart is empty.</h1>
          <EmptyState title="Nothing to check out yet">
            {isInstamart
              ? 'Packaged snacks and essentials live in a separate Instamart session and cart. Add a few items and come back.'
              : 'Add a dish from a campus kitchen. Food carts hold one kitchen per order, just like Swiggy.'}
          </EmptyState>
          <div className="mt-2 flex flex-wrap gap-2">
            <a className="btn btn-primary" href={isInstamart ? '#/student/instamart' : '#/student/discover'}>{isInstamart ? 'Shop Instamart' : 'Browse restaurants'}</a>
            <a className="btn btn-ghost" href="#/student">Back to today</a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page mx-auto max-w-[900px]">
      <a className="back-link" href={isInstamart ? '#/student/instamart' : `#/student/discover/${foodRestaurant?.id ?? ''}`}>
        Add more {isInstamart ? 'essentials' : 'dishes'}
      </a>
      <div className="page-head">
        <div>
          <p className="eyebrow">{isInstamart ? 'Instamart · separate cart' : 'Swiggy Food · one kitchen per order'}</p>
          <h1>{isInstamart ? 'Packaged essentials.' : foodRestaurant?.name ?? 'Your order'}</h1>
          <p className="page-sub">
            {isInstamart ? 'Simulated Instamart session. CampusDrop locker pickup is available.' : `${foodRestaurant?.cuisine ?? 'Campus kitchen'} · pickup via CampusDrop.`}
          </p>
        </div>
        <Pill tone="neutral">{isInstamart ? 'Instamart MCP · mock' : 'Food MCP · mock'}</Pill>
      </div>

      <div className="grid grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)] items-start gap-4 max-[860px]:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="card" aria-labelledby="cart-items">
            <div className="card-head">
              <div>
                <p className="overline">Your cart</p>
                <h2 id="cart-items">{count} item{count === 1 ? '' : 's'}</h2>
              </div>
              <span className="fine">{isInstamart ? 'Session instamart-demo-01' : 'Session food-demo-01'}</span>
            </div>
            <ul>
              {lines.map((l) => (
                <li key={l.id} className="flex items-center gap-3 border-t border-line py-2.5 first:border-t-0 first:pt-0">
                  <FoodArt name={l.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-[13px] font-semibold">{l.name}</b>
                    <span className="text-[11.5px] text-ink-faint">{inr(l.price)} each {l.available ? '' : '· sold out'}</span>
                  </div>
                  <div className="inline-flex flex-none items-center overflow-hidden rounded-lg border border-line-strong bg-white">
                    <button type="button" className="grid h-8 w-8 cursor-pointer place-items-center border-0 bg-transparent hover:bg-surface-2" aria-label={`Remove one ${l.name}`} onClick={() => change(l.id, -1)}>−</button>
                    <span className="min-w-6 text-center text-[12.5px] font-bold tabular-nums">{l.qty}</span>
                    <button type="button" className="grid h-8 w-8 cursor-pointer place-items-center border-0 bg-transparent hover:bg-surface-2" aria-label={`Add one ${l.name}`} onClick={() => change(l.id, 1)}>+</button>
                  </div>
                  <b className="w-14 flex-none text-right text-[13px] font-bold tabular-nums">{inr(l.price * l.qty)}</b>
                </li>
              ))}
            </ul>
            {soldOut ? <p className="form-error mt-2" role="alert">One item just sold out. Remove it before paying.</p> : null}
          </section>

          <section className="card" aria-labelledby="pickup-title">
            <div className="card-head">
              <div>
                <p className="overline">CampusDrop pickup</p>
                <h2 id="pickup-title">Where should we hand it off?</h2>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {openPoints.map((p) => (
                <label key={p.id} className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 ${pickupId === p.id ? 'border-accent bg-accent-wash' : 'border-line bg-white'}`}>
                  <input type="radio" name="pickup" className="mt-1 accent-[#fc8019]" checked={pickupId === p.id} onChange={() => setPickupId(p.id)} />
                  <span className="min-w-0">
                    <b className="block text-[12.5px] font-semibold">{p.name} · {getGate(p.gateId).name}</b>
                    <span className="block text-[11.5px] leading-[1.4] text-ink-soft">{p.landmark} · {p.capacity} slots · {p.instructions}</span>
                  </span>
                </label>
              ))}
              {!openPoints.length ? <p className="form-error">No pickup points are open right now. Ask ops to reopen one.</p> : null}
            </div>
            <p className="fine mt-2">Expected pickup from {fmtTime(win.serviceAt)}. Your QR pass is single-use; the OTP is checked at the desk.</p>
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-4">
          <section className="card" aria-labelledby="bill-title">
            <p className="overline">Bill</p>
            <h2 id="bill-title" className="text-[1.35rem]">Payment summary</h2>
            <dl className="mt-3 flex flex-col gap-1.5 border-b border-dashed border-line pb-2.5 text-[12.5px]">
              <div className="flex justify-between gap-3"><dt className="text-ink-soft">Item total</dt><dd className="font-semibold tabular-nums">{inr(itemTotal)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-soft">Delivery fee</dt><dd className="font-semibold tabular-nums">{inr(delivery)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-soft">Packaging</dt><dd className="font-semibold tabular-nums">{inr(packaging)}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-soft">GST (5%)</dt><dd className="font-semibold tabular-nums">{inr(gst)}</dd></div>
            </dl>
            <div className="flex items-baseline justify-between gap-3 pt-2.5">
              <span className="text-[13px] font-bold">To pay</span>
              <b className="font-display text-[1.45rem] font-semibold tabular-nums">{inr(total)}</b>
            </div>
            <div className="mt-3 flex flex-col gap-1.5" role="radiogroup" aria-label="Payment method">
              {['UPI', 'Campus wallet'].map((m) => (
                <label key={m} className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-[12.5px] ${method === m ? 'border-ink bg-white' : 'border-line bg-surface'}`}>
                  <span className="flex items-center gap-2 font-semibold"><input type="radio" name="method" className="accent-[#fc8019]" checked={method === m} onChange={() => setMethod(m)} />{m}</span>
                  <span className="text-[10.5px] text-ink-faint">simulated</span>
                </label>
              ))}
            </div>
            {stage === 'review' ? (
              <button type="button" className="btn btn-primary btn-block mt-3" disabled={soldOut || !pickup} onClick={() => setStage('confirm')}>
                {soldOut ? 'Remove sold-out item' : `Review ${inr(total)} payment`}
              </button>
            ) : (
              <div className="mt-3 rounded-xl border border-[#f3c59a] bg-accent-wash p-3" role="group" aria-label="Confirm simulated payment">
                <p className="text-[12.5px] leading-[1.5] font-medium text-ink">
                  Pay <b>{inr(total)}</b> by {method}? This is a <b>simulated payment</b> — no money moves and no real Swiggy order is created.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary btn-sm" disabled={placing} onClick={pay}>{placing ? 'Confirming…' : `Confirm & pay ${inr(total)}`}</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStage('review')}>Back</button>
                </div>
              </div>
            )}
            <p className="fine mt-2">Orders are idempotent: a double tap cannot create a second order. A QR/OTP pass can be verified only once.</p>
          </section>

          <section className="card" aria-label="Order safeguards">
            <p className="overline">Honest labels</p>
            <ul className="mt-1.5 flex flex-col gap-1.5 text-[12px] leading-[1.45] text-ink-soft">
              <li>• Swiggy Food and Instamart calls run on <b>mock MCP adapters</b>.</li>
              <li>• No credentials reach the browser; production tokens stay server-side.</li>
              <li>• You will see the pass and status change on the restaurant console in this demo.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
