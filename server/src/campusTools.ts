import * as z from 'zod';
import {
  CAMPUS_NAME, CHANNEL_LABEL, DEMO_DATE_KEY, MEALS, MEAL_LABEL, TOTAL_RESIDENTS, GATES, currentWindow, feedbackSummaryFor,
  fmtClock, forecast, getHostel, getWindow, votesFor, windowStatus, type Driver,
} from './campusData.js';
import type { CampusState, Channel, MealId } from './types.js';

const mealSchema = z.enum(['breakfast', 'lunch', 'snacks', 'dinner']);

function resolveHostelId(state: CampusState, query?: string): string {
  if (!query) return 'h1';
  const q = query.trim().toLowerCase();
  const hit = state.hostels.find((h) => h.id === q || h.name.toLowerCase() === q || h.name.toLowerCase().includes(q) || h.name.toLowerCase().replace(' hostel', '') === q);
  return hit?.id ?? 'h1';
}

function mealFromLabel(label: string): MealId | null {
  const hit = MEALS.find((m) => label.toLowerCase().startsWith(MEAL_LABEL[m].toLowerCase()));
  return hit ?? null;
}

export interface AnyTool {
  name: string;
  title: string;
  description: string;
  inputSchema: z.ZodObject<z.ZodRawShape>;
  outputSchema: z.ZodType;
  run: (state: CampusState, args: unknown) => Record<string, unknown>;
}

function defineTool<S extends z.ZodObject<z.ZodRawShape>>(tool: {
  name: string;
  title: string;
  description: string;
  inputSchema: S;
  outputSchema: z.ZodType;
  handler: (state: CampusState, args: z.infer<S>) => Record<string, unknown>;
}): AnyTool {
  return {
    name: tool.name,
    title: tool.title,
    description: tool.description,
    inputSchema: tool.inputSchema,
    outputSchema: tool.outputSchema,
    run: (state, args) => tool.handler(state, tool.inputSchema.parse(args ?? {}) as z.infer<S>),
  };
}

const noArgs = z.object({});

export const CAMPUS_TOOLS: AnyTool[] = [
  defineTool({
    name: 'get_campus_info',
    title: 'Campus info',
    description: 'Return campus name, hostel list with resident counts and gates, and currently open CampusDrop pickup points.',
    inputSchema: noArgs,
    outputSchema: z.looseObject({ campus: z.string(), residents: z.number(), hostels: z.array(z.unknown()), gates: z.array(z.unknown()), pickupPoints: z.array(z.string()), simulated: z.boolean() }),
    handler: (state) => ({
      campus: CAMPUS_NAME,
      residents: TOTAL_RESIDENTS,
      hostels: state.hostels.map((h) => ({ id: h.id, name: h.name, residents: h.residents, gate: GATES.find((g) => g.id === h.gateId)?.name ?? '' })),
      gates: GATES,
      pickupPoints: state.pickupPoints.filter((p) => p.open).map((p) => p.name),
      simulated: true,
    }),
  }),

  defineTool({
    name: 'get_hostel_info',
    title: 'Hostel info',
    description: 'Return one hostel by id or name (e.g. "Kaveri" or "h1"): residents, nearest gate, walk time and open pickup points.',
    inputSchema: z.object({ hostel: z.string().optional().describe('Hostel id or name. Defaults to h1 (Kaveri Hostel).') }),
    outputSchema: z.looseObject({ id: z.string(), name: z.string(), residents: z.number(), gate: z.string(), walkMin: z.number(), openPickupPoints: z.array(z.string()), simulated: z.boolean() }),
    handler: (state, { hostel }) => {
      const h = getHostel(state, resolveHostelId(state, hostel));
      return {
        id: h.id,
        name: h.name,
        residents: h.residents,
        gate: GATES.find((g) => g.id === h.gateId)?.name ?? '',
        walkMin: h.walkMin,
        openPickupPoints: state.pickupPoints.filter((p) => p.gateId === h.gateId && p.open).map((p) => p.name),
        simulated: true,
      };
    },
  }),

  defineTool({
    name: 'get_mess_menu',
    title: 'Mess menu',
    description: 'Return the mess menu dishes for a meal on the demo date (default lunch, today).',
    inputSchema: z.object({
      meal: mealSchema.optional().describe('Meal of the day; defaults to lunch.'),
      dateKey: z.string().optional().describe('YYYY-MM-DD; only the demo date has a posted board.'),
    }),
    outputSchema: z.looseObject({ dateKey: z.string(), meal: z.string(), label: z.string(), dishes: z.array(z.string()), simulated: z.boolean() }),
    handler: (state, { meal, dateKey }) => {
      const m = meal ?? 'lunch';
      const key = dateKey ?? DEMO_DATE_KEY;
      return {
        dateKey: key,
        meal: m,
        label: MEAL_LABEL[m],
        dishes: key === DEMO_DATE_KEY ? state.messMenus[m] : [],
        simulated: true,
      };
    },
  }),

  defineTool({
    name: 'analyse_mess_feedback',
    title: 'Analyse mess feedback',
    description: 'Summarise student mess feedback for a meal and hostel: entry count, average taste/variety/temperature, recurring complaints and most-mentioned dishes.',
    inputSchema: z.object({
      meal: mealSchema.optional().describe('Meal to analyse; defaults to lunch.'),
      hostel: z.string().optional().describe('Hostel id or name; defaults to h1.'),
      recentOnly: z.boolean().optional().describe('Limit to feedback from the last 3 days.'),
    }),
    outputSchema: z.looseObject({ meal: z.string(), hostel: z.string(), entries: z.number(), avgTaste: z.number(), avgVariety: z.number(), avgTemperature: z.number(), complaints: z.array(z.string()), topDishMentions: z.array(z.unknown()), simulated: z.boolean() }),
    handler: (state, { meal, hostel, recentOnly }) => {
      const m = meal ?? 'lunch';
      const h = getHostel(state, resolveHostelId(state, hostel));
      const summary = feedbackSummaryFor(state, m, h.id, recentOnly ?? false);
      const complaints = summary.entries.filter((f) => f.taste <= -0.35).sort((a, b) => a.taste - b.taste).slice(0, 3).map((f) => f.text);
      const mentions = new Map<string, number>();
      for (const f of summary.entries) if (f.dish) mentions.set(f.dish, (mentions.get(f.dish) ?? 0) + 1);
      return {
        meal: m,
        hostel: h.name,
        entries: summary.count,
        avgTaste: Math.round(summary.avgTaste * 100) / 100,
        avgVariety: Math.round(summary.avgVariety * 100) / 100,
        avgTemperature: Math.round(summary.avgTemp * 100) / 100,
        complaints,
        topDishMentions: [...mentions.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3),
        simulated: true,
      };
    },
  }),

  defineTool({
    name: 'get_meal_votes',
    title: 'Meal votes',
    description: 'Return aggregate Mess Pulse vote tallies (eat / skip / unsure, total and skip share) for a meal, optionally scoped to one hostel.',
    inputSchema: z.object({
      meal: mealSchema.optional().describe('Meal to tally; defaults to lunch.'),
      hostel: z.string().optional().describe('Hostel id or name; omit for campus-wide tally.'),
      dateKey: z.string().optional(),
    }),
    outputSchema: z.looseObject({ dateKey: z.string(), meal: z.string(), scope: z.string(), eat: z.number(), skip: z.number(), unsure: z.number(), total: z.number(), skipShare: z.number(), eatShare: z.number(), simulated: z.boolean() }),
    handler: (state, { meal, hostel, dateKey }) => {
      const m = meal ?? 'lunch';
      const key = dateKey ?? DEMO_DATE_KEY;
      const hid = hostel ? resolveHostelId(state, hostel) : undefined;
      const tally = key === DEMO_DATE_KEY ? votesFor(state, m, hid) : { eat: 0, skip: 0, unsure: 0, total: 0, skipShare: 0, eatShare: 0 };
      return {
        dateKey: key,
        meal: m,
        scope: hid ? getHostel(state, hid).name : 'Campus',
        ...tally,
        myVote: null,
        simulated: true,
      };
    },
  }),

  defineTool({
    name: 'predict_food_demand',
    title: 'Predict food demand',
    description: 'Predict how many residents will skip a mess meal and how much alternative food demand that creates, with explainable drivers.',
    inputSchema: z.object({
      meal: mealSchema.optional().describe('Meal to forecast; defaults to lunch.'),
      hostel: z.string().optional().describe('Hostel id or name; omit for campus-wide forecast.'),
      dateKey: z.string().optional(),
    }),
    outputSchema: z.looseObject({
      dateKey: z.string(), meal: z.string(), hostel: z.string(), skipRisk: z.number(), low: z.number(), high: z.number(),
      expectedSkips: z.number(), alternativeOrders: z.number(), campusRisk: z.number(), recommendedWindowCapacity: z.number(),
      drivers: z.array(z.object({ label: z.string(), pts: z.number(), kind: z.string() })), window: z.unknown(), simulated: z.boolean(),
    }),
    handler: (state, { meal, hostel, dateKey }) => {
      const m = meal ?? 'lunch';
      const hid = hostel ? resolveHostelId(state, hostel) : undefined;
      const f = forecast(state, m, hid);
      const campus = forecast(state, m);
      const win = getWindow(state, m);
      return {
        dateKey: dateKey ?? DEMO_DATE_KEY,
        meal: m,
        hostel: hid ? getHostel(state, hid).name : 'Campus',
        skipRisk: f.risk,
        low: f.low,
        high: f.high,
        expectedSkips: f.expectedSkips,
        alternativeOrders: Math.round(f.expectedSkips * 0.34),
        campusRisk: campus.risk,
        recommendedWindowCapacity: f.recommendedCapacity,
        drivers: f.drivers as Driver[],
        window: win ? { opensAt: fmtClock(win.opensAt), closesAt: fmtClock(win.closesAt), capacity: win.capacity } : null,
        simulated: true,
      };
    },
  }),

  defineTool({
    name: 'recommend_meal_window',
    title: 'Recommend meal window',
    description: 'Recommend the Smart Meal Window to use now (or for a given meal): live status, hours, capacity, slots taken, forecast risk and participating kitchens.',
    inputSchema: z.object({ meal: mealSchema.optional().describe('Specific meal; omit to pick the current or next open window.') }),
    outputSchema: z.looseObject({
      windowId: z.string(), meal: z.string(), label: z.string(), status: z.string(), opensAt: z.string(), closesAt: z.string(), serviceAt: z.string(),
      capacity: z.number(), slotsTaken: z.number(), recommendedCapacity: z.number(), risk: z.number(), voteSkipShare: z.number(), kitchens: z.array(z.string()), simulated: z.boolean(),
    }),
    handler: (state, { meal }) => {
      const win = (meal ? state.windows.find((w) => w.meal === meal) : undefined) ?? currentWindow(state);
      const f = forecast(state, win.meal);
      const t = votesFor(state, win.meal);
      const slotsTaken = state.orders.filter((o) => o.channel === 'window' && o.status !== 'cancelled' && mealFromLabel(o.windowLabel) === win.meal).length;
      return {
        windowId: win.id,
        meal: win.meal,
        label: `${MEAL_LABEL[win.meal]} window`,
        status: windowStatus(state, win),
        opensAt: fmtClock(win.opensAt),
        closesAt: fmtClock(win.closesAt),
        serviceAt: fmtClock(win.serviceAt),
        capacity: win.capacity,
        slotsTaken,
        recommendedCapacity: f.recommendedCapacity,
        risk: f.risk,
        voteSkipShare: Math.round(t.skipShare * 100) / 100,
        kitchens: win.restaurantIds.map((id) => state.kitchens.find((k) => k.id === id)?.name ?? id),
        simulated: true,
      };
    },
  }),

  defineTool({
    name: 'get_campus_pickup_points',
    title: 'CampusDrop pickup points',
    description: 'List CampusDrop pickup points and locker bays with gate, landmark, slot capacity, open status and collection instructions.',
    inputSchema: z.object({ gate: z.string().optional().describe('Gate name or id (e.g. "North Gate" or "g1") to filter.') }),
    outputSchema: z.looseObject({ points: z.array(z.unknown()), simulated: z.boolean() }),
    handler: (state, { gate }) => {
      const q = gate?.trim().toLowerCase();
      const gateHit = q ? GATES.find((g) => g.id === q || g.name.toLowerCase() === q || g.name.toLowerCase().includes(q)) : undefined;
      return {
        points: state.pickupPoints
          .filter((p) => !gateHit || p.gateId === gateHit.id)
          .map((p) => ({ ...p, gate: GATES.find((g) => g.id === p.gateId)?.name ?? '' })),
        simulated: true,
      };
    },
  }),

  defineTool({
    name: 'get_restaurant_capacity',
    title: 'Restaurant capacity',
    description: 'Return campus kitchens with their cover capacity, whether they are accepting orders, prep time, rating and count of available dishes.',
    inputSchema: z.object({ restaurantId: z.string().optional().describe('Kitchen id such as r1, r2 or r3.') }),
    outputSchema: z.looseObject({ restaurants: z.array(z.unknown()), simulated: z.boolean() }),
    handler: (state, { restaurantId }) => ({
      restaurants: state.kitchens
        .filter((k) => k.kind === 'food' && (!restaurantId || k.id === restaurantId))
        .map((k) => ({
          id: k.id,
          name: k.name,
          capacity: k.capacity,
          acceptingOrders: k.capacityAccepted,
          prepMin: k.prepMin,
          rating: k.rating,
          availableItems: state.menuItems.filter((i) => i.restaurantId === k.id && i.available).length,
        })),
      simulated: true,
    }),
  }),

  defineTool({
    name: 'get_order_analytics',
    title: 'Order analytics',
    description: 'Return today’s order count, GMV, average ticket, completed and cancelled counts, channel mix and the demo student’s latest order.',
    inputSchema: z.object({
      channel: z.enum(['window', 'swiggy_food', 'instamart']).optional().describe('Restrict to one order channel.'),
      studentName: z.string().optional().describe('Student whose latest order should be returned; defaults to Aarav Sharma.'),
    }),
    outputSchema: z.looseObject({
      dateKey: z.string(), orders: z.number(), gmv: z.number(), averageTicket: z.number(), completed: z.number(), cancelled: z.number(),
      byChannel: z.array(z.object({ channel: z.string(), count: z.number() })), myLatestOrder: z.unknown(), simulated: z.boolean(),
    }),
    handler: (state, { channel, studentName }) => {
      const scoped = channel ? state.orders.filter((o) => o.channel === channel) : state.orders;
      const active = scoped.filter((o) => o.status !== 'cancelled');
      const byChannel = new Map<string, number>();
      for (const o of active) byChannel.set(CHANNEL_LABEL[o.channel], (byChannel.get(CHANNEL_LABEL[o.channel]) ?? 0) + 1);
      const mine = state.orders
        .filter((o) => o.studentName === (studentName ?? 'Aarav Sharma'))
        .sort((a, b) => b.placedAt - a.placedAt)[0];
      return {
        dateKey: state.dateKey,
        orders: active.length,
        gmv: active.reduce((s, o) => s + o.total, 0),
        averageTicket: active.length ? Math.round(active.reduce((s, o) => s + o.total, 0) / active.length) : 0,
        completed: active.filter((o) => o.status === 'completed').length,
        cancelled: scoped.filter((o) => o.status === 'cancelled').length,
        byChannel: [...byChannel.entries()].map(([name, count]) => ({ channel: name, count })),
        myLatestOrder: mine
          ? {
              id: mine.id, status: mine.status, total: mine.total, placedAt: fmtClock(state.nowMin - 5),
              windowLabel: mine.windowLabel, channel: mine.channel,
            }
          : null,
        simulated: true,
      };
    },
  }),
];

export const TIFFY_TOOL_NAMES = CAMPUS_TOOLS.map((t) => t.name);

export function callCampusTool(state: CampusState, name: string, args: unknown): Record<string, unknown> {
  const tool = CAMPUS_TOOLS.find((t) => t.name === name);
  if (!tool) throw new Error(`Unknown TIFFY tool: ${name}`);
  return tool.run(state, args);
}

/** Simulated OCR text extraction helper, mirroring the browser Menu Lab parser. */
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

export type { Channel };
