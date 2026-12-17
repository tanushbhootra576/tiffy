import { useState, type FormEvent } from 'react';
import { useStore } from '../../lib/store';
import { CAMPUS_NAME, HOSTELS, MEALS, MEAL_LABEL, getGate } from '../../lib/seed';
import { campusForecast, dishStreaks, feedbackSummary, forecastFor, isStaple } from '../../lib/forecast';
import { DEMO_DATE_KEY, countdownText, fmtDay, fmtLongDay, fmtTime, inr, pct } from '../../lib/time';
import { ordersForToday, ordersInWindow, resolveWindowStatus, waveOrders, wavesFor } from '../../lib/logic';
import { EmptyState, PageHead, Pill, RiskRange, orderStatusMeta, waveStatusMeta, windowStatusMeta } from '../../components/ui';
import type { MealId, MealWindow, Order, Wave } from '../../lib/types';
import { Admin } from './Admin';

export type OpsTab = 'board' | 'waves' | 'closeout' | 'admin';

const TABS: Array<{ id: OpsTab; label: string; href: string }> = [
  { id: 'board', label: 'Live board', href: '#/ops/board' },
  { id: 'waves', label: 'Waves & handoff', href: '#/ops/waves' },
  { id: 'closeout', label: 'Closeout & calibration', href: '#/ops/closeout' },
  { id: 'admin', label: 'Admin & reports', href: '#/ops/admin' },
];

const sum = (list: number[]) => list.reduce((s, n) => s + n, 0);
const shortHostel = (name: string) => name.replace(' Hostel', '');
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(2)}`;
const pts1 = (n: number) => Math.round(n * 1000) / 10;

function heatBucket(risk: number): 1 | 2 | 3 | 4 | 5 {
  if (risk < 0.32) return 1;
  if (risk < 0.4) return 2;
  if (risk < 0.48) return 3;
  if (risk < 0.56) return 4;
  return 5;
}

const OPS_TABS =
  'mb-[18px] inline-flex max-w-full gap-[2px] overflow-x-auto rounded-full border border-line bg-surface-2 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-[760px]:flex max-[760px]:w-full';
const OPS_TAB =
  'rounded-full px-[15px] py-2 text-[13px] font-semibold whitespace-nowrap text-ink-soft no-underline transition-colors duration-150 ease-[ease] hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-white aria-[current=page]:shadow-[0_8px_16px_-10px_rgba(18,33,31,0.8)] max-[760px]:flex-[1_0_auto] max-[760px]:px-3 max-[760px]:text-center';

const KPI_CARD =
  'flex min-w-0 flex-col gap-[5px] rounded-[15px] border border-line bg-surface px-[15px] pt-[14px] pb-[13px] max-[430px]:px-3 max-[430px]:pt-3 max-[430px]:pb-[11px]';
const KPI_CARD_DARK =
  'flex min-w-0 flex-col gap-[5px] rounded-[15px] border border-rail bg-[radial-gradient(120%_130%_at_100%_0%,#393939_0%,#242424_50%,#191919_100%)] px-[15px] pt-[14px] pb-[13px] text-white max-[430px]:px-3 max-[430px]:pt-3 max-[430px]:pb-[11px]';
const KPI_LABEL = 'text-[10.5px] font-bold tracking-[0.11em] text-ink-faint uppercase';
const KPI_LABEL_DARK = 'text-[10.5px] font-bold tracking-[0.11em] text-[#ffb37a] uppercase';
const KPI_VALUE =
  'font-display text-[clamp(1.6rem,2.5vw,2.05rem)] leading-[1.05] font-semibold tracking-[-0.025em] whitespace-nowrap tabular-nums max-[430px]:text-[1.55rem]';
const KPI_VALUE_SMALL = 'font-ui text-[13px] font-semibold tracking-normal text-ink-faint';
const KPI_SUB = 'text-[12px] leading-[1.45] text-ink-soft';
const KPI_SUB_DARK = 'text-[12px] leading-[1.45] text-[#cfcfcf]';

const HEAT_TH =
  'px-0.5 pb-1 text-center align-bottom text-[10.5px] font-bold tracking-[0.1em] text-ink-faint uppercase';
const HEAT_TH_SMALL =
  'mt-[3px] block text-[10.5px] font-semibold tracking-normal text-ink-soft normal-case whitespace-nowrap';
const HEAT_ROW_TH =
  'w-[122px] py-1 pr-[6px] pl-0.5 text-left align-middle font-display text-[14px] leading-[1.15] font-semibold tracking-[-0.01em] text-ink max-[560px]:w-[104px] max-[560px]:text-[13px]';
const HEAT_ROW_SMALL =
  'mt-0.5 block font-ui text-[10.5px] leading-[1.3] font-normal tracking-normal text-ink-faint';
const HEAT_TONE: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'border-transparent bg-[#e1efe8] text-[#123c32]',
  2: 'border-[#d5ded9] bg-[#ebf0ec] text-[#1d3a34]',
  3: 'border-transparent bg-[#fae1cb] text-[#4a2410]',
  4: 'border-transparent bg-[#e99e6e] text-[#2c1608]',
  5: 'border-[#6a243a] bg-[#7c2d45] text-white',
};
const HEAT_CELL =
  'flex min-h-[54px] w-full cursor-pointer appearance-none flex-col items-center justify-center gap-px rounded-[11px] border px-1 py-[6px] transition-[transform,box-shadow] duration-[120ms] ease-[ease] hover:[transform:translateY(-1px)] hover:shadow-[0_8px_14px_-9px_rgba(18,33,31,0.55)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink max-[560px]:min-h-[50px]';
const HEAT_CELL_SELECTED = 'outline-2 outline-offset-2 outline-ink';
const HEAT_STRONG =
  'font-display text-[1.28rem] leading-none font-semibold tracking-[-0.02em] tabular-nums max-[560px]:text-[1.15rem]';
const HEAT_SKIP = 'text-[10px] font-medium whitespace-nowrap opacity-[0.85]';
const HEAT_SWATCH = 'inline-block h-[10px] w-[22px] rounded-[3px] border';
const HEAT_LEGEND = 'mt-2 flex flex-wrap items-center gap-x-[10px] gap-y-[6px] text-[12px] text-ink-soft';
const HEAT_SWATCHES = 'inline-flex gap-[3px]';

const DETAIL_SECTION = 'mt-[13px] border-t border-dashed border-line pt-[11px]';
const DETAIL_H3 = 'mb-[7px] font-ui text-[10.5px] font-bold tracking-[0.13em] text-ink-faint uppercase';
const DETAIL_BIG =
  'font-display text-[3.1rem] leading-[0.86] font-semibold tracking-[-0.035em] tabular-nums max-[560px]:text-[2.7rem]';
const STAT = 'min-w-0 rounded-[10px] border border-line bg-white px-[10px] py-2 max-[430px]:px-2 max-[430px]:py-[7px]';
const STAT_DT = 'text-[10.5px] leading-[1.3] font-semibold text-ink-faint max-[430px]:text-[10px]';
const STAT_DD =
  'mt-0.5 text-[13.5px] leading-[1.3] font-bold text-ink tabular-nums wrap-anywhere max-[430px]:text-[13px]';
const DRIVER_LIST = 'flex flex-col gap-[5px]';
const DRIVER_LI = 'flex items-baseline gap-2 text-[13px] leading-[1.4]';
const DRIVER_PTS = 'flex-none text-[12px] font-bold whitespace-nowrap text-accent-ink tabular-nums';
const CHIP =
  'inline-flex items-center rounded-full border border-line bg-white px-[9px] py-[3px] text-[11.5px] font-medium whitespace-nowrap text-ink';
const CHIP_RISK =
  'inline-flex items-center rounded-full border border-[#e2c1cb] bg-risk-wash px-[9px] py-[3px] text-[11.5px] font-bold whitespace-nowrap text-risk';

const WCTL_IDLE = 'flex min-w-0 flex-col rounded-[13px] border border-line bg-white px-[14px] pt-[13px] pb-3';
const WCTL_LIVE =
  'flex min-w-0 flex-col rounded-[13px] border border-[#efb680] bg-white px-[14px] pt-[13px] pb-3 shadow-[inset_3px_0_0_#fc8019]';
const WCTL_INPUT =
  'h-[34px] w-[66px] rounded-[9px] border border-line-strong bg-white px-1 text-center text-[13.5px] font-bold text-ink tabular-nums aria-invalid:border-risk';
const CAP_STEP =
  'inline-grid h-[34px] min-w-[34px] cursor-pointer appearance-none place-items-center rounded-[9px] border border-line-strong bg-surface px-[7px] text-[12px] font-bold text-ink hover:not-disabled:border-ink hover:not-disabled:bg-white disabled:cursor-not-allowed disabled:opacity-40';
const MODEL_CHIP =
  'h-[34px] cursor-pointer appearance-none rounded-full border border-[#efc39c] bg-accent-wash px-[10px] text-[11.5px] font-bold whitespace-nowrap text-accent-ink hover:border-accent hover:bg-accent hover:text-[#1c1206] max-[560px]:flex-auto';

const RULE_STRIP =
  'mb-[14px] rounded-xl border border-line bg-surface-2 px-[14px] py-[11px] text-[12.5px] leading-[1.55] text-ink-soft';

const CODE_INPUT =
  'h-9 w-[118px] rounded-[9px] border border-line-strong bg-white px-[9px] text-center font-mono text-[13.5px] font-semibold tracking-[0.1em] text-ink placeholder:font-ui placeholder:text-[11.5px] placeholder:font-medium placeholder:tracking-normal placeholder:text-ink-faint aria-invalid:border-risk aria-invalid:shadow-[0_0_0_2px_#f3e6ea]';
const WAVE_CARD_TONE: Record<Wave['status'], string> = {
  draft: 'mt-[10px] rounded-xl border border-line bg-white px-[13px] py-3',
  dispatched: 'mt-[10px] rounded-xl border border-[#efc39c] bg-[#fffaf4] px-[13px] py-3',
  complete: 'mt-[10px] rounded-xl border border-[#c3dcd1] bg-[#f7fbf9] px-[13px] py-3',
};

const CLOSE_GRID =
  'mb-4 grid grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] items-start gap-4 max-[980px]:grid-cols-1';
const LEDGER_STATS = 'mb-[9px] grid grid-cols-[repeat(auto-fit,minmax(116px,1fr))] gap-[7px]';
const CALIB_STATS = 'mb-2 grid grid-cols-3 gap-[7px] max-[430px]:gap-[5px]';
const DATA_TABLE = 'w-full border-collapse text-[12.5px]';
const DATA_TH_LEFT =
  'border-b border-line-strong px-2 py-[6px] text-left text-[10px] font-bold tracking-[0.1em] whitespace-nowrap text-ink-faint uppercase';
const DATA_TH_NUM =
  'border-b border-line-strong px-2 py-[6px] text-right text-[10px] font-bold tracking-[0.1em] whitespace-nowrap text-ink-faint uppercase tabular-nums';
const DATA_TD = 'border-b border-line px-2 py-[9px] align-middle leading-[1.4]';
const DATA_TD_NUM =
  'border-b border-line px-2 py-[9px] text-right align-middle leading-[1.4] tabular-nums whitespace-nowrap';
const DATA_TD_CALIB = 'border-b border-line px-2 py-[7px] align-middle leading-[1.4]';
const DATA_TD_CALIB_NUM =
  'border-b border-line px-2 py-[7px] text-right align-middle leading-[1.4] tabular-nums whitespace-nowrap';
const CELL_SUB = 'mt-0.5 block text-[11px] leading-[1.35] text-ink-faint';
const CMP_ROW = 'flex items-center gap-[5px] text-[11px] text-ink-soft tabular-nums';
const CMP_TRACK = 'relative h-[6px] min-w-[54px] flex-auto overflow-hidden rounded-full bg-surface-2';
const CMP_BAR = 'absolute inset-y-0 left-0 rounded-[inherit]';

const LAB_LEDE = 'muted mb-[13px] max-w-[80ch] text-[13.5px]';
const SEG_BTN =
  'inline-flex cursor-pointer appearance-none items-baseline gap-[5px] rounded-full px-3 py-[6px] text-[12.5px] font-semibold whitespace-nowrap text-ink-soft transition-colors duration-150 ease-[ease] hover:text-ink aria-pressed:bg-ink aria-pressed:text-white max-[560px]:px-[10px] max-[560px]:text-[12px]';
const LAB_GRID =
  'grid grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] items-start gap-[18px] max-[980px]:grid-cols-1';
const MENU_EDIT_CHIP =
  'inline-flex items-center gap-[5px] rounded-full border border-line-strong bg-white py-1 pr-[5px] pl-[11px] text-[12.5px] font-medium';
const MENU_EDIT_X =
  'inline-grid h-[22px] w-[22px] cursor-pointer appearance-none place-items-center rounded-full bg-surface-2 text-[15px] leading-none text-ink-soft hover:bg-risk-wash hover:text-risk';
const LAB_CARD = 'min-w-0 rounded-xl border border-line bg-white px-[13px] py-3 max-[560px]:p-[11px]';
const LAB_CARD_DRAFT =
  'min-w-0 rounded-xl border border-[#efc39c] bg-[#fffaf4] px-[13px] py-3 max-[560px]:p-[11px]';
const LAB_BIG =
  'mt-0.5 mb-[5px] flex flex-wrap items-baseline gap-x-2 gap-y-1 font-display text-[2.15rem] leading-none font-semibold tracking-[-0.03em] tabular-nums max-[560px]:text-[1.85rem]';
const LAB_DELTA: Record<'good' | 'bad' | 'neutral', string> = {
  good: 'rounded-[6px] bg-ok-wash px-[7px] py-[3px] font-ui text-[11px] font-bold tracking-normal whitespace-nowrap text-ok',
  bad: 'rounded-[6px] bg-risk-wash px-[7px] py-[3px] font-ui text-[11px] font-bold tracking-normal whitespace-nowrap text-risk',
  neutral:
    'rounded-[6px] bg-surface-2 px-[7px] py-[3px] font-ui text-[11px] font-bold tracking-normal whitespace-nowrap text-ink-soft',
};
const LAB_DRIVERS = 'mt-[9px] flex flex-col gap-1 border-t border-dashed border-line pt-[9px]';
const LAB_DRIVER_LI = 'text-[11.5px] leading-[1.4] text-ink-soft';
const LAB_DRIVER_PTS = 'font-bold text-accent-ink';

export function Ops({ tab }: { tab: OpsTab }) {
  const { state } = useStore();

  return (
    <div className="page">
      <PageHead
        eyebrow={`Campus admin · ${fmtLongDay(state.simNow)} · ${CAMPUS_NAME}`}
        title={tab === 'admin' ? 'Run the campus food system.' : "Today's campus food pulse."}
        sub={tab === 'admin'
          ? 'Pickup points, students, mess menus with Menu OCR, voting analytics, demand forecasts and business reports.'
          : 'Forecast skipped mess meals, run Smart Meal Windows, and move CampusDrop waves from kitchen to gate.'}
      />

      <nav className={OPS_TABS} aria-label="Ops sections">
        {TABS.map((t) => (
          <a key={t.id} href={t.href} className={OPS_TAB} aria-current={tab === t.id ? 'page' : undefined}>{t.label}</a>
        ))}
      </nav>

      {tab === 'board' ? <LiveBoard /> : tab === 'waves' ? <WavesTab /> : tab === 'closeout' ? <CloseoutTab /> : <Admin />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Live board                                                          */
/* ------------------------------------------------------------------ */

function LiveBoard() {
  const { state } = useStore();
  const [sel, setSel] = useState<{ hostelId: string; meal: MealId }>(() => {
    let best: { hostelId: string; meal: MealId } = { hostelId: HOSTELS[0].id, meal: 'lunch' };
    let bestRisk = -1;
    for (const h of HOSTELS) {
      for (const m of MEALS) {
        const r = forecastFor(state, DEMO_DATE_KEY, m, h.id).risk;
        if (r > bestRisk) {
          bestRisk = r;
          best = { hostelId: h.id, meal: m };
        }
      }
    }
    return best;
  });
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const matrix = HOSTELS.map((hostel) => ({
    hostel,
    cells: MEALS.map((meal) => ({ meal, f: forecastFor(state, DEMO_DATE_KEY, meal, hostel.id) })),
  }));
  const allRisks = matrix.flatMap((row) => row.cells.map((c) => c.f.risk));
  const campusByMeal = MEALS.map((meal) => ({ meal, f: campusForecast(state, DEMO_DATE_KEY, meal) }));
  const lunchCampus = campusByMeal.find((c) => c.meal === 'lunch') ?? campusByMeal[0];
  const lunchRows = matrix.map((row) => ({ name: shortHostel(row.hostel.name), risk: row.cells.find((c) => c.meal === 'lunch')?.f.risk ?? 0 }));
  const peak = lunchRows.reduce((a, b) => (b.risk > a.risk ? b : a), lunchRows[0]);

  const todayAll = ordersForToday(state);
  const todayLive = todayAll.filter((o) => o.status !== 'cancelled');
  const openNow = state.windows
    .map((w) => ({ w, status: resolveWindowStatus(state, w) }))
    .filter((x) => x.status === 'open')
    .sort((a, b) => a.w.closesAt - b.w.closesAt);
  const nextOpen = state.windows
    .filter((w) => resolveWindowStatus(state, w) === 'scheduled')
    .sort((a, b) => a.opensAt - b.opensAt)[0];
  const gmv = sum(todayLive.map((o) => o.total));
  const completed = todayLive.filter((o) => o.status === 'completed').length;
  const inWave = todayLive.filter((o) => o.status === 'in_wave').length;
  const cancelledCount = todayAll.length - todayLive.length;

  const hostel = HOSTELS.find((h) => h.id === sel.hostelId) ?? HOSTELS[0];
  const forecast = forecastFor(state, DEMO_DATE_KEY, sel.meal, hostel.id);
  const win = state.windows.find((w) => w.meal === sel.meal);
  const winStatus = win ? resolveWindowStatus(state, win) : 'closed';
  const fs = feedbackSummary(state, DEMO_DATE_KEY, sel.meal, hostel.id);
  const streaks = dishStreaks(state.messMenus, DEMO_DATE_KEY, sel.meal);

  let windowsSub = 'All four windows are done for today.';
  if (openNow.length > 0) {
    const first = openNow[0].w;
    windowsSub = `${MEAL_LABEL[first.meal]} closes ${fmtTime(first.closesAt)} (${countdownText(first.closesAt, state.simNow)}).`;
  } else if (nextOpen) {
    windowsSub = `Next: ${MEAL_LABEL[nextOpen.meal]} opens ${fmtTime(nextOpen.opensAt)} (${countdownText(nextOpen.opensAt, state.simNow)}).`;
  }

  let handoffSub = 'No orders placed in today\'s windows yet.';
  if (todayLive.length > 0) {
    if (inWave > 0) handoffSub = `${inWave} ${inWave === 1 ? 'order is' : 'orders are'} out in CampusDrop waves right now.`;
    else if (completed === todayLive.length) handoffSub = 'Every order placed today has been handed off.';
    else handoffSub = 'Plan a wave in Waves & handoff when kitchens mark orders ready.';
  }

  return (
    <>
      <div className="mb-4 grid grid-cols-4 gap-3 max-[900px]:grid-cols-2">
        <article className={KPI_CARD_DARK}>
          <p className={KPI_LABEL_DARK}>Lunch skip risk · campus</p>
          <p className={KPI_VALUE}>{pct(lunchCampus.f.risk)}</p>
          <p className={KPI_SUB_DARK}>±{lunchCampus.f.marginPts} pts band · highest is {peak.name} at {pct(peak.risk)}</p>
        </article>
        <article className={KPI_CARD}>
          <p className={KPI_LABEL}>Smart Meal Windows open</p>
          <p className={KPI_VALUE}>{openNow.length}<small className={KPI_VALUE_SMALL}> / {state.windows.length}</small></p>
          <p className={KPI_SUB}>{windowsSub}</p>
        </article>
        <article className={KPI_CARD}>
          <p className={KPI_LABEL}>Window orders · live demo</p>
          <p className={KPI_VALUE}>{inr(gmv)}</p>
          <p className={KPI_SUB}>
            {todayLive.length} paid {todayLive.length === 1 ? 'order' : 'orders'}
            {cancelledCount > 0 ? ` · ${cancelledCount} cancelled` : ''} · UPI simulated
          </p>
        </article>
        <article className={KPI_CARD}>
          <p className={KPI_LABEL}>Handed off at gate</p>
          <p className={KPI_VALUE}>{completed}<small className={KPI_VALUE_SMALL}> / {todayLive.length}</small></p>
          <p className={KPI_SUB}>{handoffSub}</p>
        </article>
      </div>

      <div className="mb-4 grid grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)] items-start gap-4 max-[980px]:grid-cols-1">
        <section className="card" aria-labelledby="heat-title">
          <div className="card-head">
            <div>
              <p className="overline">Mess Pulse heatmap</p>
              <h2 id="heat-title">Skip risk by hostel and meal</h2>
            </div>
            <span className="soft-chip">Today · {fmtDay(state.simNow)}</span>
          </div>

          <div className="mx-[-4px] overflow-x-auto px-1 pt-[2px] pb-1">
            <table className="w-full min-w-[520px] table-fixed border-separate border-spacing-[5px] max-[560px]:min-w-[500px]">
              <caption className="sr-only">
                Predicted probability that residents skip each meal, by hostel. Select a cell to inspect its forecast.
              </caption>
              <thead>
                <tr>
                  <th scope="col" className={HEAT_TH}><span className="sr-only">Hostel</span></th>
                  {campusByMeal.map(({ meal, f }) => (
                    <th key={meal} scope="col" className={HEAT_TH}>
                      {MEAL_LABEL[meal]}
                      <small className={HEAT_TH_SMALL}>Campus {pct(f.risk)}</small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.map(({ hostel: h, cells }) => (
                  <tr key={h.id}>
                    <th scope="row" className={HEAT_ROW_TH}>
                      {shortHostel(h.name)}
                      <small className={HEAT_ROW_SMALL}>{h.residents} residents · {getGate(h.gateId).name}</small>
                    </th>
                    {cells.map(({ meal, f }) => {
                      const selected = sel.hostelId === h.id && sel.meal === meal;
                      return (
                        <td key={meal} className="p-0">
                          <button
                            type="button"
                            className={`${HEAT_CELL} ${HEAT_TONE[heatBucket(f.risk)]}${selected ? ` ${HEAT_CELL_SELECTED}` : ''}`}
                            aria-pressed={selected}
                            aria-label={`${shortHostel(h.name)}, ${MEAL_LABEL[meal]}: ${pct(f.risk)} skip risk, about ${f.expectedSkips} of ${f.residents} residents`}
                            onClick={() => setSel({ hostelId: h.id, meal })}
                          >
                            <strong className={HEAT_STRONG}>{pct(f.risk)}</strong>
                            <span className={HEAT_SKIP}>~{f.expectedSkips} skip</span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={HEAT_LEGEND}>
            <span>Lower risk</span>
            <span className={HEAT_SWATCHES} aria-hidden="true">
              <i className={`${HEAT_SWATCH} border-transparent bg-[#e1efe8]`} /><i className={`${HEAT_SWATCH} border-[#d5ded9] bg-[#ebf0ec]`} /><i className={`${HEAT_SWATCH} border-transparent bg-[#fae1cb]`} /><i className={`${HEAT_SWATCH} border-transparent bg-[#e99e6e]`} /><i className={`${HEAT_SWATCH} border-[#6a243a] bg-[#7c2d45]`} />
            </span>
            <span>Higher risk</span>
            <span className="ml-auto text-ink-faint max-[760px]:ml-0">
              {pct(Math.min(...allRisks))}–{pct(Math.max(...allRisks))} across {HOSTELS.length * MEALS.length} forecasts
            </span>
          </div>
          <p className="fine mt-2">
            Sea-green cells are calm; wine cells are where students are most likely to skip. Cell shading and outline are not the only cue — every cell shows its number and the detail panel repeats it. Select any cell for drivers and the menu behind it.
          </p>
        </section>

        <aside className="card px-[19px] pt-[19px] pb-[17px] max-[560px]:px-[15px] max-[560px]:py-4" aria-labelledby="detail-title" aria-live="polite">
          <div className="flex items-start justify-between gap-[10px]">
            <div>
              <p className="overline">Forecast detail</p>
              <h2 id="detail-title" className="text-[1.42rem]">{shortHostel(hostel.name)} · {MEAL_LABEL[sel.meal]}</h2>
              <p className="fine mt-[3px]">{hostel.residents} residents · {getGate(hostel.gateId).name}, {hostel.walkMin} min walk</p>
            </div>
            {win ? <Pill tone={windowStatusMeta[winStatus].tone}>{windowStatusMeta[winStatus].label}</Pill> : null}
          </div>

          <div className="mt-3 flex flex-wrap items-end gap-x-3 gap-y-[6px]">
            <span className={DETAIL_BIG}>{pct(forecast.risk)}</span>
            <span className="pb-[3px] text-[12.5px] leading-[1.45] text-ink-soft">
              likely to skip {MEAL_LABEL[sel.meal].toLowerCase()}<br />
              about <b className="text-ink">{forecast.expectedSkips} of {forecast.residents}</b> residents
            </span>
          </div>
          <RiskRange risk={forecast.risk} low={forecast.low} high={forecast.high} />
          <p className="fine">Likely range {pct(forecast.low)}–{pct(forecast.high)} (±{forecast.marginPts} pts) from {forecast.dataPoints} feedback entries and 8 days of attendance.</p>

          <dl className="mt-3 grid grid-cols-2 gap-[7px]">
            <div className={STAT}><dt className={STAT_DT}>Repeat dish</dt><dd className={STAT_DD}>{forecast.repeatDish ?? 'None'}</dd></div>
            <div className={STAT}><dt className={STAT_DT}>Repeat streak</dt><dd className={STAT_DD}>{forecast.streak >= 1 ? `${forecast.streak + 1} days` : 'No repeat'}</dd></div>
            <div className={STAT}><dt className={STAT_DT}>Model capacity</dt><dd className={STAT_DD}>{forecast.recommendedCapacity} seats</dd></div>
            <div className={STAT}><dt className={STAT_DT}>Window capacity</dt><dd className={STAT_DD}>{win ? `${win.capacity} seats` : '—'}</dd></div>
          </dl>

          <div className={DETAIL_SECTION}>
            <h3 className={DETAIL_H3}>What pushes the risk up</h3>
            <ul className={DRIVER_LIST}>
              {forecast.drivers.map((d) => (
                <li key={d.label} className={DRIVER_LI}><b className={DRIVER_PTS}>+{d.pts} pts</b><span>{d.label}</span></li>
              ))}
            </ul>
          </div>

          <div className={DETAIL_SECTION}>
            <h3 className={DETAIL_H3}>{MEAL_LABEL[sel.meal]} mess board</h3>
            <div className="flex flex-wrap gap-[5px]">
              {streaks.map((s) => (
                <span key={s.dish} className={s.streak >= 1 && !isStaple(s.dish) ? CHIP_RISK : CHIP}>
                  {s.dish}{s.streak >= 1 && !isStaple(s.dish) ? ` · ${s.streak + 1}d` : ''}
                </span>
              ))}
              {streaks.length === 0 ? <span className="fine">No menu posted for this meal.</span> : null}
            </div>
          </div>

          <div className={DETAIL_SECTION}>
            <h3 className={DETAIL_H3}>Recent sentiment</h3>
            {fs.count > 0 ? (
              <>
                <p className="mb-[3px] text-[12.5px] text-ink-soft">
                  Taste <b className="text-ink tabular-nums">{signed(fs.avgTaste)}</b> · Variety <b className="text-ink tabular-nums">{signed(fs.avgVariety)}</b> · Served hot <b className="text-ink tabular-nums">{signed(fs.avgTemp)}</b>
                </p>
                <p className="fine">{fs.tasteComplaints} taste complaints in the last 48 hours · scale −1 to +1 · {forecast.calendarLabels.join(', ') || 'no campus calendar flags'}.</p>
              </>
            ) : (
              <p className="fine">No feedback in the three days before this meal. {forecast.calendarLabels.join(', ') || 'No campus calendar flags.'}</p>
            )}
          </div>

          <div className="mt-[13px] flex flex-wrap gap-[7px]">
            {win ? <a className="btn btn-ghost btn-sm" href={`#/student/window/${win.id}`}>Student window view</a> : null}
            <a className="btn btn-ghost btn-sm" href="#/ops/closeout">Tune menu in Menu Lab</a>
          </div>
          <p className="fine mt-[9px]">The model scores meal and hostel patterns only. It never scores an individual student.</p>
        </aside>
      </div>

      <section className="card" aria-labelledby="windows-title">
        <div className="card-head">
          <div>
            <p className="overline">Smart Meal Windows</p>
            <h2 id="windows-title">Open, close and size today's windows</h2>
          </div>
          <span className="soft-chip max-w-full text-left whitespace-normal">Schedule follows the campus clock; ops can override</span>
        </div>
        <div className="grid grid-cols-2 gap-3 max-[760px]:grid-cols-1">
          {state.windows.map((w) => (
            <WindowControl
              key={w.id}
              w={w}
              draft={drafts[w.id] ?? String(w.capacity)}
              onDraft={(value) => setDrafts((d) => ({ ...d, [w.id]: value }))}
            />
          ))}
        </div>
      </section>
    </>
  );
}

function WindowControl({ w, draft, onDraft }: { w: MealWindow; draft: string; onDraft: (value: string) => void }) {
  const { state, dispatch, toast } = useStore();
  const status = resolveWindowStatus(state, w);
  const taken = ordersInWindow(state, w.id).length;
  const rec = campusForecast(state, DEMO_DATE_KEY, w.meal).recommendedCapacity;
  const num = Number(draft);
  const valid = draft.trim() !== '' && Number.isInteger(num) && num >= Math.max(10, taken) && num <= 240;
  const dirty = valid && num !== w.capacity;
  const meta = windowStatusMeta[status];
  const canCancel = status === 'scheduled' || status === 'open';
  const shortName = MEAL_LABEL[w.meal].toLowerCase();

  function manual(next: 'open' | 'closed' | 'cancelled' | null, message: string, tone: 'ok' | 'info' | 'error' = 'ok') {
    dispatch({ type: 'set_window_manual', windowId: w.id, manual: next });
    toast(message, tone);
  }

  function bump(delta: number) {
    const base = Number.isFinite(num) && draft.trim() !== '' ? num : w.capacity;
    onDraft(String(Math.max(Math.max(10, taken), Math.min(240, base + delta))));
  }

  let primary: { label: string; run: () => void } | null = null;
  if (status === 'scheduled') {
    primary = { label: 'Open now', run: () => manual('open', `${MEAL_LABEL[w.meal]} window opened early. Students can order now.`) };
  } else if (status === 'open') {
    primary = { label: 'Close now', run: () => manual('closed', `${MEAL_LABEL[w.meal]} window closed to new orders. Placed orders stay live.`, 'info') };
  } else if (status === 'closed' && state.simNow < w.closesAt) {
    primary = { label: 'Reopen window', run: () => manual('open', `${MEAL_LABEL[w.meal]} window reopened.`) };
  }

  return (
    <article className={status === 'open' ? WCTL_LIVE : WCTL_IDLE} aria-label={`${MEAL_LABEL[w.meal]} window controls`}>
      <div className="flex items-start justify-between gap-[10px]">
        <div>
          <h3 className="text-[1.18rem]">{MEAL_LABEL[w.meal]} window</h3>
          <p className="mt-[3px] text-[11.5px] leading-[1.4] text-ink-faint">Order {fmtTime(w.opensAt)}–{fmtTime(w.closesAt)} · pickup from {fmtTime(w.serviceAt)}</p>
        </div>
        <Pill tone={meta.tone}>{meta.label}</Pill>
      </div>

      <div className="mt-[9px] mb-[7px] flex flex-wrap gap-x-[14px] gap-y-[3px] text-[12px] text-ink-soft">
        <span><b className="text-ink tabular-nums">{taken}</b> of {w.capacity} slots taken</span>
        <span>Ceiling <b className="text-ink tabular-nums">{inr(w.priceCeiling)}</b></span>
        <span>Model suggests <b className="text-ink tabular-nums">{rec}</b></span>
      </div>
      <div className="mb-[9px] h-[6px] overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <i className="block h-full rounded-[inherit] bg-[linear-gradient(90deg,#a14200,#fc8019)]" style={{ width: `${Math.min(100, Math.round((taken / Math.max(1, w.capacity)) * 100))}%` }} />
      </div>
      <p className="mb-[9px] text-[12px] leading-[1.45] text-ink-faint">{w.note}</p>

      <div className="flex flex-wrap items-center gap-[7px]">
        <label className="inline-flex items-center gap-[6px] text-[12px] font-semibold text-ink-soft">
          <span>Capacity</span>
          <input
            type="number"
            inputMode="numeric"
            min={Math.max(10, taken)}
            max={240}
            step={5}
            value={draft}
            onChange={(e) => onDraft(e.target.value)}
            aria-label={`${MEAL_LABEL[w.meal]} window capacity`}
            aria-invalid={!valid ? true : undefined}
            className={WCTL_INPUT}
          />
        </label>
        <div className="inline-flex gap-1">
          <button type="button" className={CAP_STEP} onClick={() => bump(-5)} aria-label={`Decrease ${shortName} capacity by 5`}>−5</button>
          <button type="button" className={CAP_STEP} onClick={() => bump(5)} aria-label={`Increase ${shortName} capacity by 5`}>+5</button>
        </div>
        <button type="button" className={MODEL_CHIP} onClick={() => onDraft(String(Math.max(taken, 10, rec)))}>
          Model: {rec} seats
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm max-[560px]:flex-auto"
          disabled={!dirty}
          onClick={() => {
            if (!dirty) return;
            dispatch({ type: 'apply_window', windowId: w.id, capacity: num });
            toast(`${MEAL_LABEL[w.meal]} capacity set to ${num} slots.`);
          }}
        >
          Apply capacity
        </button>
      </div>
      {!valid ? (
        <p className="form-error mt-2 mb-0" role="alert">
          Enter a whole number from {Math.max(10, taken)} to 240{taken > 0 ? ` — at least ${taken} for orders already placed` : ''}.
        </p>
      ) : null}

      <div className="mt-[10px] flex flex-wrap gap-[6px]">
        {primary ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={primary.run}>{primary.label}</button>
        ) : null}
        {status === 'cancelled' || w.manual !== null ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => manual(null, w.manual === 'cancelled' ? `${MEAL_LABEL[w.meal]} window restored to schedule.` : `${MEAL_LABEL[w.meal]} window follows the campus clock again.`)}
          >
            {status === 'cancelled' ? 'Restore to schedule' : 'Follow schedule'}
          </button>
        ) : null}
        {canCancel ? (
          <button
            type="button"
            className="btn btn-ghost btn-sm btn-danger"
            disabled={taken > 0}
            title={taken > 0 ? 'Cancel is locked while the window holds orders' : undefined}
            onClick={() => manual('cancelled', `${MEAL_LABEL[w.meal]} window cancelled. Students cannot order in it.`, 'info')}
          >
            Cancel window
          </button>
        ) : null}
      </div>
      {canCancel && taken > 0 ? (
        <p className="fine mt-2">Cancel is locked while the window holds {taken} {taken === 1 ? 'order' : 'orders'}. Close it instead to stop new orders; existing passes stay valid.</p>
      ) : null}
      {status === 'cancelled' ? (
        <p className="fine mt-2">Cancelled windows take no orders. Restore it to schedule to open it again.</p>
      ) : null}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Waves & handoff                                                     */
/* ------------------------------------------------------------------ */

function VerifyForm({ order, waveId }: { order: Order; waveId: string }) {
  const { state, dispatch, toast } = useStore();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const inputId = `code-${order.id}`;
  const errorId = `${inputId}-error`;

  function handoff() {
    const wave = state.waves.find((wv) => wv.id === waveId);
    const left = wave
      ? wave.orderIds.filter((id) => id !== order.id && state.orders.find((o) => o.id === id)?.status !== 'completed').length
      : 0;
    dispatch({ type: 'complete_order', orderId: order.id, waveId });
    toast(
      left === 0
        ? `${order.id} handed off. Wave ${waveId} is complete.`
        : `${order.id} handed off. ${left} ${left === 1 ? 'order' : 'orders'} left in wave ${waveId}.`,
    );
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const entered = code.replace(/\D/g, '');
    if (entered.length !== 6) {
      setError('Enter the 6-digit pickup code shown on the student pass.');
      return;
    }
    if (entered !== order.code) {
      setError(`That code does not match ${order.id}. Check the pass and try again.`);
      return;
    }
    setError('');
    handoff();
  }

  return (
    <form className="mt-2 flex flex-wrap items-center gap-[6px]" onSubmit={submit} noValidate>
      <label className="sr-only" htmlFor={inputId}>Pickup code for {order.id}</label>
      <input
        id={inputId}
        className={CODE_INPUT}
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        placeholder="6-digit code"
        value={code}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => {
          setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
          if (error) setError('');
        }}
      />
      <button type="submit" className="btn btn-primary btn-sm max-[430px]:flex-auto">Verify &amp; hand off</button>
      <button
        type="button"
        className="btn btn-ghost btn-sm max-[430px]:flex-auto"
        title="Demo helper: reads the pickup code stored on this local order"
        onClick={() => {
          setError('');
          setCode(order.code);
          handoff();
        }}
      >
        Use code
      </button>
      <span className="flex-[1_1_100%] text-[11.5px] leading-[1.4] text-ink-faint">Ask the student for the 6 digits on their pass. Demo shortcut: “Use code”.</span>
      {error ? <p className="flex-[1_1_100%] text-[12px] leading-[1.4] font-semibold text-risk" id={errorId} role="alert">{error}</p> : null}
    </form>
  );
}

function WaveCard({ wave }: { wave: Wave }) {
  const { state, dispatch, toast } = useStore();
  const orders = waveOrders(state, wave);
  const readyCount = orders.filter((o) => o.status === 'ready').length;
  const allReady = orders.length > 0 && orders.every((o) => o.status === 'ready');
  const gate = getGate(wave.gateId);
  const meta = waveStatusMeta[wave.status];

  return (
    <article className={WAVE_CARD_TONE[wave.status]} aria-label={`Wave ${wave.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-[6px]">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-[13.5px] font-bold tracking-[0.01em]">{wave.id}</span>
          <small className="text-[11.5px] leading-[1.4] text-ink-faint">
            {orders.length} {orders.length === 1 ? 'order' : 'orders'} · created {fmtTime(wave.createdAt)}
            {wave.dispatchedAt ? ` · dispatched ${fmtTime(wave.dispatchedAt)}` : ''}
            {wave.completedAt ? ` · complete ${fmtTime(wave.completedAt)}` : ''}
          </small>
        </div>
        <Pill tone={meta.tone}>{meta.label}</Pill>
      </div>

      <ul className="mt-2">
        {orders.map((o) => {
          const rest = state.restaurants.find((r) => r.id === o.restaurantId);
          const om = orderStatusMeta[o.status];
          return (
            <li key={o.id} className="border-t border-dashed border-line py-[9px]">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-[6px]">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <b className="text-[13px] leading-[1.35] font-semibold">{o.id} · {o.studentName}</b>
                  <span className="text-[12px] leading-[1.45] text-ink-faint">
                    {rest?.name ?? 'Kitchen'} — {o.items.map((i) => `${i.qty} × ${i.name}`).join(', ')} · {inr(o.total)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-[6px]"><Pill tone={om.tone}>{om.label}</Pill></div>
              </div>
              {wave.status === 'dispatched' && o.status === 'in_wave' ? <VerifyForm order={o} waveId={wave.id} /> : null}
            </li>
          );
        })}
      </ul>

      {wave.status === 'draft' ? (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line pt-[10px]">
          <p className={allReady ? 'flex-[1_1_220px] text-[12.5px] leading-[1.45] font-semibold text-ok' : 'fine flex-[1_1_220px]'}>
            {allReady
              ? 'All orders are ready. Dispatch sends the whole batch to the gate.'
              : `${readyCount} of ${orders.length} orders ready. Dispatch unlocks when the kitchen marks every order ready.`}
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!allReady}
            onClick={() => {
              if (!allReady) return;
              dispatch({ type: 'dispatch_wave', waveId: wave.id });
              toast(`Wave ${wave.id} dispatched to ${gate.name} with ${orders.length} ${orders.length === 1 ? 'order' : 'orders'}.`);
            }}
          >
            Dispatch wave
          </button>
        </div>
      ) : null}
    </article>
  );
}

function WavesTab() {
  const { state, dispatch, toast } = useStore();
  const live = ordersForToday(state).filter((o) => o.status !== 'cancelled');

  const sections = state.windows
    .map((w) => ({
      window: w,
      gates: w.gateIds
        .map((gid) => ({
          gate: getGate(gid),
          orders: live.filter((o) => o.windowId === w.id && o.gateId === gid),
          waves: wavesFor(state, w.id, gid),
        }))
        .filter((g) => g.orders.length > 0 || g.waves.length > 0),
    }))
    .filter((s) => s.gates.length > 0);

  if (sections.length === 0) {
    const anyOpen = state.windows.some((w) => resolveWindowStatus(state, w) === 'open');
    return (
      <>
        <div className={RULE_STRIP}>
          <strong className="text-ink">How waves work:</strong> CampusDrop batches orders by window and gate. Plan a wave any time; dispatch unlocks when every order in it is marked ready by its kitchen. At the gate, verify the student&apos;s 6-digit pass code to hand off. Late orders after a dispatch form a fresh wave.
        </div>
        <div className="card">
          <EmptyState title="No CampusDrop orders yet">
            Place an order from the student view while a window is open, mark it ready in the kitchen console, then come back here to plan the wave, dispatch it and verify the pickup code at the gate.
          </EmptyState>
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-primary" href="#/student">Open student view</a>
            <a className="btn btn-ghost" href="#/restaurant">Open kitchen console</a>
          </div>
          <p className="fine" style={{ marginTop: 12 }}>
            {anyOpen
              ? 'A window is open right now, so you can order immediately.'
              : 'No window is open right now — use +10 min in the top bar to move the campus clock to the next window.'}
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <div className={RULE_STRIP}>
        <strong className="text-ink">How waves work:</strong> CampusDrop batches orders by window and gate. Plan a wave any time; dispatch unlocks when every order in it is marked ready by its kitchen. At the gate, verify the student&apos;s 6-digit pass code to hand off. Late orders after a dispatch form a fresh wave.
      </div>

      {sections.map(({ window: w, gates }) => {
        const ws = resolveWindowStatus(state, w);
        return (
          <section className="card mb-[14px]" key={w.id} aria-labelledby={`ww-${w.id}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="overline">Smart Meal Window</p>
                <h2 id={`ww-${w.id}`} className="text-[1.45rem]">{MEAL_LABEL[w.meal]} · {fmtDay(w.opensAt)}</h2>
                <p className="fine mt-1">Ordering {fmtTime(w.opensAt)}–{fmtTime(w.closesAt)} · pickup from {fmtTime(w.serviceAt)}</p>
              </div>
              <Pill tone={windowStatusMeta[ws].tone}>{windowStatusMeta[ws].label}</Pill>
            </div>

            {gates.map(({ gate, orders, waves }) => {
              const unassigned = orders.filter((o) => !o.waveId);
              const hasDraft = waves.some((wv) => wv.status === 'draft');
              return (
                <div className="mt-[13px] border-t border-line pt-[13px]" key={gate.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-[14px] gap-y-1">
                    <h3 className="text-[1.16rem]">{gate.name}</h3>
                    <span className="text-[12px] text-ink-faint">{gate.landmark} · {orders.length} {orders.length === 1 ? 'order' : 'orders'} · {waves.length} {waves.length === 1 ? 'wave' : 'waves'}</span>
                  </div>

                  {waves.map((wv) => <WaveCard key={wv.id} wave={wv} />)}

                  {unassigned.length > 0 ? (
                    <div className="mt-[10px] flex flex-wrap items-center justify-between gap-x-[14px] gap-y-2 rounded-xl border border-dashed border-line-strong bg-paper px-3 py-[10px]">
                      <div className="flex min-w-0 flex-col gap-px">
                        <b className="text-[12.5px] font-bold">{unassigned.length} unassigned {unassigned.length === 1 ? 'order' : 'orders'}</b>
                        <span className="text-[11.5px] leading-[1.45] text-ink-faint">{unassigned.map((o) => `${o.id} (${orderStatusMeta[o.status].label.toLowerCase()})`).join(', ')}</span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          dispatch({ type: 'plan_wave', windowId: w.id, gateId: gate.id });
                          toast(
                            hasDraft
                              ? `Added ${unassigned.length} late ${unassigned.length === 1 ? 'order' : 'orders'} to the draft wave at ${gate.name}.`
                              : `Draft wave planned for ${unassigned.length} ${unassigned.length === 1 ? 'order' : 'orders'} at ${gate.name}.`,
                          );
                        }}
                      >
                        {hasDraft ? `Add ${unassigned.length} to draft wave` : `Plan wave for ${unassigned.length} ${unassigned.length === 1 ? 'order' : 'orders'}`}
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </section>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Closeout, calibration and menu lab                                  */
/* ------------------------------------------------------------------ */

function CloseoutTab() {
  const { state } = useStore();
  const todayAll = [...ordersForToday(state)].sort((a, b) => b.placedAt - a.placedAt);
  const cancelled = todayAll.filter((o) => o.status === 'cancelled');
  const gross = sum(todayAll.map((o) => o.total));
  const refunds = sum(cancelled.map((o) => o.total));
  const net = gross - refunds;
  const handed = todayAll.filter((o) => o.status === 'completed');

  const history = [...state.history].sort((a, b) => b.ts - a.ts);
  const n = history.length;
  const mae = n ? sum(history.map((h) => Math.abs(h.predictedRisk - h.actualSkip))) / n : 0;
  const bias = n ? sum(history.map((h) => h.predictedRisk - h.actualSkip)) / n : 0;
  const within = n ? history.filter((h) => Math.abs(h.predictedRisk - h.actualSkip) <= 0.05).length / n : 0;

  return (
    <>
      <div className={CLOSE_GRID}>
        <section className="card" aria-labelledby="ledger-title">
          <div className="card-head">
            <div>
              <p className="overline">Exceptions &amp; reconciliation</p>
              <h2 id="ledger-title">Today&apos;s live demo ledger</h2>
            </div>
            <span className="soft-chip">UPI simulated</span>
          </div>

          <div className={LEDGER_STATS}>
            <div className={STAT}><dt className={STAT_DT}>Gross value placed</dt><dd className={STAT_DD}>{inr(gross)}</dd></div>
            <div className={STAT}><dt className={STAT_DT}>Refunds · {cancelled.length} cancelled</dt><dd className={STAT_DD}>{inr(refunds)}</dd></div>
            <div className={STAT}><dt className={STAT_DT}>Net collected</dt><dd className={STAT_DD}>{inr(net)}</dd></div>
            <div className={STAT}><dt className={STAT_DT}>Handed-off value · {handed.length}</dt><dd className={STAT_DD}>{inr(sum(handed.map((o) => o.total)))}</dd></div>
          </div>
          <p className="mb-[10px] rounded-[9px] bg-paper px-[10px] py-2 text-[12px] leading-[1.5] text-ink-soft">
            Gross {inr(gross)} − refunds {inr(refunds)} = <b className="text-ink">{inr(net)}</b> net collected. Every figure is computed from today&apos;s orders in this browser.
          </p>

          {todayAll.length === 0 ? (
            <>
              <EmptyState title="No live orders today yet">
                Once a student pays inside a Smart Meal Window, the order, its status and any cancellation show up here.
              </EmptyState>
              <div className="flex flex-wrap gap-2">
                <a className="btn btn-primary btn-sm" href="#/student">Open student view</a>
              </div>
            </>
          ) : (
            <div className="overflow-x-auto">
              <table className={DATA_TABLE}>
                <caption className="sr-only">Today&apos;s orders with status, payment state and amount</caption>
                <thead>
                  <tr>
                    <th scope="col" className={DATA_TH_LEFT}>Order</th>
                    <th scope="col" className={DATA_TH_LEFT}>Status</th>
                    <th scope="col" className={DATA_TH_LEFT}>Payment</th>
                    <th scope="col" className={DATA_TH_NUM}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {todayAll.map((o) => {
                    const rest = state.restaurants.find((r) => r.id === o.restaurantId);
                    const meta = orderStatusMeta[o.status];
                    return (
                      <tr key={o.id} className="last:*:border-b-0">
                        <td className={DATA_TD}>
                          <b className="font-semibold text-ink">{o.id}</b>
                          <span className={CELL_SUB}>{rest?.name ?? 'Kitchen'} · {o.windowLabel} · {fmtTime(o.placedAt)}</span>
                        </td>
                        <td className={DATA_TD}><Pill tone={meta.tone}>{meta.label}</Pill></td>
                        <td className={DATA_TD}>{o.status === 'cancelled' ? 'UPI refund (demo)' : 'UPI paid (demo)'}</td>
                        <td className={DATA_TD_NUM}>{inr(o.total)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="fine" style={{ marginTop: 10 }}>
            Seeded past orders MM-1001–1003 belong to earlier demo days and stay in the student&apos;s order history, outside today&apos;s ledger.
          </p>
        </section>

        <section className="card" aria-labelledby="calib-title">
          <div className="card-head">
            <div>
              <p className="overline">Backtest · seeded history</p>
              <h2 id="calib-title">How close were the forecasts?</h2>
            </div>
            <span className="soft-chip">{n} meal services</span>
          </div>

          <div className={CALIB_STATS}>
            <div className={STAT}><dt className={STAT_DT}>Mean abs error</dt><dd className={STAT_DD}>{pts1(mae).toFixed(1)} pts</dd></div>
            <div className={STAT}><dt className={STAT_DT}>Bias · predicted − actual</dt><dd className={STAT_DD}>{bias >= 0 ? '+' : '−'}{pts1(Math.abs(bias)).toFixed(1)} pts</dd></div>
            <div className={STAT}><dt className={STAT_DT}>Within ±5 pts</dt><dd className={STAT_DD}>{pct(within)}</dd></div>
          </div>
          <p className="fine" style={{ marginBottom: 8 }}>
            Illustrative seeded history, not measured production accuracy. Bias is {bias >= 0 ? 'above' : 'below'} actual skip on average by {pts1(Math.abs(bias)).toFixed(1)} pts.
          </p>

          <div className="overflow-x-auto">
            <table className={DATA_TABLE}>
              <caption className="sr-only">Backtest of predicted skip risk against actual skip rate for twelve seeded meal services</caption>
              <thead>
                <tr>
                  <th scope="col" className={DATA_TH_LEFT}>Service</th>
                  <th scope="col" className={DATA_TH_LEFT}>Predicted vs actual</th>
                  <th scope="col" className={DATA_TH_NUM}>Error</th>
                  <th scope="col" className={DATA_TH_NUM}>Orders</th>
                  <th scope="col" className={DATA_TH_NUM}>On-time</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => {
                  const rest = state.restaurants.find((r) => r.id === h.restaurantId);
                  const err = h.predictedRisk - h.actualSkip;
                  const errPts = pts1(err);
                  return (
                    <tr key={h.id} className="last:*:border-b-0">
                      <td className={DATA_TD_CALIB}>
                        <b className="font-semibold text-ink">{MEAL_LABEL[h.meal]} · {fmtDay(h.ts)}</b>
                        <span className={CELL_SUB}>{rest?.name ?? 'Kitchen'}</span>
                      </td>
                      <td className={DATA_TD_CALIB}>
                        <div className="flex min-w-[116px] flex-col gap-[3px]" role="img" aria-label={`Predicted ${pct(h.predictedRisk)}, actual ${pct(h.actualSkip)}`}>
                          <div className={CMP_ROW}>
                            <span className="w-[10px] font-bold text-ink-faint">P</span>
                            <span className={CMP_TRACK}><i className={`${CMP_BAR} bg-ink-soft`} style={{ width: `${Math.min(100, (h.predictedRisk / 0.7) * 100)}%` }} /></span>
                            <b className="w-[30px] text-right font-semibold text-ink">{pct(h.predictedRisk)}</b>
                          </div>
                          <div className={CMP_ROW}>
                            <span className="w-[10px] font-bold text-ink-faint">A</span>
                            <span className={CMP_TRACK}><i className={`${CMP_BAR} bg-accent`} style={{ width: `${Math.min(100, (h.actualSkip / 0.7) * 100)}%` }} /></span>
                            <b className="w-[30px] text-right font-semibold text-ink">{pct(h.actualSkip)}</b>
                          </div>
                        </div>
                      </td>
                      <td className={`${DATA_TD_CALIB_NUM}${errPts > 0 ? ' font-bold text-accent-ink' : errPts < 0 ? ' font-bold text-ok' : ''}`}>
                        {errPts > 0 ? '+' : errPts < 0 ? '−' : ''}{Math.abs(errPts).toFixed(1)}
                      </td>
                      <td className={DATA_TD_CALIB_NUM}>{h.orders}</td>
                      <td className={DATA_TD_CALIB_NUM}>{h.onTimePct}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <MenuLab />

      <p className="fine" style={{ marginTop: 14 }}>
        Need a clean slate? Use <b>Reset demo data</b> in the footer to restore the seeded campus, clock and orders.
      </p>
    </>
  );
}

const DISH_LIBRARY = [
  'Chole Bhature', 'Veg Biryani', 'Paneer Tikka', 'Aloo Paratha', 'Sambar Rice', 'Kadhi Pakora', 'Rajma',
  'Paneer Butter Masala', 'Veg Pulao', 'Mix Veg', 'Chana Masala', 'Dal Tadka', 'Aloo Gobi', 'Idli', 'Poha',
  'Samosa', 'Vada Pav', 'Masala Dosa', 'Grilled Sandwich', 'Fruit Bowl', 'Boiled Egg', 'Tea', 'Filter Coffee',
];

function MenuLab() {
  const { state, dispatch, toast } = useStore();
  const [meal, setMeal] = useState<MealId>('lunch');
  const menuFor = (m: MealId) => state.messMenus.find((x) => x.dateKey === DEMO_DATE_KEY && x.meal === m)?.dishes ?? [];
  const [draft, setDraft] = useState<string[]>(() => menuFor('lunch'));
  const [toAdd, setToAdd] = useState('');

  const current = menuFor(meal);
  const dirty = current.join('|') !== draft.join('|');

  const hasMenu = state.messMenus.some((m) => m.dateKey === DEMO_DATE_KEY && m.meal === meal);
  const draftMenus = hasMenu
    ? state.messMenus.map((m) => (m.dateKey === DEMO_DATE_KEY && m.meal === meal ? { ...m, dishes: draft } : m))
    : [...state.messMenus, { dateKey: DEMO_DATE_KEY, meal, dishes: draft }];
  const before = campusForecast(state, DEMO_DATE_KEY, meal);
  const after = campusForecast({ ...state, messMenus: draftMenus }, DEMO_DATE_KEY, meal);
  const deltaPts = pts1(after.risk - before.risk);
  const draftStreaks = dishStreaks(draftMenus, DEMO_DATE_KEY, meal).filter((s) => s.streak >= 1 && !isStaple(s.dish));

  const candidates = DISH_LIBRARY.filter((d) => !draft.some((x) => x.toLowerCase() === d.toLowerCase()));
  const addValue = candidates.includes(toAdd) ? toAdd : (candidates[0] ?? '');

  function pickMeal(m: MealId) {
    setMeal(m);
    setDraft(menuFor(m));
    setToAdd('');
  }

  function addDish() {
    if (!addValue || draft.some((x) => x.toLowerCase() === addValue.toLowerCase())) return;
    setDraft((d) => [...d, addValue]);
    setToAdd('');
  }

  function apply() {
    if (!dirty) return;
    dispatch({ type: 'set_menu', dateKey: DEMO_DATE_KEY, meal, dishes: draft });
    toast(`Today's ${MEAL_LABEL[meal].toLowerCase()} mess menu updated. Forecasts recalculated across every surface.`);
  }

  return (
    <section className="card" aria-labelledby="lab-title">
      <div className="card-head">
        <div>
          <p className="overline">Menu Lab · what-if</p>
          <h2 id="lab-title">Change the mess board, watch the forecast move</h2>
        </div>
        <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-full border border-line bg-surface-2 p-[3px]" role="group" aria-label="Meal to edit">
          {MEALS.map((m) => (
            <button key={m} type="button" className={SEG_BTN} aria-pressed={meal === m} onClick={() => pickMeal(m)}>
              {MEAL_LABEL[m]}
            </button>
          ))}
        </div>
      </div>
      <p className={LAB_LEDE}>
        The model only reads the menu board, feedback and attendance already in this demo. Preview a swap below, then apply it to push the new menu to the student pulse and ops heatmap. Switching meals discards unsaved edits.
      </p>

      <div className={LAB_GRID}>
        <div>
          <h3 className="mb-2 font-display text-[1.12rem] font-semibold tracking-[-0.015em]">Board for today&apos;s {MEAL_LABEL[meal].toLowerCase()}</h3>
          <div className="mb-[10px] flex min-h-9 flex-wrap gap-[7px]">
            {draft.map((dish) => (
              <span className={MENU_EDIT_CHIP} key={dish}>
                {dish}
                <button type="button" className={MENU_EDIT_X} onClick={() => setDraft((d) => d.filter((x) => x !== dish))} aria-label={`Remove ${dish} from the ${MEAL_LABEL[meal].toLowerCase()} board`}>×</button>
              </span>
            ))}
            {draft.length === 0 ? <span className="fine">The board is empty. Add a dish to see the forecast.</span> : null}
          </div>
          <div className="flex flex-wrap items-center gap-[7px]">
            <label className="sr-only" htmlFor="dish-to-add">Dish to add</label>
            <select id="dish-to-add" className="flex-[1_1_160px]" value={addValue} onChange={(e) => setToAdd(e.target.value)} disabled={candidates.length === 0}>
              {candidates.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <button type="button" className="btn btn-ghost btn-sm" onClick={addDish} disabled={!addValue}>Add dish</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setDraft(current); setToAdd(''); }} disabled={!dirty}>Reset draft</button>
            <button type="button" className="btn btn-primary btn-sm" onClick={apply} disabled={!dirty}>Apply menu</button>
          </div>
          <p className="fine" style={{ marginTop: 10 }}>
            {draftStreaks.length > 0
              ? `Repeat flagged: ${draftStreaks.map((s) => `${s.dish} (${s.streak + 1} days)`).join(', ')}.`
              : 'No non-staple dish in this draft repeats from yesterday.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-[10px] max-[560px]:gap-2" aria-live="polite">
          <div className={LAB_CARD}>
            <p className="overline">Current board</p>
            <div className={LAB_BIG}>{pct(before.risk)}</div>
            <p className="fine">campus {MEAL_LABEL[meal].toLowerCase()} skip risk · about {before.expectedSkips} of {before.residents} residents</p>
            <ul className={LAB_DRIVERS}>
              {before.drivers.map((d) => <li key={d.label} className={LAB_DRIVER_LI}><b className={LAB_DRIVER_PTS}>+{d.pts} pts</b> {d.label}</li>)}
            </ul>
          </div>
          <div className={dirty ? LAB_CARD_DRAFT : LAB_CARD}>
            <p className="overline">Proposed board {dirty ? '· preview' : '· same as current'}</p>
            <div className={LAB_BIG}>
              {pct(after.risk)}
              <span className={LAB_DELTA[deltaPts < 0 ? 'good' : deltaPts > 0 ? 'bad' : 'neutral']}>
                {deltaPts === 0 ? 'no change' : `${deltaPts > 0 ? '+' : '−'}${Math.abs(deltaPts)} pts`}
              </span>
            </div>
            <p className="fine">campus {MEAL_LABEL[meal].toLowerCase()} skip risk · about {after.expectedSkips} of {after.residents} residents</p>
            <ul className={LAB_DRIVERS}>
              {after.drivers.length > 0
                ? after.drivers.map((d) => <li key={d.label} className={LAB_DRIVER_LI}><b className={LAB_DRIVER_PTS}>+{d.pts} pts</b> {d.label}</li>)
                : <li className={LAB_DRIVER_LI}>No upward drivers left on this board.</li>}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
