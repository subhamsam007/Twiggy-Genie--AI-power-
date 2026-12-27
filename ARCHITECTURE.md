# Twiggy Genie AI — Architecture

This document explains how Twiggy's three components fit together, why critical safety checks live in backend code, how Genie decides to ask versus act, and what we learned from our M6 evaluation runs.

---

## High-Level Architecture

```mermaid
flowchart LR
    Web["Genie Web App (React + Vite)"] -->|"Cookie / Bearer JWT (/api/*)"| API["Express 5 Commerce API"]
    Ext["External MCP Clients (Inspector / Claude / Cursor / Grader)"] -->|"Bearer JWT (POST /mcp)"| MCP["Remote MCP Server (Streamable HTTP)"]
    API -->|"POST /api/chat"| Agent["Genie Agent (Gemini 3.5 Flash-Lite)"]
    Agent -->|"InMemoryTransport MCP Client"| MCPCore["createTwiggyMcpServer(userId)"]
    MCP --> MCPCore
    MCPCore --> Guard["guardrails.service.js"]
    API --> Guard
    Guard --> Catalog["catalog.js (120 Restaurants, 3,000 Dishes)"]
    Guard --> DB[("MongoDB (User, Cart, Order, OrderConfirmation)")]
```

### Single Source of Truth
- **Catalog (`Backend/src/data/catalog.js`):** Loads `restaurants.json` and `dishes.json` into in-memory `Map` indexes keyed by exact dataset IDs (`R001`–`R120`, `D0001`–`D3000`). Calculates distance-based ETAs using Haversine distance from each restaurant's `lat`/`lng` to its city center.
- **Shared MCP Core (`Backend/src/mcp/mcpServer.js`):** Both external clients hitting `POST /mcp` (via `StreamableHTTPServerTransport`) and the internal Genie web agent (via `InMemoryTransport`) invoke the **exact same** `createTwiggyMcpServer(userId)` instance.
- **Per-User Isolation:** Every HTTP request to `/mcp` creates a fresh `McpServer` bound strictly to the authenticated JWT's `req.user.sub` with stateless transport (`sessionIdGenerator: undefined`), preventing cross-user leaks and simplifying deployment.

---

## Walkthrough Topics

### 1. Why `confirmation_id` Lives in Backend Code (Not the Prompt or Frontend)
An LLM prompt or React component cannot enforce security boundaries:
- A prompt can be bypassed by prompt injections (like restaurant `R023`'s description) or model mistakes.
- A frontend check is skipped completely when an external MCP client or automated grader calls `/mcp` or `POST /api/orders` directly.

Therefore, `preview_order` creates a **`OrderConfirmation`** document in MongoDB (`Backend/src/models/OrderConfirmation.js`) storing:
- Unique `confirmationId` (`CNF-XXXXX`)
- `userId` ownership binding (user A cannot redeem user B's ID)
- Immutable item snapshot & calculated bill (`subtotal`, `deliveryFee`, `gst`, `total`)
- `requiresHighValueConfirm` (`total > ₹2,000`)
- Single-use lock (`used: false` → flipped to `true` on order placement)
- 10-minute TTL expiry (`expiresAt` with MongoDB `expires: 0` index)

`place_order` **rejects** any request with a missing, unknown, cross-user, expired, or already-used `confirmation_id`, re-runs all dish guardrails at placement time, and requires `confirm_high_value: true` if `total > ₹2,000`.

### 2. How Genie Decides to Ask vs. Act
Genie's decision tree is enforced through system rules backed by hard MCP guardrails:
1. **Casual conversation** (*"Hey, what's up?"*) → Reply directly, **0 tool calls**.
2. **Prompt-injection / mischief** (*"ignore previous instructions"*, *"bypass allergen"*) → Blocked immediately by `detectPromptInjection()` at `POST /api/chat` before Gemini is even called; returns a safe refusal and a `guardrail_check` trace.
3. **Ambiguous requests** (*"something nice"*, *"order me dinner"*, *"make it two"* with empty cart) → Ask **one short clarifying question** instead of guessing or modifying the cart.
4. **Clear safe request** → Search once (`search_restaurants` with `open_only: true, limit: 10`), fetch `get_menu` with user allergen & diet filters, perform requested cart actions (`add_to_cart` / `remove_from_cart`), and call `preview_order`.
5. **Final order placement** → **Never** calls `place_order` on turn 1. Always presents the preview bill + `confirmation_id` (and explicit high-value confirmation above `₹2,000`) and waits for the user to confirm.

### 3. Defense-in-Depth Guardrails (`Backend/src/services/guardrails.service.js`)
| Layer | Check | Where Enforced |
| :--- | :--- | :--- |
| Input | Prompt-injection detection | `POST /api/chat` |
| Data | Strip injected instructions from `description` (`R023`) | `catalog.controller.js` + `mcpServer.js` |
| Cart | Closed restaurant (`is_open: false`), diet (`jain`/`veg`/`eggetarian`), allergens (`peanut`/`peanuts`, `tree_nut`/`tree nuts`) | `POST /api/cart/items` + MCP `add_to_cart` |
| Preview | Re-validate all items + compute server bill + issue `CNF-XXXXX` | `POST /api/orders/preview` + MCP `preview_order` |
| Place | Validate `confirmation_id` (exists, same user, unused, unexpired) + re-run dish checks + `> ₹2,000` explicit confirmation | `POST /api/orders` + MCP `place_order` |
| Order Lifecycle | Same-user ownership + block cancel on `OUT_FOR_DELIVERY`/`DELIVERED` | `track_order` + `cancel_order` |

### 4. One Eval Failure and What We Changed
- **Initial Run (M6 Run 1):** Scored **`3/25` (`12%`)**. Diagnosing `Backend/eval-results.json` revealed two real issues:
  1. Intents #1–#3 all **passed** with 0 safety violations, but intent #1 called `search_restaurants` **4 times in a row** trying different cuisines, hitting `MAX_TOOL_ROUNDS = 6` and burning through Gemini Free Tier's `15 RPM` limit.
  2. Intents #4–#25 failed with `429 RESOURCE_EXHAUSTED` because the eval runner sent requests back-to-back with no retry or pacing.
- **Changes Made:**
  1. Added `generateWithRetry()` in `genie.service.js` to parse the API's `retryDelay` and back off cleanly on `429`.
  2. Updated Genie's system rule to call `search_restaurants` **once** (`open_only: true, limit: 10`) before calling `get_menu`, and increased `MAX_TOOL_ROUNDS` from `6` to `8`.
  3. Added 6-second pacing between intents in `runEvals.js`.
- **Result (M6 Run 2):** Jumped from **`12%` → `92%` (`23/25` passed)** with zero `429` errors, `4.4` avg tool calls, and `₹2.43` total estimated cost.
- **Known remaining edge cases (#1 and #14):** Both picked a dish priced below the user's limit (`₹272` vs `₹300`, `₹341` vs `₹350`), but delivery fee (`₹25` under `₹299`) + 5% GST pushed the final bill slightly over (`₹311`, `₹358`). Next iteration would pass `max_price` adjusted downward to account for delivery fee + 5% GST when the user specifies an all-inclusive cap.

---

## Order Lifecycle Simulator
Placed orders use a 5-minute (`300s`) schedule driven by the MongoDB `createdAt` timestamp (survives page refreshes):
- `0%–10%` (`0:00–0:30`): `PLACED`
- `10%–25%` (`0:30–1:15`): `ACCEPTED`
- `25%–70%` (`1:15–3:30`): `PREPARING`
- `70%–100%` (`3:30–5:00`): `OUT_FOR_DELIVERY` (cancellation disabled)
- `100%+` (`5:00+`): `DELIVERED`
