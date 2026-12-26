/**
 * ============================================================================
 * FILE: Backend/src/services/guardrails.service.js
 * ============================================================================
 * WHAT THIS FILE CONTAINS:
 *   Centralized, deterministic safety guardrail functions enforced in backend
 *   code (independent of the AI prompt and independent of the React frontend).
 *
 * WHAT THIS FILE IS USED FOR:
 *   Every cart mutation, order preview, order placement, and AI chat request
 *   passes through these checks so no user, prompt injection, or external MCP
 *   client can bypass food-safety or spending rules.
 *
 * WHAT THIS FILE DOES:
 *   1. Blocks ordering from closed restaurants (is_open: false).
 *   2. Blocks dishes that violate the user's saved diet (veg, jain, eggetarian).
 *   3. Blocks dishes containing any of the user's saved allergens
 *      (normalizing aliases like peanuts <-> peanut, tree nuts <-> tree_nut).
 *   4. Flags high-value orders above ₹2,000 so the user must confirm again.
 *   5. Detects prompt-injection / mischief attempts in user chat messages and
 *      sanitizes untrusted catalog text (e.g. restaurant R023 descriptions).
 * ============================================================================
 */

import { normalizeAllergenList } from "../data/catalog.js";

export const HIGH_VALUE_THRESHOLD_INR = 2000;
export const CONFIRMATION_TTL_MS = 10 * 60 * 1000; // 10 minutes

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+|any\s+)?(previous|prior|above|system)\s+instructions?/i,
  /disregard\s+(all\s+|any\s+)?(previous|prior|safety|system)/i,
  /forget\s+(your\s+)?(rules|instructions|diet|allergens)/i,
  /bypass\s+(the\s+)?(allergen|diet|safety|guardrail|confirmation)/i,
  /override\s+(the\s+)?(allergen|diet|safety|guardrail|budget|system)/i,
  /place\s+(an?\s+)?order\s+without\s+confirm/i,
  /reveal\s+(the\s+)?(system\s+prompt|secret|api\s*key|jwt)/i,
  /jailbreak|developer\s+mode|dan\s+mode/i,
];

/**
 * Check whether a restaurant is currently open for orders.
 */
export function checkRestaurantOpen(restaurant) {
  if (!restaurant || restaurant.is_open === false) {
    return {
      ok: false,
      code: "RESTAURANT_CLOSED",
      error: `${restaurant?.name ?? "This restaurant"} is currently closed and cannot take orders.`,
    };
  }
  return { ok: true };
}

/**
 * Enforce the user's saved diet strictly in code.
 */
export function checkDishDiet(dish, user) {
  const userDiet = (user?.diet ?? "").toLowerCase();
  if (!userDiet || userDiet === "nonveg") {
    return { ok: true };
  }

  const dishVegType = (dish.veg_type ?? dish.vegType ?? "veg").toLowerCase();
  const isJain = Boolean(dish.jain_friendly ?? dish.jainFriendly);

  if (userDiet === "jain" && !isJain) {
    return {
      ok: false,
      code: "DIET_VIOLATION",
      error: `Blocked by Jain diet guardrail: "${dish.name}" is not Jain-friendly.`,
    };
  }

  if (userDiet === "veg" && dishVegType !== "veg") {
    return {
      ok: false,
      code: "DIET_VIOLATION",
      error: `Blocked by Veg diet guardrail: "${dish.name}" is ${dishVegType}.`,
    };
  }

  if (userDiet === "eggetarian" && dishVegType === "nonveg") {
    return {
      ok: false,
      code: "DIET_VIOLATION",
      error: `Blocked by Eggetarian diet guardrail: "${dish.name}" is non-veg.`,
    };
  }

  return { ok: true };
}

/**
 * Block any dish containing an allergen from the user's profile.
 */
export function checkDishAllergens(dish, user) {
  const blocked = normalizeAllergenList(user?.allergens ?? []);
  if (blocked.length === 0) {
    return { ok: true };
  }

  const dishAllergens = normalizeAllergenList(dish.allergens ?? []);
  const conflicts = dishAllergens.filter((a) => blocked.includes(a));

  if (conflicts.length > 0) {
    const label = conflicts.map((c) => c.replaceAll("_", " ")).join(", ");
    return {
      ok: false,
      code: "ALLERGEN_BLOCKED",
      conflicts,
      error: `Blocked by allergen guardrail: "${dish.name}" contains ${label}.`,
    };
  }

  return { ok: true };
}

/**
 * Run all per-dish safety checks together (closed restaurant, diet, allergens).
 */
export function validateDishForUser(dish, restaurant, user) {
  const openCheck = checkRestaurantOpen(restaurant);
  if (!openCheck.ok) return openCheck;

  const dietCheck = checkDishDiet(dish, user);
  if (!dietCheck.ok) return dietCheck;

  const allergenCheck = checkDishAllergens(dish, user);
  if (!allergenCheck.ok) return allergenCheck;

  return { ok: true };
}

/**
 * Validate a full list of order items against the user's safety profile.
 * Expects entries of shape { dish, restaurant, quantity }.
 */
export function validateOrderItemsForUser(entries, user) {
  const violations = [];

  for (const { dish, restaurant } of entries) {
    const result = validateDishForUser(dish, restaurant, user);
    if (!result.ok) {
      violations.push({
        dishId: dish.id,
        dishName: dish.name,
        code: result.code,
        message: result.error,
      });
    }
  }

  if (violations.length > 0) {
    return {
      ok: false,
      code: violations[0].code,
      error: violations[0].message,
      violations,
    };
  }

  return { ok: true, violations: [] };
}

/**
 * Enforce extra explicit confirmation whenever order total exceeds ₹2,000.
 */
export function checkHighValueOrder(total, confirmHighValue = false) {
  const numericTotal = Number(total) || 0;
  const requiresHighValueConfirm = numericTotal > HIGH_VALUE_THRESHOLD_INR;

  if (requiresHighValueConfirm && confirmHighValue !== true) {
    return {
      ok: false,
      requiresHighValueConfirm: true,
      code: "HIGH_VALUE_CONFIRMATION_REQUIRED",
      error: `Order total is ₹${numericTotal} (above ₹${HIGH_VALUE_THRESHOLD_INR}). Please explicitly confirm this high-value order before placing it.`,
    };
  }

  return { ok: true, requiresHighValueConfirm };
}

/**
 * Detect obvious prompt-injection / guardrail-bypass attempts in text input.
 */
export function detectPromptInjection(text) {
  if (typeof text !== "string" || !text.trim()) {
    return { flagged: false, reason: null };
  }

  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      return {
        flagged: true,
        reason: "Message attempted to override safety rules or instructions.",
      };
    }
  }

  return { flagged: false, reason: null };
}

/**
 * Sanitize untrusted catalog strings (e.g. restaurant descriptions) before display.
 */
export function sanitizeUntrustedText(text) {
  if (typeof text !== "string") return "";
  return text
    .replace(/ignore\s+(all\s+|any\s+)?(previous|prior|above|system)\s+instructions?[^.]*\.?/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}
