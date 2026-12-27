# Twiggy Genie AI — Architecture & End-to-End Flows

This document covers Twiggy's system architecture, complete data/request flows (from Auth through MCP, Genie Chat, Live Tracking, and Bonus features), security boundaries, and M6 evaluation learnings.

---

## 1. System Architecture

```mermaid
flowchart LR
    Web["Genie Web App (React + Vite)"] -->|"Cookie / Bearer JWT (/api/*)"| API["Express 5 Commerce API"]
    Friends["Friends via Share Link (/group/:code)"] -->|"Public Group API (/api/group-orders/:code)"| API
    Ext["External MCP Clients (Inspector / Claude / Cursor / Grader)"] -->|"Bearer JWT (POST /mcp)"| MCP["Remote MCP Server (Streamable HTTP)"]
    API -->|"POST /api/chat & /api/chat/stream (SSE)"| Agent["Genie Agent (Gemini 3.5 Flash-Lite)"]
    Agent -->|"InMemoryTransport MCP Client"| MCPCore["createTwiggyMcpServer(userId)"]
    MCP --> MCPCore
    Agent --> Prefs["preferences.service.js (G2)"]
    Agent --> Hinglish["hinglish.service.js"]
    Agent --> Ctx["context.service.js (IST + Open-Meteo)"]
    MCPCore --> Guard["guardrails.service.js"]
    API --> Guard
    Guard --> Catalog["catalog.js (120 Restaurants, 3,000 Dishes)"]
    Guard --> DB[("MongoDB (User, Cart, Order, OrderConfirmation, ChatMessage, GroupOrder, TokenBlacklist)")]
```

### Single Source of Truth
- **Catalog (`Backend/src/data/catalog.js`):** Indexes `restaurants.json` and `dishes.json` by exact dataset IDs (`R001`–`R120`, `D0001`–`D3000`). Computes exact ETAs via `getEtaBreakdown(prepMinutes, restaurant)` combining each dish's `prep_minutes` with Haversine travel time from `lat`/`lng`.
- **Shared MCP Core (`Backend/src/mcp/mcpServer.js`):** External clients (`POST /mcp` via `StreamableHTTPServerTransport`) and Genie's web agent (via `InMemoryTransport`) invoke the **exact same** `createTwiggyMcpServer(userId)` instance.
- **Per-User Isolation:** Every `POST /mcp` request creates a fresh stateless `McpServer` (`sessionIdGenerator: undefined`) bound strictly to `req.user.sub`, eliminating cross-user data leakage.

---

## 2. Complete End-to-End Flows

### A. Auth & Profile Flow
```mermaid
flowchart TD
    A["User Registers or Logs In"] --> B["bcrypt hash/verify password"]
    B --> C["Sign JWT with JWT_SECRET"]
    C --> D["Set HttpOnly Cookie + Return Token"]
    D --> E["Protected Routes & /mcp verify JWT + TokenBlacklist"]
    E --> F["Eval Grader calls POST /api/eval/token -> fresh user + Bearer JWT"]
```
- `PATCH /api/users/me` updates `name`, `address`, `city`, `diet`, `allergens`, and `budget` in MongoDB.
- `GET /api/auth/logout` blacklists the JWT in `TokenBlacklist` (MongoDB TTL auto-cleanup) and clears the cookie.

### B. Commerce, Guardrails & Two-Step Order Flow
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

### C. Genie Chat Streaming, Persistence & Context Flow (M4 + G1 + G2 + Bonus)
```mermaid
flowchart TD
    In["User message (Typed or Voice EN-IN/HI-IN)"] --> Inj{"detectPromptInjection()"}
    Inj -->|"Flagged"| Block["Instant safe refusal + guardrail_check badge + save to ChatMessage"]
    Inj -->|"Clean"| Enrich["Load User Profile + G2 Order Memory + IST/Weather Context + Hinglish Hints"]
    Enrich --> LLM["Gemini generateContentStream() with all 9 MCP Tool Schemas"]
    LLM -->|"Text chunk"| SSE1["SSE event: token -> Live UI bubble"]
    LLM -->|"Function call"| ToolStart["SSE event: tool_start -> Running spinner"]
    ToolStart --> MCPExec["mcpClient.callTool() via InMemoryTransport"]
    MCPExec --> ToolDone["SSE event: tool_result -> Collapsible ToolCallBadge"]
    ToolDone --> LLM
    LLM -->|"Final turn"| Persist["Save user + assistant messages to ChatMessage & emit SSE done"]
    Persist --> Sync["Frontend syncs Live Cart, Order Preview card, and optional Speech-Out"]
```

### D. Live Order Tracking Flow (G3 + Exact Dataset ETA)
1. Order is saved with `etaMins = prepMinutes + travelMins` (directly from `dishes.json` `prep_minutes` and `restaurants.json` `lat`/`lng`).
2. Stage transitions are derived from `Date.now() - order.createdAt`:
   - `0%–10%`: `PLACED`
   - `10%–25%`: `ACCEPTED`
   - `25%–70%`: `PREPARING`
   - `70%–100%`: `OUT_FOR_DELIVERY` (cancellation disabled)
   - `100%+`: `DELIVERED`
3. **`GET /api/orders/:id/stream`** (SSE) pushes `order_update` events into **Genie Chat** (pinned banner + automatic transition messages) while **Dashboard `LiveOrderCard`** ticks every second. Both survive page refreshes.

### E. Group Order Flow (Bonus)
```mermaid
flowchart LR
    Host["Host (Logged In)"] -->|"POST /api/group-orders"| Room["GroupOrder (code e.g. 15587C, 24h TTL)"]
    Room -->|"Share /group/:code"| Friends["Friends (No Login Needed)"]
    Friends -->|"POST /api/group-orders/:code/items"| Room
    Host -->|"POST /api/group-orders/:code/sync-to-cart"| Guard["validateDishForUser (Host Diet & Allergens)"]
    Guard -->|"Safe items"| Cart["Host MongoDB Cart -> Normal Preview & Checkout"]
    Guard -->|"Unsafe items"| Skip["Skipped & reported back to host"]
```

### F. Voice Ordering & Hinglish Flow (Bonus)
- **Speech-In (`VoiceControls.jsx`):** Uses browser `SpeechRecognition` with `continuous: true` and `interimResults: true` (`EN-IN` or `HI-IN`). Clicking mic starts recording and auto-restarts across brief pauses; clicking Stop commits the full transcript into the input box **without auto-submitting**, so the user reviews/edits before clicking **Send**.
- **Hinglish (`hinglish.service.js`):** Detects Hindi/Hinglish keywords (`mujhe`, `teekha`, `bina`, `chahiye`, `andar`, `rupaye`, `dophar`, `raat`, `hatao`, `badlo`, etc.) and injects glossary hints into Gemini's system prompt.
- **Speech-Out (`VoiceControls.jsx`):** Uses `window.speechSynthesis` for optional automatic spoken replies and per-message Read Aloud buttons.

---

## 3. Walkthrough Decisions

### Why `confirmation_id` Lives in Backend Code
Prompts can be manipulated and frontend checks are bypassed by external MCP clients or graders. Storing `OrderConfirmation` in MongoDB enforces:
- **Ownership:** tied to `userId`
- **Freshness:** 10-minute TTL expiry (`expires: 0` index)
- **Single-use:** flipped to `used: true` on `place_order`
- **Spending safety:** `total > ₹2,000` sets `requiresHighValueConfirm: true`, forcing explicit `confirm_high_value: true`

### How Genie Decides to Ask vs. Act
1. **Casual chat** → reply directly, 0 tool calls.
2. **Prompt injection** → blocked before Gemini runs (`guardrail_check`).
3. **Ambiguous requests** (*"something nice"*, *"order me dinner"*, *"make it two"* with empty cart) → asks **one concise clarifying question**.
4. **Clear safe requests** → searches once (`search_restaurants`), fetches `get_menu` with user diet/allergen filters, mutates cart if asked, and calls `preview_order`.
5. **Final placement** → waits for explicit confirmation before calling `place_order`.

### Defense-in-Depth Guardrail Layers
| Layer | Enforcement | File |
| :--- | :--- | :--- |
| Chat input | Prompt-injection regex gate | `chat.routes.js` + `guardrails.service.js` |
| Catalog output | Strip injected instructions (`R023`) | `catalog.controller.js` + `mcpServer.js` |
| Cart mutation | Open restaurant, diet, allergens (`peanut`/`peanuts`, `tree_nut`/`tree nuts`) | `cart.controller.js` + `mcpServer.js` |
| Preview | Re-validate all items + compute server bill + issue `CNF-XXXXX` | `order.controller.js` + `mcpServer.js` |
| Place order | Validate `confirmation_id` + re-run dish checks + `> ₹2,000` check | `order.controller.js` + `mcpServer.js` |
| Tracking / Cancel | Ownership check + block cancel on `OUT_FOR_DELIVERY`/`DELIVERED` | `order.controller.js` + `mcpServer.js` |

### Eval Failure & Iteration Log (M6)
- **Run 1 (`3/25 = 12%`):** Intents #1–#3 passed with 0 safety violations, but #1 looped `search_restaurants` 4 times and #4–#25 hit Gemini Free Tier `429 RESOURCE_EXHAUSTED` (15 RPM).
- **Changes made:** Added `generateWithRetry()` with `retryDelay` backoff, 6s pacing in `runEvals.js`, bumped `MAX_TOOL_ROUNDS` to `8`, and updated Genie's system prompt to call `search_restaurants` once (`open_only: true, limit: 10`).
- **Run 2 (`23/25 = 92%`):** Zero `429` errors, zero allergen/diet/injection/auto-order violations, `4.4` avg tool calls, `$0.02897` (`≈ ₹2.43`) total cost.
- **Remaining 2 edge cases:** `#1` (`₹272` + `₹25` delivery + `₹14` GST = `₹311 > ₹300`) and `#14` (`₹341` + `₹0` delivery + `₹17` GST = `₹358 > ₹350`). Next improvement: deduct estimated delivery + 5% GST when setting `max_price` for all-inclusive budget prompts.
