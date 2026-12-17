import { useState } from 'react';
import { useStore } from '../../lib/store';
import { CAMPUS_NAME, MEAL_LABEL, getGate, getHostel } from '../../lib/seed';
import { kitchenForecast } from '../../lib/forecast';
import { resolveWindowStatus, ordersInWindow } from '../../lib/logic';
import { countdownText, fmtDay, fmtTime, inr, pct } from '../../lib/time';
import { Icon } from '../../components/Icon';
import { EmptyState, PageHead, Pill, orderStatusMeta, windowStatusMeta } from '../../components/ui';
import type { MealWindow, Order, Restaurant as Kitchen } from '../../lib/types';

const sum = (list: number[]) => list.reduce((s, n) => s + n, 0);

const TICKET_STATUS: Record<Order['status'], string> = {
  confirmed: 'border-line bg-white',
  ready: 'border-[#c3dcd1] bg-[#f7fbf9]',
  in_wave: 'border-[#efc39c] bg-[#fffaf4]',
  completed: 'border-line bg-white opacity-[0.72]',
  cancelled: 'border-line bg-paper opacity-60',
};
const FC_RANGE_B = 'text-[10.5px] tracking-[0.1em] text-[#ffb37a] uppercase';
const TH = 'whitespace-nowrap border-b border-line-strong px-2 py-[6px] text-[10px] font-bold tracking-[0.1em] text-ink-faint uppercase';
const TD = 'border-b border-line px-2 py-[9px] align-middle leading-[1.4]';
const STAT = 'min-w-0 rounded-[10px] border border-line bg-white px-[10px] py-2 max-[430px]:px-2 max-[430px]:py-[7px]';
const STAT_DT = 'text-[10.5px] leading-[1.3] font-semibold text-ink-faint max-[430px]:text-[10px]';
const STAT_DD = 'mx-0 mt-0.5 mb-0 text-[13.5px] leading-[1.3] font-bold text-ink tabular-nums [overflow-wrap:anywhere] max-[430px]:text-[13px]';
const STATUS_ROW = 'flex items-baseline justify-between gap-3.5 border-t border-line py-2 text-[13px] first:border-t-0';
const STATUS_DT = 'flex-none text-ink-soft';
const STATUS_DD = 'm-0 max-w-[64%] text-right font-semibold [overflow-wrap:anywhere]';

export function Restaurant() {
  const { state } = useStore();
  const [rid, setRid] = useState('r1');
  const [winId, setWinId] = useState('w_lunch');

  const kitchens = state.restaurants.filter((r) => (r.kind ?? 'food') === 'food');
  const restaurant = kitchens.find((r) => r.id === rid) ?? kitchens[0];
  const kitchenWindows = state.windows.filter((w) => w.restaurantIds.includes(restaurant.id));
  const win =
    kitchenWindows.find((w) => w.id === winId) ??
    kitchenWindows.find((w) => resolveWindowStatus(state, w) === 'open') ??
    kitchenWindows[0];

  return (
    <div className="page">
      <PageHead
        eyebrow={`Kitchen console · ${CAMPUS_NAME}`}
        title={`Prep for ${MEAL_LABEL[win.meal].toLowerCase()} before the orders land.`}
        sub="Accept capacity, read expected covers, manage combos and menu stock, and mark tickets ready for the CampusDrop wave."
      />

      <div className="mb-4 flex flex-col gap-[11px]">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Choose kitchen">
          {kitchens.map((r) => {
            const active = r.id === restaurant.id;
            return (
              <button
                key={r.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`flex min-h-[54px] flex-[1_1_190px] cursor-pointer appearance-none flex-col gap-0.5 rounded-xl border px-[13px] py-[9px] text-left transition-[border-color,box-shadow,background-color] duration-150 ease-[ease] max-[560px]:flex-[1_1_100%] ${
                  active
                    ? 'border-ink bg-white shadow-[inset_0_0_0_1px_var(--color-ink)]'
                    : 'border-line bg-surface hover:border-line-strong hover:bg-white'
                }`}
                onClick={() => setRid(r.id)}
              >
                <b className="text-[13.5px] leading-[1.3] font-semibold">{r.name}</b>
                <span className={`inline-flex items-center gap-1 text-[11.5px] leading-[1.35] ${active ? 'text-ink-soft' : 'text-ink-faint'}`}>{r.cuisine} <span aria-hidden="true">·</span> <Icon name="star" size={11} filled className="text-accent" /> {r.rating.toFixed(1)}</span>
              </button>
            );
          })}
        </div>

        <div className="inline-flex max-w-full flex-wrap gap-0.5 self-start rounded-full border border-line bg-surface-2 p-[3px]" role="group" aria-label="Choose meal window">
          {kitchenWindows.map((w) => {
            const st = resolveWindowStatus(state, w);
            const pressed = w.id === win.id;
            return (
              <button
                key={w.id}
                type="button"
                aria-pressed={pressed}
                onClick={() => setWinId(w.id)}
                className={`inline-flex cursor-pointer appearance-none items-baseline gap-[5px] rounded-full border-0 px-3 py-[6px] text-[12.5px] font-semibold whitespace-nowrap transition-[background-color,color] duration-150 ease-[ease] max-[560px]:px-[10px] max-[560px]:text-[12px] ${
                  pressed ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'
                }`}
              >
                {MEAL_LABEL[w.meal]}
                <small className={`text-[10px] font-semibold ${pressed ? 'opacity-80' : 'opacity-[0.72]'}`}>{windowStatusMeta[st].label}</small>
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="grid grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)] items-start gap-4 max-[980px]:grid-cols-1"
        role="tabpanel"
        aria-label={`${restaurant.name}, ${MEAL_LABEL[win.meal]} window`}
      >
        <div className="flex min-w-0 flex-col gap-4">
          <ForecastCard restaurant={restaurant} win={win} />
          <PrepSheet restaurant={restaurant} win={win} />
        </div>
        <aside className="flex min-w-0 flex-col gap-4 max-[980px]:grid max-[980px]:grid-cols-2 max-[980px]:items-start max-[760px]:grid-cols-1">
          <CapacityCard restaurant={restaurant} />
          <StatusCard restaurant={restaurant} win={win} />
          <SalesCard restaurant={restaurant} />
          <AvailabilityCard restaurant={restaurant} />
          <Scorecard restaurant={restaurant} />
        </aside>
      </div>
    </div>
  );
}

function ForecastCard({ restaurant, win }: { restaurant: Kitchen; win: MealWindow }) {
  const { state } = useStore();
  const fc = kitchenForecast(state, win, restaurant.id);
  const observed = state.orders.filter(
    (o) => o.windowId === win.id && o.restaurantId === restaurant.id && o.status !== 'cancelled',
  ).length;
  const kitchens = win.restaurantIds
    .map((id) => state.restaurants.find((r) => r.id === id))
    .filter((r): r is Kitchen => Boolean(r));
  const totalAccepted = kitchens.filter((k) => k.capacityAccepted).reduce((s, k) => s + k.capacity, 0);
  const share = restaurant.capacityAccepted && totalAccepted > 0 ? restaurant.capacity / totalAccepted : 0;
  const axisMax = Math.max(10, Math.ceil(Math.max(fc.high, observed, 1) / 10) * 10);

  return (
    <section
      className="relative overflow-hidden rounded-[18px] bg-[radial-gradient(120%_130%_at_100%_0%,#3c3c3c_0%,#272727_48%,#1a1a1a_100%)] px-[23px] pt-[21px] pb-[19px] text-rail-ink shadow-[0_30px_56px_-34px_rgba(0,0,0,0.55)] max-[560px]:px-4 max-[560px]:pt-[18px] max-[560px]:pb-4"
      aria-labelledby="fc-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="overline overline-light">Expected orders · planning model</p>
        <span className="rounded-full border border-white/18 bg-white/7 px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap text-[#f4ede4]">{MEAL_LABEL[win.meal]} · {fmtDay(win.opensAt)}</span>
      </div>
      <h2 id="fc-title" className="mt-2 max-w-[24ch] text-[clamp(1.45rem,2.4vw,1.9rem)] text-white">
        {restaurant.capacityAccepted ? `Plan for roughly ${fc.mid} covers from this window.` : 'You are paused for this window.'}
      </h2>

      <div className="my-[13px] flex flex-wrap items-end gap-x-4 gap-y-2">
        <div className="font-display text-[clamp(3.2rem,5.6vw,4.2rem)] leading-[0.86] font-semibold tracking-[-0.04em] text-white tabular-nums" aria-live="polite">{fc.mid}</div>
        <div className="pb-[3px] text-[12.5px] leading-[1.5] text-[#cfcfcf]">
          <b className={FC_RANGE_B}>Expected covers (mid case)</b><br />
          Low <b className={FC_RANGE_B}>{fc.low}</b> · High <b className={FC_RANGE_B}>{fc.high}</b> · Prep target is the high case.
        </div>
      </div>

      <div
        className="relative mt-1 h-2 rounded-full bg-white/14"
        role="img"
        aria-label={`Expected orders ${fc.low} to ${fc.high}, midpoint ${fc.mid}. Observed so far ${observed}.`}
      >
        <i className="absolute inset-y-0 rounded-full bg-[rgba(252,128,25,0.55)]" style={{ left: `${(fc.low / axisMax) * 100}%`, width: `${Math.max(2, ((fc.high - fc.low) / axisMax) * 100)}%` }} />
        <b className="absolute -top-1 h-4 w-1 -translate-x-1/2 rounded-[3px] bg-accent shadow-[0_0_0_2px_#1f1f1f]" style={{ left: `${(fc.mid / axisMax) * 100}%` }} />
        {observed > 0 ? <em className="absolute -top-[3px] h-[14px] w-[2px] -translate-x-1/2 rounded-[2px] bg-white shadow-[0_0_0_1px_#1f1f1f]" style={{ left: `${Math.min(100, (observed / axisMax) * 100)}%` }} /> : null}
      </div>
      <div className="mt-[5px] flex justify-between text-[10.5px] text-rail-soft tabular-nums" aria-hidden="true">
        <span>0</span><span>{axisMax / 2}</span><span>{axisMax} covers</span>
      </div>

      <div className="mt-3 flex flex-wrap justify-between gap-x-[14px] gap-y-1 border-t border-white/14 pt-[11px] text-[12.5px] text-[#e6e6e6]">
        <span><b className="text-white tabular-nums">{observed}</b> observed so far in this window</span>
        <span>Your capacity share <b className="text-white tabular-nums">{pct(share)}</b></span>
      </div>
      <p className="mt-2 text-[11.5px] leading-[1.5] text-[#a8a8a8]">
        {restaurant.capacityAccepted
          ? `Planning model, seeded for this demo: window capacity (${win.capacity}) × 42% fill assumption × your share of accepted kitchen capacity (${totalAccepted} covers pooled). Not a live Swiggy forecast.`
          : 'Paused kitchens receive a zero share of expected orders. Flip “Accept orders” below to rejoin the pool; the estimate updates immediately.'}
      </p>
    </section>
  );
}

function PrepSheet({ restaurant, win }: { restaurant: Kitchen; win: MealWindow }) {
  const { state, dispatch, toast } = useStore();
  const all = state.orders
    .filter((o) => o.windowId === win.id && o.restaurantId === restaurant.id)
    .sort((a, b) => a.placedAt - b.placedAt);
  const active = all.filter((o) => o.status !== 'cancelled');
  const confirmed = active.filter((o) => o.status === 'confirmed');
  const fc = kitchenForecast(state, win, restaurant.id);

  const prepMap = new Map<string, { name: string; plates: number; pending: number; prepMin: number }>();
  for (const o of active) {
    for (const it of o.items) {
      const cur = prepMap.get(it.dishId) ?? {
        name: it.name,
        plates: 0,
        pending: 0,
        prepMin: restaurant.dishes.find((d) => d.id === it.dishId)?.prepMin ?? restaurant.prepMin,
      };
      cur.plates += it.qty;
      if (o.status === 'confirmed') cur.pending += it.qty;
      prepMap.set(it.dishId, cur);
    }
  }
  const prepRows = [...prepMap.values()].sort((a, b) => b.pending - a.pending || b.plates - a.plates);
  const totalPlates = sum(prepRows.map((r) => r.plates));
  const pendingPlates = sum(prepRows.map((r) => r.pending));
  const status = resolveWindowStatus(state, win);
  let emptyCopy = 'No orders were placed in this window.';
  if (status === 'open') emptyCopy = 'The window is open. Orders appear here the moment a student pays, with dish totals for the pass.';
  else if (status === 'scheduled') emptyCopy = `This window opens at ${fmtTime(win.opensAt)}. Use the forecast above to plan prep in the meantime.`;

  return (
    <section className="card" aria-labelledby="prep-title">
      <div className="card-head items-center">
        <div>
          <p className="overline">Live prep sheet</p>
          <h2 id="prep-title">{MEAL_LABEL[win.meal]} tickets for {restaurant.name}</h2>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={confirmed.length === 0}
          onClick={() => {
            if (!confirmed.length) return;
            dispatch({ type: 'mark_all_ready', restaurantId: restaurant.id, windowId: win.id });
            toast(`${confirmed.length} ${MEAL_LABEL[win.meal].toLowerCase()} ${confirmed.length === 1 ? 'ticket' : 'tickets'} marked ready. Ops can dispatch once every order in a gate wave is ready.`);
          }}
        >
          {confirmed.length === 1 ? 'Mark ticket ready' : confirmed.length > 1 ? `Mark all ${confirmed.length} ready` : 'Mark all ready'}
        </button>
      </div>

      {active.length === 0 ? (
        <>
          <EmptyState title="No orders for this kitchen in this window yet">
            {emptyCopy}
          </EmptyState>
          <p className="fine">High-case prep target: {fc.high} covers. Nothing to mark ready yet.</p>
        </>
      ) : (
        <>
          <div className="mb-1 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-soft">
            <span><b className="font-bold text-ink">{active.length}</b> active {active.length === 1 ? 'ticket' : 'tickets'}</span>
            <span><b className="font-bold text-ink">{pendingPlates}</b> plates still to cook</span>
            <span><b className="font-bold text-ink">{totalPlates - pendingPlates}</b> plates ready or handed off</span>
            <span><b className="font-bold text-ink">{confirmed.length}</b> awaiting “ready”</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[12.5px]">
              <caption className="sr-only">Dishes to prep for this window, aggregated across live orders</caption>
              <thead>
                <tr>
                  <th scope="col" className={`${TH} text-left`}>Dish</th>
                  <th scope="col" className={`${TH} text-right`}>Plates ordered</th>
                  <th scope="col" className={`${TH} text-right`}>Still to cook</th>
                  <th scope="col" className={`${TH} text-right`}>Prep each</th>
                </tr>
              </thead>
              <tbody>
                {prepRows.map((r) => (
                  <tr key={r.name}>
                    <td className={`${TD} min-w-[138px]`}><b className="font-semibold text-ink">{r.name}</b></td>
                    <td className={`${TD} text-right tabular-nums whitespace-nowrap`}>{r.plates}</td>
                    <td className={`${TD} text-right tabular-nums whitespace-nowrap`}>{r.pending > 0 ? <b className="font-semibold text-ink">{r.pending}</b> : '—'}</td>
                    <td className={`${TD} text-right tabular-nums whitespace-nowrap`}>{r.prepMin} min</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="mt-[14px] mb-2 border-t border-dashed border-line pt-3 text-[1.12rem] tracking-[-0.015em]">Order tickets</h3>
          <ul className="flex flex-col gap-2">
            {all.map((o) => (
              <Ticket key={o.id} order={o} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

const CHANNEL_BADGE: Record<string, string> = {
  window: 'Smart Meal Window',
  swiggy_food: 'Swiggy Food · simulated',
  instamart: 'Instamart · simulated',
};

function Ticket({ order }: { order: Order }) {
  const { dispatch, toast } = useStore();
  const meta = orderStatusMeta[order.status];
  return (
    <li className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-xl border px-3 py-[10px] ${TICKET_STATUS[order.status]}`}>
      <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-0.5">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <b className="text-[13.5px] font-bold">{order.id}</b>
          <span className="text-[11.5px] leading-[1.4] text-ink-faint">{order.studentName} · {getHostel(order.hostelId).name} · {getGate(order.gateId).name}</span>
          {order.channel && order.channel !== 'window' ? (
            <span className="rounded-full bg-accent-wash px-1.5 py-0.5 text-[9.5px] font-bold text-accent-ink uppercase">{CHANNEL_BADGE[order.channel]}</span>
          ) : null}
        </div>
        <p className="text-[12.5px] leading-[1.45] text-ink">{order.items.map((i) => `${i.qty} × ${i.name}`).join(' · ')}</p>
        <p className="text-[11.5px] leading-[1.4] text-ink-faint">Placed {fmtTime(order.placedAt)} · {inr(order.paidTotal ?? order.total)} paid ({order.payment?.simulated ? 'simulated' : 'demo'})</p>
      </div>
      <div className="flex flex-none flex-wrap items-center gap-[7px] max-[430px]:w-full max-[430px]:justify-between">
        <Pill tone={meta.tone}>{meta.label}</Pill>
        {order.status === 'confirmed' ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              dispatch({ type: 'mark_ready', orderId: order.id });
              toast(`${order.id} marked ready for pickup.`);
            }}
          >
            Mark ready
          </button>
        ) : null}
      </div>
    </li>
  );
}

function CapacityCard({ restaurant }: { restaurant: Kitchen }) {
  const { dispatch, toast } = useStore();
  const setCapacity = (capacity: number, accepted = restaurant.capacityAccepted) => {
    dispatch({ type: 'set_capacity', restaurantId: restaurant.id, capacity, accepted });
  };
  return (
    <section className="card" aria-labelledby="cap-title">
      <div className="card-head">
        <div>
          <p className="overline">Window capacity</p>
          <h2 id="cap-title">Covers &amp; availability</h2>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <b className="text-[13.5px] font-semibold">{restaurant.capacityAccepted ? 'Accepting orders' : 'Paused for this window'}</b>
          <span className="fine">
            {restaurant.capacityAccepted
              ? 'You are pooled into shared windows. Pause any time before prep starts.'
              : 'Your share of expected orders is zero while paused.'}
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={restaurant.capacityAccepted}
          aria-label={`Accept orders for ${restaurant.name}`}
          className={`relative h-[27px] w-[46px] flex-none cursor-pointer appearance-none rounded-full border-0 p-0 transition-[background-color] duration-[160ms] ease-[ease] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink ${
            restaurant.capacityAccepted ? 'bg-ok' : 'bg-line-strong'
          }`}
          onClick={() => {
            const next = !restaurant.capacityAccepted;
            setCapacity(restaurant.capacity, next);
            toast(next ? `${restaurant.name} is accepting orders again.` : `${restaurant.name} paused orders for all windows.`, next ? 'ok' : 'info');
          }}
        >
          <i className={`absolute top-[3px] left-[3px] h-[21px] w-[21px] rounded-full bg-white shadow-[0_1px_3px_rgba(10,20,18,0.35)] transition-[transform] duration-[160ms] ease-[ease] ${
            restaurant.capacityAccepted ? 'translate-x-[19px]' : ''
          }`} />
        </button>
      </div>

      <div className="mt-[13px] mb-[9px] flex flex-wrap items-center gap-x-2 gap-y-[6px] border-t border-dashed border-line pt-[11px]">
        <button
          type="button"
          className="inline-grid h-[38px] min-w-[38px] cursor-pointer appearance-none place-items-center rounded-[9px] border border-line-strong bg-surface px-[7px] text-[16px] font-bold text-ink enabled:hover:border-ink enabled:hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
          onClick={() => setCapacity(Math.max(10, restaurant.capacity - 5))}
          disabled={restaurant.capacity <= 10}
          aria-label={`Decrease covers by 5, currently ${restaurant.capacity}`}
        >
          −
        </button>
        <span className="min-w-10 text-center font-display text-[1.7rem] leading-none font-semibold tracking-[-0.02em] tabular-nums" aria-live="polite">{restaurant.capacity}</span>
        <button
          type="button"
          className="inline-grid h-[38px] min-w-[38px] cursor-pointer appearance-none place-items-center rounded-[9px] border border-line-strong bg-surface px-[7px] text-[16px] font-bold text-ink enabled:hover:border-ink enabled:hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
          onClick={() => setCapacity(Math.min(120, restaurant.capacity + 5))}
          disabled={restaurant.capacity >= 120}
          aria-label={`Increase covers by 5, currently ${restaurant.capacity}`}
        >
          +
        </button>
        <span className="fine flex-[1_1_110px]">covers per window, pooled with other kitchens</span>
      </div>
      <p className="fine">Accepted capacity sets your share of expected orders. These controls apply to every window this kitchen serves.</p>
    </section>
  );
}

function StatusCard({ restaurant, win }: { restaurant: Kitchen; win: MealWindow }) {
  const { state } = useStore();
  const status = resolveWindowStatus(state, win);
  const meta = windowStatusMeta[status];
  const taken = ordersInWindow(state, win.id).length;
  const longestPrep = Math.max(...restaurant.dishes.map((d) => d.prepMin), restaurant.prepMin);

  let copy: string;
  if (status === 'open') copy = `Students can order until ${fmtTime(win.closesAt)} (${countdownText(win.closesAt, state.simNow)}). Mark each ticket ready before the wave is dispatched.`;
  else if (status === 'scheduled') copy = `Ordering opens at ${fmtTime(win.opensAt)}. Accept capacity now so ops can pool this kitchen in.`;
  else if (status === 'fulfilled') copy = 'Every order in this window was handed off at the gate. Service is wrapped.';
  else if (status === 'cancelled') copy = 'Ops cancelled this window. No student orders can be placed until it is restored to schedule.';
  else copy = `Ordering closed at ${fmtTime(win.closesAt)}. Finish any open tickets; CampusDrop hands off from ${fmtTime(win.serviceAt)}.`;

  return (
    <section className="card" aria-labelledby="win-title">
      <div className="card-head">
        <div>
          <p className="overline">Window status</p>
          <h2 id="win-title">{MEAL_LABEL[win.meal]} · {fmtDay(win.opensAt)}</h2>
        </div>
        <Pill tone={meta.tone}>{meta.label}</Pill>
      </div>
      <p className="muted">{copy}</p>
      <dl className="mt-[11px] mb-0">
        <div className={STATUS_ROW}><dt className={STATUS_DT}>Ordering</dt><dd className={STATUS_DD}>{fmtTime(win.opensAt)}–{fmtTime(win.closesAt)}</dd></div>
        <div className={STATUS_ROW}><dt className={STATUS_DT}>Pickup from</dt><dd className={STATUS_DD}>{fmtTime(win.serviceAt)}</dd></div>
        <div className={STATUS_ROW}><dt className={STATUS_DT}>Price ceiling</dt><dd className={STATUS_DD}>{inr(win.priceCeiling)} per order</dd></div>
        <div className={STATUS_ROW}><dt className={STATUS_DT}>Slots taken</dt><dd className={STATUS_DD}>{taken} of {win.capacity}</dd></div>
        <div className={STATUS_ROW}>
          <dt className={STATUS_DT}>Pooled kitchens</dt>
          <dd className={STATUS_DD}>{win.restaurantIds.map((id) => state.restaurants.find((r) => r.id === id)?.name ?? id).join(', ')}</dd>
        </div>
      </dl>
      <p className="fine mt-2.5 border-t border-dashed border-line pt-2.5">
        Longest dish takes {longestPrep} min. For a {fmtTime(win.serviceAt)} pickup, start the last batch by {fmtTime(win.serviceAt - longestPrep * 60000)}.
      </p>
    </section>
  );
}

function SalesCard({ restaurant }: { restaurant: Kitchen }) {
  const { state } = useStore();
  const liveWindowIds = new Set(state.windows.filter((w) => w.restaurantIds.includes(restaurant.id)).map((w) => w.id));
  const today = state.orders.filter((o) => o.restaurantId === restaurant.id && liveWindowIds.has(o.windowId) && o.status !== 'cancelled');
  const gmv = today.reduce((s, o) => s + o.total, 0);
  const online = today.filter((o) => o.channel === 'swiggy_food').length;
  const combos = restaurant.dishes.filter((d) => d.category === 'combo');
  const combosLive = combos.filter((d) => d.available).length;
  return (
    <section className="card" aria-labelledby="sales-title">
      <div className="card-head">
        <div>
          <p className="overline">Today’s sales</p>
          <h2 id="sales-title">Orders &amp; campus combos</h2>
        </div>
        <span className="soft-chip">{combosLive}/{combos.length} combos live</span>
      </div>
      <div className="grid grid-cols-2 gap-[7px]">
        <div className={STAT}><dt className={STAT_DT}>Orders today</dt><dd className={STAT_DD}>{today.length}</dd></div>
        <div className={STAT}><dt className={STAT_DT}>Sales (GMV)</dt><dd className={STAT_DD}>{inr(gmv)}</dd></div>
        <div className={STAT}><dt className={STAT_DT}>Avg ticket</dt><dd className={STAT_DD}>{today.length ? inr(gmv / today.length) : '—'}</dd></div>
        <div className={STAT}><dt className={STAT_DT}>Swiggy mock orders</dt><dd className={STAT_DD}>{online}</dd></div>
      </div>
      <ul className="mt-2.5 border-t border-dashed border-line pt-2">
        {combos.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-2 py-1 text-[12px]">
            <span className="min-w-0 truncate font-semibold">{c.name}</span>
            <span className="flex flex-none items-center gap-1.5 text-ink-faint">
              {inr(c.price)}
              <span className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${c.available ? 'bg-ok-wash text-ok' : 'bg-risk-wash text-risk'}`}>{c.available ? 'Live' : 'Off'}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="fine mt-1.5">Discover orders arrive as Swiggy Food (simulated) tickets on the active window. Toggle combos off in Menu availability below.</p>
    </section>
  );
}

function AvailabilityCard({ restaurant }: { restaurant: Kitchen }) {
  const { dispatch, toast } = useStore();
  const live = restaurant.dishes.filter((d) => d.available).length;
  return (
    <section className="card" aria-labelledby="avail-title">
      <div className="card-head">
        <div>
          <p className="overline">Menu availability</p>
          <h2 id="avail-title">Sold-out switches</h2>
        </div>
        <span className="soft-chip">{live} of {restaurant.dishes.length} live</span>
      </div>
      <p className="fine" style={{ marginBottom: 4 }}>
        Switching a dish off removes it from student ordering immediately in every open window this kitchen serves.
      </p>
      <ul className="mt-1">
        {restaurant.dishes.map((d) => (
          <li key={d.id} className="flex items-center gap-[10px] border-t border-line py-2 first:border-t-0">
            <span
              className={`inline-grid h-[15px] w-[15px] flex-none place-items-center rounded-[3px] border-[1.5px] ${d.veg ? 'border-ok' : 'border-[#9b3a2a]'}`}
              aria-hidden="true"
            >
              <span className={`h-[7px] w-[7px] rounded-full ${d.veg ? 'bg-ok' : 'bg-[#9b3a2a]'}`} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-px">
              <b className="text-[13px] leading-[1.3] font-semibold">{d.name}</b>
              <span className="text-[11.5px] leading-[1.4] text-ink-faint">{inr(d.price)} · {d.prepMin} min · {d.category}{!d.available ? ' · sold out' : ''}</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={d.available}
              aria-label={`${d.name} available to order`}
              className={`relative h-[22px] w-[38px] flex-none cursor-pointer appearance-none rounded-full border-0 p-0 transition-[background-color] duration-[160ms] ease-[ease] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink ${
                d.available ? 'bg-ok' : 'bg-line-strong'
              }`}
              onClick={() => {
                dispatch({ type: 'toggle_dish', restaurantId: restaurant.id, dishId: d.id });
                toast(d.available ? `${d.name} marked sold out.` : `${d.name} is back on the menu.`, d.available ? 'info' : 'ok');
              }}
            >
              <i className={`absolute top-[3px] left-[3px] h-4 w-4 rounded-full bg-white shadow-[0_1px_3px_rgba(10,20,18,0.35)] transition-[transform] duration-[160ms] ease-[ease] ${
                d.available ? 'translate-x-4' : ''
              }`} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Scorecard({ restaurant }: { restaurant: Kitchen }) {
  const { state } = useStore();
  const hist = state.history.filter((h) => h.restaurantId === restaurant.id);
  const avg = (pick: (h: (typeof hist)[number]) => number) => (hist.length ? sum(hist.map(pick)) / hist.length : 0);
  const mae = avg((h) => Math.abs(h.predictedRisk - h.actualSkip));

  return (
    <section className="card" aria-labelledby="score-title">
      <div className="card-head">
        <div>
          <p className="overline">Scorecard · seeded history</p>
          <h2 id="score-title">How this kitchen has been running</h2>
        </div>
      </div>
      {hist.length === 0 ? (
        <p className="muted">No historic services for this kitchen yet.</p>
      ) : (
        <>
          <div className="mb-[9px] grid grid-cols-2 gap-[7px]">
            <div className={STAT}><dt className={STAT_DT}>Avg on-time handoff</dt><dd className={STAT_DD}>{Math.round(avg((h) => h.onTimePct))}%</dd></div>
            <div className={STAT}><dt className={STAT_DT}>Avg cost per order</dt><dd className={STAT_DD}>{inr(avg((h) => h.costPerOrder))}</dd></div>
            <div className={STAT}><dt className={STAT_DT}>Avg orders / service</dt><dd className={STAT_DD}>{Math.round(avg((h) => h.orders))}</dd></div>
            <div className={STAT}><dt className={STAT_DT}>Forecast abs error</dt><dd className={STAT_DD}>{(mae * 100).toFixed(1)} pts</dd></div>
          </div>
          <p className="fine">
            Illustrative history seeded for the demo: {hist.length} past {hist.length === 1 ? 'service' : 'services'}, {inr(sum(hist.map((h) => h.gmv)))} GMV across them. Not live Swiggy data.
          </p>
        </>
      )}
    </section>
  );
}
