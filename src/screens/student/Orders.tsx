import { useStore } from '../../lib/store';
import { fmtDay, fmtTime, inr } from '../../lib/time';
import { orderStatusMeta, Pill } from '../../components/ui';

const CHANNEL_LABEL = { window: 'Meal window', swiggy_food: 'Swiggy Food (simulated)', instamart: 'Instamart (simulated)' } as const;

export function Orders() {
  const { state } = useStore();
  const orders = state.orders
    .filter((o) => o.studentName === state.profile.name)
    .sort((a, b) => b.placedAt - a.placedAt);

  return (
    <div className="page mx-auto max-w-[900px]">
      <a className="back-link" href="#/student">Back to today</a>
      <div className="page-head">
        <div>
          <p className="eyebrow">Your orders</p>
          <h1>Every window, receipt and pass</h1>
          <p className="page-sub">Open any order to see its pass, status and rating.</p>
        </div>
      </div>

      <ul className="mt-[18px] flex flex-col gap-2.5">
        {orders.map((o) => {
          const r = state.restaurants.find((x) => x.id === o.restaurantId);
          const meta = orderStatusMeta[o.status];
          return (
            <li key={o.id}>
              <a
                href={`#/student/pass/${o.id}`}
                className="flex items-center justify-between gap-3.5 rounded-[14px] border border-line bg-surface px-4 py-3.5 no-underline transition duration-150 hover:-translate-y-px hover:border-ink hover:shadow-[0_14px_28px_-22px_rgba(18,33,31,0.55)] max-sm:items-start max-sm:px-[13px]"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <b className="font-display text-[1.1rem] leading-[1.15] font-semibold tracking-[-0.015em]">{r?.name ?? 'Kitchen'}</b>
                  <span className="text-[12.5px] leading-[1.45] text-ink-soft">{o.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}</span>
                  <span className="text-[11.5px] text-ink-faint">{o.windowLabel} · {CHANNEL_LABEL[o.channel ?? 'window']}, placed {fmtDay(o.placedAt)} at {fmtTime(o.placedAt)}</span>
                </span>
                <span className="flex flex-none flex-col items-end gap-[5px]">
                  <b className="text-sm font-bold tabular-nums">{inr(o.paidTotal ?? o.total)}</b>
                  <Pill tone={meta.tone}>{meta.label}</Pill>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      {orders.length === 0 ? (
        <p className="card mt-[18px] text-[13.5px] text-ink-soft">
          No orders yet. Place one from an open Smart Meal Window, Discover, or Instamart and its pass will appear here.
        </p>
      ) : null}
    </div>
  );
}
