import type { AppState, FeedbackEntry, Hostel, MealId, MealWindow, MessMenu } from './types';
import { addDaysKey, dateKeyOf } from './time';
import { BASE_SKIP, HOSTELS, MEALS, MEAL_LABEL, TOTAL_RESIDENTS } from './seed';
import { voteTally } from './logic';

export { MEALS, MEAL_LABEL };

/**
 * AI Mess Pulse: an explainable log-odds model. Each factor (menu repetition,
 * aspect sentiment, attendance trend, calendar, hostel fixed effect) adds a
 * known delta; the UI turns those deltas into "+N pts" drivers.
 */

const STAPLES = new Set([
  'roti', 'rice', 'steamed rice', 'jeera rice', 'curd', 'salad', 'onion salad', 'papad',
  'tea', 'coffee', 'milk', 'banana', 'pickle', 'raita', 'coconut chutney', 'sambar',
]);

export const isStaple = (dishName: string) => STAPLES.has(dishName.toLowerCase());

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
const logit = (p: number) => Math.log(p / (1 - p));

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}

export interface Driver {
  label: string;
  pts: number;
  kind: 'menu' | 'sentiment' | 'attendance' | 'calendar' | 'weekday' | 'votes';
}

export interface Forecast {
  dateKey: string;
  meal: MealId;
  hostelId: string | null;
  risk: number;
  low: number;
  high: number;
  marginPts: number;
  expectedSkips: number;
  residents: number;
  drivers: Driver[];
  dataPoints: number;
  confidence: number;
  streak: number;
  repeatDish: string | null;
  menu: string[];
  attendanceDelta: number;
  baseRate: number;
  tasteComplaints: number;
  calendarLabels: string[];
  recommendedCapacity: number;
  voteCount: number;
  voteSkipShare: number;
}

export interface DishStreak {
  dish: string;
  streak: number;
}

export function dishStreaks(menus: MessMenu[], dateKey: string, meal: MealId): DishStreak[] {
  const today = menus.find((m) => m.dateKey === dateKey && m.meal === meal)?.dishes ?? [];
  return today.map((dishName) => {
    let streak = 0;
    for (let back = 1; back <= 5; back++) {
      const prev = menus.find((m) => m.dateKey === addDaysKey(dateKey, -back) && m.meal === meal);
      if (prev?.dishes.some((d) => d.toLowerCase() === dishName.toLowerCase())) streak++;
      else break;
    }
    return { dish: dishName, streak };
  });
}

function windowKeys(dateKey: string, days: number): Set<string> {
  const keys = new Set<string>();
  for (let i = 1; i <= days; i++) keys.add(addDaysKey(dateKey, -i));
  return keys;
}

export interface FeedbackSummary {
  count: number;
  avgTaste: number;
  avgVariety: number;
  avgTemp: number;
  tasteComplaints: number;
}

export function feedbackSummary(state: AppState, dateKey: string, meal: MealId, hostelId?: string): FeedbackSummary {
  const last3 = windowKeys(dateKey, 3);
  const last2 = windowKeys(dateKey, 2);
  const entries = state.feedback.filter(
    (e) => e.meal === meal && last3.has(dateKeyOf(e.ts)) && (!hostelId || e.hostelId === hostelId),
  );
  if (!entries.length) return { count: 0, avgTaste: 0, avgVariety: 0, avgTemp: 0, tasteComplaints: 0 };
  const avg = (sel: (e: FeedbackEntry) => number) => entries.reduce((s, e) => s + sel(e), 0) / entries.length;
  return {
    count: entries.length,
    avgTaste: avg((e) => e.aspects.taste),
    avgVariety: avg((e) => e.aspects.variety),
    avgTemp: avg((e) => e.aspects.temperature),
    tasteComplaints: entries.filter((e) => last2.has(dateKeyOf(e.ts)) && e.aspects.taste <= -0.5).length,
  };
}

export interface AttendanceTrend {
  delta: number;
  last: number;
  prev: number;
}

export function attendanceTrend(state: AppState, dateKey: string, meal: MealId, hostelId?: string): AttendanceTrend {
  const recs = state.attendance.filter(
    (a) => a.meal === meal && a.dateKey < dateKey && (!hostelId || a.hostelId === hostelId),
  );
  const byDate = new Map<string, { served: number; baseline: number }>();
  for (const r of recs) {
    const cur = byDate.get(r.dateKey) ?? { served: 0, baseline: 0 };
    cur.served += r.served;
    cur.baseline += r.baseline;
    byDate.set(r.dateKey, cur);
  }
  const days = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b));
  if (days.length < 4) return { delta: 0, last: 0, prev: 0 };
  const skipOf = (entry: [string, { served: number; baseline: number }]) =>
    entry[1].baseline ? 1 - entry[1].served / entry[1].baseline : 0;
  const last = days.slice(-2).reduce((s, d) => s + skipOf(d), 0) / 2;
  const prevArr = days.slice(-6, -2);
  const prev = prevArr.reduce((s, d) => s + skipOf(d), 0) / prevArr.length;
  return { delta: last - prev, last, prev };
}

function dayOfWeek(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

function forecastCore(state: AppState, dateKey: string, meal: MealId, hostel: Hostel | null): Forecast {
  const residents = hostel ? hostel.residents : TOTAL_RESIDENTS;
  const base = BASE_SKIP[meal];
  let z = logit(base);

  const parts: Array<{ label: string; delta: number; kind: Driver['kind'] }> = [];

  // 1. Menu repetition (staples such as roti and rice are excluded).
  const streaks = dishStreaks(state.messMenus, dateKey, meal)
    .filter((s) => !STAPLES.has(s.dish.toLowerCase()))
    .sort((a, b) => b.streak - a.streak);
  const top = streaks[0];
  const streak = top?.streak ?? 0;
  if (top && streak >= 1) {
    parts.push({
      label: `${ordinal(streak + 1)} ${top.dish.toLowerCase()} ${meal} in a row`,
      delta: Math.min(0.6, streak * 0.24),
      kind: 'menu',
    });
  }

  // 2. Aspect sentiment from the three days before the meal.
  const fs = feedbackSummary(state, dateKey, meal, hostel?.id);
  if (fs.count > 0) {
    const tasteNeg = Math.max(0, -fs.avgTaste);
    const varietyNeg = Math.max(0, -fs.avgVariety);
    const tempNeg = Math.max(0, -fs.avgTemp);
    if (tasteNeg > 0.12) {
      parts.push({
        label: fs.tasteComplaints > 0 ? `${fs.tasteComplaints} taste complaints in 48h` : 'Taste rated poorly this week',
        delta: tasteNeg * 0.72,
        kind: 'sentiment',
      });
    }
    if (varietyNeg > 0.12) {
      parts.push({ label: 'Variety rated poorly this week', delta: varietyNeg * 0.4, kind: 'sentiment' });
    }
    if (tempNeg > 0.25) {
      parts.push({ label: 'Food served cold, repeated mentions', delta: tempNeg * 0.22, kind: 'sentiment' });
    }
  }

  // 3. Attendance drift.
  const at = attendanceTrend(state, dateKey, meal, hostel?.id);
  if (at.delta > 0.015) {
    parts.push({
      label: `Mess attendance down ${Math.max(1, Math.round(at.delta * 100))} pts this week`,
      delta: at.delta * 3.0,
      kind: 'attendance',
    });
  }

  // 4. Today's Mess Pulse votes: the crowd signal is deliberately capped so a
  //    small sample can nudge, never hijack, the historical model.
  const tally = voteTally(state, dateKey, meal, hostel?.id);
  if (tally.total >= 10) {
    const delta = Math.max(-0.22, Math.min(0.38, (tally.skipShare - base) * 0.9));
    if (Math.abs(delta) > 0.015) {
      parts.push({
        label: `${Math.round(tally.skipShare * 100)}% of ${tally.total} ${hostel ? hostel.name.replace(' Hostel', '') : 'campus'} votes say skip`,
        delta,
        kind: 'votes',
      });
    }
  }

  // 5. Campus calendar.
  const flags = state.calendar.filter((c) => c.dateKey === dateKey);
  for (const flag of flags) parts.push({ label: flag.label, delta: flag.weight, kind: 'calendar' });

  // 6. Weekday.
  const dow = dayOfWeek(dateKey);
  if (dow === 1) parts.push({ label: 'Mondays run the highest skip rate', delta: 0.07, kind: 'weekday' });
  if (dow === 5) parts.push({ label: 'Friday plans pull students off campus', delta: 0.06, kind: 'weekday' });
  if (dow === 0 || dow === 6) parts.push({ label: 'Weekend mess turnout is steadier', delta: -0.06, kind: 'weekday' });

  z += parts.reduce((s, p) => s + p.delta, 0) + (hostel?.tilt ?? 0);
  const risk = sigmoid(z);
  const drivers: Driver[] = parts
    .filter((p) => p.delta > 0.02)
    .map((p) => ({
      label: p.label,
      pts: Math.round((risk - sigmoid(z - p.delta)) * 1000) / 10,
      kind: p.kind,
    }))
    .sort((a, b) => b.pts - a.pts)
    .slice(0, 3);

  const confidence = Math.min(1, fs.count / 24);
  const marginPts = Math.round((0.045 + 0.045 * (1 - confidence)) * 100);
  const expectedSkips = Math.round(risk * residents);
  const recommendedCapacity = Math.min(240, Math.max(40, Math.round((expectedSkips * 0.3) / 5) * 5));

  return {
    dateKey, meal, hostelId: hostel?.id ?? null,
    risk,
    low: Math.max(0.02, risk - marginPts / 100),
    high: Math.min(0.98, risk + marginPts / 100),
    marginPts, expectedSkips, residents, drivers,
    dataPoints: fs.count, confidence, streak,
    repeatDish: top?.dish ?? null,
    menu: state.messMenus.find((m) => m.dateKey === dateKey && m.meal === meal)?.dishes ?? [],
    attendanceDelta: at.delta,
    baseRate: base,
    tasteComplaints: fs.tasteComplaints,
    calendarLabels: flags.map((f) => f.label),
    recommendedCapacity,
    voteCount: tally.total,
    voteSkipShare: tally.skipShare,
  };
}

export function forecastFor(state: AppState, dateKey: string, meal: MealId, hostelId: string): Forecast {
  const hostel = HOSTELS.find((h) => h.id === hostelId) ?? HOSTELS[0];
  return forecastCore(state, dateKey, meal, hostel);
}

export function campusForecast(state: AppState, dateKey: string, meal: MealId): Forecast {
  return forecastCore(state, dateKey, meal, null);
}

/** Expected orders for one kitchen: window capacity x fill assumption x its share of the window's kitchen capacity. */
export function kitchenForecast(state: AppState, window: MealWindow, restaurantId: string): { low: number; mid: number; high: number } {
  const kitchens = window.restaurantIds
    .map((id) => state.restaurants.find((r) => r.id === id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));
  const totalCap = kitchens.filter((r) => r.capacityAccepted).reduce((s, r) => s + r.capacity, 0) || 1;
  const restaurant = kitchens.find((r) => r.id === restaurantId);
  const share = restaurant && restaurant.capacityAccepted ? restaurant.capacity / totalCap : 0;
  const mid = Math.round(window.capacity * 0.42 * share);
  return { low: Math.max(0, Math.round(mid * 0.8)), mid, high: Math.round(mid * 1.2) };
}
