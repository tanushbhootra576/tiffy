import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { CAMPUS_TOOLS, TIFFY_TOOL_NAMES, callCampusTool, parseMenuText } from './campusTools.js';
import { createCampusState } from './campusData.js';
import { createCommerceSuite, verifyPickupToken, type CommerceResult } from './commerce.js';
import { TiffyAgent } from './agent.js';
import { buildCampusMcpServer } from './mcp.js';

let passed = 0;
function check(label: string, condition: boolean) {
  assert.ok(condition, `FAILED: ${label}`);
  passed += 1;
  process.stdout.write(`  ok  ${label}\n`);
}
function errCode(r: CommerceResult<object>): string {
  return (r.structuredContent as { error?: { code?: string } }).error?.code ?? '';
}
function sc<T extends object>(r: CommerceResult<T>): T {
  return r.structuredContent as unknown as T;
}

async function main() {
  process.stdout.write('\nTiffy server smoke test\n');

  // ---- Campus tools -----------------------------------------------------
  const state = createCampusState();
  check('10 custom TIFFY tools are registered', TIFFY_TOOL_NAMES.length === 10 && CAMPUS_TOOLS.length === 10);
  for (const tool of CAMPUS_TOOLS) {
    const out = callCampusTool(state, tool.name, {});
    check(`tool ${tool.name} returns simulated payload`, out.simulated === true);
  }
  const demand = callCampusTool(state, 'predict_food_demand', { meal: 'lunch', hostel: 'Kaveri' });
  check('lunch forecast risk is a probability', typeof demand.skipRisk === 'number' && demand.skipRisk > 0.05 && demand.skipRisk < 0.85);
  check('forecast lists drivers', Array.isArray(demand.drivers) && demand.drivers.length > 0);
  const kaveriVotes = callCampusTool(state, 'get_meal_votes', { meal: 'lunch', hostel: 'h1' });
  check('hostel vote scope resolves', kaveriVotes.scope === 'Kaveri Hostel' && Number(kaveriVotes.total) > 0);
  const menu = callCampusTool(state, 'get_mess_menu', { meal: 'lunch' });
  check('lunch menu has today’s dishes', Array.isArray(menu.dishes) && (menu.dishes as string[]).includes('Dal Rice'));
  const win = callCampusTool(state, 'recommend_meal_window', {});
  check('current window at 11:36 is lunch and open', win.meal === 'lunch' && win.status === 'open');
  const pp = callCampusTool(state, 'get_campus_pickup_points', { gate: 'North Gate' }) as { points: Array<{ gate: string }> };
  check('pickup points filter by gate', pp.points.length === 2 && pp.points.every((p) => p.gate === 'North Gate'));
  const cap = callCampusTool(state, 'get_restaurant_capacity', {}) as { restaurants: Array<{ id: string }> };
  check('capacity tool excludes the Instamart mock kitchen', cap.restaurants.length === 3 && !cap.restaurants.some((r) => r.id === 'r4'));

  // ---- MCP protocol (stdio-style linked transport) ----------------------
  const server = buildCampusMcpServer(() => state);
  const client = new Client({ name: 'tiffy-smoke', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  const listed = await client.listTools();
  check('MCP tools/list exposes 10 tools with schemas', listed.tools.length === 10 && listed.tools.every((t) => t.inputSchema && t.outputSchema));
  const call = await client.callTool({ name: 'predict_food_demand', arguments: { meal: 'dinner', hostel: 'Tunga' } });
  const callSc = (call as { structuredContent?: Record<string, unknown>; content?: Array<{ text?: string }> }).structuredContent;
  check('MCP tools/call returns structuredContent', Boolean(callSc) && typeof callSc?.skipRisk === 'number' && callSc?.simulated === true);
  const textContent = (call as { content?: Array<{ text?: string }> }).content?.[0]?.text ?? '';
  check('MCP tools/call also returns text content', textContent.includes('skipRisk'));
  const bad = await client.callTool({ name: 'get_meal_votes', arguments: { meal: 'brunch' } });
  check('MCP input validation rejects invalid enum', (bad as { isError?: boolean }).isError === true);
  await client.close();
  await server.close();

  // ---- Commerce: Swiggy Food (mock MCP adapter) -------------------------
  const suite = createCommerceSuite(state);
  const food = suite.food;
  const insta = suite.instamart;
  check('food and instamart use separate sessions', food.sessionId !== insta.sessionId && food.channel === 'swiggy_food' && insta.channel === 'instamart');
  const foodCatalog = food.browse({ query: 'dosa' });
  check('food catalogue search finds dosa', sc(foodCatalog).items.some((i) => i.name === 'Ghee Podi Dosa'));
  const add1 = food.setCartItem('d101', 1);
  const cart1 = sc(add1);
  check('cart bill is computed server-side (₹89 + ₹9 + ₹5 + 5% GST = ₹107)', cart1.bill.total === 107 && cart1.lines.length === 1);
  const crossKitchen = food.setCartItem('d301', 1);
  check('one kitchen per food cart is enforced', food.setCartItem('d301', 1).isError && errCode(crossKitchen) === 'SINGLE_KITCHEN');
  check('sold-out dishes cannot be added', errCode(food.setCartItem('d203', 1)) === 'ITEM_UNAVAILABLE');
  const intent = food.createPaymentIntent({ method: 'UPI', idempotencyKey: 'intent-1' });
  const intentId = (intent.structuredContent as { intentId: string }).intentId;
  check('payment intent uses server-side amount and stays pending', (intent.structuredContent as { amount?: number }).amount === 107 && (intent.structuredContent as { status?: string }).status === 'pending');
  const replayIntent = food.createPaymentIntent({ method: 'UPI', idempotencyKey: 'intent-1' });
  check('payment intent idempotency returns the same intent', (replayIntent.structuredContent as { intentId: string }).intentId === intentId);
  check('confirm without explicit confirm is rejected', errCode(food.confirmPayment({ intentId, confirm: false })) === 'CONFIRMATION_REQUIRED');
  check('order cannot be placed before payment', errCode(food.placeOrder({ intentId, pickupPointId: 'pp1', idempotencyKey: 'order-1' })) === 'PAYMENT_REQUIRED');
  const wrongAdapter = insta.confirmPayment({ intentId, confirm: true });
  check('a payment intent cannot be paid in the other commerce session', wrongAdapter.isError && errCode(wrongAdapter) === 'INTENT_NOT_FOUND');
  const paid = food.confirmPayment({ intentId, confirm: true, idempotencyKey: 'pay-1' });
  check('explicit confirm captures the simulated payment', !paid.isError && (paid.structuredContent as { status: string }).status === 'paid' && String((paid.structuredContent as { txnId: string | null }).txnId).startsWith('txn_mock_'));
  const paidReplay = food.confirmPayment({ intentId, confirm: true, idempotencyKey: 'pay-1' });
  check('paying twice returns the same receipt', !paidReplay.isError && (paidReplay.structuredContent as { txnId: string | null }).txnId === (paid.structuredContent as { txnId: string | null }).txnId);

  const placed = food.placeOrder({ intentId, pickupPointId: 'pp1', idempotencyKey: 'order-1' });
  const order = placed.structuredContent as unknown as { id: string; status: string; channel: string; total: number; pickupToken: { qr: string; otp: string } };
  check('order placed in the simulation with single-use pass', !placed.isError && order.id === 'MM-1004' && order.channel === 'swiggy_food' && order.status === 'confirmed');
  check('cart is cleared after placing', sc(food.getCart()).lines.length === 0);
  const placedReplay = food.placeOrder({ intentId, pickupPointId: 'pp1', idempotencyKey: 'order-1' });
  check('duplicate order with same idempotency key is replayed, not duplicated', !placedReplay.isError && (placedReplay.structuredContent as unknown as { id: string }).id === 'MM-1004' && state.orders.filter((o) => o.id === 'MM-1004').length === 1);
  const reuseIntent = food.placeOrder({ intentId, pickupPointId: 'pp1', idempotencyKey: 'order-2' });
  check('a consumed payment intent cannot start a second order', reuseIntent.isError && ['PAYMENT_ALREADY_USED', 'CART_EMPTY'].includes(errCode(reuseIntent)));

  check('pickup cannot be verified before the wave is dispatched', errCode(verifyPickupToken(state, { orderId: order.id, otp: order.pickupToken.otp })) === 'NOT_IN_WAVE');
  check('kitchen marks the order ready', !food.markReady(order.id).isError);
  check('wave dispatch moves the order to in_wave', (sc(food.dispatchWave(order.id)) as { order: { status: string } }).order.status === 'in_wave');
  check('wrong OTP is rejected', errCode(verifyPickupToken(state, { orderId: order.id, otp: '000000' })) === 'INVALID_TOKEN');
  const verified = verifyPickupToken(state, { orderId: order.id, otp: order.pickupToken.otp });
  check('correct OTP completes pickup once', !verified.isError && (verified.structuredContent as unknown as { status: string }).status === 'completed');
  const reused = verifyPickupToken(state, { orderId: order.id, qr: order.pickupToken.qr });
  check('pass cannot be reused after verification', reused.isError && errCode(reused) === 'TOKEN_USED');

  // Closed pickup point is rejected at checkout.
  state.pickupPoints.find((p) => p.id === 'pp2')!.open = false;
  food.setCartItem('d104', 1);
  const i2 = food.createPaymentIntent({ method: 'Campus wallet' });
  food.confirmPayment({ intentId: (i2.structuredContent as { intentId: string }).intentId, confirm: true });
  const closedRes = food.placeOrder({ intentId: (i2.structuredContent as { intentId: string }).intentId, pickupPointId: 'pp2', idempotencyKey: 'order-closed' });
  check('closed pickup point blocks the order', closedRes.isError && errCode(closedRes) === 'PICKUP_POINT_CLOSED');
  food.clearCart();
  state.pickupPoints.find((p) => p.id === 'pp2')!.open = true;

  // ---- Commerce: Instamart (separate session + cart) --------------------
  const instaCatalog = insta.browse({});
  check('Instamart catalogue has 14 mock products', sc(instaCatalog).items.length === 14);
  check('Instamart cart did not see the food cart', sc(insta.getCart()).lines.length === 0);
  insta.setCartItem('i101', 2);
  const instaIntent = insta.createPaymentIntent({ method: 'UPI' });
  const instaIntentId = (instaIntent.structuredContent as { intentId: string }).intentId;
  check('Instamart intent is priced separately (₹40 + ₹9 + ₹5 + ₹2 = ₹56)', (instaIntent.structuredContent as { amount?: number }).amount === 56 && instaIntentId.includes('instamart'));
  insta.confirmPayment({ intentId: instaIntentId, confirm: true });
  const instaOrder = insta.placeOrder({ intentId: instaIntentId, pickupPointId: 'pp3', idempotencyKey: 'insta-1' }).structuredContent as unknown as { id: string; channel: string; restaurantId: string };
  check('Instamart order is a separate order on r4', instaOrder.id === 'MM-1005' && instaOrder.channel === 'instamart' && instaOrder.restaurantId === 'r4');

  // ---- Agent: recommendations require explicit confirmation -------------
  const agent = new TiffyAgent(state, suite);
  const before = state.orders.length;
  const messAnswer = agent.ask({ message: 'What’s for lunch?' });
  check('agent uses custom tools for a mess question', messAnswer.tools.length >= 4 && messAnswer.confirm === null && messAnswer.reply.includes('Lunch at the mess'));
  const rec = agent.ask({ message: 'Recommend something under ₹120' });
  check('agent proposes an order but does not execute it', rec.confirm !== null && state.orders.length === before && rec.confirm?.channel === 'swiggy_food');
  const refused = agent.confirm(rec.confirm!.id, { confirm: false });
  check('agent confirmation without confirm:true is rejected', !refused.ok && refused.error === 'CONFIRMATION_REQUIRED' && state.orders.length === before);
  const rec2 = agent.ask({ message: 'Recommend something under ₹120' });
  const confirmed = agent.confirm(rec2.confirm!.id, { confirm: true });
  check('agent places the simulated order only after explicit confirmation', confirmed.ok && state.orders.length === before + 1 && confirmed.steps.some((s) => s.step === 'payment_confirm') && confirmed.steps.some((s) => s.step === 'place_order'));
  const doubleConfirm = agent.confirm(rec2.confirm!.id, { confirm: true });
  check('agent confirmation id is single-use', !doubleConfirm.ok && doubleConfirm.error === 'CONFIRMATION_NOT_FOUND' && state.orders.length === before + 1);
  const track = agent.ask({ message: 'Track my last order' });
  check('agent answers order status from get_order_analytics', track.tools.some((t) => t.tool === 'get_order_analytics') && track.reply.includes('MM-1006'));
  const instaAsk = agent.ask({ message: 'Find chips on Instamart' });
  check('agent uses the separate Instamart session for snacks', instaAsk.tools.some((t) => t.tool === 'instamart_mcp.browse_catalog') && instaAsk.confirm?.channel === 'instamart');

  // ---- OCR parsing ------------------------------------------------------
  check('OCR parser splits lines and bullets', parseMenuText('1. Rajma\n- Roti, Salad; Curd').length === 4);

  process.stdout.write(`\nAll ${passed} checks passed. Everything above is simulated — no real orders, payments or Swiggy calls.\n`);
}

main().catch((err) => {
  process.stderr.write(`\nSMOKE FAILED: ${err instanceof Error ? err.stack : String(err)}\n`);
  process.exit(1);
});
