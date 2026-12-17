export type MealId = 'breakfast' | 'lunch' | 'snacks' | 'dinner';
export type VoteChoice = 'eat' | 'skip' | 'unsure';
export type Channel = 'window' | 'swiggy_food' | 'instamart';

export interface Gate {
  id: string;
  name: string;
  landmark: string;
}

export interface Hostel {
  id: string;
  name: string;
  residents: number;
  gateId: string;
  walkMin: number;
  tilt: number;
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

export interface MenuItem {
  id: string;
  restaurantId: string;
  name: string;
  price: number;
  veg: boolean;
  category: 'main' | 'combo' | 'drink' | 'dessert';
  prepMin: number;
  tags: string[];
  available: boolean;
}

export interface Kitchen {
  id: string;
  name: string;
  cuisine: string;
  rating: number;
  prepMin: number;
  capacity: number;
  capacityAccepted: boolean;
  kind: 'food' | 'instamart';
}

export interface WindowSeed {
  id: string;
  meal: MealId;
  opensAt: number; // minutes from midnight
  closesAt: number;
  serviceAt: number;
  capacity: number;
  priceCeiling: number;
  restaurantIds: string[];
}

export interface Vote {
  dateKey: string;
  meal: MealId;
  hostelId: string;
  choice: VoteChoice;
}

export interface FeedbackEntry {
  id: string;
  meal: MealId;
  hostelId: string;
  taste: number; // -1..1
  variety: number;
  temperature: number;
  dish: string | null;
  text: string;
  dayOffset: number;
}

export interface OrderLine {
  dishId: string;
  name: string;
  price: number;
  qty: number;
}

export interface OrderRecord {
  id: string;
  channel: Channel;
  restaurantId: string;
  studentName: string;
  hostelId: string;
  gateId: string;
  pickupPointId: string | null;
  items: OrderLine[];
  itemTotal: number;
  deliveryFee: number;
  packagingFee: number;
  gst: number;
  total: number;
  status: 'confirmed' | 'ready' | 'in_wave' | 'completed' | 'cancelled';
  paymentTxnId: string;
  sessionId: string;
  placedAt: number;
  windowLabel: string;
  pickupToken: { qr: string; otp: string; usedAt: number | null };
  clientKey: string;
}

export interface CampusState {
  dateKey: string;
  nowMin: number; // simulated minutes from midnight
  hostels: Hostel[];
  pickupPoints: PickupPoint[];
  messMenus: Record<MealId, string[]>;
  kitchens: Kitchen[];
  menuItems: MenuItem[];
  votes: Vote[];
  feedback: FeedbackEntry[];
  orders: OrderRecord[];
  windows: WindowSeed[];
  orderSeq: number;
}
