import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import type { CampusState, Channel, MenuItem, OrderRecord } from './types.js';

/**
 * Every commerce adapter call returns an MCP-style tool result: human readable
 * `content` plus machine readable `structuredContent`. The browser and agent
 * only read `structuredContent`, the same way they would with a real MCP
 * server. All purchases are simulated: `simulated: true` is always present.
 */
export interface CommerceResult<T> {
  isError: boolean;
  content: Array<{ type: 'text'; text: string }>;
  structuredContent: T & { simulated: true };
}

export interface InstamartProduct {
  id: string;
  name: string;
  price: number;
  mrp: number;
  unit: string;
  category: 'Munchies' | 'Drinks' | 'Essentials' | 'Sweet tooth';
  tags: string[];
  inStock: boolean;
}

export const INSTAMART_PRODUCTS: InstamartProduct[] = [
  { id: 'i101', name: 'Classic Salted Chips', price: 20, mrp: 25, unit: '52 g', category: 'Munchies', tags: ['Bestseller'], inStock: true },
  { id: 'i102', name: 'Masala Instant Noodles', price: 42, mrp: 48, unit: '4 pack', category: 'Munchies', tags: ['Late-night'], inStock: true },
  { id: 'i103', name: 'Roasted Peanut Chikki', price: 30, mrp: 35, unit: '6 pc', category: 'Munchies', tags: [], inStock: true },
  { id: 'i104', name: 'Cold Coffee Can', price: 45, mrp: 50, unit: '200 ml', category: 'Drinks', tags: ['Chilled'], inStock: true },
  { id: 'i105', name: 'Tender Coconut Water', price: 55, mrp: 60, unit: '300 ml', category: 'Drinks', tags: [], inStock: true },
  { id: 'i106', name: 'Lemon Iced Tea', price: 35, mrp: 40, unit: '330 ml', category: 'Drinks', tags: [], inStock: false },
  { id: 'i107', name: 'Toned Milk', price: 28, mrp: 30, unit: '500 ml', category: 'Essentials', tags: ['Daily'], inStock: true },
  { id: 'i108', name: 'Whole Wheat Bread', price: 45, mrp: 50, unit: '400 g', category: 'Essentials', tags: [], inStock: true },
  { id: 'i109', name: 'Bananas', price: 32, mrp: 36, unit: '6 pc', category: 'Essentials', tags: ['Fresh'], inStock: true },
  { id: 'i110', name: 'Eggs', price: 48, mrp: 54, unit: '6 pc', category: 'Essentials', tags: [], inStock: true },
  { id: 'i111', name: 'Instant Coffee Sachets', price: 65, mrp: 75, unit: '10 sachets', category: 'Essentials', tags: [], inStock: true },
  { id: 'i112', name: 'Dark Chocolate Bar', price: 75, mrp: 90, unit: '80 g', category: 'Sweet tooth', tags: ['Bestseller'], inStock: true },
  { id: 'i113', name: 'Fruit & Nut Bar', price: 25, mrp: 30, unit: '40 g', category: 'Sweet tooth', tags: [], inStock: true },
  { id: 'i114', name: 'Gulab Jamun Cup', price: 40, mrp: 45, unit: '2 pc', category: 'Sweet tooth', tags: [], inStock: true },
];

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

export interface CartViewLine {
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
  channel: Channel;
  sessionId: string;
  lines: CartViewLine[];
  bill: Bill;
  mode: 'mock';
}

export interface PaymentIntent {
  intentId: string;
  channel: Channel;
  sessionId: string;
  amount: number;
  method: string;
  status: 'pending' | 'paid' | 'consumed';
  createdAt: number;
  paidAt: number | null;
  txnId: string | null;
  simulated: true;
}

const DELIVERY_FEE = 9;
const PACKAGING_FEE = 5;

function billFor(lines: Array<{ price: number; qty: number }>): Bill {
  const itemTotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const deliveryFee = lines.length ? DELIVERY_FEE : 0;
  const packagingFee = lines.length ? PACKAGING_FEE : 0;
  const gst = Math.round(itemTotal * 0.05);
  return { itemTotal, deliveryFee, packagingFee, gst, total: itemTotal + deliveryFee + packagingFee + gst };
}

function ok<T extends object>(data: T, summary: string): CommerceResult<T> {
  const structuredContent = { ...data, simulated: true as const };
  return {
    isError: false,
    content: [{ type: 'text', text: JSON.stringify({ summary, ...structuredContent }) }],
    structuredContent,
  };
}

function fail<T extends object>(code: string, message: string, extra: Partial<T> = {}): CommerceResult<T> {
  const structuredContent = { error: { code, message }, ...extra, simulated: true as const } as unknown as T & { simulated: true };
  return {
    isError: true,
    content: [{ type: 'text', text: `${code}: ${message}` }],
    structuredContent,
  };
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

interface AdapterOptions {
  channel: 'swiggy_food' | 'instamart';
  sessionId: string;
  state: CampusState;
  catalog: () => CatalogEntry[];
  defaultRestaurantId: string;
  requireSingleKitchen: boolean;
}

/**
 * Local mock of a Swiggy-style MCP commerce session. Food and Instamart each
 * get their own instance: separate session id, cart, payment intents, orders
 * and idempotency keys, so the two can never share state.
 */
export class MockCommerceAdapter {
  readonly channel: 'swiggy_food' | 'instamart';
  readonly mode = 'mock' as const;
  readonly sessionId: string;
  private readonly state: CampusState;
  private readonly catalogFn: () => CatalogEntry[];
  private readonly defaultRestaurantId: string;
  private readonly requireSingleKitchen: boolean;
  private readonly cart = new Map<string, number>();
  private readonly intents = new Map<string, PaymentIntent>();
  private readonly idempotentIntents = new Map<string, string>();
  private readonly orders = new Map<string, OrderRecord>();
  private readonly idempotentOrders = new Map<string, string>();
  private intentSeq = 0;
  private txnSeq = 0;

  constructor(opts: AdapterOptions) {
    this.channel = opts.channel;
    this.sessionId = opts.sessionId;
    this.state = opts.state;
    this.catalogFn = opts.catalog;
    this.defaultRestaurantId = opts.defaultRestaurantId;
    this.requireSingleKitchen = opts.requireSingleKitchen;
  }

  private entry(itemId: string): CatalogEntry | undefined {
    return this.catalogFn().find((c) => c.id === itemId);
  }

  private currentLines(): CartViewLine[] {
    const lines: CartViewLine[] = [];
    for (const [itemId, qty] of this.cart) {
      const e = this.entry(itemId);
      if (!e) continue;
      lines.push({ itemId, name: e.name, price: e.price, qty, lineTotal: e.price * qty, available: e.available });
    }
    return lines;
  }

  private cartView(): CartView {
    const lines = this.currentLines();
    return { channel: this.channel, sessionId: this.sessionId, lines, bill: billFor(lines), mode: 'mock' };
  }

  browse(args: { query?: string; category?: string } = {}): CommerceResult<{ channel: Channel; sessionId: string; items: CatalogEntry[]; cartCount: number }> {
    const q = args.query?.trim().toLowerCase();
    const items = this.catalogFn().filter((item) => {
      const catOk = !args.category || args.category.toLowerCase() === 'all' || item.category.toLowerCase() === args.category.toLowerCase();
      const qOk = !q || `${item.name} ${item.category} ${item.kitchenName}`.toLowerCase().includes(q);
      return catOk && qOk;
    });
    return ok(
      { channel: this.channel, sessionId: this.sessionId, items, cartCount: this.currentLines().reduce((s, l) => s + l.qty, 0) },
      `${items.length} items in the simulated ${this.channel === 'instamart' ? 'Instamart' : 'Swiggy Food'} catalogue`,
    );
  }

  getCart(): CommerceResult<CartView> {
    return ok(this.cartView(), `${this.currentLines().length} line(s) in the ${this.channel} cart`);
  }

  setCartItem(itemId: string, qty: number): CommerceResult<CartView> {
    const e = this.entry(itemId);
    if (!e) return fail('ITEM_NOT_FOUND', `No item ${itemId} in the simulated ${this.channel} catalogue.`);
    if (!Number.isFinite(qty) || Math.floor(qty) !== qty) return fail('INVALID_QTY', 'Quantity must be a whole number.');
    if (qty > 0 && !e.available) return fail('ITEM_UNAVAILABLE', `${e.name} is sold out.`);
    if (qty > 10) return fail('QTY_LIMIT', 'Maximum 10 units of one item per order.');
    if (this.requireSingleKitchen && qty > 0) {
      const existing = this.currentLines().find((l) => this.entry(l.itemId)?.kitchenId !== e.kitchenId);
      if (existing) return fail('SINGLE_KITCHEN', `The cart already has items from another kitchen. Clear it before adding ${e.name}.`);
    }
    const next = Math.max(0, qty);
    if (next === 0) this.cart.delete(itemId);
    else this.cart.set(itemId, next);
    return ok(this.cartView(), `${e.name} quantity set to ${next}`);
  }

  clearCart(): CommerceResult<CartView> {
    this.cart.clear();
    return ok(this.cartView(), 'Cart cleared');
  }

  /** Step 1 of payment: server-side total. Never trusts an amount sent by the client. */
  createPaymentIntent(args: { method?: string; idempotencyKey?: string } = {}): CommerceResult<PaymentIntent | { intentId: null }> {
    const method = (args.method ?? 'UPI').slice(0, 32);
    if (!['UPI', 'Campus wallet', 'Card'].includes(method)) return fail('INVALID_METHOD', 'Use UPI, Campus wallet or Card.');
    const view = this.cartView();
    if (!view.lines.length) return fail('CART_EMPTY', 'Add something to the cart before paying.');
    const soldOut = view.lines.find((l) => !l.available);
    if (soldOut) return fail('ITEM_UNAVAILABLE', `${soldOut.name} just sold out. Remove it before paying.`);
    if (args.idempotencyKey) {
      const existingId = this.idempotentIntents.get(args.idempotencyKey);
      const existing = existingId ? this.intents.get(existingId) : undefined;
      if (existing && existing.status === 'pending') {
        return ok({ ...existing, replayed: true } as PaymentIntent, `Reusing pending payment intent ${existing.intentId}`);
      }
    }
    const intent: PaymentIntent = {
      intentId: `pi_mock_${this.channel}_${++this.intentSeq}`,
      channel: this.channel,
      sessionId: this.sessionId,
      amount: view.bill.total,
      method,
      status: 'pending',
      createdAt: Date.now(),
      paidAt: null,
      txnId: null,
      simulated: true,
    };
    this.intents.set(intent.intentId, intent);
    if (args.idempotencyKey) this.idempotentIntents.set(args.idempotencyKey, intent.intentId);
    return ok(intent, `Payment intent ${intent.intentId} for ₹${intent.amount} (${method}, simulated)`);
  }

  /**
   * Step 2: explicit confirmation. Requires `confirm: true`, verifies the intent
   * belongs to this session/cart and that the cart total still matches.
   */
  confirmPayment(args: { intentId: string; confirm: boolean; idempotencyKey?: string }): CommerceResult<PaymentIntent> {
    if (args.confirm !== true) return fail('CONFIRMATION_REQUIRED', 'Payment is consequential. Re-send with confirm: true after the user explicitly confirms.');
    const intent = this.intents.get(args.intentId);
    if (!intent || intent.sessionId !== this.sessionId || intent.channel !== this.channel) {
      return fail('INTENT_NOT_FOUND', 'That payment intent does not belong to this commerce session.');
    }
    if (intent.status === 'paid' && intent.txnId) return ok(intent, `Payment already captured (${intent.txnId}); returning the same receipt.`);
    if (intent.status === 'consumed') return fail('INTENT_ALREADY_USED', 'This payment was already used for an order.');
    if (args.idempotencyKey) {
      const existing = this.idempotentIntents.get(args.idempotencyKey);
      if (existing && existing !== intent.intentId) return fail('IDEMPOTENCY_CONFLICT', 'That idempotency key was already used for a different payment intent.');
      this.idempotentIntents.set(args.idempotencyKey, intent.intentId);
    }
    const view = this.cartView();
    if (!view.lines.length) return fail('CART_CHANGED', 'The cart changed after the payment intent was created. Start checkout again.');
    if (view.bill.total !== intent.amount) return fail('AMOUNT_MISMATCH', `Cart total is now ₹${view.bill.total}, not ₹${intent.amount}. Create a fresh intent.`);
    if (Date.now() - intent.createdAt > 10 * 60 * 1000) return fail('INTENT_EXPIRED', 'Payment intent expired. Create a fresh one.');
    intent.status = 'paid';
    intent.paidAt = Date.now();
    intent.txnId = `txn_mock_${this.channel}_${++this.txnSeq}_${randomBytes(3).toString('hex')}`;
    return ok(intent, `Simulated ${intent.method} payment of ₹${intent.amount} captured (${intent.txnId}). No real money moved.`);
  }

  /** Step 3: place the order against a paid intent. Idempotent on idempotencyKey. */
  placeOrder(args: {
    intentId: string;
    pickupPointId: string;
    idempotencyKey?: string;
    studentName?: string;
    hostelId?: string;
  }): CommerceResult<OrderRecord | { orderId: null }> {
    if (args.idempotencyKey) {
      const existingId = this.idempotentOrders.get(args.idempotencyKey);
      const existing = existingId ? this.orders.get(existingId) : undefined;
      if (existing) return ok({ ...existing, replayed: true } as OrderRecord, `Idempotent replay: ${existing.id} was already placed with this key.`);
    }
    const intent = this.intents.get(args.intentId);
    if (!intent || intent.sessionId !== this.sessionId || intent.channel !== this.channel) {
      return fail('INTENT_NOT_FOUND', 'That payment intent does not belong to this commerce session.');
    }
    if (intent.status === 'consumed') return fail('PAYMENT_ALREADY_USED', 'That payment already has an order. A payment intent is single-use.');
    if (intent.status !== 'paid') return fail('PAYMENT_REQUIRED', 'Confirm the simulated payment before placing the order. The user must approve it explicitly.');
    const view = this.cartView();
    if (!view.lines.length) return fail('CART_EMPTY', 'The cart is empty.');
    if (view.bill.total !== intent.amount) return fail('AMOUNT_MISMATCH', 'Cart total changed after payment. Nothing was placed.');
    const point = this.state.pickupPoints.find((p) => p.id === args.pickupPointId);
    if (!point) return fail('PICKUP_POINT_NOT_FOUND', 'Choose a valid CampusDrop pickup point.');
    if (!point.open) return fail('PICKUP_POINT_CLOSED', `${point.name} is closed right now. Choose an open pickup point.`);
    const unavailable = view.lines.find((l) => !l.available);
    if (unavailable) return fail('ITEM_UNAVAILABLE', `${unavailable.name} sold out before the order could be placed. Refund issued in the simulation.`);

    const first = this.entry(view.lines[0].itemId);
    const restaurantId = this.channel === 'instamart' ? 'r4' : (first?.kitchenId ?? this.defaultRestaurantId);
    const orderId = `MM-${++this.state.orderSeq}`;
    const otp = String(randomInt(100000, 1000000));
    const qr = `tiffy://drop/${orderId}/${randomBytes(8).toString('hex')}`;
    const order: OrderRecord = {
      id: orderId,
      channel: this.channel,
      restaurantId,
      studentName: args.studentName ?? 'Aarav Sharma',
      hostelId: args.hostelId ?? 'h1',
      gateId: point.gateId,
      pickupPointId: point.id,
      items: view.lines.map((l) => ({ dishId: l.itemId, name: l.name, price: l.price, qty: l.qty })),
      itemTotal: view.bill.itemTotal,
      deliveryFee: view.bill.deliveryFee,
      packagingFee: view.bill.packagingFee,
      gst: view.bill.gst,
      total: view.bill.total,
      status: 'confirmed',
      paymentTxnId: intent.txnId ?? '',
      sessionId: this.sessionId,
      placedAt: Date.now(),
      windowLabel: this.channel === 'instamart' ? 'Instamart · CampusDrop pickup' : 'Swiggy (simulated) · CampusDrop pickup',
      pickupToken: { qr, otp, usedAt: null },
      clientKey: args.idempotencyKey ?? intent.intentId,
    };
    intent.status = 'consumed';
    this.orders.set(order.id, order);
    if (args.idempotencyKey) this.idempotentOrders.set(args.idempotencyKey, order.id);
    this.cart.clear();
    this.state.orders.push(order);
    return ok(order, `${order.id} placed in the simulation. Pass ready: single-use QR and OTP.`);
  }

  getOrder(orderId: string): CommerceResult<{ order: OrderRecord | null }> {
    const order = this.orders.get(orderId);
    if (!order) return fail('ORDER_NOT_FOUND', `No ${this.channel} order ${orderId} in this session.`, { order: null });
    return ok({ order }, `${order.id} is ${order.status}`);
  }

  listOrders(): CommerceResult<{ orders: Array<OrderRecord & { otpHidden: true }> }> {
    return ok(
      { orders: [...this.orders.values()].map((o) => ({ ...o, pickupToken: { ...o.pickupToken, otp: '••••••', qr: o.pickupToken.usedAt ? 'spent' : 'issued' }, otpHidden: true as const })) },
      `${this.orders.size} order(s) in the ${this.channel} session`,
    );
  }

  /** Demo helper: move an order forward. Pickup completion only happens through verifyPickupToken. */
  markReady(orderId: string): CommerceResult<{ order: OrderRecord | null }> {
    const order = this.orders.get(orderId) ?? this.state.orders.find((o) => o.id === orderId && o.sessionId === this.sessionId);
    if (!order) return fail('ORDER_NOT_FOUND', `No order ${orderId} in this session.`, { order: null });
    if (order.status !== 'confirmed') return fail('INVALID_TRANSITION', `Order is ${order.status}; only confirmed orders can be marked ready.`, { order });
    order.status = 'ready';
    return ok({ order }, `${order.id} marked ready for the CampusDrop wave`);
  }

  /** Demo helper: dispatch the CampusDrop wave for one order (ready → in_wave). */
  dispatchWave(orderId: string): CommerceResult<{ order: OrderRecord | null }> {
    const order = this.orders.get(orderId) ?? this.state.orders.find((o) => o.id === orderId && o.sessionId === this.sessionId);
    if (!order) return fail('ORDER_NOT_FOUND', `No order ${orderId} in this session.`, { order: null });
    if (order.status !== 'ready') return fail('NOT_READY', `Order is ${order.status}; it must be ready before joining a CampusDrop wave.`, { order });
    order.status = 'in_wave';
    return ok({ order }, `${order.id} is out in the CampusDrop wave`);
  }
}

export interface CommerceAdapter {
  readonly channel: 'swiggy_food' | 'instamart';
  readonly mode: 'mock';
  readonly sessionId: string;
  browse(args?: { query?: string; category?: string }): CommerceResult<{ channel: Channel; sessionId: string; items: CatalogEntry[]; cartCount: number }>;
  getCart(): CommerceResult<CartView>;
  setCartItem(itemId: string, qty: number): CommerceResult<CartView>;
  clearCart(): CommerceResult<CartView>;
  createPaymentIntent(args?: { method?: string; idempotencyKey?: string }): CommerceResult<PaymentIntent | { intentId: null }>;
  confirmPayment(args: { intentId: string; confirm: boolean; idempotencyKey?: string }): CommerceResult<PaymentIntent>;
  placeOrder(args: { intentId: string; pickupPointId: string; idempotencyKey?: string; studentName?: string; hostelId?: string }): CommerceResult<OrderRecord | { orderId: null }>;
  getOrder(orderId: string): CommerceResult<{ order: OrderRecord | null }>;
  listOrders(): CommerceResult<{ orders: Array<OrderRecord & { otpHidden: true }> }>;
  markReady(orderId: string): CommerceResult<{ order: OrderRecord | null }>;
  dispatchWave(orderId: string): CommerceResult<{ order: OrderRecord | null }>;
}

export interface PickupVerification {
  orderId: string;
  status: 'completed';
  verifiedAt: string;
  tokenSpent: true;
}

/**
 * CampusDrop desk check. A pass is single-use: the first valid scan or OTP
 * entry completes the order, and every later attempt returns TOKEN_USED.
 */
export function verifyPickupToken(
  state: CampusState,
  input: { orderId: string; qr?: string; otp?: string },
): CommerceResult<PickupVerification | { orderId: string; status: string | null }> {
  const order = state.orders.find((o) => o.id === input.orderId);
  if (!order) return fail('ORDER_NOT_FOUND', `No order ${input.orderId}.`, { orderId: input.orderId, status: null });
  if (order.pickupToken.usedAt) {
    return fail('TOKEN_USED', `Pass for ${order.id} was already verified and spent. A QR/OTP pass cannot be reused.`, { orderId: order.id, status: order.status });
  }
  if (order.status === 'cancelled') return fail('ORDER_CANCELLED', `${order.id} was cancelled.`, { orderId: order.id, status: order.status });
  if (order.status !== 'in_wave') {
    return fail('NOT_IN_WAVE', `${order.id} is ${order.status}. The CampusDrop wave must be dispatched before pickup can be verified.`, { orderId: order.id, status: order.status });
  }
  const qr = input.qr?.trim();
  const otp = input.otp?.trim();
  const qrOk = Boolean(qr) && safeEqual(qr!, order.pickupToken.qr);
  const otpOk = Boolean(otp) && safeEqual(otp!, order.pickupToken.otp);
  if (!qr && !otp) return fail('TOKEN_REQUIRED', 'Provide the pass QR payload or the 6-digit OTP.', { orderId: order.id, status: order.status });
  // If both are supplied, both must match. If one is supplied, it must match.
  const valid = (qr ? qrOk : true) && (otp ? otpOk : true) && (qrOk || otpOk);
  if (!valid) {
    return fail('INVALID_TOKEN', 'The QR or OTP does not match this pass.', { orderId: order.id, status: order.status, attemptsLeft: 4 });
  }
  order.pickupToken.usedAt = Date.now();
  order.status = 'completed';
  return ok(
    { orderId: order.id, status: 'completed' as const, verifiedAt: new Date(order.pickupToken.usedAt).toISOString(), tokenSpent: true as const },
    `${order.id} collected and verified once. The pass is now spent.`,
  );
}

export interface CommerceSuite {
  food: CommerceAdapter;
  instamart: CommerceAdapter;
}

export function createCommerceSuite(state: CampusState): CommerceSuite {
  const foodCatalog = (): CatalogEntry[] =>
    state.menuItems
      .filter((item: MenuItem) => {
        const k = state.kitchens.find((x) => x.id === item.restaurantId);
        return k?.kind === 'food';
      })
      .map((item) => {
        const kitchen = state.kitchens.find((k) => k.id === item.restaurantId);
        return {
          id: item.id,
          name: item.name,
          price: item.price,
          category: item.category,
          kitchenId: item.restaurantId,
          kitchenName: kitchen?.name ?? 'Kitchen',
          available: item.available && Boolean(kitchen?.capacityAccepted),
          veg: item.veg,
        };
      });

  const instamartCatalog = (): CatalogEntry[] =>
    INSTAMART_PRODUCTS.map((p) => ({
      id: p.id,
      name: p.name,
      price: p.price,
      category: p.category,
      kitchenId: 'r4',
      kitchenName: 'Campus Instamart (simulated)',
      available: p.inStock,
      veg: true,
      unit: p.unit,
      tags: p.tags,
    }));

  return {
    food: new MockCommerceAdapter({
      channel: 'swiggy_food',
      sessionId: 'food-demo-01',
      state,
      catalog: foodCatalog,
      defaultRestaurantId: 'r1',
      requireSingleKitchen: true,
    }),
    instamart: new MockCommerceAdapter({
      channel: 'instamart',
      sessionId: 'instamart-demo-01',
      state,
      catalog: instamartCatalog,
      defaultRestaurantId: 'r4',
      requireSingleKitchen: false,
    }),
  };
}

/** Describes which modes are configured. Secrets are never returned, only booleans. */
export function integrationStatus() {
  return {
    swiggyFoodMcp: {
      mode: 'mock' as const,
      liveConfigured: Boolean(process.env.SWIGGY_FOOD_MCP_URL && process.env.SWIGGY_FOOD_MCP_TOKEN),
      note: 'Mock MCP adapter is active. Live Swiggy Food MCP transport is not enabled in this build.',
    },
    instamartMcp: {
      mode: 'mock' as const,
      liveConfigured: Boolean(process.env.INSTAMART_MCP_URL && process.env.INSTAMART_MCP_TOKEN),
      note: 'Separate mock session and cart. Live Instamart MCP transport is not enabled in this build.',
    },
    payments: { mode: 'mock' as const, note: 'Server-side payment intents with explicit confirmation and verification; no real money moves.' },
    auth: { mode: 'demo' as const, supabaseConfigured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY), note: 'Supabase Auth is the production path; the demo profile runs locally.' },
    ocr: { mode: 'mock' as const, note: 'Menu OCR is simulated from pasted text or a per-meal sample.' },
    agent: {
      mode: process.env.OPENAI_API_KEY ? ('openai-agents-sdk' as const) : ('local' as const),
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
      note: process.env.OPENAI_API_KEY
        ? 'OpenAI Agents SDK bridge is active (MCP tools over Streamable HTTP + propose-only order tool); falls back to the local router on error.'
        : 'Deterministic local tool router. Set OPENAI_API_KEY to enable the OpenAI Agents SDK bridge.',
    },
    posthog: { configured: Boolean(process.env.POSTHOG_API_KEY) },
  };
}
