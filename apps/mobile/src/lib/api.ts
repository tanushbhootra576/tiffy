import type {
  AgentAnswer, AgentConfirmResult, CampusInfo, CartChannel, CartView, CatalogResult, DemandForecast, HealthInfo,
  Kitchen, MessMenu, MealId, OrderRecord, PaymentIntent, PickupPoint, VoteTally, WindowInfo,
} from './types';

export const DEFAULT_API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

export class TiffyApiError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'TiffyApiError';
    this.code = code;
  }
}

/** Shape returned by the mock Swiggy-style commerce endpoints (MCP tool result). */
interface Envelope<T> {
  isError: boolean;
  content: Array<{ type: string; text: string }>;
  structuredContent: T & { error?: { code: string; message: string } };
}

function friendlyNetworkError(err: unknown): TiffyApiError {
  if (err instanceof TiffyApiError) return err;
  const message = err instanceof Error ? err.message : String(err);
  return new TiffyApiError(
    'NETWORK',
    `Cannot reach the Tiffy server (${message}). Start it with "npm run dev" in server/ and check the server URL on the sign-in screen.`,
  );
}

export class TiffyApi {
  constructor(readonly baseUrl: string) {}

  private async fetchJson<T>(path: string, method: 'GET' | 'POST' | 'DELETE' = 'GET', body?: unknown): Promise<{ status: number; data: T }> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl.replace(/\/$/, '')}${path}`, {
        method,
        headers: body === undefined ? undefined : { 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (err) {
      throw friendlyNetworkError(err);
    }
    let data: T;
    try {
      data = (await res.json()) as T;
    } catch {
      throw new TiffyApiError('BAD_RESPONSE', `Server returned a non-JSON response (${res.status}).`);
    }
    return { status: res.status, data };
  }

  private async unwrap<T>(path: string, method: 'GET' | 'POST' | 'DELETE' = 'GET', body?: unknown): Promise<T> {
    const { status, data } = await this.fetchJson<Envelope<T>>(path, method, body);
    const sc = data?.structuredContent;
    if (status >= 400 || data?.isError || !sc) {
      const code = sc?.error?.code ?? 'REQUEST_FAILED';
      const message = sc?.error?.message ?? `Request failed (${status})`;
      throw new TiffyApiError(code, message);
    }
    return sc as T;
  }

  async health(): Promise<HealthInfo> {
    const { data } = await this.fetchJson<HealthInfo>('/api/health');
    if (!data?.ok) throw new TiffyApiError('SERVER_UNHEALTHY', 'Tiffy server is not healthy.');
    return data;
  }

  async tool<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
    const { status, data } = await this.fetchJson<{ result?: T; error?: { code: string; message: string } }>(`/api/tools/${name}`, 'POST', args);
    if (status >= 400 || data.error || data.result === undefined) {
      throw new TiffyApiError(data.error?.code ?? 'TOOL_FAILED', data.error?.message ?? `Tool ${name} failed`);
    }
    return data.result;
  }

  campusInfo(): Promise<CampusInfo> {
    return this.tool<CampusInfo>('get_campus_info');
  }

  messMenu(meal: MealId): Promise<MessMenu> {
    return this.tool<MessMenu>('get_mess_menu', { meal });
  }

  async mealVotes(meal: MealId, hostel?: string): Promise<VoteTally> {
    return this.tool<VoteTally>('get_meal_votes', hostel ? { meal, hostel } : { meal });
  }

  predictDemand(meal: MealId, hostel?: string): Promise<DemandForecast> {
    return this.tool<DemandForecast>('predict_food_demand', hostel ? { meal, hostel } : { meal });
  }

  currentWindow(meal?: MealId): Promise<WindowInfo> {
    return this.tool<WindowInfo>('recommend_meal_window', meal ? { meal } : {});
  }

  async pickupPoints(): Promise<PickupPoint[]> {
    const res = await this.tool<{ points: PickupPoint[] }>('get_campus_pickup_points');
    return res.points;
  }

  async kitchens(): Promise<Kitchen[]> {
    const res = await this.tool<{ restaurants: Kitchen[] }>('get_restaurant_capacity');
    return res.restaurants;
  }

  /* --------------------------- Agent --------------------------- */

  async ask(message: string, opts: { studentName?: string; hostelId?: string } = {}): Promise<AgentAnswer> {
    const { status, data } = await this.fetchJson<AgentAnswer & { error?: { message: string } }>('/api/agent/ask', 'POST', { message, ...opts });
    if (status >= 400 || data.error) throw new TiffyApiError('AGENT_FAILED', data.error?.message ?? 'Tiffy could not answer right now.');
    return data;
  }

  /** Explicit confirmation: the student pressed the confirm button on a proposal card. */
  async confirmOrder(confirmationId: string): Promise<AgentConfirmResult> {
    const { status, data } = await this.fetchJson<AgentConfirmResult & { error?: string }>('/api/agent/confirm', 'POST', {
      confirmationId,
      confirm: true,
    });
    if (status >= 400 || !data.ok) {
      const reason = data.error ?? 'STEP_FAILED';
      const failedStep = data.steps?.find((s) => !s.ok);
      throw new TiffyApiError(reason, failedStep?.detail ?? agentErrorText(reason));
    }
    return data;
  }

  /* ----------------------------- CampusDrop ----------------------------- */

  /**
   * Simulated desk verification. Succeeds once with the pass QR/OTP while the
   * order is in a CampusDrop wave; the server then spends the token forever.
   */
  verifyPickup(orderId: string, token: { qr?: string; otp?: string }): Promise<PickupVerification> {
    return this.unwrap<PickupVerification>('/api/pickup/verify', 'POST', { orderId, ...token });
  }

  /* ------------------- Mock commerce (MCP style) ------------------- */

  browse(channel: CartChannel, query?: string): Promise<CatalogResult> {
    const q = query ? `?q=${encodeURIComponent(query)}` : '';
    return this.unwrap<CatalogResult>(`/api/commerce/${channel}/catalog${q}`);
  }

  getCart(channel: CartChannel): Promise<CartView> {
    return this.unwrap<CartView>(`/api/commerce/${channel}/cart`);
  }

  setCartItem(channel: CartChannel, itemId: string, qty: number): Promise<CartView> {
    return this.unwrap<CartView>(`/api/commerce/${channel}/cart`, 'POST', { itemId, qty });
  }

  clearCart(channel: CartChannel): Promise<CartView> {
    return this.unwrap<CartView>(`/api/commerce/${channel}/cart`, 'DELETE');
  }

  createPaymentIntent(channel: CartChannel, method: string, idempotencyKey: string): Promise<PaymentIntent> {
    return this.unwrap<PaymentIntent>(`/api/commerce/${channel}/payment-intents`, 'POST', { method, idempotencyKey });
  }

  confirmPayment(channel: CartChannel, intentId: string, idempotencyKey: string): Promise<PaymentIntent> {
    return this.unwrap<PaymentIntent>(`/api/commerce/${channel}/payment-intents/${encodeURIComponent(intentId)}/confirm`, 'POST', {
      confirm: true,
      idempotencyKey,
    });
  }

  placeOrder(
    channel: CartChannel,
    args: { intentId: string; pickupPointId: string; idempotencyKey: string; studentName: string; hostelId: string },
  ): Promise<OrderRecord> {
    return this.unwrap<OrderRecord>(`/api/commerce/${channel}/orders`, 'POST', args);
  }

  async listOrders(channel: CartChannel): Promise<OrderRecord[]> {
    const res = await this.unwrap<{ orders: OrderRecord[] }>(`/api/commerce/${channel}/orders`);
    return res.orders;
  }

  async getOrder(channel: CartChannel, orderId: string): Promise<OrderRecord> {
    const res = await this.unwrap<{ order: OrderRecord }>(`/api/commerce/${channel}/orders/${encodeURIComponent(orderId)}`);
    return res.order;
  }

  /** Only used by the demo "advance" helper for restaurant/ops steps, never by checkout. */
  markReady(channel: CartChannel, orderId: string): Promise<{ order: OrderRecord }> {
    return this.unwrap<{ order: OrderRecord }>(`/api/commerce/${channel}/orders/${encodeURIComponent(orderId)}/ready`, 'POST', {});
  }

  dispatchWave(channel: CartChannel, orderId: string): Promise<{ order: OrderRecord }> {
    return this.unwrap<{ order: OrderRecord }>(`/api/commerce/${channel}/orders/${encodeURIComponent(orderId)}/dispatch`, 'POST', {});
  }
}

export interface PickupVerification {
  orderId: string;
  status: 'completed';
  verifiedAt: string;
  tokenSpent: true;
}

export function agentErrorText(code: string): string {
  switch (code) {
    case 'CONFIRMATION_EXPIRED':
      return 'That confirmation expired. Ask Tiffy again to prepare a fresh one.';
    case 'CONFIRMATION_NOT_FOUND':
      return 'That confirmation was already used or is no longer valid.';
    case 'CART_EMPTY':
      return 'The cart is empty.';
    case 'PICKUP_POINT_CLOSED':
      return 'The pickup point is closed right now.';
    default:
      return 'Something went wrong while placing the simulated order.';
  }
}

export function newIdempotencyKey(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
