import { useState } from 'react';
import { useStore } from '../../lib/store';
import { getGate, MEAL_LABEL } from '../../lib/seed';
import type { FeedbackEntry, OrderStatus } from '../../lib/types';
import { windowById } from '../../lib/logic';
import { fmtDay, fmtTime, inr } from '../../lib/time';
import { Pill, QrGlyph, orderStatusMeta } from '../../components/ui';

const STEPS: Array<{ key: 'confirmed' | 'ready' | 'in_wave' | 'completed'; title: string; body: string }> = [
  { key: 'confirmed', title: 'Order confirmed', body: 'Paid inside the window. The kitchen has your count.' },
  { key: 'ready', title: 'Kitchen marks it ready', body: 'Packed and staged for the CampusDrop wave.' },
  { key: 'in_wave', title: 'Out in the wave', body: 'Batched with every other order for your gate.' },
  { key: 'completed', title: 'Handed off at the gate', body: 'Verified with your pickup code.' },
];

const STEP_INDEX: Record<OrderStatus, number> = { confirmed: 0, ready: 1, in_wave: 2, completed: 3, cancelled: -1 };

type RateKey = 'taste' | 'portion' | 'variety' | 'temperature';

const RATE_FIELDS: Array<{ key: RateKey; label: string; good: string; bad: string }> = [
  { key: 'taste', label: 'Taste', good: 'Good', bad: 'Bland or bad' },
  { key: 'portion', label: 'Portion', good: 'Enough', bad: 'Too small' },
  { key: 'variety', label: 'Variety', good: 'Good spread', bad: 'Repetitive' },
  { key: 'temperature', label: 'Served', good: 'Hot', bad: 'Cold' },
];

const META_DT = 'flex-none text-ink-soft';
const META_DD = 'm-0 text-right font-semibold';
const META_ROW = 'flex items-baseline justify-between gap-3.5 border-t border-line py-2 text-[13px]';

export function Pass({ orderId }: { orderId: string }) {
  const { state, dispatch, toast } = useStore();
  const order = state.orders.find((o) => o.id === orderId);
  const [scores, setScores] = useState<Record<RateKey, number | null>>({ taste: null, portion: null, variety: null, temperature: null });
  const [note, setNote] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (!order) {
    return (
      <div className="page">
        <div className="card">
          <h1>Order not found</h1>
          <p className="muted mt-2 mb-3">We could not find {orderId} in this demo&apos;s orders.</p>
          <a className="btn btn-primary" href="#/student/orders">See your orders</a>
        </div>
      </div>
    );
  }

  const restaurant = state.restaurants.find((r) => r.id === order.restaurantId);
  const win = windowById(state, order.windowId);
  const gate = getGate(order.gateId);
  const pickupPoint = state.pickupPoints.find((p) => p.id === order.pickupPointId);
  const gateLabel = pickupPoint ? pickupPoint.name : gate.name;
  const gateHint = pickupPoint ? pickupPoint.instructions : gate.landmark;
  const channelLabel = order.channel === 'swiggy_food' ? 'Swiggy Food (simulated)' : order.channel === 'instamart' ? 'Instamart (simulated)' : 'Smart Meal Window';
  const paidTotal = order.paidTotal ?? order.total;
  const meta = orderStatusMeta[order.status];
  const live = order.status === 'confirmed' || order.status === 'ready' || order.status === 'in_wave';
  const serviceAt = win?.serviceAt ?? order.placedAt;
  const wave = order.waveId ? state.waves.find((w) => w.id === order.waveId) : undefined;
  const stepIndex = STEP_INDEX[order.status];
  const meal = win?.meal ?? 'lunch';
  const allRated = RATE_FIELDS.every((f) => scores[f.key] !== null);

  function cancel() {
    dispatch({ type: 'cancel_order', orderId: order!.id });
    toast(`${order!.id} cancelled. ${inr(paidTotal)} refunded in the simulation.`);
  }

  function submitRating() {
    if (!allRated || !order) return;
    const entry: FeedbackEntry = {
      id: `fb-live-${order.id}-${state.orders.length}`,
      ts: state.simNow + 60000,
      meal,
      hostelId: order.hostelId,
      aspects: {
        taste: scores.taste ?? 0,
        portion: scores.portion ?? 0,
        variety: scores.variety ?? 0,
        temperature: scores.temperature ?? 0,
        hygiene: 0.3,
        wait: 0.2,
      },
      text: note.trim() || `Tiffy order: ${meal} was ${scores.taste && scores.taste > 0 ? 'good' : 'disappointing'} today.`,
      dish: order.items[0]?.name,
    };
    dispatch({ type: 'rate_order', orderId: order.id, entry });
    toast('Feedback recorded. It feeds the next forecast for your meal.');
  }

  return (
    <div className="page">
      <a className="back-link" href="#/student">Back to today</a>

      <div className="grid grid-cols-[minmax(0,430px)_minmax(0,1fr)] items-start gap-5 max-[900px]:grid-cols-1">
        <article
          className={`relative overflow-hidden rounded-[20px] text-rail-ink ${
            live
              ? 'bg-[radial-gradient(120%_100%_at_100%_0%,#3a3a3a_0%,#262626_48%,#1a1a1a_100%)] shadow-[0_36px_64px_-34px_rgba(0,0,0,0.6)]'
              : 'bg-[#1f1f1f] shadow-[0_36px_64px_-34px_rgba(0,0,0,0.6)]'
          }`}
          aria-label={`CampusDrop pass for ${order.id}`}
        >
          <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-6 pt-[22px] pb-3.5 max-sm:px-[18px]">
            <div className="min-w-0">
              <p className="overline overline-light">CampusDrop pass</p>
              <h1 className="text-[2rem] tracking-[-0.02em] whitespace-nowrap text-white">{order.id}</h1>
            </div>
            <span className="flex-none rounded-full border border-white/22 px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap text-white">{restaurant?.name ?? 'Kitchen'}</span>
          </header>

          <div className="px-6 pb-[22px] max-sm:px-[18px]">
            {live ? (
              <>
                <QrGlyph token={`${order.id}:${order.code}`} />
                <div className="text-center">
                  <span className="mb-1 block text-[10.5px] font-bold tracking-[0.16em] text-rail-soft uppercase">Pickup code</span>
                  <strong className="font-mono text-[1.55rem] font-semibold tracking-[0.14em] whitespace-nowrap text-white">{order.code.replace(/(\d{3})(\d{3})/, '$1 $2')}</strong>
                </div>
                <p className="mt-2.5 text-center text-[12.5px] leading-[1.5] text-[#cfcfcf]">
                  Show this at <b className="text-white">{gateLabel}</b> from {fmtTime(serviceAt)}. {gateHint}.
                </p>
                <p className="mt-2 text-center text-[10.5px] leading-[1.4] text-[#8f8f8f]">Single-use pass: the QR and 6-digit code stop working once verified.</p>
              </>
            ) : order.status === 'completed' ? (
              <div className="pt-[34px] pb-[26px] text-center">
                <span className="font-display text-[2rem] font-semibold tracking-[-0.02em] text-white">Handed off</span>
                <p className="mt-1.5 text-[13px] text-rail-soft">{wave?.completedAt ? fmtTime(wave.completedAt) : order.windowLabel}</p>
              </div>
            ) : (
              <div className="pt-[34px] pb-[26px] text-center">
                <span className="font-display text-[2rem] font-semibold tracking-[-0.02em] text-[#f4b5c5]">Cancelled</span>
                <p className="mt-1.5 text-[13px] text-rail-soft">{inr(paidTotal)} refunded to UPI (demo).</p>
              </div>
            )}

            <ul className="mt-[18px] border-t border-dashed border-white/24 pt-[13px]">
              {order.items.map((i) => (
                <li key={i.dishId} className="flex justify-between gap-3 py-[3px] text-[13px] text-[#e6e6e6]">
                  <span>{i.qty} × {i.name}</span>
                  <span className="font-semibold whitespace-nowrap text-white tabular-nums">{inr(i.price * i.qty)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3.5 grid grid-cols-2 gap-x-3.5 gap-y-2.5 border-t border-dashed border-white/24 pt-[13px]">
              <div><dt className="text-[10px] font-bold tracking-[0.14em] text-rail-soft uppercase">Pickup point</dt><dd className="mt-0.5 text-[12.5px] leading-[1.35] font-semibold text-white">{gateLabel}</dd></div>
              <div><dt className="text-[10px] font-bold tracking-[0.14em] text-rail-soft uppercase">Pickup from</dt><dd className="mt-0.5 text-[12.5px] leading-[1.35] font-semibold text-white">{fmtTime(serviceAt)}</dd></div>
              <div><dt className="text-[10px] font-bold tracking-[0.14em] text-rail-soft uppercase">Window</dt><dd className="mt-0.5 text-[12.5px] leading-[1.35] font-semibold text-white">{order.windowLabel}</dd></div>
              <div><dt className="text-[10px] font-bold tracking-[0.14em] text-rail-soft uppercase">Total paid</dt><dd className="mt-0.5 text-[12.5px] leading-[1.35] font-semibold text-white">{inr(paidTotal)}</dd></div>
            </dl>
          </div>
        </article>

        <div className="flex min-w-0 flex-col gap-4">
          <section className="card" aria-labelledby="progress-title">
            <div className="card-head">
              <div>
                <p className="overline">Live status</p>
                <h2 id="progress-title">{order.status === 'completed' ? 'Pickup complete' : meta.label}</h2>
              </div>
              <Pill tone={meta.tone}>{meta.label}</Pill>
            </div>
            {order.status === 'cancelled' ? (
              <p className="muted">This order was cancelled before the kitchen started. The slot went back into the window.</p>
            ) : (
              <ol className="flex flex-col">
                {STEPS.map((step, i) => {
                  const done = i < stepIndex;
                  const current = i === stepIndex;
                  return (
                    <li
                      key={step.key}
                      className={`relative grid grid-cols-[16px_minmax(0,1fr)] gap-[11px] pb-[15px] last:pb-0 ${done || current ? 'opacity-100' : 'opacity-[0.62]'}`}
                      aria-current={current ? 'step' : undefined}
                    >
                      {i < STEPS.length - 1 ? (
                        <span aria-hidden="true" className={`absolute top-4 bottom-0 left-[7px] w-px ${done ? 'bg-ok' : 'bg-line-strong'}`} />
                      ) : null}
                      <span
                        aria-hidden="true"
                        className={`relative z-[1] mt-0.5 h-[15px] w-[15px] rounded-full border-2 ${
                          done
                            ? 'border-ok bg-ok'
                            : current
                              ? 'border-accent bg-accent shadow-[0_0_0_4px_var(--color-accent-wash)]'
                              : 'border-line-strong bg-surface'
                        }`}
                      />
                      <div>
                        <b className="block text-[13.5px] leading-[1.3] font-semibold">{step.title}</b>
                        <p className="mt-0.5 text-[12.5px] leading-[1.45] text-ink-soft">{step.body}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
            {wave ? (
              <p className="fine mt-2.5 border-t border-dashed border-line pt-2.5">Wave {wave.id} is assigned to {getGate(wave.gateId).name} and carries {wave.orderIds.length} {wave.orderIds.length === 1 ? 'order' : 'orders'}.</p>
            ) : null}
          </section>

          <section className="card" aria-label="Order details">
            <p className="overline">Order details</p>
            <dl className="mt-2.5 mb-0">
              <div className={`${META_ROW} border-t-0`}><dt className={META_DT}>Placed</dt><dd className={META_DD}>{fmtDay(order.placedAt)}, {fmtTime(order.placedAt)}</dd></div>
              <div className={META_ROW}><dt className={META_DT}>Window</dt><dd className={META_DD}>{order.windowLabel}</dd></div>
              <div className={META_ROW}><dt className={META_DT}>Kitchen</dt><dd className={META_DD}>{restaurant?.name ?? 'Kitchen'}</dd></div>
              <div className={META_ROW}><dt className={META_DT}>Channel</dt><dd className={META_DD}>{channelLabel}</dd></div>
              <div className={META_ROW}><dt className={META_DT}>Payment</dt><dd className={META_DD}>{order.payment ? `${order.payment.method} · ${order.payment.txnId}` : 'UPI (demo)'}</dd></div>
            </dl>
            {order.status === 'confirmed' ? (
              confirmCancel ? (
                <div className="mt-3.5 rounded-xl border border-[#e2c1cb] bg-risk-wash p-3" role="group" aria-label="Confirm cancellation">
                  <p className="text-xs leading-[1.5] font-medium text-risk">Cancel {order.id} and refund {inr(paidTotal)} to UPI (demo)? The slot returns to the window.</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button type="button" className="btn btn-danger-solid btn-sm" onClick={cancel}>Yes, cancel &amp; refund</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmCancel(false)}>Keep order</button>
                  </div>
                </div>
              ) : (
                <button type="button" className="btn btn-ghost btn-block btn-danger mt-3.5" onClick={() => setConfirmCancel(true)}>Cancel order and refund</button>
              )
            ) : null}
          </section>

          {order.status === 'completed' && !order.rated && order.channel !== 'instamart' ? (
            <section className="card" aria-labelledby="rate-title">
              <p className="overline">Close the loop</p>
              <h2 id="rate-title">How was {restaurant?.name ?? 'your meal'}?</h2>
              <p className="muted mt-1.5">Your ratings feed the next forecast for this meal. They do not affect your account.</p>
              <div className="mt-3.5 mb-3 flex flex-col gap-2">
                {RATE_FIELDS.map((f) => (
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5" key={f.key}>
                    <span className="text-[13px] font-semibold">{f.label}</span>
                    <div className="inline-flex overflow-hidden rounded-full border border-line-strong bg-white" role="group" aria-label={`${f.label} rating`}>
                      <button
                        type="button"
                        className={`cursor-pointer appearance-none border-0 px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                          scores[f.key] === 0.7 ? 'bg-ink text-white' : 'text-ink-soft hover:bg-surface-2 hover:text-ink'
                        }`}
                        aria-pressed={scores[f.key] === 0.7}
                        onClick={() => setScores((s) => ({ ...s, [f.key]: 0.7 }))}
                      >
                        {f.good}
                      </button>
                      <button
                        type="button"
                        className={`cursor-pointer appearance-none border-0 border-l border-line px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                          scores[f.key] === -0.7 ? 'bg-ink text-white' : 'text-ink-soft hover:bg-surface-2 hover:text-ink'
                        }`}
                        aria-pressed={scores[f.key] === -0.7}
                        onClick={() => setScores((s) => ({ ...s, [f.key]: -0.7 }))}
                      >
                        {f.bad}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <label className="mt-2.5 mb-3 flex flex-col gap-1.5 text-[13px] font-semibold text-ink">
                <span>Add a note (optional)</span>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  placeholder="What should the kitchen know?"
                  className="w-full resize-y rounded-[10px] border border-line-strong bg-white px-[11px] py-[9px] font-ui text-[13.5px] leading-[1.45] font-normal text-ink placeholder:text-ink-faint focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent-ink"
                />
              </label>
              <button type="button" className="btn btn-primary btn-block" onClick={submitRating} disabled={!allRated}>
                {allRated ? 'Submit feedback' : 'Rate all four to submit'}
              </button>
            </section>
          ) : null}

          {order.status === 'completed' && order.rated && order.channel !== 'instamart' ? (
            <section className="card">
              <p className="overline">Feedback received</p>
              <h2>Thanks, this feeds the next forecast.</h2>
              <p className="muted mt-1.5">Ratings on taste, portion, variety and temperature go into the {MEAL_LABEL[meal].toLowerCase()} sentiment score for your hostel.</p>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
