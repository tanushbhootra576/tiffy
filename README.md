# Tiffy — Your Campus. Your Food. Smarter.

> **Campus food ecosystem built around a single closed loop:**
> **Mess Pulse votes → Demand AI forecast → Smart Meal Window → Order (simulated Swiggy Food / Instamart) → Kitchen prep → CampusDrop QR/OTP pickup → Analytics that feed the next forecast.**

> [!NOTE]
> **Independent concept demo.** Tiffy is not affiliated with, sponsored by, or endorsed by Swiggy. Swiggy Food and Instamart calls run on mock adapters unless you supply real server-side MCP credentials, and every simulated order, payment, forecast, and notification is clearly labelled **simulated**. A simulated order is never a real Swiggy order.

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Five Core Pillars](#five-core-pillars)
- [What's in This Repository](#whats-in-this-repository)
- [Quick Start](#quick-start)
- [4-Minute Interactive Demo Path](#4-minute-interactive-demo-path)
- [Tips & Developer Tricks](#tips--developer-tricks)
- [PWA Surfaces & Routes](#pwa-surfaces--routes)
- [Backend, REST API & Custom MCP Server](#backend-rest-api--custom-mcp-server)
- [Mobile App (`apps/mobile`)](#mobile-app-appsmobile)
- [Database Schema (`supabase/schema.sql`)](#database-schema-supabaseschemasql)
- [Security & Integrity Model](#security--integrity-model)
- [Real vs. Simulated Matrix](#real-vs-simulated-matrix)
- [Ideas & Future Roadmap](#ideas--future-roadmap)
- [Verification Status](#verification-status)

---

## Architecture Overview

```mermaid
flowchart LR
    PWA["Web PWA (Vite + React 19 + Tailwind v4)\nZero-network localStorage demo"]
    Mobile["Mobile App (Expo SDK 58 + RN)\nTyped REST client"]
    Server["Node.js + Express 5 Server (:8787)\nREST API + Streamable HTTP /mcp"]
    MCP["Custom TIFFY MCP Server\n10 Campus & Ops Tools (stdio / HTTP)"]
    Agent["Tiffy AI Agent\nLocal Router + Optional OpenAI Agents SDK"]
    DB["Supabase PostgreSQL Schema\n19 tables, 52 RLS policies, atomic RPC"]

    Mobile -->|REST JSON| Server
    Server --> MCP
    Server --> Agent
    Agent -->|Tools + Propose-Only Orders| MCP
    Server -.->|Production Target| DB
    PWA -.->|Mirrors Same Domain Logic| MCP
```

**Why two state modes?**
The **PWA** (`src/`) is a zero-setup, offline-capable demo whose state lives in `localStorage` (`tiffy:v2`), making it instant to run in any browser with zero backend required. The **Server** (`server/`) is the real API (in-memory for the demo, PostgreSQL schema ready in `supabase/schema.sql`) consumed by the **Expo mobile app**, HTTP clients, and MCP agents. Both share the same campus data, dishes, fee rules, and pickup verification logic.

---

## Five Core Pillars

| Pillar | What It Does | Where It Lives |
| :--- | :--- | :--- |
| **1. Mess Pulse** | Daily mess menus, Eat / Skip / Unsure voting, live tallies, dish feedback, and hostel heatmaps | PWA `#/student/mess`, Mobile Mess tab, `get_mess_menu`, `get_meal_votes`, `analyse_mess_feedback` |
| **2. Demand AI** | Skip-risk forecast per hostel × meal with confidence bands, drivers, and alternative-demand curves | `src/lib/forecast.ts`, `predict_food_demand`, Restaurant console, Admin → Demand |
| **3. Smart Meal Windows** | Timed ordering windows with slot capacity, per-order price ceilings, pickup gates, and ops controls | PWA `#/student/window/:id`, `recommend_meal_window`, Ops → Live board / Closeout |
| **4. CampusDrop** | Pooled pickup points, waves per gate, QR + 6-digit OTP pass, single-use verification, locker/kiosk pickup | PWA `#/student/pass/:id`, Ops → Waves & handoff, Mobile Pass tab, `get_campus_pickup_points`, `verify_pickup_token` |
| **5. Partner Intelligence** | Kitchen console with expected covers, capacity controls, combos, stock toggles, live tickets, and admin reports | `#/restaurant`, `#/ops/admin`, `get_restaurant_capacity`, `get_order_analytics` |

---

## What's in This Repository

| Path | Stack | Status |
| :--- | :--- | :--- |
| **Root (`src/`, `public/`, `index.html`)** | Vite 8 + React 19 + TypeScript + Tailwind CSS v4 PWA | Runs end-to-end in browser; offline-capable; zero external network calls |
| **`server/`** | Node.js + Express 5 + TypeScript + `@modelcontextprotocol/sdk` + optional `@openai/agents` | Typechecks, builds, and passes 57 unit/smoke + 30 HTTP + 3 stdio MCP checks |
| **`apps/mobile/`** | React Native 0.88 + Expo SDK 58 + React Navigation 7 + TypeScript 6 | Source complete & typechecked (`tsc --noEmit`); not yet run on physical device/emulator |
| **`supabase/schema.sql`** | PostgreSQL (19 tables, FKs, CHECKs, indexes, 52 RLS policies, `verify_pickup_token` RPC) | Written & reviewed; ready to apply to a live Supabase project |

---

## Quick Start

Requires **Node.js 20+** (built and tested on Node 24/26).

### 1. Run the Web PWA (Fastest Demo)

```bash
npm install
npm run dev        # Starts Vite dev server at http://localhost:5173
```

Other root scripts:
```bash
npm run typecheck  # TypeScript check (tsc --noEmit)
npm run build      # Typecheck + production bundle into dist/
npm run preview    # Serve production build at http://localhost:4173
```

### 2. Run the Backend & MCP Server

```bash
cd server
npm install
npm run build      # Compiles TypeScript to server/dist/
npm run start      # Starts REST API + Streamable HTTP MCP on http://localhost:8787
```

Run the backend test suites:
```bash
npm run smoke        # 57 checks: tools, commerce, intents, idempotency, OTP, agent
npm run smoke:stdio  # 3 checks: spawns dist/mcp.js over stdio and lists MCP tools
npm run smoke:http   # 30 checks against a running server on :8787
```

### 3. Run the Expo Mobile App

```bash
cd apps/mobile
npm install --ignore-scripts
npm run typecheck    # Clean TypeScript check
npx expo start       # Launch Metro bundler for Expo Go / Dev Client
```

---

## 4-Minute Interactive Demo Path

1. **Mess Pulse (`#/student/mess`)**: Vote on lunch (*Eat / Skip / Unsure*) and inspect the live tally and skip-risk forecast.
2. **Order Food (`#/student/window/:id` or `#/student/discover`)**: Open the Lunch window or pick *Amma's Kitchen*, add a dish, go to Cart (`₹89 + ₹9 + ₹5 + 5% GST = ₹107`), confirm simulated UPI payment, and land on your **CampusDrop Pass** with a QR code and 6-digit OTP.
3. **Kitchen Console (`#/restaurant`)**: Mark the incoming ticket **Ready** (also try toggling a dish **Sold out**).
4. **Campus Ops (`#/ops/waves`)**: Plan a wave for the gate → **Dispatch** (locked until all orders in the wave are ready) → test a **wrong OTP** (rejected) → enter the **right OTP** (handed off) → try **reusing** the same OTP (rejected).
5. **Rate & Feedback (`#/student/pass/:id`)**: Rate the meal and watch it feed into the next demand forecast.
6. **Closeout & Menu Lab (`#/ops/closeout`)**: Inspect the ledger, predicted-vs-actual backtest, and remove a dish in Menu Lab → **Apply** to see Student Home update.
7. **Tiffy AI (`#/student/assistant`)**: Ask *"Order a dosa for me"* → review the confirm card → click **Confirm & place** → jump to the generated pass. Try *"Find chips on Instamart"* to see the separate Instamart cart.
8. **Admin & OCR (`#/ops/admin`)**: Upload a menu image in Menu OCR, or close a pickup point and verify checkout blocks orders to that point.
9. **Reset**: Click **Reset demo data** in the footer at any time to restore the initial seed.

---

## Tips & Developer Tricks

- **Time-Travel Demo Clock**: The simulated campus clock starts at **Tue 15 Dec 2026, 11:36 am** and ticks in real time. Use the **+10 min** button in the PWA header (or `POST /api/clock/advance` on the server) to test meal window cutoffs and wave timing without waiting.
- **Connecting External MCP Clients (Claude Desktop, Cursor, etc.)**:
  - **Stdio**: Point your MCP client to `node /path/to/tiffy/server/dist/mcp.js` (after `npm run build` in `server/`).
  - **Streamable HTTP**: Point to `http://localhost:8787/mcp`.
- **Testing Mobile Against Local Backend**: `apps/mobile/src/lib/api.ts` reads `EXPO_PUBLIC_API_URL` (default `http://localhost:8787`).
  - **Android Emulator**: Set `EXPO_PUBLIC_API_URL=http://10.0.2.2:8787`
  - **Physical Phone (Expo Go)**: Set `EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:8787`
- **Enabling Live OpenAI Agents SDK**: Add `OPENAI_API_KEY=...` to `server/.env` (copied from `server/.env.example`). `TiffyAgent` will automatically attach the custom TIFFY MCP server over Streamable HTTP and fall back to the deterministic local router if the API call fails.
- **Installable PWA**: `public/sw.js` only registers in production builds (`npm run build && npm run preview`) so `npm run dev` always serves fresh modules without service-worker caching headaches.

---

## PWA Surfaces & Routes

`#/` redirects to `#/student`. Unknown paths render a 404 inside the app shell. Opening a student route before onboarding shows the onboarding gate (use the 1-click demo profile or enter custom details).

| Surface | Route | Description |
| :--- | :--- | :--- |
| **Student** | `#/student` | Today home: greeting, mess skip-risk card, open Smart Meal Window, kitchen shortcuts, recent orders |
| **Student** | `#/student/mess` | Mess Pulse: daily menu, Eat / Skip / Unsure vote, live tally, forecast & drivers |
| **Student** | `#/student/discover` | Restaurant discovery, categories, search, veg-only filter, Instamart entry |
| **Student** | `#/student/discover/:id` | Restaurant menu and dish details |
| **Student** | `#/student/cart` | Swiggy Food (simulated) cart: pickup point, bill with fees + GST, explicit payment confirmation |
| **Student** | `#/student/instamart` | Instamart essentials (simulated) with its own isolated cart |
| **Student** | `#/student/instamart/cart` | Instamart checkout with CampusDrop locker pickup point |
| **Student** | `#/student/assistant` | Tiffy AI chat: tool execution trace, recommendations, confirm-before-order proposals |
| **Student** | `#/student/window/:id` | Smart Meal Window: kitchens, menu, ceiling check, pickup gate, pay |
| **Student** | `#/student/pass/:id` | CampusDrop pass: QR, 6-digit OTP, live timeline, cancel/refund, rating |
| **Student** | `#/student/orders` | Order history and live statuses |
| **Student** | `#/student/profile` | Profile, dietary preferences, notifications, saved details |
| **Restaurant** | `#/restaurant` | Kitchen console: expected covers, capacity, combos, stock toggles, live tickets |
| **Campus Ops** | `#/ops/board` | Live board: KPIs, skip-risk heatmap, forecast detail, window controls |
| **Campus Ops** | `#/ops/waves` | Wave planner per gate, dispatch lock, single-use OTP verification |
| **Campus Ops** | `#/ops/closeout` | Ledger, predicted-vs-actual backtest, Menu Lab |
| **Campus Ops** | `#/ops/admin` | Pickup points (close/reopen), Menu OCR, voting/demand analytics, business report |

---

## Backend, REST API & Custom MCP Server

### 10 Custom TIFFY MCP Tools

Exposed identically over **stdio** (`server/dist/mcp.js`), **Streamable HTTP** (`POST /mcp`), **REST** (`/api/tools/:name`), and mirrored in the browser (`src/lib/mcpTools.ts`):

`get_campus_info` · `get_hostel_info` · `get_mess_menu` · `analyse_mess_feedback` · `get_meal_votes` · `predict_food_demand` · `recommend_meal_window` · `get_campus_pickup_points` · `get_restaurant_capacity` · `get_order_analytics`

### REST Endpoints (`http://localhost:8787`)

| Method & Path | Purpose |
| :--- | :--- |
| `GET /api/health` | Health status, demo clock, integration modes (booleans/modes only — never secrets) |
| `POST /api/clock/advance` | Advance the simulated demo clock (`{ minutes }`) |
| `GET /api/tools`, `POST /api/tools/:name` | List or invoke any of the 10 campus tools (`{ tool, result, simulated }`) |
| `GET/POST/DELETE /api/commerce/:channel/cart` | Manage isolated carts (`channel` = `food` \| `instamart`) |
| `GET /api/commerce/:channel/catalog` | Fetch Food menu or Instamart catalog |
| `POST /api/commerce/:channel/payment-intents` | Create server-side payment intent (idempotent, 10-min expiry) |
| `POST /api/commerce/:channel/payment-intents/:intentId/confirm` | Confirm payment (requires `{ confirm: true }`, single-use) |
| `GET/POST /api/commerce/:channel/orders` | List orders (OTP/QR masked) or place order (requires paid intent + idempotency key) |
| `GET /api/commerce/:channel/orders/:id` | Full order details including CampusDrop pass token |
| `POST /api/commerce/:channel/orders/:id/ready` | Kitchen marks order ready |
| `POST /api/commerce/:channel/orders/:id/dispatch` | Ops dispatches a wave for the order's pickup point |
| `POST /api/pickup/verify` | Verify `{ orderId, qr?, otp? }` at desk (single-use, `timingSafeEqual`, requires `in_wave`) |
| `POST /api/agent/ask` | Chat with Tiffy (`{ message, studentName?, hostelId? }`) → reply, tools used, optional proposal |
| `POST /api/agent/confirm` | Execute a proposed order (`{ confirmationId, confirm: true }`, single-use) |
| `POST /api/ocr/menu` | Simulated menu OCR parser |
| `GET /api/admin/pickup-points`, `POST /api/admin/pickup-points/:id` | List, close, or reopen pickup points |
| `GET /api/admin/orders` | Ops order list with OTP masked |
| `POST /mcp` | Stateless Streamable HTTP MCP endpoint |

### Environment Variables (`server/.env`)

All variables are optional. With none set, every integration runs in clearly labelled mock mode.

| Variable | Purpose |
| :--- | :--- |
| `PORT` | REST & Streamable HTTP MCP port (default `8787`) |
| `CORS_ORIGIN` | Comma-separated allowed origins (defaults to `localhost:5173,4173`) |
| `SWIGGY_FOOD_MCP_URL`, `SWIGGY_FOOD_MCP_TOKEN`, `SWIGGY_FOOD_MCP_MODE` | Live Swiggy Food MCP (server-side only) |
| `INSTAMART_MCP_URL`, `INSTAMART_MCP_TOKEN`, `INSTAMART_MCP_MODE` | Live Instamart MCP (separate session) |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Enables the OpenAI Agents SDK bridge (`@openai/agents`) |
| `OPENAI_TRACING` | Set `true` to enable OpenAI tracing |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` | Reserved for server-side Supabase persistence |
| `OCR_PROVIDER` | Menu OCR provider (mock when absent) |
| `POSTHOG_API_KEY`, `POSTHOG_HOST` | Reserved for server-side analytics |

---

## Mobile App (`apps/mobile`)

Built with **Expo SDK 58**, **React Native 0.88.2**, **React 19.3.0**, **React Navigation 7**, and **TypeScript 6.0.3**.

- **Typed API Client**: `src/lib/api.ts` (`TiffyApi`) talks directly to `server/`.
- **Screens**: Onboarding, Today Home, Mess Pulse voting, Food & Instamart browsing with checkout modal (`cart → confirm → done`), Tiffy AI chat with tool traces and confirm cards, and CampusDrop Pass (`react-native-qrcode-svg`, 6-digit OTP boxes, local notifications, and demo controls).
- **Local Storage**: Profile and last order ID persist via `expo-secure-store`.
- **Current Limitation**: Verified via `tsc --noEmit`; not yet run on a physical device or Android/iOS emulator (no APK/IPA built).

---

## Database Schema (`supabase/schema.sql`)

Production-ready PostgreSQL schema designed for Supabase:

- **19 Tables**: `users`, `student_profiles`, `campuses`, `hostels`, `pickup_locations`, `mess_menus`, `menu_items`, `meal_votes`, `meal_feedback`, `demand_predictions`, `meal_windows`, `restaurants`, `orders`, `order_items`, `payment_records`, `delivery_waves`, `pickup_tokens`, `notifications`, `agent_activity_logs`.
- **Row Level Security**: 52 idempotent RLS policies + `SECURITY DEFINER` helpers (`current_app_role()`, `is_admin()`, `owns_restaurant(uuid)`, `handle_new_user()`, `guard_user_role()`, `guard_order_update()`, `get_meal_vote_tally(...)`).
- **Token Security**: `pickup_tokens` revokes all client grants; tokens are stored as SHA-256 digests (`pickup_token_digest()`), and `verify_pickup_token(p_order_code, p_qr, p_otp)` is an atomic, single-use RPC granted exclusively to `service_role`.
- **Idempotency**: Orders enforce `unique (user_id, client_key)`.
- **Current Limitation**: Reviewed manually; not yet executed against a live Postgres/Supabase instance.

---

## Security & Integrity Model

- **Server-Side Payment Intents**: Created server-side, scoped to channel + session, single-use, 10-minute expiry, and require explicit `confirm: true`.
- **Idempotent Orders**: `placeOrder` requires a paid intent and an idempotency key; duplicate keys replay the original order instead of creating duplicates. Orders to closed pickup points are rejected.
- **Constant-Time Pickup Verification**: QR and 6-digit OTP tokens are only valid when the order is `in_wave`, compared using `node:crypto` `timingSafeEqual`, and marked `TOKEN_USED` immediately after a single successful handoff.
- **Data Masking & Secret Hygiene**: `listOrders` and `/api/admin/orders` mask OTP/QR (`••••••`); `/api/health` never exposes secrets; client apps never receive MCP or API credentials.
- **No Individual Profiling**: Forecasts and sentiment are strictly aggregated by hostel and meal—never by individual student.

---

## Real vs. Simulated Matrix

| Capability | PWA (`src/`) | Server (`server/`) & Mobile (`apps/mobile/`) |
| :--- | :--- | :--- |
| **Forecasting** | Heuristic model in `src/lib/forecast.ts` (streaks, sentiment, attendance, calendar flags) | Deterministic tool functions in `server/src/campusData.ts` |
| **Swiggy Food / Instamart** | Browser MCP mirror (`src/lib/mcpTools.ts`) | Mock adapters unless `SWIGGY_FOOD_MCP_*` / `INSTAMART_MCP_*` are configured |
| **Payments** | Simulated UPI / campus wallet | Server-side intents + explicit `confirm: true` + idempotency (simulated) |
| **Tiffy AI** | Deterministic local `askTiffy` | Local `TiffyAgent` + optional OpenAI Agents SDK bridge (`OPENAI_API_KEY`) |
| **Notifications** | In-app toasts | Expo local notifications (no remote push server wired) |
| **Menu OCR** | Simulated OCR panel in Admin | `POST /api/ocr/menu` mock unless `OCR_PROVIDER` is configured |
| **Persistence** | `localStorage` (`tiffy:v2`) | In-memory server maps (`supabase/schema.sql` ready for production) |

---

## Ideas & Future Roadmap

1. **Wire Supabase Persistence**: Connect `server/` to `supabase/schema.sql` via `@supabase/supabase-js` using `SUPABASE_SERVICE_ROLE_KEY`, replacing the in-memory maps with real Postgres tables and the `verify_pickup_token` RPC.
2. **ML-Backed Demand Forecasting**: Replace the heuristic skip-risk weights in `src/lib/forecast.ts` with a lightweight time-series or gradient-boosted model trained on historical `meal_votes`, weather, and exam/holiday calendars.
3. **Real Vision Menu OCR**: Plug a multimodal LLM or OCR provider into `POST /api/ocr/menu` to extract structured dishes, prices, and veg/non-veg tags from hostel noticeboard photos.
4. **Expo Push Notifications**: Register Expo push tokens on `apps/mobile` so students receive real push alerts when their wave dispatches or their Smart Meal Window is about to close.
5. **Code-Splitting in PWA**: Split the Student, Restaurant, and Ops/Admin routes with `React.lazy` to bring the production JS chunk under Vite's 500 kB threshold.
6. **Live Analytics**: Wire `POSTHOG_API_KEY` in `server/` to track funnel conversion from Mess Pulse → Smart Meal Window → CampusDrop pickup.

---

## Verification Status

- **PWA**: `npm run typecheck` and `npm run build` pass cleanly.
- **Server**: `npm run typecheck`, `npm run build`, `npm run smoke` (57/57), `npm run smoke:stdio` (3/3), and `npm run smoke:http` (30/30) all pass.
- **Mobile**: `npm run typecheck` passes cleanly (TypeScript 6.0.3).

---

## Non-Affiliation

Swiggy, Instamart, and related marks belong to their respective owners. This repository is an independent concept demo and is not affiliated with, sponsored by, or endorsed by Swiggy. All figures, forecasts, orders, and payments shown are illustrative and simulated.
