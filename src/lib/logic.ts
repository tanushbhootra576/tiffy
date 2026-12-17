import type {
  AppState, MealId, MealWindow, Order, OrderChannel, OrderItem, PaymentRecord, ResolvedWindowStatus,
  VoteChoice, Wave,
} from './types';
import { fmtDay } from './time';
import { MEAL_LABEL } from './seed';

export function ordersInWindow(state: AppState, windowId: string): Order[] {
  return state.orders.filter((o) => o.windowId === windowId && o.status !== 'cancelled');
}

export function windowById(state: AppState, id: string): MealWindow | undefined {
  return state.windows.find((w) => w.id === id);
}

/** Orders placed in today's live windows (excludes the seeded past-order history). */
export function ordersForToday(state: AppState): Order[] {
  const ids = new Set(state.windows.map((w) => w.id));
  return state.orders.filter((o) => ids.has(o.windowId));
}

/** Windows open and close on the campus clock; ops can force them earlier but never past closing time. */
export function resolveWindowStatus(state: AppState, w: MealWindow): ResolvedWindowStatus {
  const now = state.simNow;
  let base: ResolvedWindowStatus;
  if (w.manual === 'cancelled') return 'cancelled';
  if (w.manual === 'closed') base = 'closed';
  else if (w.manual === 'open') base = now >= w.closesAt ? 'closed' : 'open';
  else if (now < w.opensAt) base = 'scheduled';
  else if (now < w.closesAt) base = 'open';
  else base = 'closed';

  if (base === 'closed') {
    const waves = state.waves.filter((wv) => wv.windowId === w.id);
    const orders = ordersInWindow(state, w.id);
    if (waves.length > 0 && waves.every((wv) => wv.status === 'complete') && orders.length > 0 && orders.every((o) => o.status === 'completed')) {
      return 'fulfilled';
    }
  }
  return base;
}

export function remainingSlots(state: AppState, w: MealWindow): number {
  return Math.max(0, w.capacity - ordersInWindow(state, w.id).length);
}

/** The window a new order should attach to: the open one, else the next scheduled one. */
export function orderWindow(state: AppState): MealWindow {
  const open = state.windows.find((w) => resolveWindowStatus(state, w) === 'open');
  if (open) return open;
  const scheduled = state.windows
    .filter((w) => resolveWindowStatus(state, w) === 'scheduled')
    .sort((a, b) => a.opensAt - b.opensAt)[0];
  return scheduled ?? state.windows[0];
}

export interface VoteTally {
  eat: number;
  skip: number;
  unsure: number;
  total: number;
  skipShare: number;
  eatShare: number;
  myVote: VoteChoice | null;
}

export function voteTally(state: AppState, dateKey: string, meal: MealId, hostelId?: string): VoteTally {
  const relevant = state.votes.filter(
    (v) => v.dateKey === dateKey && v.meal === meal && (!hostelId || v.hostelId === hostelId),
  );
  const count = (choice: VoteChoice) => relevant.filter((v) => v.choice === choice).length;
  const eat = count('eat');
  const skip = count('skip');
  const unsure = count('unsure');
  const total = eat + skip + unsure;
  return {
    eat,
    skip,
    unsure,
    total,
    skipShare: total ? skip / total : 0,
    eatShare: total ? eat / total : 0,
    myVote: relevant.find((v) => v.studentName === state.profile.name)?.choice ?? null,
  };
}

export function wavesFor(state: AppState, windowId: string, gateId: string): Wave[] {
  return state.waves
    .filter((wv) => wv.windowId === windowId && wv.gateId === gateId)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export function waveOrders(state: AppState, wave: Wave): Order[] {
  return wave.orderIds
    .map((id) => state.orders.find((o) => o.id === id))
    .filter((o): o is Order => Boolean(o));
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function nextOrderId(state: AppState): string {
  const nums = state.orders
    .map((o) => Number(o.id.replace('MM-', '')))
    .filter((n) => Number.isFinite(n));
  return `MM-${Math.max(1000, ...nums) + 1}`;
}

export function nextWaveId(state: AppState): string {
  const nums = state.waves
    .map((wv) => Number(wv.id.replace('W-', '')))
    .filter((n) => Number.isFinite(n));
  return `W-${Math.max(0, ...nums) + 1}`;
}

export function buildOrder(
  state: AppState,
  input: {
    window: MealWindow;
    restaurantId: string;
    gateId: string;
    hostelId: string;
    items: Array<{ dishId: string; qty: number; name?: string; price?: number }>;
    channel?: OrderChannel;
    pickupPointId?: string;
    payment?: PaymentRecord;
    windowLabel?: string;
    clientKey?: string;
  },
): Order {
  const restaurant = state.restaurants.find((r) => r.id === input.restaurantId);
  if (!restaurant) throw new Error('Unknown restaurant');
  const items: OrderItem[] = [];
  for (const { dishId, qty, name, price } of input.items) {
    const d = restaurant.dishes.find((x) => x.id === dishId);
    if (d && qty > 0 && d.available) {
      items.push({ dishId: d.id, name: d.name, price: d.price, qty });
    } else if (name && typeof price === 'number' && qty > 0) {
      items.push({ dishId, name, price, qty });
    }
  }
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const channel = input.channel ?? 'window';
  // Swiggy Food / Instamart orders add the same simulated fees the cart shows (₹9 + ₹5 + 5% GST).
  const paidTotal = channel === 'window' || !items.length ? total : total + 9 + 5 + Math.round(total * 0.05);
  const id = nextOrderId(state);
  return {
    id,
    code: String(100000 + (hashString(id) % 900000)),
    windowId: input.window.id,
    windowLabel: input.windowLabel ?? `${MEAL_LABEL[input.window.meal]} · ${fmtDay(input.window.opensAt)}`,
    restaurantId: input.restaurantId,
    studentName: state.profile.name,
    hostelId: input.hostelId,
    gateId: input.gateId,
    items,
    total,
    paidTotal,
    status: 'confirmed',
    placedAt: state.simNow,
    channel,
    pickupPointId: input.pickupPointId,
    payment: input.payment,
    clientKey: input.clientKey,
  };
}

export function newClientKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `ck-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function newTxnId(): string {
  return `TXN-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}
