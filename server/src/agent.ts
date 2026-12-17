import { randomUUID } from 'node:crypto';
import type { CampusState } from './types.js';
import { callCampusTool } from './campusTools.js';
import { MEAL_LABEL, fmtClock, getGate, getHostel, getWindow } from './campusData.js';
import type { CommerceSuite, CommerceResult } from './commerce.js';
import type { MealId } from './types.js';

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
  kitchenId: string;
  kitchenName: string;
  items: Array<{ itemId: string; name: string; price: number; qty: number }>;
  estimatedItemTotal: number;
  pickupPointId: string;
  pickupPointName: string;
  expiresAt: number;
  simulated: true;
}

export interface AgentAnswer {
  reply: string;
  tools: AgentTrace[];
  links: Array<{ label: string; href: string }>;
  confirm: AgentProposal | null;
  simulated: true;
}

export interface AgentAskOptions {
  message: string;
  studentName?: string;
  hostelId?: string;
}

interface PendingConfirmation {
  proposal: AgentProposal;
  studentName: string;
  hostelId: string;
  createdAt: number;
}

function inr(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

function mealFromText(text: string): MealId {
  if (/breakfast/i.test(text)) return 'breakfast';
  if (/snack|evening/i.test(text)) return 'snacks';
  if (/dinner|night/i.test(text)) return 'dinner';
  return 'lunch';
}

function isError<T extends object>(r: CommerceResult<T>): boolean {
  return r.isError;
}

export class TiffyAgent {
  private readonly pending = new Map<string, PendingConfirmation>();
  private readonly state: CampusState;
  private readonly commerce: CommerceSuite;

  constructor(state: CampusState, commerce: CommerceSuite) {
    this.state = state;
    this.commerce = commerce;
  }

  private tool(name: string, args: Record<string, unknown>, trace: AgentTrace[]): Record<string, unknown> {
    const result = callCampusTool(this.state, name, args);
    trace.push({
      tool: name,
      args: Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined).map(([k, v]) => [k, typeof v === 'boolean' ? (v as boolean) : typeof v === 'number' ? (v as number) : String(v)])),
      summary: this.summarise(name, result),
      simulated: true,
    });
    return result;
  }

  private summarise(name: string, result: Record<string, unknown>): string {
    switch (name) {
      case 'get_mess_menu': return `${(result.dishes as string[]).length} dishes for ${result.meal}`;
      case 'get_meal_votes': return `${result.total} votes, ${Math.round(Number(result.skipShare) * 100)}% skip`;
      case 'analyse_mess_feedback': return `${result.entries} feedback entries, taste ${result.avgTaste}`;
      case 'predict_food_demand': return `${Math.round(Number(result.skipRisk) * 100)}% skip risk at ${result.hostel}`;
      case 'recommend_meal_window': return `${result.label}: ${result.status}, ${result.slotsTaken}/${result.capacity} slots`;
      case 'get_restaurant_capacity': return `${(result.restaurants as unknown[]).length} kitchens`;
      case 'get_campus_pickup_points': return `${(result.points as unknown[]).length} pickup points`;
      case 'get_campus_info': return String(result.campus);
      case 'get_hostel_info': return `${result.name}, ${result.residents} residents`;
      case 'get_order_analytics': return `${result.orders} orders, ${inr(Number(result.gmv))} GMV`;
      default: return 'ok';
    }
  }

  private propose(
    channel: 'swiggy_food' | 'instamart',
    items: Array<{ itemId: string; name: string; price: number; qty?: number }>,
    kitchenId: string,
    kitchenName: string,
    hostelId: string,
  ): AgentProposal {
    const hostel = getHostel(this.state, hostelId);
    const preferred = this.state.pickupPoints.find((p) => p.open && (channel === 'instamart' ? p.id === 'pp3' : p.gateId === hostel.gateId))
      ?? this.state.pickupPoints.find((p) => p.open)
      ?? this.state.pickupPoints[0];
    const withQty = items.map((i) => ({ itemId: i.itemId, name: i.name, price: i.price, qty: i.qty ?? 1 }));
    return {
      id: `confirm_${randomUUID()}`,
      channel,
      label: `Order ${withQty.map((i) => i.name).join(' + ')}`,
      kitchenId,
      kitchenName,
      items: withQty,
      estimatedItemTotal: withQty.reduce((s, i) => s + i.price * i.qty, 0),
      pickupPointId: preferred.id,
      pickupPointName: preferred.name,
      expiresAt: Date.now() + 10 * 60 * 1000,
      simulated: true,
    };
  }

  /**
   * Create a confirmation-gated proposal from catalogue item ids. Used by the
   * OpenAI Agents SDK bridge's `propose_order` tool: proposing never buys
   * anything; only `confirm(id, { confirm: true })` executes the purchase.
   */
  proposeByIds(
    channel: 'swiggy_food' | 'instamart',
    requested: Array<{ itemId: string; qty?: number }>,
    opts: { studentName?: string; hostelId?: string } = {},
  ): AgentProposal | { error: string } {
    if (!requested.length) return { error: 'EMPTY_PROPOSAL' };
    const adapter = channel === 'instamart' ? this.commerce.instamart : this.commerce.food;
    const catalog = (adapter.browse({}).structuredContent as unknown as {
      items: Array<{ id: string; name: string; price: number; kitchenId: string; kitchenName: string; available: boolean }>;
    }).items;
    const items: Array<{ itemId: string; name: string; price: number; qty: number }> = [];
    for (const r of requested) {
      const entry = catalog.find((c) => c.id === r.itemId);
      if (!entry) return { error: `ITEM_NOT_FOUND: ${r.itemId}` };
      if (!entry.available) return { error: `ITEM_UNAVAILABLE: ${entry.name}` };
      const qty = Math.min(10, Math.max(1, Math.round(r.qty ?? 1)));
      items.push({ itemId: entry.id, name: entry.name, price: entry.price, qty });
    }
    const kitchenIds = new Set(items.map((i) => catalog.find((c) => c.id === i.itemId)!.kitchenId));
    if (channel === 'swiggy_food' && kitchenIds.size > 1) return { error: 'SINGLE_KITCHEN: a food order must come from one kitchen' };
    const firstEntry = catalog.find((c) => c.id === items[0].itemId)!;
    const proposal = this.propose(
      channel,
      items,
      channel === 'instamart' ? 'r4' : firstEntry.kitchenId,
      channel === 'instamart' ? 'Campus Instamart (simulated)' : firstEntry.kitchenName,
      opts.hostelId ?? 'h1',
    );
    this.pending.set(proposal.id, { proposal, studentName: opts.studentName ?? 'Aarav Sharma', hostelId: opts.hostelId ?? 'h1', createdAt: Date.now() });
    return proposal;
  }

  ask(opts: AgentAskOptions): AgentAnswer {
    const raw = opts.message.trim();
    const q = raw.toLowerCase();
    const studentName = opts.studentName ?? 'Aarav Sharma';
    const hostelId = opts.hostelId ?? 'h1';
    const meal = mealFromText(q);
    const tools: AgentTrace[] = [];
    const links: Array<{ label: string; href: string }> = [];
    if (!raw) {
      return { reply: 'Ask me about today’s mess menu, demand, a meal window, your pass, or snacks on Instamart.', tools, links, confirm: null, simulated: true };
    }

    // Instamart: separate session and cart.
    if (/instamart|chips|snack|noodle|grocer|milk|bread|essential|chocolate|cold drink|munchie/.test(q)) {
      const insta = this.commerce.instamart;
      const browse = insta.browse({});
      const items = (browse.structuredContent as unknown as { items: Array<{ id: string; name: string; price: number; unit?: string; tags?: string[]; available: boolean; category: string }> }).items;
      const words = q.split(/\s+/).filter((w) => w.length > 3);
      let matches = items.filter((p) => {
        const hay = `${p.name} ${p.category} ${(p.tags ?? []).join(' ')}`.toLowerCase();
        return words.some((w) => hay.includes(w)) || (/snack|munchie/.test(q) && p.category === 'Munchies');
      });
      if (!matches.length) matches = items.filter((p) => (p.tags ?? []).includes('Bestseller') && p.available);
      const picks = matches.filter((p) => p.available).slice(0, 4);
      tools.push({ tool: 'instamart_mcp.browse_catalog', args: { session: insta.sessionId }, summary: `${picks.length} in-stock products`, simulated: true });
      if (!picks.length) {
        return { reply: 'The simulated Instamart catalogue has nothing matching that right now.', tools, links: [{ label: 'Open Instamart', href: '#/student/instamart' }], confirm: null, simulated: true };
      }
      const first = picks[0];
      const proposal = this.propose('instamart', [{ itemId: first.id, name: first.name, price: first.price }], 'r4', 'Campus Instamart (simulated)', hostelId);
      this.pending.set(proposal.id, { proposal, studentName, hostelId, createdAt: Date.now() });
      const lines = picks.map((p) => `• ${p.name} — ${inr(p.price)} (${p.unit ?? ''})`).join('\n');
      return {
        reply: `Instamart (simulated session \`${insta.sessionId}\`) has these:\n${lines}\n\nInstamart keeps its own cart, separate from food orders. I can prepare a simulated Instamart order for ${first.name} — confirm only if you want me to place it.`,
        tools,
        links: [{ label: 'Open Instamart', href: '#/student/instamart' }],
        confirm: proposal,
        simulated: true,
      };
    }

    // Order status.
    if (/status|track|where is|my order|latest order|pass/.test(q)) {
      const analytics = this.tool('get_order_analytics', { studentName }, tools);
      const mine = analytics.myLatestOrder as { id: string; status: string; total: number; channel: string; placedAt: string } | null;
      if (!mine) {
        return {
          reply: 'You have no order in this server session yet. Start from a meal window or ask me to recommend something under ₹120.',
          tools, links: [{ label: 'Today’s windows', href: '#/student' }], confirm: null, simulated: true,
        };
      }
      const order = this.state.orders.find((o) => o.id === mine.id);
      const meta: Record<string, string> = {
        confirmed: 'the kitchen is preparing it',
        ready: 'it is packed and waiting for the CampusDrop wave',
        in_wave: 'it is out for handoff at the pickup point',
        completed: 'it was collected and the pass is now spent',
        cancelled: 'it was cancelled and refunded in the simulation',
      };
      return {
        reply: `${mine.id} is ${mine.status.replace('_', ' ')} — ${meta[mine.status] ?? mine.status}. ${inr(mine.total)} simulated via ${mine.channel === 'instamart' ? 'Instamart' : mine.channel === 'swiggy_food' ? 'Swiggy Food' : 'meal window'}${order ? `, pickup at ${order.pickupPointId ? this.state.pickupPoints.find((p) => p.id === order.pickupPointId)?.name : getGate(this.state, order.gateId).name}` : ''}.`,
        tools,
        links: [{ label: `Pass ${mine.id}`, href: `#/student/pass/${mine.id}` }, { label: 'All orders', href: '#/student/orders' }],
        confirm: null,
        simulated: true,
      };
    }

    // Pickup points.
    if (/pickup|pick up|collect|which gate|where do i|campusdrop|drop point/.test(q)) {
      const points = this.tool('get_campus_pickup_points', {}, tools) as { points: Array<{ name: string; landmark: string; capacity: number; open: boolean; gate: string }> };
      const hostel = this.tool('get_hostel_info', { hostel: hostelId }, tools);
      const open = points.points.filter((p) => p.open);
      return {
        reply: `Open CampusDrop points right now:\n${open.map((p) => `• ${p.name} — ${p.landmark} (${p.gate}, ${p.capacity} slots)`).join('\n')}\n\n${hostel.name} walks to ${hostel.gate} in about ${hostel.walkMin} minutes. Your QR pass and 6-digit OTP work once each and both expire when the wave completes.`,
        tools,
        links: [{ label: 'Your orders', href: '#/student/orders' }],
        confirm: null,
        simulated: true,
      };
    }

    // Recommendations / ordering.
    if (/recommend|suggest|hungry|what should i eat|something|under|below|order|dosa|roll|bowl|combo|coffee|jamun/.test(q)) {
      const food = this.commerce.food;
      const browse = food.browse({});
      const items = (browse.structuredContent as { items: Array<{ id: string; name: string; price: number; kitchenId: string; kitchenName: string; available: boolean; veg?: boolean }> }).items;
      const budgetMatch = q.match(/(?:under|below|within|₹)\s*₹?\s*(\d{2,3})/);
      const budget = budgetMatch ? Number(budgetMatch[1]) : 140;
      // Match the full dish name first, then a distinctive word from it ("dosa", "roll", "jamun").
      const dishWords = (name: string) => name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 4);
      const named =
        items.find((d) => d.available && q.includes(d.name.toLowerCase())) ??
        items.find((d) => d.available && dishWords(d.name).some((w) => q.includes(w)));
      const pool = named
        ? [named]
        : items
            .filter((d) => d.available && d.price <= budget)
            .sort((a, b) => (this.state.kitchens.find((k) => k.id === b.kitchenId)?.rating ?? 0) - (this.state.kitchens.find((k) => k.id === a.kitchenId)?.rating ?? 0) || b.price - a.price);
      const picks: typeof pool = [];
      const seenKitchens = new Set<string>();
      for (const d of pool) {
        if (seenKitchens.has(d.kitchenId) && !named) continue;
        picks.push(d);
        seenKitchens.add(d.kitchenId);
        if (picks.length === 3) break;
      }
      const windowRecommendation = this.tool('recommend_meal_window', { meal }, tools);
      this.tool('get_restaurant_capacity', {}, tools);
      if (!picks.length) {
        const demand = this.tool('predict_food_demand', { meal, hostel: hostelId }, tools);
        return {
          reply: `Nothing on the simulated food catalogue matches that under ${inr(budget)}. Mess ${MEAL_LABEL[meal].toLowerCase()} skip risk is ${Math.round(Number(demand.skipRisk) * 100)}% at ${getHostel(this.state, hostelId).name} — try a higher budget or vote in Mess Pulse.`,
          tools, links: [{ label: 'Mess Pulse', href: '#/student/mess' }], confirm: null, simulated: true,
        };
      }
      const top = picks[0];
      const proposal = this.propose('swiggy_food', [{ itemId: top.id, name: top.name, price: top.price }], top.kitchenId, top.kitchenName, hostelId);
      this.pending.set(proposal.id, { proposal, studentName, hostelId, createdAt: Date.now() });
      const lines = picks.map((d) => `• ${d.name} at ${d.kitchenName} — ${inr(d.price)}`).join('\n');
      return {
        reply: `Good picks for you${named ? '' : ` under ${inr(budget)}`}:\n${lines}\n\nThe ${String(windowRecommendation.label).toLowerCase()} is ${windowRecommendation.status} (${windowRecommendation.slotsTaken}/${windowRecommendation.capacity} slots, ${windowRecommendation.opensAt}–${windowRecommendation.closesAt}). I can prepare a simulated Swiggy Food order for ${top.name} — nothing is paid or placed until you confirm.`,
        tools,
        links: picks.map((d) => ({ label: `${d.name} · ${d.kitchenName}`, href: `#/student/discover/${d.kitchenId}` })),
        confirm: proposal,
        simulated: true,
      };
    }

    // Votes + feedback + demand.
    if (/feedback|complaint|taste|quality|review|vote|skip|eat|unsure|crowded|mess/.test(q)) {
      const votes = this.tool('get_meal_votes', { meal, hostel: hostelId }, tools);
      const campusVotes = this.tool('get_meal_votes', { meal }, tools);
      const feedback = this.tool('analyse_mess_feedback', { meal, hostel: hostelId }, tools);
      const demand = this.tool('predict_food_demand', { meal, hostel: hostelId }, tools);
      const complaint = (feedback.complaints as string[])[0];
      return {
        reply: `${MEAL_LABEL[meal]} at the mess: ${(this.state.messMenus[meal] ?? []).join(', ')}.\n\nVotes at ${votes.scope}: ${votes.total} cast, ${Math.round(Number(votes.skipShare) * 100)}% say skip (campus ${campusVotes.total} votes, ${Math.round(Number(campusVotes.skipShare) * 100)}% skip). Demand AI predicts ${Math.round(Number(demand.skipRisk) * 100)}% skip risk at ${demand.hostel} — ${demand.expectedSkips} residents, about ${demand.alternativeOrders} alternative orders. Recent taste score is ${feedback.avgTaste} across ${feedback.entries} feedback entries.${complaint ? ` A recurring complaint: “${complaint}”` : ''}`,
        tools,
        links: [{ label: 'Vote in Mess Pulse', href: '#/student/mess' }, { label: 'See the window', href: '#/student' }],
        confirm: null,
        simulated: true,
      };
    }

    // Kitchen capacity.
    if (/capacity|busy|kitchen|restaurant|restaurants|open now|accepting/.test(q)) {
      const cap = this.tool('get_restaurant_capacity', {}, tools) as { restaurants: Array<{ name: string; capacity: number; acceptingOrders: boolean; availableItems: number; rating: number }> };
      return {
        reply: `Kitchen status from the campus model:\n${cap.restaurants.map((r) => `• ${r.name} — ${r.acceptingOrders ? `${r.capacity} covers open` : 'paused'}, ${r.availableItems} items, rated ${r.rating}/5`).join('\n')}\n\nA paused kitchen contributes zero expected orders to the meal windows.`,
        tools,
        links: [{ label: 'Discover restaurants', href: '#/student/discover' }],
        confirm: null,
        simulated: true,
      };
    }

    // Campus / hostel facts.
    if (/campus|college|hostel|gate|where am i|residents/.test(q)) {
      const campus = this.tool('get_campus_info', {}, tools);
      const hostel = this.tool('get_hostel_info', { hostel: hostelId }, tools);
      return {
        reply: `${campus.campus} has ${Number(campus.residents).toLocaleString('en-IN')} hostel residents across ${(campus.hostels as unknown[]).length} hostels. You are in ${hostel.name} (${hostel.residents} residents), ${hostel.walkMin} minutes from ${hostel.gate}. Open pickup points near you: ${(hostel.openPickupPoints as string[]).join(', ') || 'none right now'}.`,
        tools,
        links: [{ label: 'Profile & preferences', href: '#/student/profile' }],
        confirm: null,
        simulated: true,
      };
    }

    // Default: meal, menu, demand and window picture.
    const menu = this.tool('get_mess_menu', { meal }, tools) as { dishes: string[] };
    const votes = this.tool('get_meal_votes', { meal, hostel: hostelId }, tools);
    const demand = this.tool('predict_food_demand', { meal, hostel: hostelId }, tools);
    const win = this.tool('recommend_meal_window', { meal }, tools) as { label: string; status: string; opensAt: string; closesAt: string; slotsTaken: number; capacity: number; risk: number };
    const drivers = (demand.drivers as Array<{ label: string; pts: number }>).slice(0, 2).map((d) => `${d.label} (+${d.pts} pts)`).join('; ');
    const todayWindow = getWindow(this.state, meal);
    return {
      reply: `${MEAL_LABEL[meal]} at the mess: ${menu.dishes.join(', ') || 'menu not posted'}.\n\nI predict ${Math.round(Number(demand.skipRisk) * 100)}% skip risk at ${demand.hostel} (${demand.expectedSkips} of ${getHostel(this.state, hostelId).residents} residents), roughly ${demand.alternativeOrders} alternative orders. ${Number(votes.total) ? `${Math.round(Number(votes.skipShare) * 100)}% of ${votes.total} votes say skip.` : 'No votes yet.'}\n\nThe ${String(win.label).toLowerCase()} is ${win.status}, ${win.opensAt}–${win.closesAt}${todayWindow ? ` (pickup ${fmtClock(todayWindow.serviceAt)})` : ''}, ${win.slotsTaken}/${win.capacity} slots taken.${drivers ? ` Why: ${drivers}.` : ''}`,
      tools,
      links: [{ label: 'Open Mess Pulse', href: '#/student/mess' }, { label: 'Browse food', href: '#/student/discover' }],
      confirm: null,
      simulated: true,
    };
  }

  /**
   * Execute a proposal ONLY after the client sends the confirmation id back.
   * Each id works once and expires after 10 minutes. This is where the
   * simulated cart → payment intent → payment confirmation → order happens.
   */
  confirm(confirmationId: string, opts: { confirm: boolean }): { ok: boolean; error?: string; order?: Record<string, unknown>; steps: Array<{ step: string; ok: boolean; detail: string }>; simulated: true } {
    const steps: Array<{ step: string; ok: boolean; detail: string }> = [];
    const entry = this.pending.get(confirmationId);
    if (opts.confirm !== true) {
      return { ok: false, error: 'CONFIRMATION_REQUIRED', steps, simulated: true };
    }
    if (!entry) {
      return { ok: false, error: 'CONFIRMATION_NOT_FOUND', steps, simulated: true };
    }
    // Single-use: remove before executing so a concurrent replay cannot run twice.
    this.pending.delete(confirmationId);
    if (Date.now() > entry.proposal.expiresAt) {
      return { ok: false, error: 'CONFIRMATION_EXPIRED', steps, simulated: true };
    }
    const adapter = entry.proposal.channel === 'instamart' ? this.commerce.instamart : this.commerce.food;
    const failAt = (step: string, r: CommerceResult<object>) => {
      const err = (r.structuredContent as { error?: { code: string; message: string } }).error;
      steps.push({ step, ok: false, detail: err?.message ?? 'failed' });
      return { ok: false, error: err?.code ?? 'STEP_FAILED', steps, simulated: true as const };
    };

    // One order per confirmation: start from a clean cart in this session.
    adapter.clearCart();
    for (const item of entry.proposal.items) {
      const r = adapter.setCartItem(item.itemId, item.qty);
      if (isError(r)) return failAt(`add:${item.name}`, r);
      steps.push({ step: `add:${item.name}`, ok: true, detail: `qty ${item.qty}` });
    }
    const intentRes = adapter.createPaymentIntent({ method: 'UPI', idempotencyKey: `agent-${confirmationId}-pay` });
    if (isError(intentRes)) return failAt('payment_intent', intentRes);
    const intent = intentRes.structuredContent as { intentId: string; amount: number };
    steps.push({ step: 'payment_intent', ok: true, detail: `${intent.intentId} for ${inr(intent.amount)} (server-side total)` });
    const paidRes = adapter.confirmPayment({ intentId: intent.intentId, confirm: true, idempotencyKey: `agent-${confirmationId}-pay` });
    if (isError(paidRes)) return failAt('payment_confirm', paidRes);
    const paid = paidRes.structuredContent as { txnId: string | null };
    steps.push({ step: 'payment_confirm', ok: true, detail: `${paid.txnId} (simulated)` });
    const orderRes = adapter.placeOrder({
      intentId: intent.intentId,
      pickupPointId: entry.proposal.pickupPointId,
      idempotencyKey: `agent-${confirmationId}-order`,
      studentName: entry.studentName,
      hostelId: entry.hostelId,
    });
    if (isError(orderRes)) return failAt('place_order', orderRes);
    const order = orderRes.structuredContent as unknown as { id: string; total: number; pickupPointId: string | null; channel: string; status: string; pickupToken: { otp: string; qr: string } };
    steps.push({ step: 'place_order', ok: true, detail: `${order.id} · ${inr(order.total)} simulated` });
    return { ok: true, order: { id: order.id, total: order.total, channel: order.channel, status: order.status, pickupPointId: order.pickupPointId, passHref: `#/student/pass/${order.id}` }, steps, simulated: true };
  }
}
