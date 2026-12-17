import { useStore } from '../../lib/store';
import { CAMPUS_NAME, getGate, getHostel, MEALS, MEAL_LABEL } from '../../lib/seed';
import { dishStreaks, forecastFor, isStaple } from '../../lib/forecast';
import { DEMO_DATE_KEY, countdownText, fmtLongDay, fmtTime, inr, pct } from '../../lib/time';
import { ordersInWindow, resolveWindowStatus, voteTally } from '../../lib/logic';
import type { VoteChoice } from '../../lib/types';
import { Pill, RiskRange, orderStatusMeta } from '../../components/ui';
import { FoodArt } from '../../components/FoodArt';
import { Icon } from '../../components/Icon';

const VOTE_BTN = 'flex min-h-[44px] flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border px-1.5 py-1.5 text-center transition-colors';
const VOTE_LABEL: Record<VoteChoice, string> = { eat: 'Eating at mess', skip: 'Skipping mess', unsure: 'Unsure' };

function dayLabel(n: number): string {
  const s = n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th';
  return `${n}${s} day`;
}

const CARD = 'card';

export function StudentHome() {
  const { state, dispatch, toast } = useStore();
  const now = state.simNow;
  const hostel = getHostel(state.profile.hostelId);
  const forecasts = MEALS.map((meal) => forecastFor(state, DEMO_DATE_KEY, meal, hostel.id));
  const lunch = forecasts.find((f) => f.meal === 'lunch') ?? forecasts[0];
  const windows = state.windows;
  const withStatus = windows.map((w) => ({ window: w, status: resolveWindowStatus(state, w) }));
  const openEntry = withStatus.find((x) => x.status === 'open');
  const nextEntry = withStatus.find((x) => x.status === 'scheduled');
  const activeOrder = state.orders
    .filter((o) => o.status === 'confirmed' || o.status === 'ready' || o.status === 'in_wave')
    .sort((a, b) => b.placedAt - a.placedAt)[0];
  const studentOrders = state.orders
    .filter((o) => o.studentName === state.profile.name)
    .sort((a, b) => b.placedAt - a.placedAt);
  const streaks = dishStreaks(state.messMenus, DEMO_DATE_KEY, 'lunch');
  const lunchTally = voteTally(state, DEMO_DATE_KEY, 'lunch', hostel.id);
  const foodSpots = state.restaurants.filter((r) => (r.kind ?? 'food') === 'food').slice(0, 3);
  const cartCount = state.foodCart.items.reduce((s, l) => s + l.qty, 0);
  const openPickup = state.pickupPoints.find((p) => p.open && p.gateId === state.profile.gateId);

  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = state.profile.name.split(' ')[0];

  function castVote(choice: VoteChoice) {
    const next = lunchTally.myVote === choice ? null : choice;
    dispatch({ type: 'cast_vote', dateKey: DEMO_DATE_KEY, meal: 'lunch', choice: next });
    toast(next ? `Lunch vote saved: ${next}. Demand forecast updated.` : 'Lunch vote removed.', next ? 'ok' : 'info');
  }

  const openWindow = openEntry?.window;
  const taken = openWindow ? ordersInWindow(state, openWindow.id).length : 0;
  const activeOnOpen = Boolean(activeOrder && openWindow && activeOrder.windowId === openWindow.id);
  const showSeparateActive = Boolean(activeOrder && !activeOnOpen);
  const activePickup = activeOrder ? state.pickupPoints.find((p) => p.id === activeOrder.pickupPointId) : undefined;
  const nowDay = new Date(now).toDateString();
  const collectedToday = studentOrders.some((o) => o.status === 'completed' && new Date(o.placedAt).toDateString() === nowDay);

  // One glanceable path through the day: vote, order into the window, collect.
  const flow: Array<{ key: string; title: string; label: string; note: string; href: string; cta: string; done: boolean; current: boolean }> = [
    {
      key: 'vote',
      title: 'Mess Pulse',
      label: lunchTally.myVote ? VOTE_LABEL[lunchTally.myVote] : 'Vote on lunch',
      note: `${lunchTally.total} votes · ${pct(lunchTally.skipShare)} skipping`,
      href: '#/student/mess',
      cta: lunchTally.myVote ? 'Change' : 'Vote',
      done: Boolean(lunchTally.myVote),
      current: !lunchTally.myVote && !activeOrder,
    },
    {
      key: 'window',
      title: 'Smart Meal Window',
      label: openWindow ? `${MEAL_LABEL[openWindow.meal]} window open` : nextEntry ? `Opens at ${fmtTime(nextEntry.window.opensAt)}` : 'Windows closed',
      note: openWindow ? `Order by ${fmtTime(openWindow.closesAt)} · ${inr(openWindow.priceCeiling)} ceiling` : nextEntry ? `${MEAL_LABEL[nextEntry.window.meal]} · ${nextEntry.window.capacity} slots` : 'Back tomorrow morning',
      href: openWindow ? `#/student/window/${openWindow.id}` : '#/student/discover',
      cta: openWindow ? (activeOnOpen ? 'View pass' : 'Order now') : 'Browse kitchens',
      done: Boolean(activeOrder),
      current: Boolean(lunchTally.myVote) && !activeOrder,
    },
    {
      key: 'pickup',
      title: 'CampusDrop',
      label: activeOrder ? `${activeOrder.id} · ${orderStatusMeta[activeOrder.status].label}` : 'Collect with a pass',
      note: activeOrder
        ? `${activePickup?.name ?? getGate(activeOrder.gateId).name} · QR or 6-digit code`
        : `${openPickup?.name ?? getGate(state.profile.gateId).name} · ${hostel.walkMin} min walk from hostel`,
      href: activeOrder ? `#/student/pass/${activeOrder.id}` : '#/student/orders',
      cta: activeOrder ? 'Open pass' : 'Your passes',
      done: collectedToday && !activeOrder,
      current: Boolean(activeOrder),
    },
  ];

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{fmtLongDay(now)}, {CAMPUS_NAME}</p>
          <h1>{greeting}, {firstName}</h1>
          <p className="page-sub">
            {hostel.name}, {state.profile.year} <Pill tone="ok">Campus verified</Pill>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a className="btn btn-ghost btn-sm" href="#/student/instamart">
            <Icon name="cart" size={15} /> Instamart{cartCount ? ` · ${cartCount}` : ''}
          </a>
          <a className="btn btn-ghost btn-sm" href="#/student/assistant">
            <Icon name="sparkles" size={15} /> Ask Tiffy AI
          </a>
        </div>
      </div>

      <section className="mb-5" aria-label="Today's flow">
        <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className="font-display text-[1.05rem] font-semibold tracking-[-0.015em]">Today’s flow</h2>
          <span className="text-[11.5px] text-ink-faint">Vote on the mess · Order into a window · Collect with your pass</span>
        </div>
        <ol className="grid grid-cols-3 gap-2.5 max-[900px]:grid-cols-1">
          {flow.map((s, i) => (
            <li key={s.key} className="min-w-0">
              <a
                href={s.href}
                aria-current={s.current ? 'step' : undefined}
                className={`group flex h-full min-w-0 items-start gap-3 rounded-2xl border p-3 no-underline transition duration-150 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[0_16px_30px_-24px_rgba(0,0,0,0.45)] ${
                  s.current
                    ? 'border-[#efb680] bg-[linear-gradient(135deg,#fffaf4,#fff_66%)] shadow-[inset_0_0_0_1px_rgba(252,128,25,0.32)]'
                    : 'border-line bg-surface'
                }`}
              >
                <span className={`grid h-8 w-8 flex-none place-items-center rounded-full text-[12.5px] font-bold tabular-nums ${
                  s.done ? 'bg-ok text-white' : s.current ? 'bg-ink text-white' : 'bg-surface-2 text-ink-soft'
                }`}>
                  {s.done ? <Icon name="check" size={15} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-bold tracking-[0.12em] text-ink-faint uppercase">{s.title}</span>
                  <b className="mt-0.5 block truncate text-[13.5px] leading-[1.3] font-semibold text-ink">{s.label}</b>
                  <span className="mt-0.5 block truncate text-[11.5px] text-ink-faint">{s.note}</span>
                </span>
                <span className={`mt-0.5 inline-flex flex-none items-center gap-0.5 self-center text-[11.5px] font-semibold whitespace-nowrap ${s.current ? 'text-accent-ink' : 'text-ink-soft group-hover:text-ink'}`}>
                  {s.cta} <Icon name="chevronRight" size={13} />
                </span>
              </a>
            </li>
          ))}
        </ol>
      </section>

      <div className="mb-[18px] grid grid-cols-4 gap-3 max-[760px]:grid-cols-2" aria-label="Today's meal windows">
        {forecasts.map((f) => {
          const entry = withStatus.find((x) => x.window.meal === f.meal);
          const status = entry?.status ?? 'closed';
          const w = entry?.window;
          const isOpen = status === 'open';
          let note = 'Closed';
          if (isOpen && w) note = countdownText(w.closesAt, now);
          else if (status === 'scheduled' && w) note = `Opens ${fmtTime(w.opensAt)}`;
          else if (status === 'fulfilled') note = 'Fulfilled';
          else if (status === 'cancelled') note = 'Cancelled';
          return (
            <div
              key={f.meal}
              className={`flex min-w-0 flex-col gap-[7px] rounded-[14px] border border-line bg-surface px-3.5 pt-3 pb-[13px] ${
                isOpen
                  ? 'border-[#efb680] bg-[linear-gradient(180deg,#fffaf4,#fff_72%)] shadow-[inset_0_3px_0_var(--color-accent),0_16px_30px_-26px_rgba(252,128,25,0.8)]'
                  : ''
              }`}
            >
              <div className="flex items-baseline justify-between gap-1.5">
                <b className="flex-none font-display text-[1.06rem] font-semibold tracking-[-0.015em]">{MEAL_LABEL[f.meal]}</b>
                <span className={`min-w-0 text-right text-[10.5px] leading-[1.25] font-semibold ${isOpen ? 'text-accent-ink' : 'text-ink-faint'}`}>{note}</span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <strong className="font-display text-[1.65rem] leading-none font-semibold tracking-[-0.02em] tabular-nums">{pct(f.risk)}</strong>
                <span className="text-[11.5px] text-ink-faint">skip risk</span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                <i
                  className="block h-full rounded-full bg-linear-to-r from-[#b8607a] to-risk"
                  style={{ width: `${Math.min(100, Math.round(f.risk * 100))}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-[minmax(0,1.55fr)_minmax(300px,1fr)] items-start gap-[18px] max-[980px]:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-4">
          <section
            className="relative overflow-hidden rounded-[20px] bg-[radial-gradient(120%_120%_at_100%_0%,#3a3a3a_0%,#262626_46%,#1a1a1a_100%)] px-[26px] pt-6 pb-[22px] text-rail-ink shadow-[0_34px_60px_-34px_rgba(0,0,0,0.55)] max-sm:px-[17px] max-sm:pt-5 max-sm:pb-[18px]"
            aria-labelledby="pulse-title"
          >
            <div
              className="pointer-events-none absolute inset-0 [background-image:linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] [background-size:44px_44px] [mask-image:linear-gradient(180deg,rgba(0,0,0,0.9),transparent_78%)]"
              aria-hidden="true"
            />
            <div className="relative z-[1]">
              <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-2">
                <p className="overline overline-light">AI Mess Pulse</p>
                <span className="rounded-full border border-white/18 bg-white/7 px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap text-[#f4ede4]">
                  ±{lunch.marginPts} pts confidence
                </span>
              </div>
              <h2 id="pulse-title" className="mt-2.5 max-w-[22ch] text-[clamp(1.55rem,2.7vw,2.05rem)] leading-[1.06] font-semibold text-white">
                Lunch looks rough at {hostel.name.replace(' Hostel', '')} today.
              </h2>
              <div className="mt-4 mb-1.5 flex flex-wrap items-end gap-x-[18px] gap-y-2">
                <div className="font-display text-[clamp(3.4rem,6.6vw,4.6rem)] leading-[0.86] font-semibold tracking-[-0.04em] text-white tabular-nums">{pct(lunch.risk)}</div>
                <div className="pb-1 text-[13px] leading-[1.5] text-[#cfcfcf]">
                  <p>likely to skip hostel lunch</p>
                  <p>About <b className="text-white">{lunch.expectedSkips} of {lunch.residents}</b> residents.</p>
                </div>
              </div>
              <RiskRange risk={lunch.risk} low={lunch.low} high={lunch.high} tone="dark" />
              <div className="mt-4 border-t border-white/14 pt-3.5">
                <h3 className="mb-[9px] text-[10.5px] font-bold tracking-[0.15em] text-[#ffb37a] uppercase">Why the model says so</h3>
                <ul className="flex flex-col gap-[7px]">
                  {lunch.drivers.map((d) => (
                    <li key={d.label} className="flex items-baseline gap-[9px] text-[13px] leading-[1.4] text-rail-ink">
                      <span className="flex-none rounded-md border border-accent/40 bg-accent/20 px-[7px] py-0.5 text-[11.5px] font-bold text-white tabular-nums whitespace-nowrap">
                        +{d.pts} pts
                      </span>
                      <span>{d.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="mt-3.5 text-xs leading-[1.5] text-[#a8a8a8]">
                Built from {lunch.dataPoints} feedback entries, a {lunch.streak + 1}-day menu repeat and mess attendance across {hostel.name}.
              </p>
            </div>
          </section>

          {showSeparateActive && activeOrder ? (
            <section
              className="card flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-[#efb680] bg-[linear-gradient(120deg,#fffaf3,var(--color-surface)_68%)]"
              aria-label="Active order"
            >
              <div>
                <p className="overline">Your order</p>
                <h2 className="mt-0.5 mb-[5px] text-[1.4rem]">{activeOrder.id} is {orderStatusMeta[activeOrder.status].label.toLowerCase()}</h2>
                <p className="muted">{getGate(activeOrder.gateId).name}, {activeOrder.windowLabel}</p>
              </div>
              <a className="btn btn-primary max-sm:w-full" href={`#/student/pass/${activeOrder.id}`}>Open pass</a>
            </section>
          ) : null}

          {openWindow ? (
            <section className={`${CARD} max-sm:[&_.btn-primary]:w-full`} aria-labelledby="window-title">
              <div className="card-head">
                <div>
                  <p className="overline">Smart Meal Window</p>
                  <h2 id="window-title">{MEAL_LABEL[openWindow.meal]} window is open</h2>
                </div>
                <Pill tone="accent">Open</Pill>
              </div>
              <div className="mt-0.5 mb-3">
                <strong className="block font-display text-[1.5rem] leading-[1.1] font-semibold tracking-[-0.02em]">{countdownText(openWindow.closesAt, now)}</strong>
                <span className="mt-1 block text-[13px] leading-[1.45] text-ink-soft">Order by {fmtTime(openWindow.closesAt)}. Pickup from {fmtTime(openWindow.serviceAt)} at your gate.</span>
              </div>
              <dl className="mb-3 grid grid-cols-[repeat(auto-fit,minmax(118px,1fr))] gap-x-3.5 gap-y-2.5 border-y border-dashed border-line-strong py-[11px] max-[430px]:grid-cols-[repeat(auto-fit,minmax(104px,1fr))]">
                <div><dt className="mb-0.5 text-[10.5px] font-bold tracking-[0.1em] text-ink-faint uppercase">Kitchens</dt><dd className="text-[13.5px] leading-[1.35] font-semibold">{openWindow.restaurantIds.length} pooled</dd></div>
                <div><dt className="mb-0.5 text-[10.5px] font-bold tracking-[0.1em] text-ink-faint uppercase">Price ceiling</dt><dd className="text-[13.5px] leading-[1.35] font-semibold">{inr(openWindow.priceCeiling)} per order</dd></div>
                <div><dt className="mb-0.5 text-[10.5px] font-bold tracking-[0.1em] text-ink-faint uppercase">Slots taken</dt><dd className="text-[13.5px] leading-[1.35] font-semibold">{taken} of {openWindow.capacity}</dd></div>
              </dl>
              <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                <i
                  className="block h-full rounded-full bg-linear-to-r from-accent-ink to-accent"
                  style={{ width: `${Math.min(100, Math.round((taken / openWindow.capacity) * 100))}%` }}
                />
              </div>
              {activeOnOpen && activeOrder ? (
                <a className="btn btn-primary mb-2.5" href={`#/student/pass/${activeOrder.id}`}>View your pass</a>
              ) : (
                <a className="btn btn-primary mb-2.5" href={`#/student/window/${openWindow.id}`}>Order {MEAL_LABEL[openWindow.meal].toLowerCase()}</a>
              )}
              <p className="fine">One kitchen per order. You pay inside the window, and your gate is about a {hostel.walkMin}-minute walk from {hostel.name}.</p>
            </section>
          ) : nextEntry ? (
            <section className={CARD} aria-labelledby="window-title">
              <div className="card-head">
                <div>
                  <p className="overline">Next Smart Meal Window</p>
                  <h2 id="window-title" className="text-[1.45rem]">{MEAL_LABEL[nextEntry.window.meal]} opens at {fmtTime(nextEntry.window.opensAt)}</h2>
                </div>
                <Pill tone="neutral">Scheduled</Pill>
              </div>
              <p className="muted">Nothing is open this minute. The next pooled window opens at {fmtTime(nextEntry.window.opensAt)} and closes at {fmtTime(nextEntry.window.closesAt)}, with a {inr(nextEntry.window.priceCeiling)} ceiling.</p>
            </section>
          ) : (
            <section className={CARD}>
              <h2 className="text-[1.45rem]">No more windows today</h2>
              <p className="muted mt-1.5">Windows are closed for the day. The next one opens tomorrow morning.</p>
            </section>
          )}

          <section className={CARD} aria-labelledby="discover-title">
            <div className="card-head">
              <div>
                <p className="overline">Campus kitchens</p>
                <h2 id="discover-title">Not feeling the mess?</h2>
              </div>
              <a className="text-link" href="#/student/discover">See all</a>
            </div>
            <div className="grid grid-cols-3 gap-2.5 max-[560px]:grid-cols-1">
              {foodSpots.map((r) => {
                const top = r.dishes.find((d) => d.tags.includes('Bestseller')) ?? r.dishes[0];
                return (
                  <a key={r.id} href={`#/student/discover/${r.id}`} className="group flex min-w-0 flex-col gap-1.5 rounded-xl border border-line bg-white p-2 text-ink no-underline transition duration-150 hover:-translate-y-0.5 hover:border-line-strong">
                    <FoodArt name={top?.name ?? r.name} size="lg" />
                    <b className="truncate text-[12.5px] font-semibold group-hover:text-accent-ink">{r.name}</b>
                    <span className="flex items-center gap-1 truncate text-[10.5px] text-ink-faint">
                      <Icon name="star" size={10} filled className="text-accent" /> {r.rating.toFixed(1)}
                      <span aria-hidden="true">·</span> {r.prepMin} min <span aria-hidden="true">·</span> from {inr(Math.min(...r.dishes.map((d) => d.price)))}
                    </span>
                  </a>
                );
              })}
            </div>
            <p className="fine mt-2.5">Swiggy Food ordering is simulated in this demo. Pickup routes to {openPickup?.name ?? getGate(state.profile.gateId).name}.</p>
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-4 max-[980px]:grid max-[980px]:grid-cols-2 max-[980px]:items-start max-[760px]:grid-cols-1">
          <section className={CARD} aria-labelledby="vote-title">
            <div className="card-head">
              <div>
                <p className="overline">Mess Pulse · lunch</p>
                <h2 id="vote-title">Eating at the mess?</h2>
              </div>
              <a className="text-link" href="#/student/mess">Open</a>
            </div>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Vote on today's lunch">
              {([
                ['eat', 'utensils', 'Eat', 'border-ok bg-ok text-white'],
                ['skip', 'x', 'Skip', 'border-risk bg-risk text-white'],
                ['unsure', 'help', 'Unsure', 'border-ink bg-ink text-white'],
              ] as const).map(([choice, icon, label, on]) => {
                const active = lunchTally.myVote === choice;
                return (
                  <button
                    key={choice}
                    type="button"
                    aria-pressed={active}
                    className={`${VOTE_BTN} ${active ? on : 'border-line-strong bg-white text-ink hover:border-ink'}`}
                    onClick={() => castVote(choice)}
                  >
                    <Icon name={icon} size={17} />
                    <span className="text-[12px] font-bold">{label}</span>
                    <span className={`text-[10px] ${active ? 'text-white/85' : 'text-ink-faint'}`}>{lunchTally[choice]} · {Math.round((lunchTally[choice] / Math.max(1, lunchTally.total)) * 100)}%</span>
                  </button>
                );
              })}
            </div>
            <p className="fine mt-2">{lunchTally.total} votes at {hostel.name.replace(' Hostel', '')} · {pct(lunchTally.skipShare)} say skip. Your vote nudges today’s forecast.</p>
          </section>

          <section className={CARD} aria-labelledby="mess-title">
            <div className="card-head">
              <div>
                <p className="overline">Hostel mess</p>
                <h2 id="mess-title">Lunch board today</h2>
              </div>
            </div>
            <ul>
              {streaks.map((s) => (
                <li key={s.dish} className="flex items-center justify-between gap-2.5 border-t border-line py-2 text-[13.5px] first:border-t-0 first:pt-0.5 last:pb-0.5">
                  <span>{s.dish}</span>
                  {s.streak >= 1 && !isStaple(s.dish) ? <Pill tone="risk">{dayLabel(s.streak + 1)}</Pill> : null}
                </li>
              ))}
            </ul>
            <p className="fine mt-2.5 border-t border-dashed border-line pt-2.5">The model reads repetition, taste feedback and mess attendance. It never scores an individual student.</p>
          </section>

          <section className={CARD} aria-labelledby="recent-title">
            <div className="card-head">
              <div>
                <p className="overline">Your orders</p>
                <h2 id="recent-title">Recent</h2>
              </div>
              <a className="text-link" href="#/student/orders">All orders</a>
            </div>
            <ul>
              {studentOrders.slice(0, 3).map((o, i) => {
                const r = state.restaurants.find((x) => x.id === o.restaurantId);
                const meta = orderStatusMeta[o.status];
                return (
                  <li key={o.id} className={i > 0 ? 'border-t border-line' : ''}>
                    <a href={`#/student/pass/${o.id}`} className="group flex items-center justify-between gap-2.5 py-[9px] no-underline first:pt-0.5">
                      <span className="flex min-w-0 flex-col gap-px">
                        <b className="truncate text-[13.5px] font-semibold transition-colors group-hover:text-accent-ink">{r?.name ?? 'Kitchen'}</b>
                        <span className="truncate text-xs text-ink-faint">{o.windowLabel}</span>
                      </span>
                      <span className="flex flex-none flex-col items-end gap-1">
                        <b className="text-[13.5px] font-semibold tabular-nums">{inr(o.paidTotal ?? o.total)}</b>
                        <Pill tone={meta.tone}>{meta.label}</Pill>
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
            {studentOrders.length === 0 ? <p className="fine">No orders yet. Order from an open window or browse campus kitchens.</p> : null}
          </section>
        </aside>
      </div>
    </div>
  );
}
