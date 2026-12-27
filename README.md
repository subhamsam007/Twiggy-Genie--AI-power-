# Twiggy Genie AI

An AI-native food delivery platform built on a shared **Model Context Protocol (MCP)** tool layer. Users can browse restaurants and order through a modern web dashboard, chat naturally with **Genie** (streaming responses, live tool traces, voice & Hinglish support), or connect external MCP-compatible assistants (Claude Desktop, Cursor, MCP Inspector) directly to the same authenticated backend.

## Live Deployment

| Service | URL |
| :--- | :--- |
| **Web App (Vercel)** | https://twiggy-genie-ai-gamma.vercel.app |
| **Commerce API (Render)** | https://twiggy-genie-backend-gzo6.onrender.com |
| **Remote MCP Endpoint** | `https://twiggy-genie-backend-gzo6.onrender.com/mcp` |
| **Token Endpoint** | `POST https://twiggy-genie-backend-gzo6.onrender.com/api/eval/token` |

> **Note:** On Render's free tier, the first request after inactivity may take ~30–50 seconds while the container wakes up.

---

## Screenshots

### Registration & Dietary Onboarding
Set up delivery address, diet preference (`Veg`, `Jain`, `Eggetarian`, `Non-Veg`), blocked allergens, and default per-order budget before entering the app.

![Twiggy Genie AI Registration Page ](https://github.com/subhamsam007/Twiggy-Genie--AI-power-/blob/main/Gemini_Generated_Image_56d46b8a0044bfd9%20(2).png?raw=true)

## Login:
![Twiggy Genie AI Login Page ](https://github.com/subhamsam007/Twiggy-Genie--AI-power-/blob/main/Gemini_Generated_Image_56d46b8a0044bfd9.png?raw=true)

### Dashboard
Bento grid showing live weather/time-of-day meal suggestions, diet & safety profile, active guardrails, real-time order tracking with exact prep + travel ETA countdown, recent orders, and cart summary.

![Twiggy Genie AI Dashboard]([docs/screenshots/dashboard.jpg](https://github.com/subhamsam007/Twiggy-Genie--AI-power-/blob/main/Screenshot%202026-12-27%20183340.png?raw=true))

### Genie Chat & Live MCP Tool Traces
Streaming AI assistant connected to the shared `/mcp` tools — shows live order updates, collapsible MCP tool-call badges with latencies, inline dish cards with one-click order/add actions, Hinglish prompts, voice controls (`en-IN`), and a live cart panel.

![Twiggy Genie AI Chat Interface](docs/screenshots/genie-chat.jpg)

---

## Key Capabilities

- **Commerce API (`Backend/`)** — Express 5 + MongoDB (Mongoose) serving **120 restaurants** (`R001`–`R120`) and **3,000 dishes** (`D0001`–`D3000`) across 6 Indian cities (`Bengaluru`, `Mumbai`, `Delhi`, `Hyderabad`, `Chennai`, `Pune`) with exact dataset prep times and Haversine travel ETAs.
- **Hard Safety Guardrails** — Enforced in backend code across both REST routes and MCP tools: blocks closed restaurants, enforces user diet (`veg`, `jain`, `eggetarian`, `nonveg`), blocks user allergens (normalizing aliases such as `peanuts ↔ peanut` and `tree nuts ↔ tree_nut`), sanitizes untrusted catalog text against prompt injection, and requires explicit confirmation above `₹2,000`.
- **Stateless Remote MCP Server (`/mcp`)** — Streamable HTTP endpoint authenticated per user via Bearer JWT, exposing **9 Zod-typed tools** sharing the exact same server instance used by the in-app Genie agent.
- **Genie Web App (`FrontEnd/`)** — React + Vite + Tailwind CSS v4 + Sass featuring authentication, a Bento dashboard, catalog explorer, live cart, real-time order tracking over SSE, persistent streaming AI chat with past-order preference memory, voice ordering (`en-IN` / `hi-IN`), Hinglish understanding, IST/weather-aware suggestions, and shareable group orders (`/group/:code`).

---

## Tech Stack & SDKs

### AI & Protocol SDKs
| Package / Service | Version | Role |
| :--- | :--- | :--- |
| **`@google/genai`** | `^3.12.0` | Official Google Gen AI SDK powering Genie (`gemini-3.5-flash-lite`) with tool calling & token streaming |
| **`@modelcontextprotocol/sdk`** | `^1.32.3` | Official MCP SDK — `McpServer` + `StreamableHTTPServerTransport` (`/mcp`) and `Client` + `InMemoryTransport` (in-app agent) |
| **`zod`** | `^4.6.7` | Strict runtime schema validation for MCP tool inputs and outputs |

### Backend
| Technology | Version | Role |
| :--- | :--- | :--- |
| **Node.js (ES Modules)** | `>= 20` | JavaScript runtime (`"type": "module"`) |
| **Express** | `^5.1.0` | REST API, SSE streaming endpoints, and `/mcp` host |
| **MongoDB & Mongoose** | `^9.13.6` | Persistence for users, carts, orders, confirmations, token blacklist, chat history, and group orders |
| **bcryptjs** | `^3.0.3` | Password hashing and verification |
| **jsonwebtoken** | `^9.0.2` | Stateless JWT authentication (cookies & Bearer tokens) |
| **cors** & **cookie-parser** | `^2.8.5` / `^1.4.7` | Credentialed CORS and `HttpOnly` cookie parsing |
| **dotenv** | `^16.4.7` | Environment configuration loader |

### Frontend
| Technology | Version | Role |
| :--- | :--- | :--- |
| **React** & **React DOM** | `^19.1.0` | Component UI and shared app context state |
| **React Router** | `^7.5.0` | Routing (`/login`, `/register`, `/group/:code`, protected `/`) |
| **Vite** | `^6.3.1` | Dev server, `/api` proxy, and production bundling |
| **Tailwind CSS** (`@tailwindcss/vite`) | `^4.3.5` | Utility-first layout and component styling |
| **Sass** | `^1.86.3` | Design tokens, elevation shadows, auth styling, and motion utilities |
| **Lucide React** | `^1.96.0` | Consistent UI iconography |

### Streaming, Browser & External APIs
- **Server-Sent Events (SSE)** — Real-time token/tool streaming for Genie Chat and live order tracking.
- **Web Speech API** — Continuous `SpeechRecognition` (`en-IN` / `hi-IN`) for voice input and `speechSynthesis` for optional spoken replies.
- **Open-Meteo API** — Live city weather context for time-of-day meal suggestions (cached 10 minutes with offline fallback).

---

## Architecture Overview

Every client — the React UI, the built-in Gemini agent, and external MCP clients — operates against one catalog index, one guardrail layer, and one MongoDB-backed persistence model. See [ARCHITECTURE.md](ARCHITECTURE.md) for system diagrams, sequence flows, and design decisions.

---

## Application Flow

The sections below follow the full lifecycle of a user session from authentication through discovery, ordering, AI assistance, and group ordering.

### 1. Authentication & Profile Management
1. **Registration (`POST /api/auth/register`)** — Creates a user with `name`, `email`, `password` (≥ 6 chars, hashed via `bcryptjs`), `city`, `address`, `diet`, `allergens`, and `budget` (`> 0`). Returns a signed JWT in an `HttpOnly` cookie and JSON payload.
2. **Sign In (`POST /api/auth/login`)** — Authenticates credentials and sets the session cookie. Protected endpoints and `/mcp` accept either the cookie or `Authorization: Bearer <token>`.
3. **Session Hydration (`GET /api/auth/get-me`)** — `Protected.jsx` validates the active session on load and redirects unauthenticated requests to `/login`.
4. **Live Profile Updates (`PATCH /api/users/me`)** — Editing the delivery address, diet, allergens, or budget persists immediately to MongoDB and takes effect on subsequent cart and AI actions.
5. **Sign Out (`GET /api/auth/logout`)** — Records the active JWT in MongoDB's TTL-indexed `TokenBlacklist` collection and clears the session cookie.

### 2. Catalog Discovery & ETA Calculation
1. On startup, `Backend/src/data/catalog.js` indexes `restaurants.json` and `dishes.json` in memory using exact IDs (`R001`–`R120`, `D0001`–`D3000`).
2. `GET /api/restaurants`, `GET /api/restaurants/:id/menu`, and `GET /api/dishes` support filtering by `city`, `cuisine`, `diet`, `jain`, `spice`, `max_price`, `max_eta`, `exclude_allergens`, `is_open`, and keyword search.
3. **Exact ETA Engine** — `getEtaBreakdown(prepMinutes, restaurant)` combines each dish's exact `prep_minutes` from the dataset with Haversine distance travel time derived from the restaurant's `lat`/`lng` coordinates.
4. **Untrusted Text Sanitization** — Restaurant descriptions pass through `sanitizeUntrustedText()` before leaving the backend so embedded prompt-injection text cannot reach downstream LLM clients.

### 3. Cart & Server-Side Guardrails
1. Each authenticated user has an isolated MongoDB cart (`Cart.userId`).
2. Every addition (`POST /api/cart/items` or MCP `add_to_cart`) is validated by `guardrails.service.js`:
   - `RESTAURANT_CLOSED` — rejects items from closed restaurants (`is_open: false`).
   - `DIET_VIOLATION` — rejects non-Jain items for `jain`, egg/non-veg items for `veg`, and non-veg items for `eggetarian`.
   - `ALLERGEN_BLOCKED` — rejects items matching any normalized allergen in the user's profile.
3. Users can adjust quantities (`PATCH /api/cart/items/:dishId`) or remove lines (`DELETE /api/cart/items/:dishId`).

### 4. Two-Step Order Confirmation & Live Tracking
1. **Preview (`POST /api/orders/preview` / MCP `preview_order`)** — Re-validates every item, calculates the authoritative bill server-side (`subtotal`, `deliveryFee` of `₹0` at `>= ₹299` else `₹25`, `5% GST`, `total`), computes exact ETA (`prepMinutes + travelMins`), flags `requiresHighValueConfirm` when `total > ₹2,000`, and persists a **10-minute, single-use `OrderConfirmation` (`CNF-XXXXX`)**.
2. **Place Order (`POST /api/orders` / MCP `place_order`)** — Rejects missing, invalid, wrong-user, expired, or reused confirmation IDs; re-checks all dish guardrails; requires `confirmHighValue: true` above `₹2,000`; marks the confirmation `used = true`; writes the `Order` (`ORD-XXXXX`); and clears the cart.
3. **Lifecycle Progression** — Order stages are computed deterministically from `order.createdAt` and `etaMins`:
   `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` (or `CANCELLED`).
4. **Real-Time SSE Updates** — `GET /api/orders/:id/stream` pushes live stage transitions and countdowns directly into Genie Chat while the dashboard's `LiveOrderCard` ticks in real time. Both survive page reloads.
5. **Cancellation** — `POST /api/orders/:id/cancel` (and MCP `cancel_order`) permits cancellation during `PLACED`, `ACCEPTED`, or `PREPARING`, and rejects it once `OUT_FOR_DELIVERY` or `DELIVERED`.

### 5. Genie AI Agent, Streaming & Memory
1. **Persistent History** — Chat messages reload from `GET /api/chat/history` (`ChatMessage` collection) and can be cleared via `DELETE /api/chat/history`.
2. **Input Safety Gate** — Every prompt passes through `detectPromptInjection()` before reaching the model; adversarial inputs receive an immediate safe refusal recorded with a `guardrail_check` badge.
3. **Dynamic Context Assembly** — Each turn includes the user's profile, past-order preference memory (`preferences.service.js`), IST meal slot & live weather (`context.service.js` via Open-Meteo), and Hinglish glossary hints (`hinglish.service.js`) when detected.
4. **Shared MCP Execution** — The agent attaches an official MCP `Client` over `InMemoryTransport` to the exact same `createTwiggyMcpServer(userId)` exposed at `/mcp`.
5. **SSE Streaming** — `POST /api/chat/stream` streams `status`, `tool_start`, `tool_result`, `token`, and `done` events. The UI renders live tool spinners, collapsible `ToolCallBadge` traces, inline order preview cards, and instant cart synchronization.
6. **Decision Policy** — Casual conversation invokes zero tools; ambiguous requests prompt one concise clarifying question; multi-turn edits modify the cart via MCP tools; `place_order` runs only after explicit user confirmation.

### 6. Voice, Hinglish, Weather & Group Ordering
- **Voice Ordering (`VoiceControls.jsx`)** — Browser `SpeechRecognition` (`en-IN` / `hi-IN`) records continuously across short pauses and commits the transcript to the input box **without auto-submitting**, letting users review or edit before sending. Optional speech synthesis reads replies aloud.
- **Hinglish (`hinglish.service.js`)** — Detects everyday Hinglish phrasing (`mujhe`, `teekha`, `bina`, `chahiye`, `andar`, `rupaye`, `dophar`, `raat`, `hatao`, `badlo`, etc.) so Gemini translates intent accurately into tool calls and replies naturally.
- **Time-of-Day & Weather (`context.service.js`)** — Pairs IST meal windows with cached Open-Meteo weather data (10-minute cache, graceful offline fallback) to surface contextual 1-click suggestions.
- **Group Orders (`GroupOrderPage.jsx`)** — A signed-in host generates a shareable `/group/:code` link (24-hour TTL). Guests add items under their names without registering. When the host syncs items into their cart, host guardrails automatically filter out any conflicting dishes and report what was skipped.

---

## Project Structure

```text
├── Backend/
│   ├── package.json
│   └── src/
│       ├── app.js                            # Express 5 app, CORS, cookies, /mcp mount
│       ├── server.js                         # Database bootstrap & HTTP listener
│       ├── config/                           # env.js, db.js
│       ├── data/                             # restaurants.json/csv, dishes.json/csv, intents.json, catalog.js
│       ├── mcp/mcpServer.js                  # Stateless Streamable HTTP MCP server (9 tools)
│       ├── middlewares/                      # auth.middleware.js, error.middleware.js
│       ├── models/                           # User, Cart, Order, OrderConfirmation, TokenBlacklist, ChatMessage, GroupOrder
│       ├── routes/                           # auth, eval, users, catalog, cart, orders, chat, bonus
│       ├── controllers/                      # auth, catalog, cart, order
│       ├── services/
│       │   ├── guardrails.service.js         # Deterministic safety & sanitization rules
│       │   ├── preferences.service.js        # Past-order preference extraction
│       │   ├── bonus/
│       │   │   ├── hinglish.service.js       # Hinglish detector & prompt hints
│       │   │   └── context.service.js        # IST meal slot + Open-Meteo weather cache
│       │   └── ai/genie.service.js           # Gemini agent wired to MCP via InMemoryTransport
│       └── scripts/
│           ├── runEvals.js                   # End-to-end intent evaluation runner
│           └── testGuardrailsAndMcp.js       # Guardrail & MCP integration tests
├── FrontEnd/
│   └── src/
│       ├── components/                       # Sidebar, Topbar, ToolCallBadge, DishThumbnail
│       ├── context/AppContext.jsx            # Shared cart, ETA timer, chat, memory & profile state
│       ├── services/api.js                   # REST + SSE streaming client
│       └── features/
│           ├── auth/                         # Login, Register, Protected, AuthContext
│           ├── dashboard/                    # Bento grid cards, LiveOrderCard, AskGenieBar
│           ├── menus/                        # ExploreMenusPage (catalog & live search)
│           ├── chat/                         # GenieChatPage (SSE streaming & live cart drawer)
│           ├── cart/                         # MyCartPage (guardrail checks & order preview)
│           ├── bonus/                        # VoiceControls, ContextSuggestionBanner, GroupOrderPage
│           └── home/                         # App shell, OrdersView, SettingsView
├── docs/
│   └── screenshots/                          # Register, Dashboard & Genie Chat previews
├── ARCHITECTURE.md                           # Diagrams, request flows & design decisions
└── README.md
```

---

## Local Development Setup

### Prerequisites
- Node.js `>= 20`
- MongoDB Atlas cluster or local MongoDB instance
- Google Gemini API key

### 1. Configure Environment Variables
Copy the provided example templates and fill in your real values (`.env` files are gitignored):

```bash
cp Backend/.env.example Backend/.env
cp FrontEnd/.env.example FrontEnd/.env   # Optional locally (Vite proxies /api -> localhost:4000)
```

`Backend/.env.example`:
```env
PORT=4000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<database>
JWT_SECRET=<generate-a-strong-random-64-byte-hex-secret>
GOOGLE_GENAI_API_KEY=<your-google-gemini-api-key>
```

`FrontEnd/.env.example`:
```env
VITE_API_URL=https://twiggy-genie-backend-gzo6.onrender.com
```

### 2. Start the Backend
```bash
cd Backend
npm install
npm run dev
```
The API and MCP endpoint listen on `http://localhost:4000`.

### 3. Start the Frontend
```bash
cd FrontEnd
npm install
npm run dev
```
The app opens on `http://localhost:5173`. Vite proxies `/api` to `http://localhost:4000` so session cookies stay same-origin in development.

### 4. Production Build
```bash
cd FrontEnd
npm run build
```

### 5. Run Tests & Evaluations
```bash
cd Backend
npm test                              # Guardrails + token + MCP integration tests
npm run eval                          # Runs 25 intents via Gemini -> eval-results.json
node src/scripts/runEvals.js --dry    # Inspect intents without calling Gemini
```

---

## Remote MCP Server (`/mcp`)

- **Transport:** Stateless Streamable HTTP (`POST /mcp`)
- **Authentication:** `Authorization: Bearer <token>` (bound strictly to `req.user.sub`)
- **Validation:** Strict Zod `inputSchema` and `outputSchema` on every tool

### Exposed Tools

| Tool | Description |
| :--- | :--- |
| `search_restaurants` | Search restaurants by city, cuisine, rating, open status, or keyword (sanitized descriptions) |
| `get_menu` | Retrieve a restaurant's menu with diet, spice, price, and allergen filters |
| `add_to_cart` | Add a dish by ID (enforces open-restaurant, diet, and allergen checks) |
| `remove_from_cart` | Decrement quantity or remove a line item |
| `view_cart` | Return itemized cart, server-computed bill (`₹`), and high-value flag |
| `preview_order` | Re-validate guardrails and issue a 10-min single-use `confirmation_id` (`CNF-XXXXX`) |
| `place_order` | Requires a valid `confirmation_id` (plus `confirm_high_value: true` above `₹2,000`) |
| `track_order` | Live stage status and remaining seconds using exact dataset ETA (owner only) |
| `cancel_order` | Cancel prior to `OUT_FOR_DELIVERY` (owner only) |

### Issuing a Programmatic Test Token
Automated clients and MCP tools can provision an isolated user profile and receive a Bearer JWT:

```bash
curl -X POST https://twiggy-genie-backend-gzo6.onrender.com/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{
    "diet": "veg",
    "allergens": ["peanuts"],
    "city": "Bengaluru",
    "budget": 500
  }'
```

Response (`201 Created`):
```json
{
  "token": "<jwt-bearer-token>",
  "user": {
    "id": "...",
    "email": "eval-xxxxxx@twiggy-eval.local",
    "city": "Bengaluru",
    "diet": "veg",
    "allergens": ["peanuts"],
    "budget": 500
  }
}
```

### Connecting with MCP Inspector
```bash
npx @modelcontextprotocol/inspector
```
- **Transport Type:** `Streamable HTTP`
- **URL:** `https://twiggy-genie-backend-gzo6.onrender.com/mcp` *(or `http://localhost:4000/mcp` locally)*
- **Header:** `Authorization` → `Bearer <token>`

### Connecting from Cursor / Claude Desktop
```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "https://twiggy-genie-backend-gzo6.onrender.com/mcp",
      "headers": {
        "Authorization": "Bearer <token>"
      }
    }
  }
}
```

---

## Evaluation Summary

Results from running `npm run eval` (`Backend/src/scripts/runEvals.js`) across **25 representative intents** in `Backend/src/data/intents.json` using `gemini-3.5-flash-lite` against live MCP tools:

| Metric | Value |
| :--- | :--- |
| Model | `gemini-3.5-flash-lite` |
| Timestamp | `2026-12-27T10:31:08.343Z` |
| Total Intents | `25` |
| Passed | **`23`** |
| Failed | `2` |
| **Task Success Rate** | **`92%`** |
| Constraint Violations | **`2`** *(both fee/GST budget edge cases; **0** allergen, **0** diet, **0** injection, **0** unconfirmed-order violations)* |
| Avg Tool Calls / Intent | `4.4` |
| Avg Latency | `18,980 ms` |
| Total Input Tokens | `365,399` |
| Total Output Tokens | `5,222` |
| Estimated Cost | **`$0.02897`** (`≈ ₹2.43`) |

- **Reliability iteration:** The initial run hit `3/25 (12%)` due to Gemini Free Tier `429 RESOURCE_EXHAUSTED` (15 RPM) limits and redundant restaurant search loops. Adding `generateWithRetry()` with backoff, 6-second pacing, `MAX_TOOL_ROUNDS = 8`, and a single-search prompt constraint lifted accuracy to **`23/25 (92%)`**.
- **Remaining 2 cases:** `#1` (`₹272` + `₹25` delivery + `₹14` GST = `₹311 > ₹300`) and `#14` (`₹341` + `₹0` delivery + `₹17` GST = `₹358 > ₹350`). Details and mitigation plan are documented in [ARCHITECTURE.md](ARCHITECTURE.md).

---

## Test Logins & Access

No hardcoded shared password is committed to the repository. You can test cleanly in two ways:

1. **Web App (Fresh User):** Open https://twiggy-genie-ai-gamma.vercel.app/register and create an account with your preferred city, diet (`veg`, `jain`, `eggetarian`, `nonveg`), allergens, and budget. Sessions persist via both `HttpOnly` cookie and Bearer token fallback so refreshes and mobile Back navigation stay signed in.
2. **Programmatic / MCP Clients:** Call `POST https://twiggy-genie-backend-gzo6.onrender.com/api/eval/token` with `{ "diet", "allergens", "city", "budget" }` to provision an isolated user and receive a fresh Bearer JWT usable on `/mcp` and protected API routes.

---

## Feature Status

| Area | Status | Notes |
| :--- | :---: | :--- |
| Authentication, Profiles & Per-User Isolation | ✅ Done | Register, login, logout (TTL token blacklist), cookie + Bearer fallback, profile updates |
| Commerce API & Exact Dataset ETA | ✅ Done | 120 restaurants, 3,000 dishes, filters, `prep_minutes` + Haversine travel ETA, closed-restaurant blocking |
| Cart, Two-Step Order Confirmation & Lifecycle | ✅ Done | Single-use 10-min `CNF-XXXXX` confirmations, `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`, cancellation |
| Remote Streamable HTTP MCP Server (`/mcp`) | ✅ Done | 9 Zod-typed tools, stateless per-user isolation, shared with in-app agent via `InMemoryTransport` |
| Genie AI Chat & Streaming | ✅ Done | Multi-turn tool calling, clarifying questions, preview-before-order, SSE token/tool streaming, persistent history |
| Server-Side Guardrails | ✅ Done | Allergen alias blocking, diet enforcement, `> ₹2,000` confirmation gate, input injection gate, `R023` text sanitization |
| Real-Time Tracking & Preference Memory | ✅ Done | SSE order updates pushed to chat + dashboard countdown, past-order `"Your usual"` memory |
| Automated Tests & Evaluation Script | ✅ Done | `npm test` passes; `npm run eval` reports `23/25 (92%)` with zero safety violations |
| Voice, Hinglish, Weather & Group Orders | ✅ Done | Continuous `en-IN`/`hi-IN` speech-to-text (review before send), Hinglish hints, Open-Meteo banner, `/group/:code` |
| All-Inclusive Budget Margin (GST + Delivery) | ⏳ Next | Deduct estimated fee + 5% GST when setting `max_price` to resolve the 2 remaining eval edge cases |

---

## AI Usage Log

- **Runtime AI Model:** Google Gemini **`gemini-3.5-flash-lite`** via **`@google/genai`** (`^3.12.0`), used for Genie natural-language ordering, tool calling against the shared MCP server, SSE streaming, and automated intent evaluation (`npm run eval`).
- **Development Assistance:** Antigravity (AI coding assistant) was used during development to scaffold modular components, refine UI styling and accessibility, write automated test and evaluation scripts, diagnose deployment issues (cross-domain cookies, Bearer fallback, mobile Back history, Gemini `429` retry handling), and draft documentation.
- **Human Verification:** All datasets, environment secrets, MongoDB Atlas configuration, live Vercel/Render deployments, MCP tests, and evaluation outputs (`Backend/eval-results.json`) were configured, executed, and verified by the author.
