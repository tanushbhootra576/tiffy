# Tiffy

Campus food coordination and ordering system built around a closed feedback loop:

`Mess Pulse votes -> skip-risk forecast -> Smart Meal Window -> order (simulated Swiggy Food / Instamart) -> kitchen prep -> CampusDrop QR/OTP handoff -> ratings & backtest`

> Independent concept demo. Tiffy is not affiliated with or endorsed by Swiggy. All food/Instamart calls run through local mock adapters unless server-side MCP credentials are configured, and every order, payment, and forecast is simulated.

## Screenshots

<table>
  <tr>
    <td align="center"><strong>Student Home</strong></td>
    <td align="center"><strong>Mess Pulse</strong></td>
    <td align="center"><strong>Discover</strong></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/student-today.png" width="240" alt="Student Today Home" /></td>
    <td><img src="docs/screenshots/mess-pulse.png" width="240" alt="Mess Pulse Voting and Forecast" /></td>
    <td><img src="docs/screenshots/discover.png" width="240" alt="Restaurant Discovery" /></td>
  </tr>
</table>

<p align="center">
  <strong>Campus Ops — Live Board</strong><br/>
  <img src="docs/screenshots/ops-board.png" width="760" alt="Campus Ops Live Board" />
</p>

---

## How the Repo is Organized

| Directory | What it is | State |
| --- | --- | --- |
| `src/`, `public/`, `index.html` | Offline-capable PWA (Vite 8, React 19, TypeScript, Tailwind v4) | Runs end-to-end in browser; persists in `localStorage` (`tiffy:v2`); zero external network requests |
| `server/` | Express 5 + TypeScript backend, mock commerce adapters, Tiffy AI agent, and custom MCP server (stdio + Streamable HTTP) | Typechecks, builds, passes 57 unit/smoke, 30 HTTP, and 3 stdio MCP checks |
| `apps/mobile/` | Expo SDK 58 + React Native student app talking to `server/` over REST | Typechecks cleanly (`tsc --noEmit`); not yet run on a physical device or emulator |
| `supabase/schema.sql` | PostgreSQL schema (19 tables, 52 RLS policies, SHA-256 token digests, atomic `verify_pickup_token` RPC) | Reviewed; not yet applied to a live Postgres instance |

**Why the PWA and server have separate state:** The PWA is designed to open in any browser with zero setup, so it keeps its own state in `localStorage`. The Express server is the real API target for the Expo app, HTTP clients, and MCP agents. Both share the same campus seed data, fee math, and pickup verification rules.

---

## Running Locally

Requires Node 20+.

### 1. Web PWA (fastest way to explore)

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts: `npm run typecheck`, `npm run build`, `npm run preview`.

### 2. Backend & MCP Server

```bash
cd server
npm install
npm run build      # compiles to server/dist/
npm run start      # REST API + POST /mcp on http://localhost:8787
```

Smoke tests:

```bash
npm run smoke        # 57 checks (tools, commerce, payment intents, idempotency, OTP, agent)
npm run smoke:stdio  # 3 checks (spawns dist/mcp.js over stdio)
npm run smoke:http   # 30 checks against a running server on :8787
```

### 3. Mobile App (`apps/mobile`)

```bash
cd apps/mobile
npm install --ignore-scripts
npm run typecheck
npx expo start
```

---

## Walkthrough (4-Minute End-to-End Flow)

1. **Mess Pulse (`#/student/mess`)** — Vote *Eat / Skip / Unsure* on today's lunch and check the hostel skip-risk forecast.
2. **Order (`#/student/window/:id` or `#/student/discover`)** — Pick a dish (e.g. from *Amma's Kitchen*), review the itemized bill (`₹89 + ₹9 + ₹5 + 5% GST = ₹107`), confirm the simulated UPI payment, and get a CampusDrop pass with a QR code and 6-digit OTP.
3. **Kitchen Console (`#/restaurant`)** — Mark the ticket ready, or toggle a dish sold out.
4. **Campus Ops (`#/ops/waves`)** — Plan a delivery wave for the gate, dispatch it (blocked until all orders in the wave are ready), test a wrong OTP (rejected), enter the real OTP (handed off), and try reusing it (rejected).
5. **Closeout & Menu Lab (`#/ops/closeout`)** — View the ledger, predicted-vs-actual backtest, and edit menu availability.
6. **Tiffy AI (`#/student/assistant`)** — Ask *"Order a dosa for me"* to see a confirm-before-order card, or *"Find chips on Instamart"* to use the separate Instamart cart.
7. **Admin (`#/ops/admin`)** — Test Menu OCR or close a pickup point and verify checkout blocks orders to it.

Use **Reset demo data** in the footer at any time to restore the initial seed.

---

## Practical Tips & Notes

- **Time-traveling the demo clock:** The simulated clock starts at `Tue 15 Dec 2026, 11:36 am`. Click **+10 min** in the PWA header (or call `POST /api/clock/advance` on the server) to test window cutoffs and wave timing without waiting.
- **Connecting Claude Desktop / Cursor to Tiffy MCP:**
  - *Stdio:* `node /path/to/tiffy/server/dist/mcp.js`
  - *Streamable HTTP:* `http://localhost:8787/mcp`
- **Pointing the Expo app at your local server:** `apps/mobile/src/lib/api.ts` reads `EXPO_PUBLIC_API_URL` (defaults to `http://localhost:8787`). Use `http://10.0.2.2:8787` on an Android emulator or your machine's LAN IP on a physical phone.
- **Enabling the OpenAI Agents SDK bridge:** Copy `server/.env.example` to `server/.env` and set `OPENAI_API_KEY`. `TiffyAgent` will attach the custom MCP server over Streamable HTTP and fall back to the local deterministic router if any API call fails.
- **Service worker behavior:** `public/sw.js` only registers in production builds (`npm run build && npm run preview`), so `npm run dev` never serves stale cached modules.

---

## Key Technical Details

### 10 Custom MCP Tools

Exposed identically over stdio (`server/dist/mcp.js`), Streamable HTTP (`POST /mcp`), REST (`/api/tools/:name`), and mirrored in the browser (`src/lib/mcpTools.ts`):

`get_campus_info` · `get_hostel_info` · `get_mess_menu` · `analyse_mess_feedback` · `get_meal_votes` · `predict_food_demand` · `recommend_meal_window` · `get_campus_pickup_points` · `get_restaurant_capacity` · `get_order_analytics`

### REST API (`http://localhost:8787`)

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | Server status, demo clock, integration modes (no secrets) |
| `POST /api/clock/advance` | Advance demo clock (`{ minutes }`) |
| `GET /api/tools`, `POST /api/tools/:name` | List or run the 10 campus tools |
| `GET/POST/DELETE /api/commerce/:channel/cart` | Separate carts for `food` and `instamart` |
| `GET /api/commerce/:channel/catalog` | Food menu or Instamart catalog |
| `POST /api/commerce/:channel/payment-intents` | Create server-side intent (idempotent, 10-min TTL) |
| `POST /api/commerce/:channel/payment-intents/:intentId/confirm` | Confirm payment (`{ confirm: true }`, single-use) |
| `GET/POST /api/commerce/:channel/orders` | List orders (OTP/QR masked) or place order (requires paid intent + idempotency key) |
| `GET /api/commerce/:channel/orders/:id` | Full order with CampusDrop pass |
| `POST /api/commerce/:channel/orders/:id/ready` | Kitchen marks order ready |
| `POST /api/commerce/:channel/orders/:id/dispatch` | Ops dispatches wave for the pickup point |
| `POST /api/pickup/verify` | Verify `{ orderId, qr?, otp? }` (single-use, `timingSafeEqual`, requires `in_wave`) |
| `POST /api/agent/ask`, `POST /api/agent/confirm` | Chat with Tiffy; confirm proposed orders explicitly |
| `POST /api/ocr/menu` | Mock menu OCR parser |
| `GET/POST /api/admin/pickup-points` | List, close, or reopen pickup points |
| `GET /api/admin/orders` | Ops order list (OTP masked) |
| `POST /mcp` | Stateless Streamable HTTP MCP endpoint |

### Security & Integrity Guarantees

- **Payment intents** are created server-side, scoped to `channel + session`, expire after 10 minutes, and require `{ confirm: true }`.
- **Idempotency** is enforced on `placeOrder` via client keys; replaying a key returns the original order without duplicating it.
- **Pickup tokens** are compared with `node:crypto` `timingSafeEqual`, require the order to be `in_wave`, and are marked `TOKEN_USED` after one use. In `supabase/schema.sql`, tokens are stored as SHA-256 digests and verified via a `service_role`-only RPC.
- **No individual scoring:** Skip-risk forecasts and sentiment are always aggregated at the hostel × meal level.

---

## Ideas for Extending This

- **Swap in Supabase persistence:** Wire `@supabase/supabase-js` into `server/` using `supabase/schema.sql` and `SUPABASE_SERVICE_ROLE_KEY` to replace the in-memory maps.
- **Train a real forecast model:** Replace the heuristic weights in `src/lib/forecast.ts` with a regression or gradient-boosted model over historical `meal_votes` and academic calendar events.
- **Real Menu OCR:** Plug a vision model into `POST /api/ocr/menu` to parse noticeboard photos into structured dishes and prices.
- **Route-level code splitting:** Lazy-load the Restaurant and Ops/Admin bundles in the PWA to bring the main JS chunk under Vite's 500 kB warning threshold.
- **Push notifications:** Wire Expo push tokens in `apps/mobile` for wave dispatch and window-closing alerts.

---

## License / Non-Affiliation

Swiggy, Instamart, and related marks belong to their respective owners. This project is an independent demo; all figures, forecasts, orders, and payments are simulated.
