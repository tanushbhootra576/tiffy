import { useState } from 'react';
import { useStore } from '../../lib/store';
import { DEMO_DATE_KEY, countdownText, fmtLongDay, fmtTime, inr, pct } from '../../lib/time';
import { MEALS, MEAL_LABEL, getHostel } from '../../lib/seed';
import { campusForecast, dishStreaks, forecastFor, isStaple } from '../../lib/forecast';
import { resolveWindowStatus, voteTally } from '../../lib/logic';
import type { MealId, VoteChoice } from '../../lib/types';
import { FoodArt } from '../../components/FoodArt';
import { Icon, type IconName } from '../../components/Icon';
import { Pill, RiskRange } from '../../components/ui';

const VOTE_META: Record<VoteChoice, { label: string; icon: IconName; hint: string; on: string }> = {
  eat: { label: 'Eat', icon: 'utensils', hint: 'I’ll eat at the mess', on: 'border-ok bg-ok text-white' },
  skip: { label: 'Skip', icon: 'x', hint: 'I’ll order elsewhere', on: 'border-risk bg-risk text-white' },
  unsure: { label: 'Unsure', icon: 'help', hint: 'Still deciding', on: 'border-ink bg-ink text-white' },
};

export function MessPulse() {
  const { state, dispatch, toast } = useStore();
  const [meal, setMeal] = useState<MealId>('lunch');
  const [scope, setScope] = useState<'hostel' | 'campus'>('hostel');
  const hostel = getHostel(state.profile.hostelId);
  const forecast = scope === 'hostel'
    ? forecastFor(state, DEMO_DATE_KEY, meal, hostel.id)
    : campusForecast(state, DEMO_DATE_KEY, meal);
  const tally = voteTally(state, DEMO_DATE_KEY, meal, scope === 'hostel' ? hostel.id : undefined);
  const menu = state.messMenus.find((m) => m.dateKey === DEMO_DATE_KEY && m.meal === meal);
  const streaks = dishStreaks(state.messMenus, DEMO_DATE_KEY, meal);
  const win = state.windows.find((w) => w.meal === meal);
  const status = win ? resolveWindowStatus(state, win) : null;
  const altOrders = Math.round(forecast.expectedSkips * 0.34);

  function vote(choice: VoteChoice) {
    const next = tally.myVote === choice ? null : choice;
    dispatch({ type: 'cast_vote', dateKey: DEMO_DATE_KEY, meal, choice: next });
    if (!next) toast('Vote removed. You can vote again until the window closes.', 'info');
    else toast(`Vote recorded: ${choice === 'eat' ? 'eating at the mess' : choice === 'skip' ? 'skipping the mess' : 'unsure'}. The ${MEAL_LABEL[meal].toLowerCase()} forecast just moved.`);
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Mess Pulse · {fmtLongDay(state.simNow)}</p>
          <h1>Vote before the queue forms.</h1>
          <p className="page-sub">One vote per meal. Your choice feeds the campus demand model — it never scores you personally.</p>
        </div>
        <Pill tone="ok">Live campus signal</Pill>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2" role="tablist" aria-label="Choose meal">
        {MEALS.map((m) => {
          const f = forecastFor(state, DEMO_DATE_KEY, m, hostel.id);
          const active = m === meal;
          const voted = voteTally(state, DEMO_DATE_KEY, m, hostel.id).myVote;
          return (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={active}
              className={`flex min-h-[46px] flex-1 cursor-pointer flex-col items-start rounded-xl border px-3 py-1.5 text-left transition-colors max-[430px]:flex-[1_1_40%] ${
                active ? 'border-ink bg-white shadow-[inset_0_0_0_1px_var(--color-ink)]' : 'border-line bg-surface hover:border-line-strong'
              }`}
              onClick={() => setMeal(m)}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <b className="text-[12.5px] font-semibold">{MEAL_LABEL[m]}</b>
                {voted ? <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-label="You voted" /> : null}
              </span>
              <span className="text-[11px] text-ink-faint">{pct(f.risk)} skip risk</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] items-start gap-4 max-[980px]:grid-cols-1">
        <section className="card" aria-labelledby="menu-title">
          <div className="card-head">
            <div>
              <p className="overline">Today’s mess menu</p>
              <h2 id="menu-title">{MEAL_LABEL[meal]} at {hostel.name}</h2>
            </div>
            {win ? (
              <Pill tone={status === 'open' ? 'accent' : status === 'scheduled' ? 'neutral' : 'ok'}>
                {status === 'open' ? countdownText(win.closesAt, state.simNow) : status === 'scheduled' ? `Opens ${fmtTime(win.opensAt)}` : 'Window closed'}
              </Pill>
            ) : null}
          </div>

          <ul className="mb-4 grid grid-cols-2 gap-2 max-[430px]:grid-cols-1">
            {(menu?.dishes ?? []).map((dish) => {
              const streak = streaks.find((s) => s.dish === dish)?.streak ?? 0;
              return (
                <li key={dish} className="flex min-w-0 items-center gap-2.5 rounded-xl border border-line bg-white p-2">
                  <FoodArt name={dish} size="sm" />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[12.5px] font-semibold">{dish}</b>
                    <span className="text-[11px] text-ink-faint">
                      {streak >= 1 && !isStaple(dish) ? `Repeated ${streak + 1} days` : isStaple(dish) ? 'Staple' : 'Fresh on the board'}
                    </span>
                  </span>
                  {streak >= 1 && !isStaple(dish) ? <span className="h-2 w-2 flex-none rounded-full bg-risk" aria-label="Repeated dish" /> : null}
                </li>
              );
            })}
          </ul>

          <div className="rounded-2xl border border-line bg-surface-2/55 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] font-bold tracking-[0.08em] text-ink-faint uppercase">Will you eat this {MEAL_LABEL[meal].toLowerCase()}?</p>
              <div className="inline-flex rounded-full border border-line bg-white p-0.5" role="group" aria-label="Vote scope">
                {(['hostel', 'campus'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={scope === s}
                    className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold ${scope === s ? 'bg-ink text-white' : 'text-ink-soft'}`}
                    onClick={() => setScope(s)}
                  >
                    {s === 'hostel' ? 'My hostel' : 'Campus'}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(VOTE_META) as VoteChoice[]).map((choice) => {
                const meta = VOTE_META[choice];
                const count = tally[choice];
                const active = tally.myVote === choice;
                return (
                  <button
                    key={choice}
                    type="button"
                    aria-pressed={active}
                    className={`flex min-h-[64px] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border px-2 py-2 transition-colors ${
                      active ? meta.on : 'border-line-strong bg-white text-ink hover:border-ink'
                    }`}
                    onClick={() => vote(choice)}
                  >
                    <Icon name={meta.icon} size={20} />
                    <span className="text-[12.5px] font-bold">{meta.label}</span>
                    <span className={`text-[10.5px] ${active ? 'text-white/85' : 'text-ink-faint'}`}>{count} votes · {Math.round((count / Math.max(1, tally.total)) * 100)}%</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11.5px] leading-[1.45] text-ink-soft">
              {tally.myVote ? `You voted ${tally.myVote}. Tap it again to undo.` : 'Your vote is private in the product model; only aggregate tallies are shown.'} {tally.total} votes in this view.
            </p>
          </div>
        </section>

        <aside className="flex min-w-0 flex-col gap-4">
          <section className="relative overflow-hidden rounded-[20px] bg-[radial-gradient(120%_120%_at_100%_0%,#3a3a3a_0%,#242424_52%,#191919_100%)] p-5 text-rail-ink shadow-[0_30px_56px_-34px_rgba(0,0,0,0.7)]" aria-labelledby="pulse-ai">
            <p className="overline overline-light">Demand AI</p>
            <h2 id="pulse-ai" className="mt-1 text-[1.5rem] text-white">{scope === 'hostel' ? hostel.name.replace(' Hostel', '') : 'Campus'} {MEAL_LABEL[meal].toLowerCase()} forecast</h2>
            <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-1">
              <span className="font-display text-[3.4rem] leading-[0.85] font-semibold tracking-[-0.04em] text-white tabular-nums">{pct(forecast.risk)}</span>
              <span className="pb-1 text-[12px] leading-[1.4] text-[#bdbdbd]">likely to skip<br /><b className="text-white">{forecast.expectedSkips} of {forecast.residents}</b> residents</span>
            </div>
            <div className="mt-3"><RiskRange risk={forecast.risk} low={forecast.low} high={forecast.high} tone="dark" /></div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-white/12 bg-white/6 p-2.5">
                <span className="block text-[10px] font-bold tracking-[0.12em] text-[#ffb37a] uppercase">Alternative demand</span>
                <b className="mt-0.5 block text-[1.2rem] font-semibold text-white tabular-nums">{altOrders}</b>
                <span className="text-[11px] text-[#bdbdbd]">orders outside the mess</span>
              </div>
              <div className="rounded-xl border border-white/12 bg-white/6 p-2.5">
                <span className="block text-[10px] font-bold tracking-[0.12em] text-[#ffb37a] uppercase">Window capacity</span>
                <b className="mt-0.5 block text-[1.2rem] font-semibold text-white tabular-nums">{win?.capacity ?? '—'}</b>
                <span className="text-[11px] text-[#bdbdbd]">{win ? `${inr(win.priceCeiling)} ceiling` : 'not planned'}</span>
              </div>
            </div>
            <div className="mt-4 border-t border-white/14 pt-3">
              <h3 className="mb-1.5 text-[10px] font-bold tracking-[0.14em] text-[#ffb37a] uppercase">Why the model says so</h3>
              <ul className="flex flex-col gap-1.5">
                {forecast.drivers.slice(0, 4).map((d) => (
                  <li key={d.label} className="flex items-baseline gap-2 text-[12px] leading-[1.4] text-[#e8e8e8]">
                    <span className="flex-none rounded border border-accent/40 bg-accent/20 px-1.5 py-0.5 text-[10.5px] font-bold text-white tabular-nums">+{d.pts}</span>
                    {d.label}
                  </li>
                ))}
                {forecast.voteCount > 0 ? (
                  <li className="flex items-baseline gap-2 text-[12px] leading-[1.4] text-[#e8e8e8]">
                    <span className="flex-none rounded border border-accent/40 bg-accent/20 px-1.5 py-0.5 text-[10.5px] font-bold text-white tabular-nums">{Math.round(forecast.voteSkipShare * 100)}%</span>
                    of {forecast.voteCount} {scope === 'hostel' ? 'hostel' : 'campus'} votes say skip
                  </li>
                ) : null}
              </ul>
            </div>
            <p className="mt-3 text-[10.5px] leading-[1.5] text-[#a8a8a8]">Built from {forecast.dataPoints} feedback entries, menu repetition and attendance. Votes nudge the model but never override history.</p>
          </section>

          {win ? (
            <section className="card">
              <p className="overline">Smart Meal Window</p>
              <h2 className="mt-1 text-[1.3rem]">{MEAL_LABEL[meal]} window {status === 'open' ? 'is open' : status === 'scheduled' ? `opens ${fmtTime(win.opensAt)}` : 'has closed'}</h2>
              <p className="muted mt-1.5">
                {status === 'open' ? `Order until ${fmtTime(win.closesAt)}; pickup from ${fmtTime(win.serviceAt)} at your CampusDrop point.` : status === 'scheduled' ? `Scheduled ${fmtTime(win.opensAt)}–${fmtTime(win.closesAt)} with ${win.capacity} slots.` : 'Ordering closed for this window. The forecast is saved for closeout calibration.'}
              </p>
              {status === 'open' ? <a className="btn btn-primary mt-3" href={`#/student/window/${win.id}`}>Order {MEAL_LABEL[meal].toLowerCase()}</a> : <a className="btn btn-ghost mt-3" href="#/student/discover">Browse restaurants</a>}
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
