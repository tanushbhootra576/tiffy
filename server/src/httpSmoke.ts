/**
 * Live-HTTP smoke test: run against a started server (npm run start) and
 * exercise the REST surface and the Streamable HTTP MCP endpoint.
 * Usage: tsx src/httpSmoke.ts [baseUrl]
 */
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const base = process.argv[2] ?? 'http://localhost:8787';
let passed = 0;
function check(label: string, cond: boolean) {
  assert.ok(cond, `FAILED: ${label}`);
  passed += 1;
  process.stdout.write(`  ok  ${label}\n`);
}
async function json(method: string, path: string, body?: unknown) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: (await res.json()) as Record<string, any> };
}

async function main() {
  process.stdout.write(`\nTiffy HTTP smoke test against ${base}\n`);
  const health = await json('GET', '/api/health');
  check('health reports 10 tools and mock integrations', health.data.ok === true && health.data.tools.length === 10 && health.data.integrations.swiggyFoodMcp.mode === 'mock');

  const tools = await json('GET', '/api/tools');
  check('GET /api/tools lists 10 campus tools', tools.data.tools.length === 10);
  const forecast = await json('POST', '/api/tools/predict_food_demand', { meal: 'dinner', hostel: 'Kaveri' });
  check('POST /api/tools/predict_food_demand returns a hostel forecast', forecast.data.result.hostel === 'Kaveri Hostel' && forecast.data.result.skipRisk > 0 && forecast.data.simulated === true);
  const badTool = await json('POST', '/api/tools/get_meal_votes', { meal: 'brunch' });
  check('invalid tool args return 400 INVALID_ARGS', badTool.status === 400 && badTool.data.error.code === 'INVALID_ARGS');

  // Custom TIFFY MCP over Streamable HTTP.
  const client = new Client({ name: 'tiffy-http-smoke', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(`${base}/mcp`));
  await client.connect(transport);
  const list = await client.listTools();
  check('MCP /mcp lists 10 custom TIFFY tools', list.tools.length === 10 && list.tools.some((t) => t.name === 'recommend_meal_window'));
  const mcpCall = (await client.callTool({ name: 'get_mess_menu', arguments: { meal: 'lunch' } })) as { structuredContent?: Record<string, any> };
  check('MCP /mcp returns structuredContent', mcpCall.structuredContent?.simulated === true && (mcpCall.structuredContent?.dishes as string[]).includes('Dal Rice'));
  await client.close();

  // Swiggy Food mock adapter via HTTP.
  const foodCart = await json('POST', '/api/commerce/food/cart', { itemId: 'd101', qty: 1 });
  check('food cart add returns structuredContent bill ₹107', foodCart.data.structuredContent.bill.total === 107 && foodCart.data.structuredContent.mode === 'mock');
  const intent = await json('POST', '/api/commerce/food/payment-intents', { method: 'UPI', idempotencyKey: 'http-food-1' });
  const intentId = intent.data.structuredContent.intentId as string;
  check('payment intent is created server-side', intent.data.structuredContent.amount === 107 && intent.data.structuredContent.status === 'pending');
  const noConfirm = await json('POST', `/api/commerce/food/payment-intents/${intentId}/confirm`, { confirm: false });
  check('confirm:false is rejected with 400 CONFIRMATION_REQUIRED', noConfirm.status === 400 && noConfirm.data.structuredContent.error.code === 'CONFIRMATION_REQUIRED');
  const paid = await json('POST', `/api/commerce/food/payment-intents/${intentId}/confirm`, { confirm: true, idempotencyKey: 'http-food-pay-1' });
  check('confirm:true captures the simulated payment', paid.data.structuredContent.status === 'paid' && String(paid.data.structuredContent.txnId).startsWith('txn_mock_swiggy_food_'));
  const before = (await json('GET', '/api/commerce/food/orders')).data.structuredContent.orders.length;
  const placed = await json('POST', '/api/commerce/food/orders', { intentId, pickupPointId: 'pp1', idempotencyKey: 'http-food-order-1' });
  const orderId = placed.data.structuredContent.id as string;
  check('order is placed after payment with single-use pass', placed.status === 200 && /^MM-\d+$/.test(orderId) && placed.data.structuredContent.channel === 'swiggy_food');
  const replay = await json('POST', '/api/commerce/food/orders', { intentId, pickupPointId: 'pp1', idempotencyKey: 'http-food-order-1' });
  const after = (await json('GET', '/api/commerce/food/orders')).data.structuredContent.orders.length;
  check('idempotent replay does not create a second order', replay.data.structuredContent.id === orderId && after === before + 1);
  const listed = await json('GET', '/api/commerce/food/orders');
  check('order listing hides OTPs', listed.data.structuredContent.orders.every((o: { pickupToken: { otp: string } }) => o.pickupToken.otp === '••••••'));

  // Instamart stays a separate session and cart.
  const instaCart = await json('GET', '/api/commerce/instamart/cart');
  check('Instamart cart is empty and separate from food', instaCart.data.structuredContent.lines.length === 0 && instaCart.data.structuredContent.channel === 'instamart');
  check('payment intent cannot be confirmed through Instamart', (await json('POST', `/api/commerce/instamart/payment-intents/${intentId}/confirm`, { confirm: true })).data.structuredContent.error.code === 'INTENT_NOT_FOUND');
  await json('POST', '/api/commerce/instamart/cart', { itemId: 'i101', qty: 2 });
  const instaIntent = await json('POST', '/api/commerce/instamart/payment-intents', { method: 'UPI' });
  const instaIntentId = instaIntent.data.structuredContent.intentId as string;
  await json('POST', `/api/commerce/instamart/payment-intents/${instaIntentId}/confirm`, { confirm: true });
  const instaOrder = await json('POST', '/api/commerce/instamart/orders', { intentId: instaIntentId, pickupPointId: 'pp3', idempotencyKey: 'http-insta-1' });
  check('Instamart order is placed on r4 with its own session', instaOrder.data.structuredContent.channel === 'instamart' && instaOrder.data.structuredContent.restaurantId === 'r4');

  // CampusDrop verification lifecycle.
  const preWave = await json('POST', '/api/pickup/verify', { orderId, otp: '000000' });
  check('pickup before dispatch is refused (NOT_IN_WAVE)', preWave.status === 409 && preWave.data.structuredContent.error.code === 'NOT_IN_WAVE');
  check('kitchen marks order ready', (await json('POST', `/api/commerce/food/orders/${orderId}/ready`)).data.structuredContent.order.status === 'ready');
  check('wave dispatch moves order to in_wave', (await json('POST', `/api/commerce/food/orders/${orderId}/dispatch`)).data.structuredContent.order.status === 'in_wave');
  // The OTP is only visible from the placed-order response (as the student pass would show it).
  const otp = placed.data.structuredContent.pickupToken.otp as string;
  const wrong = await json('POST', '/api/pickup/verify', { orderId, otp: '000000' });
  check('wrong OTP is refused (INVALID_TOKEN)', wrong.status === 409 && wrong.data.structuredContent.error.code === 'INVALID_TOKEN');
  const okVerify = await json('POST', '/api/pickup/verify', { orderId, otp });
  check('correct OTP completes pickup once', okVerify.status === 200 && okVerify.data.structuredContent.status === 'completed' && okVerify.data.structuredContent.tokenSpent === true);
  const reuse = await json('POST', '/api/pickup/verify', { orderId, qr: placed.data.structuredContent.pickupToken.qr });
  check('spent pass cannot be reused (TOKEN_USED)', reuse.status === 409 && reuse.data.structuredContent.error.code === 'TOKEN_USED');

  // Agent with explicit confirmation.
  const ask = await json('POST', '/api/agent/ask', { message: 'Recommend something under ₹120', hostelId: 'h1' });
  check('agent proposes an order without placing it', Boolean(ask.data.confirm?.id) && ask.data.confirm.channel === 'swiggy_food');
  const ordersBeforeConfirm = (await json('GET', '/api/admin/orders')).data.orders.length;
  const refused = await json('POST', '/api/agent/confirm', { confirmationId: ask.data.confirm.id });
  check('agent confirm requires confirm:true', refused.status === 409 && refused.data.error === 'CONFIRMATION_REQUIRED');
  const ask2 = await json('POST', '/api/agent/ask', { message: 'Recommend something under ₹120', hostelId: 'h1' });
  const confirmed = await json('POST', '/api/agent/confirm', { confirmationId: ask2.data.confirm.id, confirm: true });
  const ordersAfterConfirm = (await json('GET', '/api/admin/orders')).data.orders.length;
  check('explicit confirmation places exactly one simulated order', confirmed.status === 200 && confirmed.data.ok === true && ordersAfterConfirm === ordersBeforeConfirm + 1);
  const replayConfirm = await json('POST', '/api/agent/confirm', { confirmationId: ask2.data.confirm.id, confirm: true });
  check('confirmation id is single-use', replayConfirm.status === 409 && replayConfirm.data.error === 'CONFIRMATION_NOT_FOUND');
  check('unconfirmed proposal did not place an order', (await json('GET', '/api/admin/orders')).data.orders.length === ordersAfterConfirm);

  // OCR + admin controls.
  const ocr = await json('POST', '/api/ocr/menu', { meal: 'lunch', text: '1. Rajma\n- Roti, Salad; Curd' });
  check('OCR endpoint parses 4 dishes in mock mode', ocr.data.engine === 'mock' && ocr.data.dishes.length === 4);
  const closePoint = await json('POST', '/api/admin/pickup-points/pp2', { open: false, capacity: 12 });
  check('admin can close a pickup point', closePoint.data.point.open === false && closePoint.data.point.capacity === 12);
  await json('POST', '/api/admin/pickup-points/pp2', { open: true, capacity: 40 });
  const advanced = await json('POST', '/api/clock/advance', { minutes: 30 });
  check('demo clock can advance', advanced.data.clock.now === '12:06 pm');

  process.stdout.write(`\nAll ${passed} HTTP checks passed (mock commerce, simulated campus).\n`);
}

main().catch((err) => {
  process.stderr.write(`\nHTTP SMOKE FAILED: ${err instanceof Error ? err.stack : String(err)}\n`);
  process.exit(1);
});
