import type {
  CampusState, Channel, FeedbackEntry, Gate, Hostel, Kitchen, MealId, MenuItem, Vote, VoteChoice, WindowSeed,
} from './types.js';

export const CAMPUS_NAME = 'Garden City Institute of Technology';
export const TOTAL_RESIDENTS = 1200;
export const DEMO_DATE_KEY = '2026-12-15';
export const DEMO_MIN = 11 * 60 + 36; // Tuesday 15 Dec 2026, 11:36 IST
export const MEALS: MealId[] = ['breakfast', 'lunch', 'snacks', 'dinner'];
export const MEAL_LABEL: Record<MealId, string> = {
  breakfast: 'Breakfast', lunch: 'Lunch', snacks: 'Snacks', dinner: 'Dinner',
};
const BASE_SKIP: Record<MealId, number> = { breakfast: 0.22, lunch: 0.27, snacks: 0.31, dinner: 0.23 };
const ALT_ORDER_SHARE = 0.34;
const STAPLES = new Set(['Roti', 'Steamed Rice', 'Rice', 'Curd', 'Salad', 'Papad', 'Pickle', 'Onion Salad', 'Jeera Rice']);

export const GATES: Gate[] = [
  { id: 'g1', name: 'North Gate', landmark: 'Next to the library lawn' },
  { id: 'g2', name: 'South Gate', landmark: 'Beside the sports complex' },
];

export const HOSTELS: Hostel[] = [
  { id: 'h1', name: 'Kaveri Hostel', residents: 260, gateId: 'g1', walkMin: 3, tilt: 0.10 },
  { id: 'h2', name: 'Krishna Hostel', residents: 220, gateId: 'g1', walkMin: 4, tilt: -0.07 },
  { id: 'h3', name: 'Narmada Hostel', residents: 190, gateId: 'g1', walkMin: 5, tilt: 0.02 },
  { id: 'h4', name: 'Godavari Hostel', residents: 240, gateId: 'g2', walkMin: 3, tilt: 0.06 },
  { id: 'h5', name: 'Yamuna Hostel', residents: 170, gateId: 'g2', walkMin: 4, tilt: -0.09 },
  { id: 'h6', name: 'Tunga Hostel', residents: 120, gateId: 'g2', walkMin: 6, tilt: -0.04 },
];

export const KITCHENS: Kitchen[] = [
  { id: 'r1', name: "Amma's Kitchen", cuisine: 'South Indian tiffins', rating: 4.6, prepMin: 8, capacity: 60, capacityAccepted: true, kind: 'food' },
  { id: 'r2', name: 'The Roll Room', cuisine: 'Kathis and wraps', rating: 4.3, prepMin: 9, capacity: 50, capacityAccepted: true, kind: 'food' },
  { id: 'r3', name: 'Bowl & Byte', cuisine: 'Rice bowls', rating: 4.5, prepMin: 11, capacity: 45, capacityAccepted: true, kind: 'food' },
  { id: 'r4', name: 'Campus Instamart (simulated)', cuisine: 'Groceries in 10 min', rating: 4.6, prepMin: 10, capacity: 40, capacityAccepted: true, kind: 'instamart' },
];

function item(
  restaurantId: string, id: string, name: string, price: number, category: MenuItem['category'],
  prepMin: number, tags: string[], veg = true, available = true,
): MenuItem {
  return { id, restaurantId, name, price, veg, category, prepMin, tags, available };
}

export const MENU_ITEMS: MenuItem[] = [
  item('r1', 'd101', 'Ghee Podi Dosa', 89, 'main', 10, ['Bestseller', 'Crisp']),
  item('r1', 'd102', 'Curd Rice Bowl', 79, 'main', 6, ['Light', 'Cooling']),
  item('r1', 'd103', 'Lemon Rice Combo', 99, 'main', 9, ['Combo', 'Zesty']),
  item('r1', 'd104', 'Filter Coffee', 25, 'drink', 2, ['Brewed fresh']),
  item('r1', 'd105', 'Mini Tiffin Combo', 129, 'combo', 12, ['Campus combo', 'Dosa + idli + coffee']),
  item('r1', 'd106', 'Dosa & Filter Coffee Combo', 105, 'combo', 11, ['Campus combo', 'Save ₹9']),
  item('r2', 'd201', 'Paneer Tikka Roll', 95, 'main', 8, ['Bestseller', 'Smoky']),
  item('r2', 'd202', 'Aloo Cheese Roll', 85, 'main', 7, ['Cheesy']),
  item('r2', 'd203', 'Chicken Malai Roll', 109, 'main', 9, ["Chef's pick"], false, false),
  item('r2', 'd204', 'Masala Lemonade', 25, 'drink', 2, ['Chilled']),
  item('r2', 'd205', 'Two Roll Campus Combo', 169, 'combo', 13, ['Campus combo', 'Pick any two rolls']),
  item('r3', 'd301', 'Rajma Rice Bowl', 95, 'main', 10, ['Home-style', 'Bestseller']),
  item('r3', 'd302', 'Paneer Makhani Bowl', 105, 'main', 11, ['Rich']),
  item('r3', 'd303', 'Veg Pulao Bowl', 89, 'main', 9, ['Mild']),
  item('r3', 'd304', 'Gulab Jamun (2 pc)', 25, 'dessert', 2, ['Warm']),
  item('r3', 'd305', 'Bowl + Jamun Combo', 119, 'combo', 12, ['Campus combo', 'Save ₹11']),
];

export const WINDOWS: WindowSeed[] = [
  { id: 'w-breakfast', meal: 'breakfast', opensAt: 7 * 60 + 40, closesAt: 8 * 60 + 20, serviceAt: 8 * 60 + 30, capacity: 60, priceCeiling: 70, restaurantIds: ['r1'] },
  { id: 'w-lunch', meal: 'lunch', opensAt: 11 * 60 + 30, closesAt: 12 * 60 + 15, serviceAt: 12 * 60 + 30, capacity: 120, priceCeiling: 120, restaurantIds: ['r1', 'r2', 'r3'] },
  { id: 'w-snacks', meal: 'snacks', opensAt: 16 * 60 + 30, closesAt: 17 * 60 + 10, serviceAt: 17 * 60 + 20, capacity: 80, priceCeiling: 80, restaurantIds: ['r1', 'r2'] },
  { id: 'w-dinner', meal: 'dinner', opensAt: 19 * 60 + 30, closesAt: 20 * 60 + 10, serviceAt: 20 * 60 + 20, capacity: 140, priceCeiling: 130, restaurantIds: ['r1', 'r3'] },
];

export const TODAY_MENUS: Record<MealId, string[]> = {
  breakfast: ['Poha', 'Boiled Egg', 'Banana', 'Tea'],
  lunch: ['Dal Rice', 'Steamed Rice', 'Aloo Sabzi', 'Roti', 'Curd'],
  snacks: ['Samosa', 'Chai'],
  dinner: ['Paneer Butter Masala', 'Roti', 'Jeera Rice', 'Salad'],
};

// Yesterday's lunch shared "Dal Rice" and "Roti" with today, so Dal Rice is on a 2-day repeat.
const YESTERDAY_LUNCH = ['Dal Rice', 'Veg Pulao', 'Mix Veg', 'Roti', 'Papad'];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedVotes(): Vote[] {
  const rand = mulberry32(20261215);
  const votes: Vote[] = [];
  for (const meal of MEALS) {
    for (const h of HOSTELS) {
      const n = Math.round(h.residents / 20) + Math.floor(rand() * 3);
      const skipP = Math.min(0.8, Math.max(0.06, BASE_SKIP[meal] + h.tilt * 0.8 + (rand() - 0.5) * 0.12));
      for (let i = 0; i < n; i++) {
        const r = rand();
        const choice: VoteChoice = r < skipP ? 'skip' : r < skipP + (1 - skipP) * 0.7 ? 'eat' : 'unsure';
        votes.push({ dateKey: DEMO_DATE_KEY, meal, hostelId: h.id, choice });
      }
    }
  }
  return votes;
}

const COMPLAINTS = [
  'Dal Rice was lukewarm and undercooked today.',
  'Roti went cold by the time we reached the counter.',
  'Same Dal Rice again this week — please add variety.',
  'Curd was too watery at lunch.',
  'Aloo Sabzi needed more salt and spice.',
];
const PRAISE = [
  'Roti was hot and fresh today.',
  'Nice to see a lighter lunch after the weekend.',
  'Curd was chilled and helped with the spice.',
  'Portions were fair for the lunch rush.',
];
const DISHES = ['Dal Rice', 'Roti', 'Aloo Sabzi', 'Curd', 'Steamed Rice'];

function seedFeedback(): FeedbackEntry[] {
  const rand = mulberry32(15122026);
  const entries: FeedbackEntry[] = [];
  let id = 0;
  for (const h of HOSTELS) {
    for (let i = 0; i < 14; i++) {
      const meal: MealId = i < 10 ? 'lunch' : MEALS[i % 4];
      const offset = -Math.floor(rand() * 5);
      const badBias = meal === 'lunch' ? 0.08 : -0.04;
      const taste = Math.max(-1, Math.min(1, (rand() * 2 - 1) + badBias + h.tilt * 0.5));
      const variety = Math.max(-1, Math.min(1, (rand() * 2 - 1) - (meal === 'lunch' ? 0.12 : 0)));
      const temperature = Math.max(-1, Math.min(1, (rand() * 2 - 1) + (meal === 'lunch' ? 0.05 : 0)));
      const dish = meal === 'lunch' ? DISHES[Math.floor(rand() * DISHES.length)] : null;
      let text = taste <= -0.35 ? COMPLAINTS[Math.floor(rand() * COMPLAINTS.length)] : PRAISE[Math.floor(rand() * PRAISE.length)];
      if (meal === 'lunch' && variety <= -0.5) text = COMPLAINTS[2];
      if (offset === 0 && meal === 'lunch' && i % 3 === 0) text = COMPLAINTS[Math.floor(rand() * 2)];
      entries.push({ id: `fb-${++id}`, meal, hostelId: h.id, taste, variety, temperature, dish, text, dayOffset: offset });
    }
  }
  return entries;
}

export function createCampusState(): CampusState {
  return {
    dateKey: DEMO_DATE_KEY,
    nowMin: DEMO_MIN,
    hostels: HOSTELS,
    pickupPoints: [
      { id: 'pp1', name: 'North Gate window', gateId: 'g1', landmark: 'Next to the library lawn', capacity: 60, open: true, instructions: 'Look for the orange Tiffy board beside the security desk.' },
      { id: 'pp2', name: 'South Gate kiosk', gateId: 'g2', landmark: 'Beside the sports complex', capacity: 40, open: true, instructions: 'Kiosk is on the sports-complex side of the gate.' },
      { id: 'pp3', name: 'Library porch lockers', gateId: 'g1', landmark: 'Under the library portico', capacity: 24, open: true, instructions: 'Instamart orders are kept in the locker bay; scan the pass at the locker screen.' },
    ],
    messMenus: { ...TODAY_MENUS },
    kitchens: KITCHENS,
    menuItems: MENU_ITEMS,
    votes: seedVotes(),
    feedback: seedFeedback(),
    orders: [],
    windows: WINDOWS,
    orderSeq: 1003,
  };
}

export const getHostel = (state: CampusState, id: string): Hostel => state.hostels.find((h) => h.id === id) ?? state.hostels[0];
export const getGate = (_state: CampusState, id: string): Gate => GATES.find((g) => g.id === id) ?? GATES[0];
export const getWindow = (state: CampusState, meal: MealId): WindowSeed | undefined => state.windows.find((w) => w.meal === meal);

export function fmtClock(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  const ampm = h24 >= 12 ? 'pm' : 'am';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mm} ${ampm}`;
}

export type WindowStatus = 'open' | 'scheduled' | 'closed';
export function windowStatus(state: CampusState, win: WindowSeed): WindowStatus {
  if (state.nowMin < win.opensAt) return 'scheduled';
  if (state.nowMin < win.closesAt) return 'open';
  return 'closed';
}

/** The window students would order from now: open one first, then next scheduled, then the last one. */
export function currentWindow(state: CampusState): WindowSeed {
  const open = state.windows.find((w) => windowStatus(state, w) === 'open');
  if (open) return open;
  const next = [...state.windows].sort((a, b) => a.opensAt - b.opensAt).find((w) => windowStatus(state, w) === 'scheduled');
  return next ?? [...state.windows].sort((a, b) => b.closesAt - a.closesAt)[0];
}

export function votesFor(state: CampusState, meal: MealId, hostelId?: string) {
  const rel = state.votes.filter((v) => v.dateKey === state.dateKey && v.meal === meal && (!hostelId || v.hostelId === hostelId));
  const count = (c: VoteChoice) => rel.filter((v) => v.choice === c).length;
  const eat = count('eat');
  const skip = count('skip');
  const unsure = count('unsure');
  const total = eat + skip + unsure;
  return { eat, skip, unsure, total, skipShare: total ? skip / total : 0, eatShare: total ? eat / total : 0 };
}

export interface Driver { label: string; pts: number; kind: 'menu' | 'sentiment' | 'votes' | 'attendance' }

export interface ForecastResult {
  meal: MealId;
  hostelId: string | null;
  risk: number;
  low: number;
  high: number;
  expectedSkips: number;
  residents: number;
  drivers: Driver[];
  voteCount: number;
  voteSkipShare: number;
  recommendedCapacity: number;
  repeatDish: string | null;
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function feedbackSummary(state: CampusState, meal: MealId, hostelId?: string) {
  const rel = state.feedback.filter((f) => f.meal === meal && (!hostelId || f.hostelId === hostelId));
  const avg = (key: 'taste' | 'variety' | 'temperature') =>
    rel.length ? rel.reduce((s, f) => s + f[key], 0) / rel.length : 0;
  return { count: rel.length, avgTaste: avg('taste'), avgVariety: avg('variety'), avgTemp: avg('temperature') };
}

export function forecast(state: CampusState, meal: MealId, hostelId?: string): ForecastResult {
  const base = BASE_SKIP[meal];
  const drivers: Driver[] = [];
  const hostels = hostelId ? [getHostel(state, hostelId)] : state.hostels;
  const residents = hostels.reduce((s, h) => s + h.residents, 0);
  const tilt = hostels.reduce((s, h) => s + h.tilt * h.residents, 0) / residents;
  drivers.push({ label: `Mess attendance trend for ${MEAL_LABEL[meal].toLowerCase()}`, pts: Math.max(4, Math.round(base * 100)), kind: 'attendance' });

  let rep = 0;
  let repeatDish: string | null = null;
  if (meal === 'lunch') {
    const repeated = state.messMenus.lunch.filter((d) => YESTERDAY_LUNCH.some((y) => y.toLowerCase() === d.toLowerCase()) && !STAPLES.has(d));
    if (repeated.length) {
      rep = 0.06 + 0.015 * (repeated.length - 1);
      repeatDish = repeated[0];
      drivers.push({ label: `${repeated.join(', ')} repeated from yesterday`, pts: Math.round(rep * 100), kind: 'menu' });
    }
  }

  const fb = feedbackSummary(state, meal, hostelId);
  const tastePenalty = fb.avgTaste < 0 ? Math.min(0.07, -fb.avgTaste * 0.16) : 0;
  if (tastePenalty > 0.004) {
    drivers.push({ label: `Taste feedback averaging ${round3(fb.avgTaste)}`, pts: Math.round(tastePenalty * 100), kind: 'sentiment' });
  }

  const tally = votesFor(state, meal, hostelId);
  const voteAdj = tally.total ? clamp((tally.skipShare - 0.4) * 0.2, -0.05, 0.05) : 0;
  if (tally.total && Math.abs(voteAdj) >= 0.005) {
    drivers.push({
      label: `${Math.round(tally.skipShare * 100)}% of ${tally.total} votes say skip`,
      pts: Math.round(Math.abs(voteAdj) * 100),
      kind: 'votes',
    });
  }

  const risk = round3(clamp(base + tilt + rep + tastePenalty + voteAdj, 0.05, 0.85));
  const expectedSkips = Math.round(risk * residents);
  const altOrders = Math.round(expectedSkips * ALT_ORDER_SHARE);
  return {
    meal,
    hostelId: hostelId ?? null,
    risk,
    low: round3(clamp(risk - 0.06, 0.02, 0.92)),
    high: round3(clamp(risk + 0.06, 0.08, 0.95)),
    expectedSkips,
    residents,
    drivers: drivers.sort((a, b) => b.pts - a.pts),
    voteCount: tally.total,
    voteSkipShare: Math.round(tally.skipShare * 100) / 100,
    recommendedCapacity: Math.max(10, Math.round(altOrders * 1.15)),
    repeatDish,
  };
}

export function feedbackSummaryFor(state: CampusState, meal: MealId, hostelId: string, recentOnly = false) {
  const rel = state.feedback.filter((f) => f.meal === meal && f.hostelId === hostelId && (!recentOnly || f.dayOffset >= -2));
  const avg = (key: 'taste' | 'variety' | 'temperature') =>
    rel.length ? rel.reduce((s, f) => s + f[key], 0) / rel.length : 0;
  return { count: rel.length, avgTaste: avg('taste'), avgVariety: avg('variety'), avgTemp: avg('temperature'), entries: rel };
}

export const CHANNEL_LABEL: Record<Channel, string> = {
  window: 'Smart Meal Window',
  swiggy_food: 'Swiggy Food (simulated)',
  instamart: 'Instamart (simulated)',
};
