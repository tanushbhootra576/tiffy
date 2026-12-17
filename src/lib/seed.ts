import type {
  AppState, AttendanceRecord, CalendarFlag, CampusNotification, Dish, FeedbackEntry, Gate,
  HistoryPoint, Hostel, MealId, MealVote, MealWindow, MessMenu, Order, PickupPoint, Restaurant,
  StudentProfile, StudentRecord,
} from './types';
import { dateKeyOf, demoAt } from './time';

export const CAMPUS_NAME = 'Garden City Institute of Technology';
export const TOTAL_RESIDENTS = 1200;
export const MEALS: MealId[] = ['breakfast', 'lunch', 'snacks', 'dinner'];
export const MEAL_LABEL: Record<MealId, string> = {
  breakfast: 'Breakfast', lunch: 'Lunch', snacks: 'Snacks', dinner: 'Dinner',
};
export const BASE_SKIP: Record<MealId, number> = {
  breakfast: 0.24, lunch: 0.27, snacks: 0.31, dinner: 0.23,
};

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

export const STUDENT = {
  name: 'Aarav Sharma',
  hostelId: 'h1',
  gateId: 'g1',
  year: 'Third year, CSE',
};

export const DEFAULT_PROFILE: StudentProfile = {
  name: STUDENT.name,
  phone: '+91 98765 43210',
  year: STUDENT.year,
  hostelId: STUDENT.hostelId,
  gateId: STUDENT.gateId,
  dietary: 'veg',
  spice: 'medium',
  notifications: { windows: true, orders: true, votes: true, drop: true },
};

export const CAMPUS_STUDENTS: StudentRecord[] = [
  { id: 's1', name: STUDENT.name, hostelId: 'h1', year: 'Third year, CSE', phone: '+91 98765 43210', dietary: 'veg' },
  { id: 's2', name: 'Isha Menon', hostelId: 'h1', year: 'Second year, ECE', phone: '+91 90000 11223', dietary: 'veg' },
  { id: 's3', name: 'Kabir Sethi', hostelId: 'h2', year: 'Final year, Mech', phone: '+91 90000 44556', dietary: 'nonveg' },
  { id: 's4', name: 'Riya Nair', hostelId: 'h2', year: 'Third year, Design', phone: '+91 90000 77889', dietary: 'vegan' },
  { id: 's5', name: 'Dev Patel', hostelId: 'h3', year: 'Second year, CSE', phone: '+91 90000 22334', dietary: 'veg' },
  { id: 's6', name: 'Sana Khan', hostelId: 'h4', year: 'First year, Civil', phone: '+91 90000 55667', dietary: 'nonveg' },
  { id: 's7', name: 'Arjun Rao', hostelId: 'h5', year: 'Third year, EEE', phone: '+91 90000 88990', dietary: 'veg' },
  { id: 's8', name: 'Meera Joshi', hostelId: 'h6', year: 'Final year, Biotech', phone: '+91 90000 33445', dietary: 'jain' },
];

export const PICKUP_POINTS: PickupPoint[] = [
  {
    id: 'pp1', name: 'North Gate window', gateId: 'g1', landmark: 'Next to the library lawn',
    capacity: 60, open: true, instructions: 'Look for the orange Tiffy board beside the security desk.',
  },
  {
    id: 'pp2', name: 'South Gate kiosk', gateId: 'g2', landmark: 'Beside the sports complex',
    capacity: 40, open: true, instructions: 'Kiosk is on the sports-complex side of the gate.',
  },
  {
    id: 'pp3', name: 'Library porch lockers', gateId: 'g1', landmark: 'Under the library portico',
    capacity: 24, open: true, instructions: 'Instamart orders are kept in the locker bay; scan the pass at the locker screen.',
  },
];

export const getHostel = (id: string): Hostel => HOSTELS.find((h) => h.id === id) ?? HOSTELS[0];
export const getGate = (id: string): Gate => GATES.find((g) => g.id === id) ?? GATES[0];
export const getPickupPoint = (id: string | undefined): PickupPoint | undefined =>
  PICKUP_POINTS.find((p) => p.id === id);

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

function dish(id: string, name: string, price: number, category: Dish['category'], prepMin: number, mix: number, tags: string[], veg = true): Dish {
  return { id, name, price, veg, category, prepMin, mix, tags, available: true };
}

function seedRestaurants(): Restaurant[] {
  return [
    {
      id: 'r1', name: "Amma's Kitchen", cuisine: 'South Indian meals', rating: 4.4, prepMin: 12, capacity: 60, capacityAccepted: true,
      dishes: [
        dish('d101', 'Ghee Podi Dosa', 89, 'main', 10, 0.28, ['Bestseller', 'Crisp']),
        dish('d102', 'Curd Rice Bowl', 79, 'main', 6, 0.18, ['Light', 'Cooling']),
        dish('d103', 'Lemon Rice Combo', 99, 'main', 9, 0.20, ['Combo', 'Zesty']),
        dish('d104', 'Filter Coffee', 25, 'drink', 2, 0.16, ['Brewed fresh']),
        dish('d105', 'Mini Tiffin Combo', 129, 'combo', 12, 0.10, ['Campus combo', 'Dosa + idli + coffee']),
        dish('d106', 'Dosa & Filter Coffee Combo', 105, 'combo', 11, 0.08, ['Campus combo', 'Save ₹9']),
      ],
    },
    {
      id: 'r2', name: 'The Roll Room', cuisine: 'Kathis and wraps', rating: 4.3, prepMin: 9, capacity: 50, capacityAccepted: true,
      dishes: [
        dish('d201', 'Paneer Tikka Roll', 95, 'main', 8, 0.32, ['Bestseller', 'Smoky']),
        dish('d202', 'Aloo Cheese Roll', 85, 'main', 7, 0.22, ['Cheesy']),
        dish('d203', 'Chicken Malai Roll', 109, 'main', 9, 0.20, ["Chef's pick"], false),
        dish('d204', 'Masala Lemonade', 25, 'drink', 2, 0.10, ['Chilled']),
        dish('d205', 'Two Roll Campus Combo', 169, 'combo', 13, 0.08, ['Campus combo', 'Pick any two rolls']),
      ],
    },
    {
      id: 'r3', name: 'Bowl & Byte', cuisine: 'Rice bowls', rating: 4.5, prepMin: 11, capacity: 45, capacityAccepted: true,
      dishes: [
        dish('d301', 'Rajma Rice Bowl', 95, 'main', 10, 0.30, ['Home-style', 'Bestseller']),
        dish('d302', 'Paneer Makhani Bowl', 105, 'main', 11, 0.26, ['Rich']),
        dish('d303', 'Veg Pulao Bowl', 89, 'main', 9, 0.20, ['Mild']),
        dish('d304', 'Gulab Jamun (2 pc)', 25, 'dessert', 2, 0.12, ['Warm']),
        dish('d305', 'Bowl + Jamun Combo', 119, 'combo', 12, 0.12, ['Campus combo', 'Save ₹11']),
      ],
    },
    {
      id: 'r4', name: 'Campus Instamart (simulated)', cuisine: 'Groceries in 10 min', rating: 4.6,
      prepMin: 10, capacity: 40, capacityAccepted: true, kind: 'instamart', dishes: [],
    },
  ];
}

const LUNCH_BY_OFFSET: Record<number, string[]> = {
  '-10': ['Rajma', 'Steamed Rice', 'Roti', 'Salad'],
  '-9': ['Chole', 'Rice', 'Roti', 'Onion Salad'],
  '-8': ['Paneer Butter Masala', 'Roti', 'Jeera Rice', 'Salad'],
  '-7': ['Sambar Rice', 'Roti', 'Beans Poriyal', 'Curd'],
  '-6': ['Veg Pulao', 'Raita', 'Roti', 'Pickle'],
  '-5': ['Kadhi Pakora', 'Rice', 'Roti', 'Salad'],
  '-4': ['Rajma', 'Jeera Rice', 'Roti', 'Curd'],
  '-3': ['Paneer Butter Masala', 'Roti', 'Jeera Rice', 'Salad'],
  '-2': ['Dal Rice', 'Jeera Rice', 'Aloo Sabzi', 'Roti', 'Curd'],
  '-1': ['Dal Rice', 'Veg Pulao', 'Mix Veg', 'Roti', 'Papad'],
  '0': ['Dal Rice', 'Steamed Rice', 'Aloo Sabzi', 'Roti', 'Curd'],
  '1': ['Chole', 'Rice', 'Roti', 'Onion Salad'],
  '2': ['Paneer Butter Masala', 'Roti', 'Rice', 'Salad'],
  '3': ['Sambar Rice', 'Roti', 'Beans Poriyal', 'Curd'],
  '4': ['Veg Pulao', 'Raita', 'Roti', 'Pickle'],
};

const DINNER_ROTATION: string[][] = [
  ['Mix Veg', 'Roti', 'Rice', 'Salad'],
  ['Aloo Gobi', 'Roti', 'Jeera Rice', 'Curd'],
  ['Dal Tadka', 'Roti', 'Rice', 'Salad'],
  ['Bhindi Masala', 'Roti', 'Rice', 'Curd'],
  ['Veg Kofta', 'Roti', 'Rice', 'Salad'],
  ['Paneer Bhurji', 'Roti', 'Rice', 'Salad'],
  ['Chana Masala', 'Roti', 'Jeera Rice', 'Salad'],
  ['Lauki Kofta', 'Roti', 'Rice', 'Curd'],
  ['Aloo Matar', 'Roti', 'Rice', 'Salad'],
  ['Paneer Butter Masala', 'Roti', 'Rice', 'Salad'],
];
const BREAKFAST_ROTATION: string[][] = [
  ['Poha', 'Boiled Egg', 'Banana', 'Tea'],
  ['Idli', 'Sambar', 'Coconut Chutney', 'Tea'],
  ['Aloo Paratha', 'Curd', 'Pickle', 'Milk'],
  ['Upma', 'Banana', 'Boiled Egg', 'Coffee'],
];
const SNACKS_ROTATION: string[][] = [
  ['Samosa', 'Chai'],
  ['Vada Pav', 'Chai'],
  ['Bread Pakora', 'Coffee'],
  ['Masala Dosa', 'Filter Coffee'],
];

function seedMenus(): MessMenu[] {
  const menus: MessMenu[] = [];
  for (let offset = -10; offset <= 4; offset++) {
    const dateKey = dateKeyOf(demoAt(offset, 12));
    menus.push({ dateKey, meal: 'breakfast', dishes: BREAKFAST_ROTATION[(offset + 10) % BREAKFAST_ROTATION.length] });
    menus.push({ dateKey, meal: 'lunch', dishes: LUNCH_BY_OFFSET[offset] ?? LUNCH_BY_OFFSET['1'] });
    menus.push({ dateKey, meal: 'snacks', dishes: SNACKS_ROTATION[(offset + 10) % SNACKS_ROTATION.length] });
    menus.push({ dateKey, meal: 'dinner', dishes: offset === -1 ? ['Paneer Butter Masala', 'Roti', 'Rice', 'Salad'] : DINNER_ROTATION[(offset + 10) % DINNER_ROTATION.length] });
  }
  return menus;
}

const DAL_NEG = [
  'Dal Rice again? The dal was watery and had no salt.',
  'Third time this week the dal tasted the same. No variety.',
  'Dal was cold and tasteless today, and the roti was hard.',
  'Same dal-rice lunch, nothing on the plate worth eating.',
];
const GENERIC_NEG = [
  'Lunch was cold and bland today.',
  'Portion was too small and there was no variety.',
  'Food ran out by the time I reached the mess.',
  'Sabzi was undercooked and the roti was cold.',
];
const POSITIVE = [
  'Dinner was hot and well made today.',
  'Paneer was fresh and the roti came straight off the tawa.',
  'Good variety today, enjoyed the meal.',
  'Portion was generous and the queue moved fast.',
];

const round1 = (n: number) => Math.round(Math.max(-1, Math.min(1, n)) * 10) / 10;

function seedFeedback(): FeedbackEntry[] {
  const rnd = mulberry32(20261215);
  const out: FeedbackEntry[] = [];
  let fid = 0;
  for (let offset = -6; offset <= -1; offset++) {
    for (const hostel of HOSTELS) {
      for (const meal of MEALS) {
        const count = meal === 'lunch' ? 4 : meal === 'dinner' ? 2 : 1;
        for (let i = 0; i < count; i++) {
          let taste = rnd() * 1.5 - 0.75;
          let variety = rnd() * 1.3 - 0.65;
          const portion = rnd() * 1.2 - 0.45;
          const hygiene = 0.1 + rnd() * 0.8;
          let temperature = rnd() * 1.3 - 0.55;
          const wait = rnd() * 1.2 - 0.45;
          let text: string;
          let dishName: string | undefined;
          const badLunch = meal === 'lunch' && offset >= -2;
          if (badLunch) {
            const worst = hostel.id === 'h1';
            taste = -(worst ? 0.6 : 0.35) - rnd() * (worst ? 0.4 : 0.45);
            variety = -(worst ? 0.35 : 0.1) - rnd() * 0.45;
            temperature = -0.2 - rnd() * 0.5;
            if (taste < -0.45) {
              text = DAL_NEG[(fid + i) % DAL_NEG.length];
              dishName = 'Dal Rice';
            } else {
              text = GENERIC_NEG[(fid + i) % GENERIC_NEG.length];
            }
          } else if (meal === 'dinner' && offset === -1) {
            taste = 0.4 + rnd() * 0.45;
            variety = 0.2 + rnd() * 0.5;
            temperature = 0.2 + rnd() * 0.5;
            text = POSITIVE[(fid + i) % POSITIVE.length];
          } else if (taste < -0.35) {
            text = GENERIC_NEG[(fid + i) % GENERIC_NEG.length];
          } else {
            text = POSITIVE[(fid + i) % POSITIVE.length];
          }
          const hour = meal === 'breakfast' ? 8 : meal === 'lunch' ? 13 : meal === 'snacks' ? 17 : 20;
          out.push({
            id: `fb-${++fid}`,
            ts: demoAt(offset, hour, 15 + i * 7),
            meal,
            hostelId: hostel.id,
            aspects: {
              taste: round1(taste), portion: round1(portion), variety: round1(variety),
              hygiene: round1(hygiene), temperature: round1(temperature), wait: round1(wait),
            },
            text,
            dish: dishName,
          });
        }
      }
    }
  }
  return out;
}

function seedAttendance(): AttendanceRecord[] {
  const rnd = mulberry32(77123);
  const out: AttendanceRecord[] = [];
  const h1Trend = [0, 0, 0, 0, 0.02, 0.04, 0.07, 0.09];
  const otherTrend = [0, 0, 0, 0, 0.005, 0.01, 0.015, 0.025];
  for (let offset = -8; offset <= -1; offset++) {
    for (const hostel of HOSTELS) {
      for (const meal of MEALS) {
        let skip = BASE_SKIP[meal] + (rnd() - 0.5) * 0.03;
        if (meal === 'lunch') skip += (hostel.id === 'h1' ? h1Trend : otherTrend)[offset + 8];
        if (meal === 'dinner' && offset >= -1) skip = Math.max(0.05, skip - 0.02);
        const share = meal === 'breakfast' ? 0.42 : meal === 'snacks' ? 0.3 : 1;
        const baseline = Math.round(hostel.residents * share);
        out.push({
          dateKey: dateKeyOf(demoAt(offset, 12)), hostelId: hostel.id, meal,
          served: Math.round(baseline * (1 - skip)), baseline,
        });
      }
    }
  }
  return out;
}

function seedCalendar(): CalendarFlag[] {
  return [
    { dateKey: dateKeyOf(demoAt(-1, 12)), label: 'Exam eve: late-night study orders', weight: 0.03 },
    { dateKey: dateKeyOf(demoAt(0, 12)), label: 'Exam week starts tomorrow', weight: 0.06 },
    { dateKey: dateKeyOf(demoAt(1, 12)), label: 'End-sem exams', weight: 0.07 },
    { dateKey: dateKeyOf(demoAt(2, 12)), label: 'End-sem exams', weight: 0.07 },
    { dateKey: dateKeyOf(demoAt(3, 12)), label: 'End-sem exams', weight: 0.07 },
  ];
}

function seedWindows(): MealWindow[] {
  const day = dateKeyOf(demoAt(0, 12));
  return [
    {
      id: 'w_breakfast', dateKey: day, meal: 'breakfast',
      opensAt: demoAt(0, 7, 40), closesAt: demoAt(0, 8, 20), serviceAt: demoAt(0, 8, 30),
      capacity: 60, priceCeiling: 70, restaurantIds: ['r1'], gateIds: ['g1', 'g2'], manual: null,
      note: 'Breakfast is low-risk, so the window stays small.',
    },
    {
      id: 'w_lunch', dateKey: day, meal: 'lunch',
      opensAt: demoAt(0, 11, 30), closesAt: demoAt(0, 12, 15), serviceAt: demoAt(0, 12, 30),
      capacity: 120, priceCeiling: 120, restaurantIds: ['r1', 'r2', 'r3'], gateIds: ['g1', 'g2'], manual: null,
      note: 'Opened because lunch skip risk crossed 45% in every hostel and touched 59% at Kaveri.',
    },
    {
      id: 'w_snacks', dateKey: day, meal: 'snacks',
      opensAt: demoAt(0, 16, 30), closesAt: demoAt(0, 17, 10), serviceAt: demoAt(0, 17, 20),
      capacity: 80, priceCeiling: 80, restaurantIds: ['r1', 'r2'], gateIds: ['g1', 'g2'], manual: null,
      note: 'Evening window is capped; snacks are an impulse buy, not a meal.',
    },
    {
      id: 'w_dinner', dateKey: day, meal: 'dinner',
      opensAt: demoAt(0, 19, 30), closesAt: demoAt(0, 20, 10), serviceAt: demoAt(0, 20, 20),
      capacity: 140, priceCeiling: 130, restaurantIds: ['r1', 'r3'], gateIds: ['g1', 'g2'], manual: null,
      note: 'Dinner risk is lower, so the window waits until the evening board is posted.',
    },
  ];
}

function seedOrders(): Order[] {
  return [
    {
      id: 'MM-1001', code: '482913', windowId: 'past-1', windowLabel: 'Lunch · Fri 11 Dec',
      restaurantId: 'r3', studentName: STUDENT.name, hostelId: 'h1', gateId: 'g1',
      items: [{ dishId: 'd301', name: 'Rajma Rice Bowl', price: 95, qty: 1 }],
      total: 95, status: 'completed', placedAt: demoAt(-4, 11, 52), rated: true,
    },
    {
      id: 'MM-1002', code: '731205', windowId: 'past-2', windowLabel: 'Lunch · Sat 12 Dec',
      restaurantId: 'r1', studentName: STUDENT.name, hostelId: 'h1', gateId: 'g1',
      items: [{ dishId: 'd101', name: 'Ghee Podi Dosa', price: 89, qty: 1 }, { dishId: 'd104', name: 'Filter Coffee', price: 25, qty: 1 }],
      total: 114, status: 'completed', placedAt: demoAt(-3, 11, 44), rated: true,
    },
    {
      id: 'MM-1003', code: '905114', windowId: 'past-3', windowLabel: 'Dinner · Mon 14 Dec',
      restaurantId: 'r3', studentName: STUDENT.name, hostelId: 'h1', gateId: 'g1',
      items: [{ dishId: 'd302', name: 'Paneer Makhani Bowl', price: 105, qty: 1 }, { dishId: 'd304', name: 'Gulab Jamun (2 pc)', price: 25, qty: 1 }],
      total: 130, status: 'completed', placedAt: demoAt(-1, 19, 41), rated: true,
    },
  ];
}

function seedHistory(): HistoryPoint[] {
  const spec: Array<[number, MealId, string, number, number, number, number, number, number]> = [
    [-6, 'lunch', 'r1', 0.34, 0.31, 28, 2590, 96, 17.5],
    [-6, 'dinner', 'r1', 0.29, 0.27, 22, 2180, 95, 18.2],
    [-5, 'lunch', 'r2', 0.41, 0.37, 31, 2870, 94, 16.8],
    [-5, 'dinner', 'r3', 0.33, 0.35, 19, 1910, 97, 17.1],
    [-4, 'lunch', 'r3', 0.38, 0.33, 24, 2290, 95, 17.4],
    [-4, 'dinner', 'r1', 0.31, 0.30, 21, 2050, 96, 17.9],
    [-3, 'lunch', 'r1', 0.44, 0.39, 33, 3110, 92, 17.2],
    [-3, 'dinner', 'r2', 0.36, 0.31, 25, 2620, 95, 17.6],
    [-2, 'lunch', 'r2', 0.49, 0.43, 30, 2760, 93, 16.9],
    [-2, 'dinner', 'r3', 0.34, 0.36, 20, 2010, 96, 17.3],
    [-1, 'lunch', 'r3', 0.55, 0.48, 35, 3390, 94, 16.4],
    [-1, 'dinner', 'r1', 0.32, 0.28, 26, 2540, 97, 17.0],
  ];
  return spec.map(([offset, meal, restaurantId, predictedRisk, actualSkip, orders, gmv, onTimePct, costPerOrder], i) => ({
    id: `hist-${i + 1}`,
    ts: demoAt(offset, meal === 'lunch' ? 12 : 20, 30),
    meal, restaurantId, predictedRisk, actualSkip, orders, gmv, onTimePct, costPerOrder,
  }));
}

/** Sampled student votes for today so every tally starts with a believable crowd signal. */
function seedVotes(): MealVote[] {
  const rnd = mulberry32(45601);
  const dateKey = dateKeyOf(demoAt(0, 12));
  const out: MealVote[] = [];
  let vid = 0;
  for (const meal of MEALS) {
    for (const hostel of HOSTELS) {
      const n = 12 + Math.floor(rnd() * 9);
      let pSkip = BASE_SKIP[meal] + hostel.tilt;
      if (meal === 'lunch' && hostel.id === 'h1') pSkip += 0.26;
      if (meal === 'lunch' && hostel.id !== 'h1') pSkip += 0.08;
      if (meal === 'dinner') pSkip -= 0.03;
      for (let i = 0; i < n; i++) {
        const r = rnd();
        const choice = r < pSkip ? 'skip' : r < pSkip + (1 - pSkip) * 0.78 ? 'eat' : 'unsure';
        out.push({
          id: `vote-${++vid}`,
          dateKey,
          meal,
          hostelId: hostel.id,
          studentName: `Verified student ${vid}`,
          choice,
          ts: demoAt(0, meal === 'breakfast' ? 7 : meal === 'lunch' ? 10 : meal === 'snacks' ? 16 : 18, 5 + (vid % 50)),
        });
      }
    }
  }
  return out;
}

function seedNotifications(): CampusNotification[] {
  return [
    {
      id: 'ntf-1', title: 'Lunch window is open', body: 'Order until 12:15 pm. Pickup from 12:30 pm at your CampusDrop gate.',
      ts: demoAt(0, 11, 30), read: false, kind: 'window',
    },
    {
      id: 'ntf-2', title: 'Mess Pulse: lunch looks rough at Kaveri', body: 'Skip risk crossed 55%. Vote now to sharpen today’s forecast and the lunch window.',
      ts: demoAt(0, 11, 5), read: false, kind: 'vote',
    },
    {
      id: 'ntf-3', title: 'Order MM-1003 was collected', body: 'Paneer Makhani Bowl + Gulab Jamun from Bowl & Byte. Thanks for rating it.',
      ts: demoAt(-1, 20, 18), read: true, kind: 'order',
    },
    {
      id: 'ntf-4', title: 'CampusDrop: new Library porch lockers', body: 'Instamart pickups now have a dedicated locker bay under the library portico.',
      ts: demoAt(-1, 18, 0), read: true, kind: 'drop',
    },
  ];
}

export function createInitialState(): AppState {
  return {
    simNow: demoAt(0, 11, 36),
    onboarded: false,
    profile: { ...DEFAULT_PROFILE, notifications: { ...DEFAULT_PROFILE.notifications } },
    students: CAMPUS_STUDENTS,
    orders: seedOrders(),
    waves: [],
    windows: seedWindows(),
    restaurants: seedRestaurants(),
    feedback: seedFeedback(),
    messMenus: seedMenus(),
    attendance: seedAttendance(),
    calendar: seedCalendar(),
    history: seedHistory(),
    votes: seedVotes(),
    pickupPoints: PICKUP_POINTS.map((p) => ({ ...p })),
    notifications: seedNotifications(),
    foodCart: { restaurantId: null, items: [] },
    instamartCart: [],
  };
}
