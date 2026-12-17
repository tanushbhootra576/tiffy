import { useMemo, useState } from 'react';
import { useStore } from '../../lib/store';
import { CAMPUS_NAME, HOSTELS, MEALS, MEAL_LABEL, TOTAL_RESIDENTS, getGate, getHostel } from '../../lib/seed';
import { campusForecast, forecastFor } from '../../lib/forecast';
import { DEMO_DATE_KEY, fmtDay, fmtLongDay, inr, pct } from '../../lib/time';
import { ordersForToday, resolveWindowStatus, voteTally } from '../../lib/logic';
import { menuOcrSample, parseMenuText } from '../../lib/mcpTools';
import type { MealId } from '../../lib/types';
import { Pill } from '../../components/ui';

const FIELD = 'w-full rounded-xl border border-line-strong bg-white px-3 py-2 text-[13px] text-ink placeholder:text-ink-faint focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent';
const LABEL = 'mb-1 block text-[10.5px] font-bold tracking-[0.1em] text-ink-faint uppercase';
const TH = 'border-b border-line px-2.5 py-2 text-left text-[10.5px] font-bold tracking-[0.08em] text-ink-faint uppercase whitespace-nowrap';
const TH_NUM = `${TH} text-right`;
const TD = 'border-b border-line px-2.5 py-2 text-[12.5px] align-middle';
const TD_NUM = `${TD} text-right tabular-nums`;
const STAT = 'rounded-xl border border-line bg-white px-3 py-2.5';
const STAT_DT = 'text-[10px] font-bold tracking-[0.1em] text-ink-faint uppercase';
const STAT_DD = 'mt-0.5 font-display text-[1.35rem] leading-[1.1] font-semibold tabular-nums';

function Kpi({ label, value, sub, dark }: { label: string; value: string; sub: string; dark?: boolean }) {
  return (
    <article className={dark
      ? 'rounded-2xl bg-[radial-gradient(120%_120%_at_100%_0%,#3a3a3a_0%,#242424_55%,#191919_100%)] px-4 py-3.5 text-white shadow-[0_24px_44px_-32px_rgba(0,0,0,0.7)]'
      : 'rounded-2xl border border-line bg-surface px-4 py-3.5'}>
      <p className={dark ? 'text-[10px] font-bold tracking-[0.11em] text-[#ffb37a] uppercase' : 'text-[10px] font-bold tracking-[0.11em] text-ink-faint uppercase'}>{label}</p>
      <p className={`mt-1 font-display text-[1.85rem] leading-[1] font-semibold tracking-[-0.03em] tabular-nums ${dark ? 'text-white' : 'text-ink'}`}>{value}</p>
      <p className={`mt-1 text-[11.5px] leading-[1.4] ${dark ? 'text-[#bdbdbd]' : 'text-ink-soft'}`}>{sub}</p>
    </article>
  );
}

export function Admin() {
  const { state } = useStore();
  const today = useMemo(() => ordersForToday(state), [state]);
  const live = today.filter((o) => o.status !== 'cancelled');
  const gmv = live.reduce((s, o) => s + o.total, 0);
  const openPoints = state.pickupPoints.filter((p) => p.open);
  const todayVotes = state.votes.filter((v) => v.dateKey === DEMO_DATE_KEY);
  const swing = [...HOSTELS].sort((a, b) => forecastFor(state, DEMO_DATE_KEY, 'lunch', b.id).risk - forecastFor(state, DEMO_DATE_KEY, 'lunch', a.id).risk)[0];
  const lunchCampus = campusForecast(state, DEMO_DATE_KEY, 'lunch');

  return (
    <>
      <div className="mb-4 grid grid-cols-4 gap-3 max-[980px]:grid-cols-2 max-[520px]:grid-cols-1">
        <Kpi dark label="Today's orders · live demo" value={inr(gmv)} sub={`${live.length} paid · ${today.length - live.length} cancelled · simulated payments`} />
        <Kpi label="Campus votes today" value={todayVotes.length.toLocaleString('en-IN')} sub={`Across ${MEALS.length} meals and ${HOSTELS.length} hostels · one per student per meal`} />
        <Kpi label="Open pickup points" value={`${openPoints.length} / ${state.pickupPoints.length}`} sub={`${state.pickupPoints.reduce((s, p) => (p.open ? s + p.capacity : s), 0)} slots live across gates & lockers`} />
        <Kpi label="Highest lunch risk" value={pct(forecastFor(state, DEMO_DATE_KEY, 'lunch', swing.id).risk)} sub={`${swing.name.replace(' Hostel', '')} · campus lunch ${pct(lunchCampus.risk)} (${lunchCampus.expectedSkips} expected skips)`} />
      </div>

      <PickupPointsPanel />
      <MenuOcrPanel />
      <VotingPanel />
      <DemandPanel />
      <StudentsPanel />
      <BusinessReport />

      <p className="fine mt-4">
        {CAMPUS_NAME} · {TOTAL_RESIDENTS.toLocaleString('en-IN')} hostel residents across {HOSTELS.length} hostels · data is stored on this device in <b>tiffy:v2</b>.
      </p>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Pickup points                                                       */
/* ------------------------------------------------------------------ */

function PickupPointsPanel() {
  const { state, dispatch, toast } = useStore();
  const today = ordersForToday(state);
  return (
    <section className="card mb-4" aria-labelledby="pp-title">
      <div className="card-head">
        <div>
          <p className="overline">CampusDrop</p>
          <h2 id="pp-title">Pickup points &amp; lockers</h2>
        </div>
        <span className="soft-chip">{state.pickupPoints.filter((p) => p.open).length} open</span>
      </div>
      <div className="grid grid-cols-3 gap-3 max-[900px]:grid-cols-1">
        {state.pickupPoints.map((p) => {
          const active = today.filter((o) => o.pickupPointId === p.id && o.status === 'completed').length;
          return (
            <article key={p.id} className={`flex min-w-0 flex-col rounded-2xl border p-3.5 ${p.open ? 'border-line bg-white' : 'border-line bg-surface-2/70'}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <b className="block truncate text-[13.5px] font-semibold">{p.name}</b>
                  <span className="text-[11.5px] text-ink-faint">{getGate(p.gateId).name} · {p.landmark}</span>
                </div>
                <Pill tone={p.open ? 'ok' : 'neutral'}>{p.open ? 'Open' : 'Closed'}</Pill>
              </div>
              <p className="mt-2 text-[11.5px] leading-[1.45] text-ink-soft">{p.instructions}</p>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5">
                <label className="flex items-center gap-2 text-[11.5px] font-semibold text-ink-soft" htmlFor={`cap-${p.id}`}>
                  Slots
                  <input
                    id={`cap-${p.id}`}
                    type="number"
                    min={0}
                    max={200}
                    value={p.capacity}
                    className="w-[70px] rounded-lg border border-line-strong bg-white px-2 py-1 text-[12.5px] font-bold text-ink tabular-nums"
                    onChange={(e) => dispatch({ type: 'set_pickup_capacity', id: p.id, capacity: Number(e.target.value) || 0 })}
                  />
                </label>
                <button
                  type="button"
                  className={`btn btn-sm ${p.open ? 'btn-ghost' : 'btn-primary'}`}
                  onClick={() => {
                    dispatch({ type: 'toggle_pickup_point', id: p.id });
                    toast(`${p.name} ${p.open ? 'closed' : 'reopened'}. Student checkout only offers open points.`, p.open ? 'info' : 'ok');
                  }}
                >
                  {p.open ? 'Close point' : 'Reopen point'}
                </button>
              </div>
              <p className="fine mt-2">{active} collected here today · capacity is the demo slot ceiling.</p>
            </article>
          );
        })}
      </div>
      <p className="fine mt-2.5">
        Closing a point removes it from student checkout immediately. Points that are already carrying a wave keep their passes; verified passes stay single-use.
      </p>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Menu OCR + editor                                                   */
/* ------------------------------------------------------------------ */

function MenuOcrPanel() {
  const { state, dispatch, toast } = useStore();
  const [meal, setMeal] = useState<MealId>('lunch');
  const current = state.messMenus.find((m) => m.dateKey === DEMO_DATE_KEY && m.meal === meal)?.dishes ?? [];
  const [raw, setRaw] = useState(() => menuOcrSample('lunch'));
  const [draft, setDraft] = useState<string[]>(current);
  const [ocrNote, setOcrNote] = useState<string | null>(null);
  const [fileLabel, setFileLabel] = useState<string | null>(null);
  const [newDish, setNewDish] = useState('');
  const [loadedMeal, setLoadedMeal] = useState<MealId>('lunch');
  const dirty = draft.join('|') !== current.join('|');

  function switchMeal(next: MealId) {
    setMeal(next);
    setLoadedMeal(next);
    setDraft(state.messMenus.find((m) => m.dateKey === DEMO_DATE_KEY && m.meal === next)?.dishes ?? []);
    setRaw(menuOcrSample(next));
    setOcrNote(null);
    setFileLabel(null);
  }

  function runOcr(fromImage: boolean) {
    const parsed = parseMenuText(raw);
    if (!parsed.length) {
      setOcrNote('No dishes recognised. Put one dish per line.');
      return;
    }
    setDraft(parsed);
    setOcrNote(
      fromImage
        ? `Simulated OCR read ${parsed.length} dishes from ${fileLabel ?? 'the image'}. Edit the text or list before saving.`
        : `Parsed ${parsed.length} dishes from the pasted text. Edit before saving.`,
    );
  }

  function addManual() {
    const clean = newDish.trim().replace(/\s+/g, ' ');
    if (clean.length < 2) return;
    if (draft.some((d) => d.toLowerCase() === clean.toLowerCase())) {
      toast(`${clean} is already on ${MEAL_LABEL[meal].toLowerCase()}.`, 'info');
      return;
    }
    setDraft((d) => [...d, clean]);
    setNewDish('');
  }

  function save() {
    if (!draft.length) {
      toast('A mess menu needs at least one dish.', 'error');
      return;
    }
    dispatch({ type: 'set_menu', dateKey: DEMO_DATE_KEY, meal, dishes: draft });
    toast(`${MEAL_LABEL[meal]} menu saved with ${draft.length} dishes. Forecasts and streaks update immediately.`);
  }

  return (
    <section className="card mb-4" aria-labelledby="ocr-title">
      <div className="card-head">
        <div>
          <p className="overline">Mess menu upload &amp; editing</p>
          <h2 id="ocr-title">Menu OCR</h2>
        </div>
        <Pill tone="neutral">OCR simulated in browser</Pill>
      </div>

      <div className="mb-3 flex flex-wrap gap-2" role="tablist" aria-label="Menu meal">
        {MEALS.map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={meal === m}
            className={`min-h-[38px] cursor-pointer rounded-full border px-3.5 py-1.5 text-[12px] font-semibold ${
              meal === m ? 'border-ink bg-ink text-white' : 'border-line-strong bg-white text-ink-soft hover:border-ink hover:text-ink'
            }`}
            onClick={() => switchMeal(m)}
          >
            {MEAL_LABEL[m]}
          </button>
        ))}
        {dirty ? <span className="self-center text-[11.5px] font-semibold text-accent-ink">Unsaved changes</span> : null}
      </div>

      <div className="grid grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] items-start gap-4 max-[900px]:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="rounded-2xl border border-dashed border-line-strong bg-surface-2/50 p-3.5">
            <label className={LABEL} htmlFor="menu-photo">Upload menu photo</label>
            <input
              id="menu-photo"
              type="file"
              accept="image/*"
              className="block w-full cursor-pointer text-[12px] text-ink-soft file:mr-2.5 file:cursor-pointer file:rounded-full file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-[11.5px] file:font-semibold file:text-white"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                setFileLabel(f.name);
                setRaw(menuOcrSample(meal));
                setOcrNote(`${f.name} selected. No image leaves this device — OCR runs on a mock sample.`);
              }}
            />
            <button type="button" className="btn btn-primary btn-sm mt-2.5" onClick={() => runOcr(true)}>
              Run simulated OCR
            </button>
            <p className="fine mt-2">The browser simulates text extraction with a per-meal sample. The Node server has an OCR adapter slot for a real provider.</p>
          </div>
          <div>
            <label className={LABEL} htmlFor="menu-raw">Paste or edit menu text (one dish per line)</label>
            <textarea
              id="menu-raw"
              className={`${FIELD} min-h-[132px] resize-y leading-[1.5]`}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => runOcr(false)}>Parse text into dishes</button>
              {ocrNote ? <span className="text-[11.5px] leading-[1.4] text-ink-soft" role="status">{ocrNote}</span> : null}
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="overline mb-0">Draft {MEAL_LABEL[meal].toLowerCase()} menu · {draft.length} dishes</p>
            {loadedMeal !== meal ? null : <span className="fine">Live order sets the board for all hostels</span>}
          </div>
          {draft.length === 0 ? (
            <p className="rounded-xl border border-line bg-surface-2/60 p-3 text-[12.5px] text-ink-soft">No dishes yet. Parse the text, upload a photo, or add a dish below.</p>
          ) : (
            <ul className="flex flex-wrap gap-1.5">
              {draft.map((dish, i) => (
                <li key={`${dish}-${i}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white py-1 pr-1 pl-2.5 text-[12px] font-semibold">
                  {dish}
                  <button
                    type="button"
                    className="grid h-5 w-5 cursor-pointer place-items-center rounded-full border-0 bg-surface-2 text-[12px] leading-none text-ink-soft hover:bg-risk hover:text-white"
                    aria-label={`Remove ${dish}`}
                    onClick={() => setDraft((d) => d.filter((_, idx) => idx !== i))}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              addManual();
            }}
          >
            <input
              className={FIELD}
              value={newDish}
              onChange={(e) => setNewDish(e.target.value)}
              placeholder="Add a dish, e.g. Paneer Tikka"
              aria-label="Add a dish manually"
            />
            <button type="submit" className="btn btn-ghost btn-sm" disabled={newDish.trim().length < 2}>Add</button>
          </form>
          <div className="mt-1 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary btn-sm" disabled={!dirty} onClick={save}>
              {dirty ? `Save ${MEAL_LABEL[meal].toLowerCase()} menu` : 'Menu is up to date'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={!dirty}
              onClick={() => {
                setDraft(current);
                setOcrNote(null);
              }}
            >
              Discard draft
            </button>
          </div>
          <p className="fine">Current live board: {current.join(', ') || 'not posted'}.</p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Voting analytics                                                    */
/* ------------------------------------------------------------------ */

function VotingPanel() {
  const { state } = useStore();
  const campusByMeal = MEALS.map((meal) => ({ meal, t: voteTally(state, DEMO_DATE_KEY, meal) }));
  return (
    <div className="mb-4 grid grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] items-start gap-4 max-[980px]:grid-cols-1">
      <section className="card" aria-labelledby="votes-title">
        <div className="card-head">
          <div>
            <p className="overline">Mess Pulse</p>
            <h2 id="votes-title">Voting analytics by hostel</h2>
          </div>
          <span className="soft-chip">{fmtDay(state.simNow)}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] border-collapse">
            <caption className="sr-only">Votes cast today by hostel for each meal with share saying skip</caption>
            <thead>
              <tr>
                <th scope="col" className={TH}>Hostel</th>
                {MEALS.map((m) => <th key={m} scope="col" className={TH_NUM}>{MEAL_LABEL[m]}</th>)}
              </tr>
            </thead>
            <tbody>
              {HOSTELS.map((h) => (
                <tr key={h.id}>
                  <th scope="row" className={`${TD} text-left font-semibold`}>
                    {h.name.replace(' Hostel', '')}
                    <span className="block text-[10.5px] font-normal text-ink-faint">{h.residents} residents</span>
                  </th>
                  {MEALS.map((m) => {
                    const t = voteTally(state, DEMO_DATE_KEY, m, h.id);
                    return (
                      <td key={m} className={TD_NUM}>
                        {t.total ? (
                          <>
                            <b className="font-semibold">{t.total}</b>
                            <span className="block text-[10.5px] text-ink-faint">{pct(t.skipShare)} skip</span>
                          </>
                        ) : <span className="text-ink-faint">—</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
              <tr className="bg-surface-2/50 font-bold">
                <th scope="row" className={`${TD} border-b-0 text-left`}>Campus</th>
                {campusByMeal.map(({ meal, t }) => (
                  <td key={meal} className={`${TD_NUM} border-b-0`}>
                    {t.total}
                    <span className="block text-[10.5px] font-normal text-ink-faint">{pct(t.skipShare)} skip</span>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className="fine mt-2.5">One vote per student per meal per day; re-voting replaces the earlier choice and tap-again removes it. Votes enter the forecast as a bounded signal, never a majority override.</p>
      </section>

      <section className="card" aria-labelledby="vote-mix-title">
        <div className="card-head">
          <div>
            <p className="overline">Campus mix</p>
            <h2 id="vote-mix-title">Eat · Skip · Unsure</h2>
          </div>
        </div>
        <ul className="flex flex-col gap-3">
          {campusByMeal.map(({ meal, t }) => (
            <li key={meal}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-[12.5px]">
                <b className="font-semibold">{MEAL_LABEL[meal]}</b>
                <span className="text-[11.5px] text-ink-faint">{t.total} votes · {t.eat} eat · {t.skip} skip · {t.unsure} unsure</span>
              </div>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${MEAL_LABEL[meal]}: ${t.eat} eat, ${t.skip} skip, ${t.unsure} unsure`}>
                {t.total ? (
                  <>
                    <span className="bg-ok" style={{ width: `${(t.eat / t.total) * 100}%` }} />
                    <span className="bg-risk" style={{ width: `${(t.skip / t.total) * 100}%` }} />
                    <span className="bg-line-strong" style={{ width: `${(t.unsure / t.total) * 100}%` }} />
                  </>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-ink-soft">
          <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-ok" /> Eat</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-risk" /> Skip</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-line-strong" /> Unsure</span>
        </div>
        <p className="fine mt-3">Aarav-style live votes land here instantly. {state.votes.filter((v) => v.dateKey === DEMO_DATE_KEY).length} votes are stored for today&apos;s demo.</p>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Demand prediction analytics                                         */
/* ------------------------------------------------------------------ */

function DemandPanel() {
  const { state } = useStore();
  const rows = MEALS.map((meal) => {
    const f = campusForecast(state, DEMO_DATE_KEY, meal);
    const win = state.windows.find((w) => w.meal === meal);
    return { meal, f, win: win ?? null, status: win ? resolveWindowStatus(state, win) : 'closed' as const };
  });
  return (
    <section className="card mb-4" aria-labelledby="demand-title">
      <div className="card-head">
        <div>
          <p className="overline">Demand AI</p>
          <h2 id="demand-title">Demand prediction analytics</h2>
        </div>
        <span className="soft-chip">{fmtLongDay(state.simNow)}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] border-collapse">
          <caption className="sr-only">Campus skip risk forecasts by meal with window capacity and recommendation</caption>
          <thead>
            <tr>
              <th scope="col" className={TH}>Meal</th>
              <th scope="col" className={TH_NUM}>Skip risk</th>
              <th scope="col" className={TH_NUM}>Expected skips</th>
              <th scope="col" className={TH_NUM}>Alternative orders</th>
              <th scope="col" className={TH_NUM}>Votes · skip share</th>
              <th scope="col" className={TH_NUM}>Window capacity</th>
              <th scope="col" className={TH_NUM}>Model capacity</th>
              <th scope="col" className={TH}>Window</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ meal, f, win, status }) => (
              <tr key={meal}>
                <th scope="row" className={`${TD} text-left font-semibold`}>{MEAL_LABEL[meal]}</th>
                <td className={TD_NUM}><b className="font-semibold">{pct(f.risk)}</b><span className="block text-[10.5px] text-ink-faint">{pct(f.low)}–{pct(f.high)}</span></td>
                <td className={TD_NUM}>{f.expectedSkips}</td>
                <td className={TD_NUM}>{Math.round(f.expectedSkips * 0.34)}</td>
                <td className={TD_NUM}>{f.voteCount}<span className="block text-[10.5px] text-ink-faint">{f.voteCount ? `${pct(f.voteSkipShare)} skip` : 'no votes'}</span></td>
                <td className={TD_NUM}>{win ? win.capacity : '—'}</td>
                <td className={TD_NUM}>{f.recommendedCapacity}</td>
                <td className={TD}><Pill tone={status === 'open' ? 'accent' : status === 'scheduled' ? 'neutral' : 'ok'}>{status}</Pill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="fine mt-2.5">
        Alternatives assume roughly a third of expected mess skippers order outside the mess — the same assumption behind window capacity recommendations. Model capacity targets ~15% buffer above expected demand.
      </p>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Students                                                            */
/* ------------------------------------------------------------------ */

function StudentsPanel() {
  const { state } = useStore();
  const [query, setQuery] = useState('');
  const [hostelFilter, setHostelFilter] = useState('all');
  const q = query.trim().toLowerCase();
  const rows = state.students.filter((s) => {
    const hOk = hostelFilter === 'all' || s.hostelId === hostelFilter;
    const qOk = !q || `${s.name} ${s.year} ${s.phone} ${getHostel(s.hostelId).name}`.toLowerCase().includes(q);
    return hOk && qOk;
  });
  const byHostel = HOSTELS.map((h) => ({ h, count: state.students.filter((s) => s.hostelId === h.id).length }));
  const maxCount = Math.max(1, ...byHostel.map((x) => x.count));
  return (
    <section className="card mb-4" aria-labelledby="students-title">
      <div className="card-head">
        <div>
          <p className="overline">Campus directory</p>
          <h2 id="students-title">Students</h2>
        </div>
        <span className="soft-chip">{state.students.length} demo profiles · {TOTAL_RESIDENTS.toLocaleString('en-IN')} residents</span>
      </div>

      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_220px] gap-2 max-[620px]:grid-cols-1">
        <div>
          <label className="sr-only" htmlFor="student-search">Search students</label>
          <input id="student-search" type="search" className={FIELD} placeholder="Search by name, year, phone or hostel…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div>
          <label className="sr-only" htmlFor="student-hostel">Filter by hostel</label>
          <select id="student-hostel" className={FIELD} value={hostelFilter} onChange={(e) => setHostelFilter(e.target.value)}>
            <option value="all">All hostels</option>
            {HOSTELS.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </select>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-end gap-2.5" aria-label="Students per hostel">
        {byHostel.map(({ h, count }) => (
          <div key={h.id} className="flex min-w-[74px] flex-1 flex-col gap-1">
            <div className="flex h-16 items-end rounded-lg bg-surface-2 px-1 pt-1">
              <span className="w-full rounded-t-md bg-accent" style={{ height: `${Math.max(8, (count / maxCount) * 100)}%` }} title={`${h.name}: ${count} demo profiles`} />
            </div>
            <span className="truncate text-[10.5px] text-ink-soft">{h.name.replace(' Hostel', '')} · <b>{count}</b></span>
          </div>
        ))}
      </div>

      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse">
            <caption className="sr-only">Demo student profiles with hostel, year, contact and dietary preference</caption>
            <thead>
              <tr>
                <th scope="col" className={TH}>Student</th>
                <th scope="col" className={TH}>Hostel · gate</th>
                <th scope="col" className={TH}>Year</th>
                <th scope="col" className={TH}>Diet</th>
                <th scope="col" className={TH}>Mobile</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => {
                const h = getHostel(s.hostelId);
                const isMe = s.name === state.profile.name;
                return (
                  <tr key={s.id}>
                    <th scope="row" className={`${TD} text-left font-semibold`}>
                      {s.name}
                      {isMe ? <span className="ml-1.5 rounded-full bg-accent-wash px-1.5 py-0.5 text-[9.5px] font-bold text-accent-ink uppercase">you</span> : null}
                    </th>
                    <td className={TD}>{h.name} <span className="text-[10.5px] text-ink-faint">· {getGate(h.gateId).name}</span></td>
                    <td className={TD}>{s.year}</td>
                    <td className={TD}>{s.dietary === 'nonveg' ? 'No restriction' : s.dietary[0].toUpperCase() + s.dietary.slice(1)}</td>
                    <td className={`${TD} tabular-nums`}>{s.phone}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-xl border border-line bg-surface-2/60 p-3 text-[12.5px] text-ink-soft">No student matches that search or hostel filter.</p>
      )}
      <p className="fine mt-2.5">Demo directory only — 8 sample profiles shown publicly, not the full resident list. Phone numbers are fictional. In production this screen is admin-role gated by Supabase RLS.</p>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Business report                                                     */
/* ------------------------------------------------------------------ */

function BusinessReport() {
  const { state } = useStore();
  const today = ordersForToday(state);
  const live = today.filter((o) => o.status !== 'cancelled');
  const cancelled = today.length - live.length;
  const refunds = today.filter((o) => o.status === 'cancelled').reduce((s, o) => s + o.total, 0);
  const gmv = live.reduce((s, o) => s + o.total, 0);
  const channels = (['window', 'swiggy_food', 'instamart'] as const).map((ch) => {
    const list = live.filter((o) => (o.channel ?? 'window') === ch);
    return { ch, count: list.length, value: list.reduce((s, o) => s + o.total, 0) };
  });
  const byKitchen = state.restaurants.map((r) => {
    const list = live.filter((o) => o.restaurantId === r.id);
    return { r, count: list.length, value: list.reduce((s, o) => s + o.total, 0) };
  }).filter((x) => x.count > 0 || (x.r.kind ?? 'food') === 'food').sort((a, b) => b.value - a.value);
  const items = new Map<string, { qty: number; value: number }>();
  for (const o of live) {
    for (const it of o.items) {
      const cur = items.get(it.name) ?? { qty: 0, value: 0 };
      items.set(it.name, { qty: cur.qty + it.qty, value: cur.value + it.qty * it.price });
    }
  }
  const topItems = [...items.entries()].sort((a, b) => b[1].value - a[1].value).slice(0, 5);
  const CH_LABEL: Record<string, string> = { window: 'Smart Meal Window', swiggy_food: 'Swiggy Food', instamart: 'Instamart' };

  return (
    <section className="card" aria-labelledby="report-title">
      <div className="card-head">
        <div>
          <p className="overline">Business reports</p>
          <h2 id="report-title">Today at a glance</h2>
        </div>
        <span className="soft-chip">Simulated payments · {fmtDay(state.simNow)}</span>
      </div>

      <div className="grid grid-cols-4 gap-2.5 max-[900px]:grid-cols-2 max-[430px]:grid-cols-1">
        <div className={STAT}><dt className={STAT_DT}>Net collected</dt><dd className={STAT_DD}>{inr(gmv)}</dd><span className="text-[11px] text-ink-faint">{live.length} paid orders</span></div>
        <div className={STAT}><dt className={STAT_DT}>Refunds</dt><dd className={STAT_DD}>{inr(refunds)}</dd><span className="text-[11px] text-ink-faint">{cancelled} cancelled</span></div>
        <div className={STAT}><dt className={STAT_DT}>Avg ticket</dt><dd className={STAT_DD}>{live.length ? inr(gmv / live.length) : '—'}</dd><span className="text-[11px] text-ink-faint">Across all channels</span></div>
        <div className={STAT}><dt className={STAT_DT}>Collected</dt><dd className={STAT_DD}>{live.filter((o) => o.status === 'completed').length} / {live.length}</dd><span className="text-[11px] text-ink-faint">CampusDrop verified</span></div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-4 max-[900px]:grid-cols-1">
        <div className="min-w-0">
          <h3 className="mb-2 text-[12px] font-bold tracking-[0.08em] text-ink-faint uppercase">By channel</h3>
          <ul className="flex flex-col gap-2.5">
            {channels.map(({ ch, count, value }) => (
              <li key={ch}>
                <div className="flex items-baseline justify-between gap-2 text-[12.5px]"><b className="font-semibold">{CH_LABEL[ch]}</b><span className="text-ink-soft tabular-nums">{count} · {inr(value)}</span></div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-accent" style={{ width: `${gmv ? (value / gmv) * 100 : 0}%` }} /></div>
              </li>
            ))}
          </ul>
          <p className="fine mt-2.5">Channels are separate sessions: Swiggy Food, Instamart and meal windows never share a cart.</p>
        </div>
        <div className="min-w-0">
          <h3 className="mb-2 text-[12px] font-bold tracking-[0.08em] text-ink-faint uppercase">By kitchen</h3>
          {byKitchen.length ? (
            <table className="w-full border-collapse">
              <tbody>
                {byKitchen.map(({ r, count, value }) => (
                  <tr key={r.id}>
                    <th scope="row" className={`${TD} text-left font-semibold`}>{r.name}<span className="block text-[10.5px] font-normal text-ink-faint">{(r.kind ?? 'food') === 'instamart' ? 'Instamart mock' : `${r.rating.toFixed(1)} rating · ${r.prepMin} min`}</span></th>
                    <td className={`${TD_NUM} whitespace-nowrap`}>{count}<span className="block text-[10.5px] text-ink-faint">{inr(value)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="text-[12.5px] text-ink-soft">No orders yet today.</p>}
        </div>
        <div className="min-w-0">
          <h3 className="mb-2 text-[12px] font-bold tracking-[0.08em] text-ink-faint uppercase">Top items</h3>
          {topItems.length ? (
            <ol className="flex flex-col gap-1.5">
              {topItems.map(([name, v], i) => (
                <li key={name} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-white px-2.5 py-1.5 text-[12.5px]">
                  <span className="min-w-0 truncate"><b className="mr-1.5 text-ink-faint">{i + 1}</b>{name}</span>
                  <span className="flex-none font-semibold tabular-nums">{v.qty} × <span className="text-ink-faint">· {inr(v.value)}</span></span>
                </li>
              ))}
            </ol>
          ) : <p className="text-[12.5px] text-ink-soft">Top sellers appear after the first paid order.</p>}
        </div>
      </div>
    </section>
  );
}
