/** The demo runs on a fixed scenario day so every surface sees the same "today": Tuesday, 15 December 2026. */
export const DEMO_START = new Date(2026, 11, 15, 11, 36, 0, 0).getTime();
export const DEMO_DATE_KEY = '2026-12-15';

export function demoAt(dayOffset: number, hours: number, minutes = 0): number {
  return new Date(2026, 11, 15 + dayOffset, hours, minutes, 0, 0).getTime();
}

export function dateKeyOf(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDaysKey(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dateKeyOf(new Date(y, m - 1, d + delta).getTime());
}

export function fmtTime(ts: number): string {
  return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
    .format(ts)
    .replace(/\u202f/g, ' ')
    .toLowerCase();
}

export function fmtDay(ts: number): string {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
    .format(ts)
    .replace(/,/g, '');
}

export function fmtLongDay(ts: number): string {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(ts);
}

export function inr(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function minutesLeft(closesAt: number, now: number): number {
  return Math.max(0, Math.ceil((closesAt - now) / 60000));
}

export function countdownText(closesAt: number, now: number): string {
  const ms = closesAt - now;
  if (ms <= 0) return 'Closed';
  const mins = Math.ceil(ms / 60000);
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m ? `${h} h ${m} min left` : `${h} h left`;
  }
  return `${mins} min left`;
}

export function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function clockTime(ts: number): string {
  return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
    .format(ts)
    .replace(/\u202f/g, ' ')
    .toLowerCase();
}
