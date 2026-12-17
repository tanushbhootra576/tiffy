import type { AppState, MealId, OrderChannel } from './types';
import { DEMO_DATE_KEY, dateKeyOf, fmtTime } from './time';
import {
  CAMPUS_NAME, GATES, HOSTELS, MEAL_LABEL, TOTAL_RESIDENTS, getGate, getHostel,
} from './seed';
import { campusForecast, feedbackSummary, forecastFor } from './forecast';
import { ordersInWindow, orderWindow, resolveWindowStatus, voteTally } from './logic';

/**
 * Browser-side mirror of the custom TIFFY MCP server tools. The same names and
 * payload shapes live in server/src/campusTools.ts so the local agent can run
 * offline while the Node server exposes the real MCP transport.
 */

export const TIFFY_TOOL_NAMES = [
  'get_campus_info',
  'get_hostel_info',
  'get_mess_menu',
  'analyse_mess_feedback',
  'get_meal_votes',
  'predict_food_demand',
  'recommend_meal_window',
  'get_campus_pickup_points',
  'get_restaurant_capacity',
  'get_order_analytics',
] as const;

export type TiffyToolName = (typeof TIFFY_TOOL_NAMES)[number];

export interface ToolTrace {
  tool: TiffyToolName | 'swiggy_food_mcp' | 'instamart_mcp';
  args: Record<string, string | number>;
  summary: string;
}

export function getCampusInfo(state: AppState) {
  return {
    campus: CAMPUS_NAME,
    residents: TOTAL_RESIDENTS,
    hostels: HOSTELS.map((h) => ({ id: h.id, name: h.name, residents: h.residents, gate: getGate(h.gateId).name })),
    gates: GATES,
    pickupPoints: state.pickupPoints.filter((p) => p.open).map((p) => p.name),
    simulated: true,
  };
}

export function getHostelInfo(state: AppState, hostelId = state.profile.hostelId) {
  const hostel = getHostel(hostelId);
  return {
    id: hostel.id,
    name: hostel.name,
    residents: hostel.residents,
    gate: getGate(hostel.gateId).name,
    walkMin: hostel.walkMin,
    openPickupPoints: state.pickupPoints.filter((p) => p.gateId === hostel.gateId && p.open).map((p) => p.name),
  };
}

export function getMessMenu(state: AppState, dateKey = DEMO_DATE_KEY, meal: MealId = 'lunch') {
  const menu = state.messMenus.find((m) => m.dateKey === dateKey && m.meal === meal);
  return { dateKey, meal, label: MEAL_LABEL[meal], dishes: menu?.dishes ?? [], simulated: true };
}

export function analyseMessFeedback(state: AppState, meal: MealId = 'lunch', hostelId = state.profile.hostelId) {
  const summary = feedbackSummary(state, DEMO_DATE_KEY, meal, hostelId);
  const recent = state.feedback
    .filter((f) => f.meal === meal && f.hostelId === hostelId)
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 20);
  const complaints = recent.filter((f) => f.aspects.taste <= -0.35).map((f) => f.text);
  const mentions = new Map<string, number>();
  for (const f of recent) if (f.dish) mentions.set(f.dish, (mentions.get(f.dish) ?? 0) + 1);
  return {
    meal,
    hostel: getHostel(hostelId).name,
    entries: summary.count,
    avgTaste: Math.round(summary.avgTaste * 100) / 100,
    avgVariety: Math.round(summary.avgVariety * 100) / 100,
    avgTemperature: Math.round(summary.avgTemp * 100) / 100,
    complaints: complaints.slice(0, 3),
    topDishMentions: [...mentions.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3),
    simulated: true,
  };
}

export function getMealVotes(state: AppState, dateKey = DEMO_DATE_KEY, meal: MealId = 'lunch', hostelId?: string) {
  const tally = voteTally(state, dateKey, meal, hostelId);
  return {
    dateKey,
    meal,
    scope: hostelId ? getHostel(hostelId).name : 'Campus',
    ...tally,
    simulated: true,
  };
}

export function predictFoodDemand(state: AppState, dateKey = DEMO_DATE_KEY, meal: MealId = 'lunch', hostelId = state.profile.hostelId) {
  const forecast = forecastFor(state, dateKey, meal, hostelId);
  const campus = campusForecast(state, dateKey, meal);
  const alternativeOrders = Math.round(forecast.expectedSkips * 0.34);
  const window = state.windows.find((w) => w.meal === meal);
  return {
    dateKey,
    meal,
    hostel: getHostel(hostelId).name,
    skipRisk: forecast.risk,
    low: forecast.low,
    high: forecast.high,
    expectedSkips: forecast.expectedSkips,
    alternativeOrders,
    campusRisk: campus.risk,
    recommendedWindowCapacity: forecast.recommendedCapacity,
    drivers: forecast.drivers,
    window: window ? { opensAt: fmtTime(window.opensAt), closesAt: fmtTime(window.closesAt), capacity: window.capacity } : null,
    simulated: true,
  };
}

export function recommendMealWindow(state: AppState, meal?: MealId) {
  const target = meal ? state.windows.find((w) => w.meal === meal) : orderWindow(state);
  const win = target ?? orderWindow(state);
  const forecast = campusForecast(state, win.dateKey, win.meal);
  const tally = voteTally(state, win.dateKey, win.meal);
  return {
    windowId: win.id,
    meal: win.meal,
    label: `${MEAL_LABEL[win.meal]} window`,
    status: resolveWindowStatus(state, win),
    opensAt: fmtTime(win.opensAt),
    closesAt: fmtTime(win.closesAt),
    serviceAt: fmtTime(win.serviceAt),
    capacity: win.capacity,
    slotsTaken: ordersInWindow(state, win.id).length,
    recommendedCapacity: forecast.recommendedCapacity,
    risk: forecast.risk,
    voteSkipShare: tally.skipShare,
    kitchens: win.restaurantIds
      .map((id) => state.restaurants.find((r) => r.id === id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .map((r) => r.name),
    simulated: true,
  };
}

export function getCampusPickupPoints(state: AppState, gateId?: string) {
  return {
    points: state.pickupPoints
      .filter((p) => !gateId || p.gateId === gateId)
      .map((p) => ({ ...p, gate: getGate(p.gateId).name })),
    simulated: true,
  };
}

export function getRestaurantCapacity(state: AppState, restaurantId?: string) {
  const kitchens = state.restaurants.filter((r) => (r.kind ?? 'food') === 'food');
  return {
    restaurants: kitchens
      .filter((r) => !restaurantId || r.id === restaurantId)
      .map((r) => ({
        id: r.id,
        name: r.name,
        capacity: r.capacity,
        acceptingOrders: r.capacityAccepted,
        prepMin: r.prepMin,
        rating: r.rating,
        availableItems: r.dishes.filter((d) => d.available).length,
      })),
    simulated: true,
  };
}

export function getOrderAnalytics(state: AppState, channel?: OrderChannel) {
  const liveWindowIds = new Set(state.windows.map((w) => w.id));
  const today = state.orders.filter((o) => liveWindowIds.has(o.windowId));
  const scoped = channel ? today.filter((o) => (o.channel ?? 'window') === channel) : today;
  const active = scoped.filter((o) => o.status !== 'cancelled');
  const byChannel = new Map<string, number>();
  for (const o of active) byChannel.set(o.channel ?? 'window', (byChannel.get(o.channel ?? 'window') ?? 0) + 1);
  const mine = state.orders
    .filter((o) => o.studentName === state.profile.name)
    .sort((a, b) => b.placedAt - a.placedAt);
  return {
    dateKey: dateKeyOf(state.simNow),
    orders: active.length,
    gmv: active.reduce((s, o) => s + o.total, 0),
    averageTicket: active.length ? Math.round(active.reduce((s, o) => s + o.total, 0) / active.length) : 0,
    completed: active.filter((o) => o.status === 'completed').length,
    cancelled: scoped.filter((o) => o.status === 'cancelled').length,
    byChannel: [...byChannel.entries()].map(([name, count]) => ({ channel: name, count })),
    myLatestOrder: mine[0]
      ? {
          id: mine[0].id,
          status: mine[0].status,
          total: mine[0].total,
          placedAt: fmtTime(mine[0].placedAt),
          windowLabel: mine[0].windowLabel,
          channel: mine[0].channel ?? 'window',
        }
      : null,
    simulated: true,
  };
}

/** Menu OCR is simulated in the browser; the server can swap in a real OCR adapter. */
export function parseMenuText(text: string): string[] {
  return text
    .split(/[\n,;•·|]+/)
    .map((s) => s.replace(/^\s*(?:[-*]|\d+[.)])\s*/, '').trim())
    .filter((s) => s.length > 1 && s.length < 48)
    .slice(0, 14);
}

export function menuOcrSample(meal: MealId): string {
  const sample: Record<MealId, string> = {
    breakfast: 'Idli\nSambar\nCoconut chutney\nBoiled egg\nBanana\nFilter coffee',
    lunch: 'Rajma\nSteamed rice\nRoti\nAloo sabzi\nCurd\nSalad',
    snacks: 'Vada pav\nGreen chutney\nMasala chai',
    dinner: 'Paneer butter masala\nRoti\nJeera rice\nSalad\nGulab jamun',
  };
  return sample[meal];
}
