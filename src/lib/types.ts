export type MealId = 'breakfast' | 'lunch' | 'snacks' | 'dinner';
export type Aspect = 'taste' | 'portion' | 'variety' | 'hygiene' | 'temperature' | 'wait';
export type Role = 'student' | 'ops' | 'restaurant' | 'admin';
export type VoteChoice = 'eat' | 'skip' | 'unsure';
export type DietPref = 'veg' | 'nonveg' | 'vegan' | 'jain';
export type SpicePref = 'mild' | 'medium' | 'spicy';
export type OrderChannel = 'window' | 'swiggy_food' | 'instamart';

export interface Hostel {
  id: string;
  name: string;
  residents: number;
  gateId: string;
  walkMin: number;
  /** Fixed effect for the forecast model, in log-odds. */
  tilt: number;
}

export interface Gate {
  id: string;
  name: string;
  landmark: string;
}

export interface Dish {
  id: string;
  name: string;
  price: number;
  veg: boolean;
  category: 'main' | 'side' | 'drink' | 'dessert' | 'combo';
  prepMin: number;
  /** Share of this kitchen's expected orders. */
  mix: number;
  tags: string[];
  available: boolean;
}

export interface Restaurant {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  prepMin: number;
  capacity: number;
  capacityAccepted: boolean;
  dishes: Dish[];
  /** Campus kitchens serve food; the Instamart catalogue is simulated separately. */
  kind?: 'food' | 'instamart';
}

export interface StudentProfile {
  name: string;
  phone: string;
  year: string;
  hostelId: string;
  gateId: string;
  dietary: DietPref;
  spice: SpicePref;
  notifications: {
    windows: boolean;
    orders: boolean;
    votes: boolean;
    drop: boolean;
  };
}

export interface StudentRecord {
  id: string;
  name: string;
  hostelId: string;
  year: string;
  phone: string;
  dietary: DietPref;
}

export interface MealVote {
  id: string;
  dateKey: string;
  meal: MealId;
  hostelId: string;
  studentName: string;
  choice: VoteChoice;
  ts: number;
}

export interface PickupPoint {
  id: string;
  name: string;
  gateId: string;
  landmark: string;
  capacity: number;
  open: boolean;
  instructions: string;
}

export interface CampusNotification {
  id: string;
  title: string;
  body: string;
  ts: number;
  read: boolean;
  kind: 'window' | 'order' | 'vote' | 'drop' | 'system';
}

export interface CartLine {
  dishId: string;
  qty: number;
}

export interface FoodCart {
  restaurantId: string | null;
  items: CartLine[];
}

export interface PaymentRecord {
  method: string;
  status: 'paid' | 'pending' | 'refunded';
  txnId: string;
  simulated: boolean;
}

export interface MessMenu {
  dateKey: string;
  meal: MealId;
  dishes: string[];
}

export interface FeedbackEntry {
  id: string;
  ts: number;
  meal: MealId;
  hostelId: string;
  aspects: Record<Aspect, number>;
  text: string;
  dish?: string;
}

export interface AttendanceRecord {
  dateKey: string;
  hostelId: string;
  meal: MealId;
  served: number;
  baseline: number;
}

export interface CalendarFlag {
  dateKey: string;
  label: string;
  weight: number;
}

export type WindowManual = 'open' | 'closed' | 'cancelled' | null;

export interface MealWindow {
  id: string;
  dateKey: string;
  meal: MealId;
  opensAt: number;
  closesAt: number;
  serviceAt: number;
  capacity: number;
  priceCeiling: number;
  restaurantIds: string[];
  gateIds: string[];
  manual: WindowManual;
  note: string;
}

export type ResolvedWindowStatus = 'scheduled' | 'open' | 'closed' | 'fulfilled' | 'cancelled';

export interface OrderItem {
  dishId: string;
  name: string;
  price: number;
  qty: number;
}

export type OrderStatus = 'confirmed' | 'ready' | 'in_wave' | 'completed' | 'cancelled';

export interface Order {
  id: string;
  code: string;
  windowId: string;
  windowLabel: string;
  restaurantId: string;
  studentName: string;
  hostelId: string;
  gateId: string;
  items: OrderItem[];
  /** Item subtotal (what the price ceiling and kitchen counts use). */
  total: number;
  /** Amount paid including simulated delivery, packaging and GST for Swiggy Food / Instamart orders. */
  paidTotal?: number;
  status: OrderStatus;
  placedAt: number;
  waveId?: string;
  rated?: boolean;
  channel?: OrderChannel;
  pickupPointId?: string;
  payment?: PaymentRecord;
  /** Client-generated key so a double tap cannot place the same order twice. */
  clientKey?: string;
}

export type WaveStatus = 'draft' | 'dispatched' | 'complete';

export interface Wave {
  id: string;
  windowId: string;
  gateId: string;
  orderIds: string[];
  status: WaveStatus;
  createdAt: number;
  dispatchedAt?: number;
  completedAt?: number;
}

export interface HistoryPoint {
  id: string;
  ts: number;
  meal: MealId;
  restaurantId: string;
  predictedRisk: number;
  actualSkip: number;
  orders: number;
  gmv: number;
  onTimePct: number;
  costPerOrder: number;
}

export interface AppState {
  simNow: number;
  onboarded: boolean;
  profile: StudentProfile;
  students: StudentRecord[];
  orders: Order[];
  waves: Wave[];
  windows: MealWindow[];
  restaurants: Restaurant[];
  feedback: FeedbackEntry[];
  messMenus: MessMenu[];
  attendance: AttendanceRecord[];
  calendar: CalendarFlag[];
  history: HistoryPoint[];
  votes: MealVote[];
  pickupPoints: PickupPoint[];
  notifications: CampusNotification[];
  foodCart: FoodCart;
  instamartCart: CartLine[];
}
