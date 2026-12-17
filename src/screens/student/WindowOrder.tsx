import { useState } from 'react';
import { useStore } from '../../lib/store';
import { getGate, HOSTELS, MEAL_LABEL } from '../../lib/seed';
import type { Dish, Restaurant } from '../../lib/types';
import { buildOrder, newTxnId, ordersInWindow, remainingSlots, resolveWindowStatus, windowById } from '../../lib/logic';
import { countdownText, fmtDay, fmtTime, inr } from '../../lib/time';
import { Icon } from '../../components/Icon';
import { Pill } from '../../components/ui';

const STEPPER_BTN = 'grid h-8 w-8 cursor-pointer place-items-center border-0 bg-transparent p-0 text-lg leading-none hover:bg-surface-2';
const STEPPER_VAL = 'min-w-[26px] text-center text-[13px] font-bold tabular-nums';
const STEPPER_SM_BTN = 'grid h-[26px] w-[26px] cursor-pointer place-items-center border-0 bg-transparent p-0 text-[15px] leading-none hover:bg-surface-2';
const STEPPER_SM_VAL = 'min-w-[20px] text-center text-[12.5px] font-bold tabular-nums';

export function WindowOrder({ windowId }: { windowId: string }) {
  const { state, dispatch, toast } = useStore();
  const win = windowById(state, windowId);

  const kitchens: Restaurant[] = win
    ? win.restaurantIds
        .map((id) => state.restaurants.find((r) => r.id === id))
        .filter((r): r is Restaurant => Boolean(r))
    : [];

  const firstOpen = kitchens.find((k) => k.capacityAccepted) ?? kitchens[0];
  const [rid, setRid] = useState(firstOpen?.id ?? '');
  const [qty, setQty] = useState<Record<string, number>>({});
  const [gateId, setGateId] = useState(state.profile.gateId);

  if (!win) {
    return (
      <div className="page">
        <div className="card">
          <h1>That window does not exist</h1>
          <p className="muted mt-2 mb-3">It may have been removed. Head back to today&apos;s windows.</p>
          <a className="btn btn-primary" href="#/student">Back to today</a>
        </div>
      </div>
    );
  }

  const status = resolveWindowStatus(state, win);
  const isOpen = status === 'open';
  const now = state.simNow;
  const selected = kitchens.find((k) => k.id === rid) ?? firstOpen;
  const taken = ordersInWindow(state, win.id).length;
  const remaining = remainingSlots(state, win);
  const myActive = state.orders.find(
    (o) => o.windowId === win.id && o.studentName === state.profile.name && (o.status === 'confirmed' || o.status === 'ready' || o.status === 'in_wave'),
  );

  const cartItems = selected
    ? selected.dishes
        .filter((d) => d.available && (qty[d.id] ?? 0) > 0)
        .map((d) => ({ dish: d, qty: qty[d.id] }))
    : [];
  const count = cartItems.reduce((s, i) => s + i.qty, 0);
  const subtotal = cartItems.reduce((s, i) => s + i.qty * i.dish.price, 0);
  const over = subtotal - win.priceCeiling;
  const paused = Boolean(selected && !selected.capacityAccepted);
  const canPay = isOpen && count > 0 && over <= 0 && remaining > 0 && !paused;

  function add(d: Dish) {
    if (!d.available) {
      toast(`${d.name} is sold out at ${selected?.name}.`, 'error');
      return;
    }
    setQty((q) => ({ ...q, [d.id]: (q[d.id] ?? 0) + 1 }));
  }

  function remove(d: Dish) {
    setQty((q) => {
      const next = { ...q };
      const n = (next[d.id] ?? 0) - 1;
      if (n <= 0) delete next[d.id];
      else next[d.id] = n;
      return next;
    });
  }

  function switchKitchen(id: string) {
    if (id === rid) return;
    const target = kitchens.find((k) => k.id === id);
    if (!target) return;
    if (!target.capacityAccepted) {
      toast(`${target.name} has paused orders for this window.`, 'error');
      return;
    }
    if (count > 0) {
      toast('One kitchen per order. Remove your items to switch kitchens.', 'error');
      return;
    }
    setRid(id);
  }

  function pay() {
    if (!canPay || !selected) return;
    const order = buildOrder(state, {
      window: win!,
      restaurantId: selected.id,
      gateId,
      hostelId: state.profile.hostelId,
      items: cartItems.map((i) => ({ dishId: i.dish.id, qty: i.qty })),
      channel: 'window',
      pickupPointId: state.pickupPoints.find((p) => p.open && p.gateId === gateId)?.id,
      payment: { method: 'UPI · simulated', status: 'paid', txnId: newTxnId(), simulated: true },
    });
    dispatch({ type: 'place_order', order });
    toast(`Order ${order.id} confirmed. Show your pass at ${getGate(gateId).name}.`);
    setQty({});
    window.location.hash = `/student/pass/${order.id}`;
  }

  const payLabel =
    count === 0
      ? 'Add a dish to pay'
      : over > 0
        ? `Over ceiling by ${inr(over)}`
        : remaining <= 0
          ? 'Window is full'
          : paused
            ? 'Kitchen paused'
            : `Pay ${inr(subtotal)}, UPI demo`;

  return (
    <div className="page">
      <a className="back-link" href="#/student">Back to today</a>

      <section className="card mb-3.5 flex flex-wrap items-start justify-between gap-x-5 gap-y-3.5 px-6 py-[22px] max-sm:px-4 max-sm:py-[17px]">
        <div>
          <p className="overline">Smart Meal Window</p>
          <h1 className="font-display text-[clamp(1.8rem,3.4vw,2.45rem)] leading-[1.08] font-semibold tracking-[-0.032em]">{MEAL_LABEL[win.meal]}, {fmtDay(win.opensAt)}</h1>
          <p className="page-sub mt-2">Order until {fmtTime(win.closesAt)}. Pickup from {fmtTime(win.serviceAt)} at your gate.</p>
        </div>
        <div className="flex flex-none flex-col items-end gap-[5px] text-right text-[12.5px] text-ink-soft max-sm:items-start max-sm:text-left max-[430px]:text-xs">
          <Pill tone={isOpen ? 'accent' : 'neutral'}>{isOpen ? countdownText(win.closesAt, now) : status === 'scheduled' ? `Opens ${fmtTime(win.opensAt)}` : status === 'fulfilled' ? 'Fulfilled' : 'Closed'}</Pill>
          <span><b className="text-ink tabular-nums">{taken}</b> of {win.capacity} slots taken</span>
          <span><b className="text-ink tabular-nums">{inr(win.priceCeiling)}</b> ceiling per order</span>
        </div>
      </section>

      {!isOpen ? (
        <section className="card px-6 pt-6 pb-[22px] max-sm:px-4 max-sm:py-[18px]">
          <h2 className="mb-2 text-[1.65rem]">{status === 'scheduled' ? `This window opens at ${fmtTime(win.opensAt)}` : 'This window is closed'}</h2>
          <p className="text-[13.5px] leading-[1.5] text-ink-soft">
            {status === 'scheduled'
              ? `Come back in ${countdownText(win.opensAt, now)}. The kitchen list and menu will be here.`
              : status === 'fulfilled'
                ? `All orders were handed off. ${taken} orders went out in this wave.`
                : `Ordering closed at ${fmtTime(win.closesAt)}. ${taken} orders were placed before close.`}
          </p>
          {myActive ? <a className="btn btn-primary mt-3.5 mr-2" href={`#/student/pass/${myActive.id}`}>View your pass for {myActive.id}</a> : null}
          <a className="btn btn-ghost mt-3.5 mr-2" href="#/student">Back to today</a>
        </section>
      ) : (
        <>
          <p className="mb-3.5 rounded-r-[10px] border-l-[3px] border-accent bg-surface-2 px-3.5 py-2.5 text-[13px] leading-[1.5] text-ink-soft">{win.note}</p>
          <div className="grid grid-cols-[minmax(0,1fr)_348px] items-start gap-[18px] max-[960px]:grid-cols-1">
            <div className="flex min-w-0 flex-col gap-[13px]">
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Kitchens in this window">
                {kitchens.map((k) => {
                  const active = selected?.id === k.id;
                  return (
                    <button
                      key={k.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`flex min-h-[54px] flex-[0_1_auto] cursor-pointer flex-col gap-0.5 rounded-xl border bg-surface px-3.5 py-[9px] text-left transition max-sm:flex-[1_1_150px] ${
                        active
                          ? 'border-ink bg-white shadow-[inset_0_0_0_1px_var(--color-ink)]'
                          : 'border-line hover:border-line-strong hover:bg-white'
                      } ${!k.capacityAccepted ? 'border-dashed' : ''}`}
                      onClick={() => switchKitchen(k.id)}
                    >
                      <b className="text-[13.5px] leading-[1.3] font-semibold">{k.name}</b>
                      <span
                        className={`text-[11.5px] leading-[1.35] ${
                          !k.capacityAccepted ? 'text-risk' : active ? 'text-ink-soft' : 'text-ink-faint'
                        }`}
                      >
                        {k.capacityAccepted ? `${k.cuisine}, ${k.prepMin} min` : 'Paused for this window'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selected ? (
                <section className="card px-[22px] pt-5 pb-1.5 max-sm:px-[15px] max-sm:pt-[17px]" aria-label={`${selected.name} menu`}>
                  <div className="mb-2.5 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                    <div>
                      <h2 className="text-[1.45rem]">{selected.name}</h2>
                      <p className="mt-1 text-[13px] leading-[1.5] text-ink-soft">
                        {selected.cuisine}{' '}
                        <span className="ml-1.5 inline-flex items-center gap-1 align-middle font-semibold whitespace-nowrap text-accent-ink" aria-label={`Rated ${selected.rating} out of 5`}><Icon name="star" size={12} filled /> {selected.rating.toFixed(1)}</span>
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-0.5 text-xs whitespace-nowrap text-ink-faint max-[430px]:flex-row max-[430px]:flex-wrap max-[430px]:items-center max-[430px]:gap-x-2.5">
                      <span>{selected.prepMin} min prep</span>
                      <span>{selected.capacity} covers accepted</span>
                    </div>
                  </div>

                  {paused ? (
                    <p className="form-error !mt-0 !mb-2.5" role="alert">{selected.name} has paused orders for this window. Pick another kitchen.</p>
                  ) : null}

                  <ul>
                    {selected.dishes.map((d) => {
                      const q = qty[d.id] ?? 0;
                      return (
                        <li
                          key={d.id}
                          className={`grid grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-[11px] border-t border-line py-3 first:border-t-0 first:pt-1 max-[430px]:grid-cols-[16px_minmax(0,1fr)] max-[430px]:gap-y-2 ${
                            !d.available ? 'opacity-55' : ''
                          }`}
                        >
                          <span className={`veg-mark${d.veg ? '' : ' is-nonveg'}`} role="img" aria-label={d.veg ? 'Vegetarian' : 'Non-vegetarian'} />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-[7px] gap-y-[5px]">
                              <b className="text-sm leading-[1.3] font-semibold">{d.name}</b>
                              {d.tags.map((t) => (
                                <span key={t} className="rounded-[5px] bg-surface-2 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.04em] whitespace-nowrap text-ink-soft uppercase">{t}</span>
                              ))}
                            </div>
                            <div className="mt-[3px] flex flex-wrap gap-x-2.5 gap-y-0.5 text-xs text-ink-faint">
                              <span className="font-semibold text-ink">{inr(d.price)}</span>
                              <span>ready in {d.prepMin} min</span>
                            </div>
                          </div>
                          {d.available ? (
                            q > 0 ? (
                              <div
                                className="inline-flex flex-none items-center overflow-hidden rounded-full border border-line-strong bg-white max-[430px]:col-start-2 max-[430px]:justify-self-start"
                                role="group"
                                aria-label={`Quantity for ${d.name}`}
                              >
                                <button type="button" className={STEPPER_BTN} onClick={() => remove(d)} aria-label={`Remove one ${d.name}`}>−</button>
                                <span className={STEPPER_VAL} aria-label={`${q} in cart`}>{q}</span>
                                <button type="button" className={STEPPER_BTN} onClick={() => add(d)} aria-label={`Add one ${d.name}`}>+</button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm max-[430px]:col-start-2 max-[430px]:justify-self-start"
                                onClick={() => add(d)}
                                aria-label={`Add ${d.name} to cart`}
                              >
                                Add
                              </button>
                            )
                          ) : (
                            <span className="max-[430px]:col-start-2 max-[430px]:justify-self-start"><Pill tone="neutral">Sold out</Pill></span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : (
                <section className="card"><p className="text-[13.5px] text-ink-soft">No kitchens are attached to this window.</p></section>
              )}
            </div>

            <aside className="sticky top-[84px] min-w-0 max-[960px]:static">
              <div className="card px-5 pt-5 pb-[18px] max-sm:px-[15px] max-sm:pt-4 max-sm:pb-[15px]">
                <div className="card-head !mb-2">
                  <div>
                    <p className="overline">Your order</p>
                    <h2>{selected?.name ?? 'Cart'}</h2>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-surface-2 px-[9px] py-1 text-[11.5px] font-semibold whitespace-nowrap text-ink-soft">
                    {count} {count === 1 ? 'item' : 'items'}
                  </span>
                </div>

                {cartItems.length === 0 ? (
                  <p className="pt-0.5 pb-2.5 text-[13.5px] leading-[1.5] text-ink-soft">Nothing here yet. Add a dish from {selected?.name ?? 'a kitchen'}.</p>
                ) : (
                  <>
                    <ul className="my-0.5 mb-2">
                      {cartItems.map(({ dish: d, qty: q }) => (
                        <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 border-t border-line py-2">
                          <div className="flex min-w-0 flex-col gap-px">
                            <b className="text-[13px] leading-[1.3] font-semibold">{d.name}</b>
                            <span className="text-[11.5px] text-ink-faint">{inr(d.price)} each</span>
                          </div>
                          <div className="inline-flex items-center overflow-hidden rounded-full border border-line-strong bg-white" role="group" aria-label={`Quantity for ${d.name}`}>
                            <button type="button" className={STEPPER_SM_BTN} onClick={() => remove(d)} aria-label={`Remove one ${d.name}`}>−</button>
                            <span className={STEPPER_SM_VAL}>{q}</span>
                            <button type="button" className={STEPPER_SM_BTN} onClick={() => add(d)} aria-label={`Add one ${d.name}`}>+</button>
                          </div>
                          <span className="min-w-11 text-right text-[13px] font-semibold tabular-nums">{inr(d.price * q)}</span>
                        </li>
                      ))}
                    </ul>
                    <dl className="mb-2 border-t border-dashed border-line-strong pt-[9px]">
                      <div className="flex justify-between gap-2.5 py-0.5 text-[12.5px] text-ink-soft"><dt>Item total</dt><dd className="tabular-nums">{inr(subtotal)}</dd></div>
                      <div className="flex justify-between gap-2.5 py-0.5 text-[12.5px] text-ink-soft"><dt>CampusDrop fee (pooled)</dt><dd className="tabular-nums">₹0</dd></div>
                      <div className="mt-1.5 flex justify-between gap-2.5 border-t border-line pt-2 text-[14.5px] font-bold text-ink"><dt>To pay</dt><dd className="tabular-nums">{inr(subtotal)}</dd></div>
                    </dl>
                    {over > 0 ? (
                      <p className="form-error !mt-1 !mb-0" role="alert">{inr(over)} over the {inr(win.priceCeiling)} window ceiling. Remove an item to check out.</p>
                    ) : (
                      <p className="fine">Within the {inr(win.priceCeiling)} window ceiling.</p>
                    )}
                  </>
                )}

                <fieldset className="mt-3 mb-0 min-w-0 border-0 p-0">
                  <legend className="mb-0.5 p-0 text-[10.5px] font-bold tracking-[0.12em] text-ink-faint uppercase">Pickup gate</legend>
                  {win.gateIds.map((id) => {
                    const g = getGate(id);
                    const served = HOSTELS.filter((h) => h.gateId === id);
                    const short = Math.min(...served.map((h) => h.walkMin));
                    const long = Math.max(...served.map((h) => h.walkMin));
                    const checked = gateId === id;
                    return (
                      <label
                        key={id}
                        className={`mt-1.5 flex cursor-pointer items-start gap-[9px] rounded-[10px] border bg-white px-2.5 py-2 ${
                          checked ? 'border-ink shadow-[inset_0_0_0_1px_var(--color-ink)]' : 'border-line'
                        }`}
                      >
                        <input
                          type="radio"
                          name="gate"
                          value={id}
                          checked={checked}
                          onChange={() => setGateId(id)}
                          className="mt-[3px] h-[15px] w-[15px] flex-none accent-ink"
                        />
                        <span className="flex min-w-0 flex-col gap-px">
                          <b className="text-[12.5px] font-semibold">{g.name}</b>
                          <span className="text-[11px] leading-[1.4] text-ink-faint">{g.landmark}</span>
                          <span className="text-[11px] leading-[1.4] text-ink-faint">{served.length} hostels, {short === long ? `${short}` : `${short}–${long}`} min walk</span>
                        </span>
                      </label>
                    );
                  })}
                </fieldset>

                <button type="button" className="btn btn-primary btn-block mt-3 max-[960px]:hidden" onClick={pay} disabled={!canPay}>
                  {payLabel}
                </button>
                <p className="fine mt-[9px]">Demo payment. No money moves. Free cancellation until the kitchen marks it ready.</p>
              </div>
            </aside>
          </div>

          {count > 0 ? (
            <div className="hidden max-[960px]:fixed max-[960px]:inset-x-0 max-[960px]:bottom-0 max-[960px]:z-[70] max-[960px]:flex max-[960px]:items-center max-[960px]:justify-between max-[960px]:gap-3 max-[960px]:bg-ink max-[960px]:px-4 max-[960px]:pt-2.5 max-[960px]:pb-[calc(10px+env(safe-area-inset-bottom))] max-[960px]:text-white max-[960px]:shadow-[0_-12px_30px_rgba(8,18,16,0.35)]">
              <div>
                <b className="block text-[13px] leading-[1.3] font-bold">{count} {count === 1 ? 'item' : 'items'}</b>
                <span className="block text-xs leading-[1.3] text-[#cfcfcf]">{inr(subtotal)}{over > 0 ? ', over ceiling' : ''}</span>
              </div>
              <button type="button" className="btn btn-primary min-h-10 flex-none max-[430px]:px-[13px]" onClick={pay} disabled={!canPay}>
                {canPay ? `Pay ${inr(subtotal)}` : over > 0 ? 'Over ceiling' : 'Unavailable'}
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
