import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CAMPUS_TOOLS, TIFFY_TOOL_NAMES, callCampusTool, menuOcrSample, parseMenuText } from './campusTools.js';
import { createCampusState, forecast, fmtClock, votesFor } from './campusData.js';
import { createCommerceSuite, integrationStatus, verifyPickupToken, type CommerceAdapter, type CommerceResult } from './commerce.js';
import { TiffyAgent } from './agent.js';
import { askWithOpenAiAgentsSdk, openAiSdkEnabled } from './openaiAgent.js';
import { buildCampusMcpServer } from './mcp.js';
import type { MealId } from './types.js';

const app = express();
const state = createCampusState();
const commerce = createCommerceSuite(state);
const agent = new TiffyAgent(state, commerce);
const PORT = Number(process.env.PORT ?? 8787);

const allowedOrigins = new Set(
  (process.env.CORS_ORIGIN ?? 'http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173,http://127.0.0.1:4173')
    .split(',').map((s) => s.trim()).filter(Boolean),
);
app.use(cors({ origin: (origin, cb) => cb(null, !origin || allowedOrigins.has(origin)), credentials: false }));
app.use(express.json({ limit: '200kb' }));

function adapterFor(req: Request, res: Response): CommerceAdapter | null {
  const channel = req.params.channel;
  if (channel === 'food' || channel === 'swiggy_food') return commerce.food;
  if (channel === 'instamart') return commerce.instamart;
  res.status(404).json({ error: { code: 'UNKNOWN_CHANNEL', message: 'Use "food" (Swiggy Food) or "instamart".' } });
  return null;
}

function sendResult(res: Response, result: CommerceResult<object>) {
  res.status(result.isError ? 400 : 200).json(result);
}

function body(req: Request): Record<string, unknown> {
  return req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    name: 'tiffy-server',
    tagline: 'Your Campus. Your Food. Smarter.',
    clock: { dateKey: state.dateKey, now: fmtClock(state.nowMin), simulated: true },
    integrations: integrationStatus(),
    tools: TIFFY_TOOL_NAMES,
    disclaimer: 'Concept demo. Swiggy Food, Instamart, payments, OCR and campus data are simulated; not affiliated with or endorsed by Swiggy.',
  });
});

app.post('/api/clock/advance', (req, res) => {
  const minutes = Math.max(-720, Math.min(720, Math.round(Number(body(req).minutes ?? 10)) || 10));
  state.nowMin = ((state.nowMin + minutes) % 1440 + 1440) % 1440;
  res.json({ ok: true, clock: { dateKey: state.dateKey, now: fmtClock(state.nowMin), nowMin: state.nowMin, simulated: true } });
});

/* ---------------------------- Campus tools ---------------------------- */

app.get('/api/tools', (_req, res) => {
  res.json({ tools: CAMPUS_TOOLS.map((t) => ({ name: t.name, title: t.title, description: t.description })) });
});

app.post('/api/tools/:name', (req, res) => {
  const tool = CAMPUS_TOOLS.find((t) => t.name === req.params.name);
  if (!tool) {
    res.status(404).json({ error: { code: 'TOOL_NOT_FOUND', message: `Unknown tool ${req.params.name}` } });
    return;
  }
  try {
    res.json({ tool: tool.name, result: callCampusTool(state, tool.name, body(req)), simulated: true });
  } catch (err) {
    res.status(400).json({ error: { code: 'INVALID_ARGS', message: err instanceof Error ? err.message : 'Invalid arguments' } });
  }
});

/* ------------------------- Commerce (mock MCP) ------------------------ */

app.get('/api/commerce/:channel/catalog', (req, res) => {
  const adapter = adapterFor(req, res);
  if (!adapter) return;
  sendResult(res, adapter.browse({ query: typeof req.query.q === 'string' ? req.query.q : undefined, category: typeof req.query.category === 'string' ? req.query.category : undefined }));
});

app.get('/api/commerce/:channel/cart', (req, res) => {
  const adapter = adapterFor(req, res);
  if (!adapter) return;
  sendResult(res, adapter.getCart());
});

app.post('/api/commerce/:channel/cart', (req, res) => {
  const adapter = adapterFor(req, res);
  if (!adapter) return;
  const b = body(req);
  sendResult(res, adapter.setCartItem(String(b.itemId ?? ''), Number(b.qty ?? 0)));
});

app.delete('/api/commerce/:channel/cart', (req, res) => {
  const adapter = adapterFor(req, res);
  if (!adapter) return;
  sendResult(res, adapter.clearCart());
});

app.post('/api/commerce/:channel/payment-intents', (req, res) => {
  const adapter = adapterFor(req, res);
  if (!adapter) return;
  const b = body(req);
  sendResult(res, adapter.createPaymentIntent({ method: typeof b.method === 'string' ? b.method : undefined, idempotencyKey: typeof b.idempotencyKey === 'string' ? b.idempotencyKey : undefined }));
});

app.post('/api/commerce/:channel/payment-intents/:intentId/confirm', (req, res) => {
  const adapter = adapterFor(req, res);
  if (!adapter) return;
  const b = body(req);
  sendResult(res, adapter.confirmPayment({ intentId: req.params.intentId, confirm: b.confirm === true, idempotencyKey: typeof b.idempotencyKey === 'string' ? b.idempotencyKey : undefined }));
});

app.post('/api/commerce/:channel/orders', (req, res) => {
  const adapter = adapterFor(req, res);
  if (!adapter) return;
  const b = body(req);
  sendResult(res, adapter.placeOrder({
    intentId: String(b.intentId ?? ''),
    pickupPointId: String(b.pickupPointId ?? ''),
    idempotencyKey: typeof b.idempotencyKey === 'string' ? b.idempotencyKey : undefined,
    studentName: typeof b.studentName === 'string' ? b.studentName : undefined,
    hostelId: typeof b.hostelId === 'string' ? b.hostelId : undefined,
  }));
});

app.get('/api/commerce/:channel/orders', (req, res) => {
  const adapter = adapterFor(req, res);
  if (!adapter) return;
  sendResult(res, adapter.listOrders());
});

app.get('/api/commerce/:channel/orders/:id', (req, res) => {
  const adapter = adapterFor(req, res);
  if (!adapter) return;
  sendResult(res, adapter.getOrder(req.params.id));
});

app.post('/api/commerce/:channel/orders/:id/ready', (req, res) => {
  const adapter = adapterFor(req, res);
  if (!adapter) return;
  sendResult(res, adapter.markReady(req.params.id));
});

app.post('/api/commerce/:channel/orders/:id/dispatch', (req, res) => {
  const adapter = adapterFor(req, res);
  if (!adapter) return;
  sendResult(res, adapter.dispatchWave(req.params.id));
});

/* ----------------------------- CampusDrop ----------------------------- */

app.post('/api/pickup/verify', (req, res) => {
  const b = body(req);
  const result = verifyPickupToken(state, {
    orderId: String(b.orderId ?? ''),
    qr: typeof b.qr === 'string' ? b.qr : undefined,
    otp: typeof b.otp === 'string' ? b.otp : undefined,
  });
  res.status(result.isError ? 409 : 200).json(result);
});

/* ------------------------------- Agent -------------------------------- */

app.post('/api/agent/ask', async (req, res) => {
  const b = body(req);
  if (typeof b.message !== 'string' || b.message.length > 500) {
    res.status(400).json({ error: { code: 'INVALID_MESSAGE', message: 'message must be a string up to 500 characters' } });
    return;
  }
  const askArgs = {
    message: b.message,
    studentName: typeof b.studentName === 'string' ? b.studentName : undefined,
    hostelId: typeof b.hostelId === 'string' ? b.hostelId : undefined,
  };
  if (openAiSdkEnabled()) {
    try {
      const answer = await askWithOpenAiAgentsSdk({
        message: askArgs.message,
        studentName: askArgs.studentName ?? 'Aarav Sharma',
        hostelId: askArgs.hostelId ?? 'h1',
        mcpUrl: `http://127.0.0.1:${PORT}`,
        fallback: agent,
      });
      res.json({ ...answer, engine: 'openai-agents-sdk' });
      return;
    } catch (err) {
      // A live-model failure must never break the demo: fall back to the local router.
      process.stderr.write(`openai agent failed, using local router: ${err instanceof Error ? err.message : String(err)}\n`);
      res.json({ ...agent.ask(askArgs), engine: 'local-fallback', fallbackReason: 'OPENAI_AGENT_ERROR' });
      return;
    }
  }
  res.json({ ...agent.ask(askArgs), engine: 'local' });
});

app.post('/api/agent/confirm', (req, res) => {
  const b = body(req);
  const result = agent.confirm(String(b.confirmationId ?? ''), { confirm: b.confirm === true });
  res.status(result.ok ? 200 : 409).json(result);
});

/* -------------------------------- OCR --------------------------------- */

app.post('/api/ocr/menu', (req, res) => {
  const b = body(req);
  const meal: MealId = ['breakfast', 'lunch', 'snacks', 'dinner'].includes(String(b.meal)) ? (b.meal as MealId) : 'lunch';
  const text = typeof b.text === 'string' && b.text.trim() ? b.text : menuOcrSample(meal);
  res.json({
    engine: 'mock',
    meal,
    dishes: parseMenuText(text),
    note: 'Simulated OCR. Wire a real OCR provider behind OCR_PROVIDER in production.',
    simulated: true,
  });
});

/* ---------------------------- Admin demo ------------------------------ */

app.get('/api/admin/pickup-points', (_req, res) => {
  res.json({
    points: state.pickupPoints,
    votingToday: (['breakfast', 'lunch', 'snacks', 'dinner'] as MealId[]).map((meal) => ({ meal, ...votesFor(state, meal) })),
    campusLunchForecast: forecast(state, 'lunch'),
    simulated: true,
  });
});

app.post('/api/admin/pickup-points/:id', (req, res) => {
  const point = state.pickupPoints.find((p) => p.id === req.params.id);
  if (!point) {
    res.status(404).json({ error: { code: 'PICKUP_POINT_NOT_FOUND', message: 'Unknown pickup point' } });
    return;
  }
  const b = body(req);
  if (typeof b.open === 'boolean') point.open = b.open;
  if (typeof b.capacity === 'number' && Number.isFinite(b.capacity)) point.capacity = Math.max(0, Math.min(500, Math.round(b.capacity)));
  res.json({ point, simulated: true });
});

app.get('/api/admin/orders', (_req, res) => {
  res.json({
    orders: state.orders.map((o) => ({ ...o, pickupToken: { usedAt: o.pickupToken.usedAt, qr: o.pickupToken.usedAt ? 'spent' : 'issued', otp: '••••••' } })),
    simulated: true,
  });
});

/* ------------------- Custom TIFFY MCP over HTTP (optional) ------------ */

app.post('/mcp', async (req, res) => {
  // Stateless Streamable HTTP: fresh server + transport per request.
  try {
    const server = buildCampusMcpServer(() => state);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    if (!res.headersSent) res.status(500).json({ error: { code: 'MCP_ERROR', message: err instanceof Error ? err.message : 'MCP request failed' } });
  }
});

app.use((_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Unknown endpoint. See /api/health.' } });
});

app.listen(PORT, () => {
  process.stdout.write(`tiffy-server listening on http://localhost:${PORT} (mock commerce, simulated campus, local agent)\n`);
});
