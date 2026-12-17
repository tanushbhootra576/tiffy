export type MealId = 'breakfast' | 'lunch' | 'snacks' | 'dinner';
export type CartChannel = 'food' | 'instamart';

export interface HealthInfo {
  ok: boolean;
  name: string;
  clock: { dateKey: string; now: string; simulated: boolean };
  integrations: Record<string, { mode?: string; configured?: boolean; note?: string }>;
}

export interface Hostel {
  id: string;
  name: string;
  residents: number;
  gate: string;
}

export interface CampusInfo {
  campus: string;
  residents: number;
  hostels: Hostel[];
  gates: Array<{ id: string; name: string; landmark: string }>;
  pickupPoints: string[];
}

export interface MessMenu {
  dateKey: string;
  meal: MealId;
  label: string;
  dishes: string[];
}

export interface VoteTally {
  meal: MealId;
  scope: string;
  eat: number;
  skip: number;
  unsure: number;
  total: number;
  skipShare: number;
  eatShare: number;
}

export interface DemandDriver {
  label: string;
  pts: number;
  kind: string;
}

export interface DemandForecast {
  meal: MealId;
  hostel: string;
  skipRisk: number;
  low: number;
  high: number;
  expectedSkips: number;
  alternativeOrders: number;
  campusRisk: number;
  recommendedWindowCapacity: number;
  drivers: DemandDriver[];
  window: { opensAt: string; closesAt: string; capacity: number } | null;
}

export interface WindowInfo {
  windowId: string;
  meal: MealId;
  label: string;
  status: 'open' | 'scheduled' | 'closed';
  opensAt: string;
  closesAt: string;
  serviceAt: string;
  capacity: number;
  slotsTaken: number;
  recommendedCapacity: number;
  risk: number;
  voteSkipShare: number;
  kitchens: string[];
}

export interface PickupPoint {
  id: string;
  name: string;
  gateId: string;
  gate: string;
  landmark: string;
  capacity: number;
  open: boolean;
  instructions: string;
}

export interface Kitchen {
  id: string;
  name: string;
  capacity: number;
  acceptingOrders: boolean;
  prepMin: number;
  rating: number;
  availableItems: number;
}

export interface CatalogEntry {
  id: string;
  name: string;
  price: number;
  category: string;
  kitchenId: string;
  kitchenName: string;
  available: boolean;
  veg?: boolean;
  unit?: string;
  tags?: string[];
}

export interface CatalogResult {
  channel: string;
  sessionId: string;
  items: CatalogEntry[];
  cartCount: number;
}

export interface CartLine {
  itemId: string;
  name: string;
  price: number;
  qty: number;
  lineTotal: number;
  available: boolean;
}

export interface Bill {
  itemTotal: number;
  deliveryFee: number;
  packagingFee: number;
  gst: number;
  total: number;
}

export interface CartView {
  channel: string;
  sessionId: string;
  lines: CartLine[];
  bill: Bill;
  mode: 'mock';
}

export interface PaymentIntent {
  intentId: string;
  amount: number;
  method: string;
  status: 'pending' | 'paid' | 'consumed';
  txnId: string | null;
}

export interface PickupToken {
  qr: string;
  otp: string;
  usedAt: number | null;
}

export interface OrderItem {
  dishId: string;
  name: string;
  price: number;
  qty: number;
}

export interface OrderRecord {
  id: string;
  channel: 'window' | 'swiggy_food' | 'instamart';
  restaurantId: string;
  studentName: string;
  pickupPointId: string | null;
  gateId: string;
  items: OrderItem[];
  itemTotal: number;
  deliveryFee: number;
  packagingFee: number;
  gst: number;
  total: number;
  status: 'confirmed' | 'ready' | 'in_wave' | 'completed' | 'cancelled';
  paymentTxnId: string;
  windowLabel: string;
  pickupToken: PickupToken;
  placedAt: number;
}

export interface AgentTrace {
  tool: string;
  args: Record<string, string | number | boolean>;
  summary: string;
  simulated: boolean;
}

export interface AgentProposal {
  id: string;
  channel: 'swiggy_food' | 'instamart';
  label: string;
  kitchenName: string;
  items: Array<{ itemId: string; name: string; price: number; qty: number }>;
  estimatedItemTotal: number;
  pickupPointId: string;
  pickupPointName: string;
  expiresAt: number;
}

export interface AgentAnswer {
  reply: string;
  tools: AgentTrace[];
  links: Array<{ label: string; href: string }>;
  confirm: AgentProposal | null;
  simulated: boolean;
  engine?: string;
}

export interface AgentConfirmResult {
  ok: boolean;
  order?: {
    id: string;
    total: number;
    channel: 'swiggy_food' | 'instamart';
    status: string;
    pickupPointId: string | null;
  };
  steps: Array<{ step: string; ok: boolean; detail: string }>;
}

export interface Profile {
  name: string;
  hostelId: string;
  hostelName: string;
  gate: string;
  diet: 'any' | 'veg' | 'vegan';
  spice: 'mild' | 'medium' | 'spicy';
}
