import type { ReactNode } from 'react';
import type { OrderStatus, ResolvedWindowStatus, WaveStatus } from '../lib/types';

export type Tone = 'neutral' | 'accent' | 'ok' | 'risk' | 'dark';

export function Pill({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}

export const orderStatusMeta: Record<OrderStatus, { label: string; tone: Tone }> = {
  confirmed: { label: 'Kitchen preparing', tone: 'neutral' },
  ready: { label: 'Ready for pickup', tone: 'ok' },
  in_wave: { label: 'In wave', tone: 'accent' },
  completed: { label: 'Handed off', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'risk' },
};

export const windowStatusMeta: Record<ResolvedWindowStatus, { label: string; tone: Tone }> = {
  scheduled: { label: 'Scheduled', tone: 'neutral' },
  open: { label: 'Open', tone: 'accent' },
  closed: { label: 'Closed', tone: 'neutral' },
  fulfilled: { label: 'Fulfilled', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'risk' },
};

export const waveStatusMeta: Record<WaveStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  dispatched: { label: 'Dispatched', tone: 'accent' },
  complete: { label: 'Complete', tone: 'ok' },
};

/** Horizontal risk strip: the band is the confidence range, the marker is the point estimate. */
export function RiskRange({ risk, low, high, tone = 'light' }: { risk: number; low: number; high: number; tone?: 'light' | 'dark' }) {
  const p = (n: number) => `${Math.max(0, Math.min(100, n * 100))}%`;
  const dark = tone === 'dark';
  return (
    <div
      className={`risk-range${dark ? ' bg-white/15' : ''}`}
      role="img"
      aria-label={`${Math.round(risk * 100)} percent risk, likely range ${Math.round(low * 100)} to ${Math.round(high * 100)} percent`}
    >
      <span className={`risk-band${dark ? ' bg-accent/50' : ''}`} style={{ left: p(low), width: `${Math.max(2, (high - low) * 100)}%` }} />
      <span className={`risk-marker${dark ? ' bg-accent shadow-[0_0_0_2px_var(--color-rail)]' : ''}`} style={{ left: p(risk) }} />
    </div>
  );
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Decorative pass glyph generated from the pickup code; the 6-digit code is the verification path. */
export function QrGlyph({ token }: { token: string }) {
  const size = 21;
  let seed = hashStr(token) || 1;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const inFinder = (x: number, y: number) => (x < 7 && y < 7) || (x >= 14 && y < 7) || (x < 7 && y >= 14);
  const cells: Array<[number, number]> = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (inFinder(x, y)) continue;
      if (rnd() > 0.5) cells.push([x + 2, y + 2]);
    }
  }
  const finders: Array<[number, number]> = [[2, 2], [16, 2], [2, 16]];
  return (
    <svg
      className="mx-auto mt-1 mb-3 block aspect-square h-auto w-[min(186px,58vw)] rounded-xl bg-white p-[9px] text-ink shadow-[0_12px_26px_-14px_rgba(0,0,0,0.6)]"
      viewBox="0 0 25 25"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="25" height="25" fill="#fff" />
      <g fill="currentColor">
        {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />)}
        {finders.map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <rect x={x} y={y} width="7" height="7" />
            <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
            <rect x={x + 2} y={y + 2} width="3" height="3" fill="currentColor" />
          </g>
        ))}
      </g>
    </svg>
  );
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="max-w-[62ch] px-0.5 pt-2.5 pb-1.5">
      <p className="mb-1.5 font-display text-[1.35rem] leading-[1.15] font-semibold tracking-[-0.02em]">{title}</p>
      <p className="text-[13.5px] leading-[1.55] text-ink-soft">{children}</p>
    </div>
  );
}

export function PageHead({ eyebrow, title, sub, children }: { eyebrow: string; title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-5 gap-y-4 max-sm:mb-4">
      <div className="min-w-0">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="max-w-[24ch] font-display text-[clamp(1.95rem,4vw,2.9rem)] leading-none font-semibold tracking-[-0.032em] text-ink">{title}</h1>
        {sub ? <p className="page-sub">{sub}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}
