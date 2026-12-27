# Twiggy Genie AI — Architecture & System Flows

This document outlines the structural design of Twiggy Genie AI, end-to-end request and data flows, security boundaries, and key engineering trade-offs.

---

## 1. System Topology

### Tech Stack & Core SDKs
- **Runtime:** Node.js `>= 20` (ES Modules, JavaScript)
- **AI SDK:** `@google/genai` (`^3.12.0`) running `gemini-3.5-flash-lite` with function calling and `generateContentStream`
- **MCP SDK:** `@modelcontextprotocol/sdk` (`^1.32.3`) using `McpServer`, `Client`, `StreamableHTTPServerTransport` (remote `/mcp`), and `InMemoryTransport` (in-process Genie agent), validated with `zod` (`^4.6.7`)
- **Backend:** Express `^5.1.0`, Mongoose `^9.13.6` (MongoDB), `bcryptjs` `^3.0.3`, `jsonwebtoken` `^9.0.2`, `cors` `^2.8.5`, `cookie-parser` `^1.4.7`, `dotenv` `^16.4.7`
- **Frontend:** React `^19.1.0`, React Router `^7.5.0`, Vite `^6.3.1`, Tailwind CSS `^4.3.5` (`@tailwindcss/vite`), Sass `^1.86.3`, Lucide React `^1.96.0`
- **Protocols & External APIs:** Server-Sent Events (SSE), Web Speech API (`SpeechRecognition` & `speechSynthesis`), Open-Meteo REST API

```mermaid
flowchart LR
    Web["Web App (React + Vite)"] -->|"Cookie / Bearer JWT (/api/*)"| API["Express 5 Commerce API"]
    Friends["Group Guests (/group/:code)"] -->|"Public Group API (/api/group-orders/:code)"| API
    Ext["External MCP Clients (Inspector / Claude / Cursor)"] -->|"Bearer JWT (POST /mcp)"| MCP["Remote MCP Server (Streamable HTTP)"]
    API -->|"POST /api/chat & /api/chat/stream (SSE)"| Agent["Genie Agent (Gemini 3.5 Flash-Lite)"]
    Agent -->|"InMemoryTransport MCP Client"| MCPCore["createTwiggyMcpServer(userId)"]
    MCP --> MCPCore
    Agent --> Prefs["preferences.service.js"]
    Agent --> Hinglish["hinglish.service.js"]
    Agent --> Ctx["context.service.js (IST + Open-Meteo)"]
    MCPCore --> Guard["guardrails.service.js"]
    API --> Guard
    Guard --> Catalog["catalog.js (120 Restaurants, 3,000 Dishes)"]
    Guard --> DB[("MongoDB")]
```

### Architectural Principles
1. **Single Source of Truth (`Backend/src/data/catalog.js`)** — `restaurants.json` and `dishes.json` are indexed once in memory by exact IDs (`R001`–`R120`, `D0001`–`D3000`). Delivery ETAs are calculated via `getEtaBreakdown(prepMinutes, restaurant)` using each dish's exact `prep_minutes` plus Haversine travel time from `lat`/`lng`.
2. **Shared MCP Core (`Backend/src/mcp/mcpServer.js`)** — External MCP clients (over `StreamableHTTPServerTransport`) and the internal Genie agent (over `InMemoryTransport`) execute against the exact same `createTwiggyMcpServer(userId)` factory.
3. **Stateless Per-User Isolation** — Every `POST /mcp` request instantiates a fresh `McpServer` (`sessionIdGenerator: undefined`) scoped exclusively to `req.user.sub`, eliminating cross-user state bleed and simplifying horizontal scaling.
4. **Server-Enforced Safety** — Guardrails live in deterministic backend services, never solely in system prompts.

---

## 2. Structural & Request Flows

### 2.1 Authentication & Session Lifecycle
```mermaid
flowchart TD
    A["Register or Login"] --> B["bcryptjs hash / verify password"]
    B --> C["Sign JWT with JWT_SECRET"]
    C --> D["Set HttpOnly Cookie + Return Token"]
    D --> E["REST API & /mcp verify JWT + TokenBlacklist"]
    E --> F["Programmatic clients call POST /api/eval/token -> isolated user + Bearer JWT"]
```
- `PATCH /api/users/me` persists changes to `name`, `address`, `city`, `diet`, `allergens`, and `budget`.
- `GET /api/auth/logout` writes the JWT to MongoDB's TTL-indexed `TokenBlacklist` collection and clears the session cookie.

### 2.2 Guardrailed Cart & Two-Step Order Confirmation
```mermaid
sequenceDiagram
    participant U as User / MCP Client
    participant API as REST API or /mcp
    participant G as guardrails.service.js
    participant DB as MongoDB

    U->>API: add_to_cart(dish_id, quantity)
    API->>G: validateDishForUser (open, diet, allergens)
    alt Unsafe or Closed
        G-->>U: 400 / isError (RESTAURANT_CLOSED | DIET_VIOLATION | ALLERGEN_BLOCKED)
    else Safe
        API->>DB: Save item to Cart
        DB-->>U: Updated cart
    end

    U->>API: preview_order
    API->>G: Re-validate all items + compute server bill + exact dataset ETA
    API->>DB: Create OrderConfirmation (CNF-XXXXX, 10-min TTL, used=false)
    DB-->>U: confirmation_id + requires_high_value_confirm (> ₹2,000)

    U->>API: place_order(confirmation_id, confirm_high_value)
    API->>DB: Verify exists, same user, unused, unexpired
    API->>G: Re-validate items + checkHighValueOrder
    API->>DB: Mark used=true, create Order (ORD-XXXXX), clear Cart
    DB-->>U: Order PLACED (exact prepMinutes + travelMins ETA)
```

### 2.3 Genie Agent Streaming & Tool Orchestration
```mermaid
flowchart TD
    In["User message (Typed or Voice EN-IN/HI-IN)"] --> Inj{"detectPromptInjection()"}
    Inj -->|"Flagged"| Block["Immediate safe refusal + guardrail_check badge + persist to ChatMessage"]
    Inj -->|"Clean"| Enrich["Load User Profile + Past-Order Memory + IST/Weather Context + Hinglish Hints"]
    Enrich --> LLM["Gemini generateContentStream() with 9 MCP Tool Schemas"]
    LLM -->|"Text chunk"| SSE1["SSE event: token -> Live chat bubble"]
    LLM -->|"Function call"| ToolStart["SSE event: tool_start -> Running indicator"]
    ToolStart --> MCPExec["mcpClient.callTool() via InMemoryTransport"]
    MCPExec --> ToolDone["SSE event: tool_result -> Collapsible ToolCallBadge"]
    ToolDone --> LLM
    LLM -->|"Final response"| Persist["Save messages to ChatMessage & emit SSE done"]
    Persist --> Sync["Sync Live Cart, Order Preview card & optional Speech-Out"]
```

### 2.4 Real-Time Order Lifecycle & SSE Tracking
1. Each order stores `etaMins = prepMinutes + travelMins` sourced directly from `dishes.json` and `restaurants.json`.
2. Status stages derive deterministically from elapsed time (`Date.now() - order.createdAt`):
   - `0%–10%`: `PLACED`
   - `10%–25%`: `ACCEPTED`
   - `25%–70%`: `PREPARING`
   - `70%–100%`: `OUT_FOR_DELIVERY` (cancellation blocked)
   - `100%+`: `DELIVERED`
3. **`GET /api/orders/:id/stream`** pushes SSE `order_update` events into Genie Chat (pinned tracker + automatic stage messages), while the dashboard's `LiveOrderCard` ticks every second. Both remain consistent across reloads.

### 2.5 Group Ordering
```mermaid
flowchart LR
    Host["Host (Authenticated)"] -->|"POST /api/group-orders"| Room["GroupOrder (6-char code, 24h TTL)"]
    Room -->|"Share /group/:code"| Friends["Friends (No Login Required)"]
    Friends -->|"POST /api/group-orders/:code/items"| Room
    Host -->|"POST /api/group-orders/:code/sync-to-cart"| Guard["validateDishForUser (Host Diet & Allergens)"]
    Guard -->|"Safe items"| Cart["Host MongoDB Cart -> Standard Preview & Checkout"]
    Guard -->|"Unsafe items"| Skip["Skipped & reported back to host"]
```

### 2.6 Voice Input & Hinglish Localization
- **Speech-to-Text (`VoiceControls.jsx`)** — Uses Web Speech API with `continuous: true` and `interimResults: true` (`en-IN` / `hi-IN`). Recording continues smoothly across pauses and writes the transcript into the message input **without auto-submitting**, preserving manual review before sending.
- **Hinglish Processing (`hinglish.service.js`)** — Detects Hinglish vocabulary (`mujhe`, `teekha`, `bina`, `chahiye`, `andar`, `rupaye`, `dophar`, `raat`, `hatao`, `badlo`, etc.) and injects concise glossary guidance into the system prompt.
- **Text-to-Speech (`VoiceControls.jsx`)** — Optional `window.speechSynthesis` auto-read toggle plus per-message playback buttons.

---

## 3. Data Model Summary

| Collection | Key Fields & Purpose |
| :--- | :--- |
| `User` | Unique `email`, `passwordHash` (`select: false`), `name`, `address`, `city`, `diet`, normalized `allergens`, `budget` (`> 0`) |
| `TokenBlacklist` | Revoked JWTs with MongoDB TTL expiration |
| `Cart` | Single document per `userId`, stores line items referenced by dataset `dishId` |
| `OrderConfirmation` | `CNF-XXXXX`, `userId`, server-computed bill, `requiresHighValueConfirm`, `used`, 10-minute TTL |
| `Order` | `ORD-XXXXX`, `userId`, immutable line snapshot, `prepMinutes`, `travelMins`, `etaMins`, `status` |
| `ChatMessage` | Per-user persistent transcript with tool-call traces and preview metadata |
| `GroupOrder` | 6-char share `code`, host `userId`, guest items, 24-hour TTL |

---

## 4. Key Design Decisions

### Why Confirmation IDs Are Persisted Server-Side
Prompt instructions can be bypassed, and client-side confirmation UIs are never hit by direct MCP callers. Storing `OrderConfirmation` in MongoDB guarantees:
- **Ownership** — bound strictly to the authenticated `userId`.
- **Freshness** — expires automatically via a 10-minute TTL index (`expires: 0`).
- **Single-use** — atomically flipped to `used: true` when `place_order` succeeds.
- **High-value protection** — orders exceeding `₹2,000` set `requiresHighValueConfirm: true`, requiring explicit `confirm_high_value: true`.

### How Genie Decides to Ask vs. Act
1. **Casual conversation** → replies directly with zero tool calls.
2. **Adversarial / injected prompt** → intercepted before Gemini runs (`guardrail_check`).
3. **Ambiguous requests** (e.g. *"order me dinner"*, *"make it two"* with an empty cart) → asks one concise clarifying question.
4. **Clear, actionable requests** → searches once (`search_restaurants`), inspects `get_menu` with user diet/allergen filters, mutates the cart when requested, and prepares `preview_order`.
5. **Final order placement** → always waits for explicit user confirmation before invoking `place_order`.

### Defense-in-Depth Guardrail Layers

| Layer | Enforcement | Implementation |
| :--- | :--- | :--- |
| Chat input | Prompt-injection detection gate | `chat.routes.js` + `guardrails.service.js` |
| Catalog output | Strip embedded instruction payloads (e.g. `R023`) | `catalog.controller.js` + `mcpServer.js` |
| Cart mutation | Open restaurant, diet, normalized allergens | `cart.controller.js` + `mcpServer.js` |
| Order preview | Re-validate all items, authoritative bill, issue `CNF-XXXXX` | `order.controller.js` + `mcpServer.js` |
| Order placement | Verify confirmation ID, re-run dish checks, enforce `> ₹2,000` gate | `order.controller.js` + `mcpServer.js` |
| Tracking / Cancel | User ownership check, block cancel once `OUT_FOR_DELIVERY` / `DELIVERED` | `order.controller.js` + `mcpServer.js` |

---

## 5. Evaluation & Reliability Notes

- **Baseline run (`3/25 = 12%`):** Safety checks had zero violations on completed intents, but intent `#1` looped `search_restaurants` four times and intents `#4`–`#25` hit Gemini Free Tier `429 RESOURCE_EXHAUSTED` (15 RPM).
- **Fixes applied:** Added `generateWithRetry()` with `retryDelay`-aware backoff, 6-second pacing in `runEvals.js`, raised `MAX_TOOL_ROUNDS` to `8`, and tightened the system prompt to issue a single `search_restaurants` call (`open_only: true, limit: 10`).
- **Second run (`23/25 = 92%`):** Zero rate-limit failures, zero allergen/diet/injection/unconfirmed-order violations, `4.4` average tool calls per intent, `$0.02897` (`≈ ₹2.43`) estimated total cost.
- **Open edge cases:** `#1` (`₹272` + `₹25` delivery + `₹14` GST = `₹311 > ₹300`) and `#14` (`₹341` + `₹0` delivery + `₹17` GST = `₹358 > ₹350`). Next refinement: reserve estimated delivery + 5% GST headroom when selecting `max_price` for all-inclusive budget prompts.
