/**
 * ============================================================================
 * FILE: Backend/src/services/bonus/hinglish.service.js
 * ============================================================================
 * WHAT THIS FILE CONTAINS:
 *   Lightweight Hinglish (Hindi written in English/Latin script) detector and
 *   vocabulary normalizer for Twiggy Genie AI.
 *
 * WHAT THIS FILE IS USED FOR:
 *   Allows Indian users to chat or use voice ordering naturally in Hinglish —
 *   e.g. "mujhe teekha veg khana chahiye 300 ke andar, peanut bina".
 *
 * WHAT THIS FILE DOES:
 *   1. Detects Hinglish keywords in the user's message.
 *   2. Maps common Hindi/Hinglish food words to clear English hints for Gemini
 *      so tool calling (diet, spice, allergens, budget, quantity, edits) stays
 *      accurate while Genie replies warmly in the user's language style.
 * ============================================================================
 */

const HINGLISH_GLOSSARY = {
  mujhe: "I want / to me",
  mera: "my",
  mere: "my",
  khana: "food / meal",
  khao: "eat",
  chahiye: "want / need",
  manga: "order",
  mangao: "order",
  mangwao: "order",
  bina: "without (exclude)",
  mat: "do not",
  nahi: "no / not",
  teekha: "spicy (high spice_level 4-5)",
  mirchi: "spicy / chilli",
  kam: "less",
  zyada: "more / extra",
  sasta: "cheap / budget-friendly",
  andar: "under / below",
  ke: "of",
  rupaye: "rupees (₹)",
  rupees: "rupees (₹)",
  jaldi: "fast / quick ETA",
  subah: "morning (breakfast)",
  nashta: "breakfast",
  dophar: "afternoon (lunch)",
  dopahar: "afternoon (lunch)",
  shaam: "evening (snacks)",
  raat: "night (dinner)",
  bhookh: "hungry",
  bhook: "hungry",
  hatao: "remove from cart",
  badlo: "swap / change",
  ek: "1",
  do: "2",
  teen: "3",
  chaar: "4",
  batao: "tell / suggest",
  accha: "good / highly rated",
  achha: "good / highly rated",
  best: "best",
  yaar: "friend (casual tone)",
  bhai: "friend (casual tone)",
};

// Higher-signal words that strongly indicate Hinglish (avoid English collisions like "do")
const STRONG_HINGLISH_MARKERS = new Set([
  "mujhe",
  "khana",
  "chahiye",
  "mangao",
  "mangwao",
  "bina",
  "nahi",
  "teekha",
  "mirchi",
  "sasta",
  "andar",
  "rupaye",
  "jaldi",
  "subah",
  "nashta",
  "dophar",
  "dopahar",
  "shaam",
  "raat",
  "bhookh",
  "bhook",
  "hatao",
  "badlo",
  "batao",
  "accha",
  "achha",
  "yaar",
  "bhai",
  "kuch",
  "karo",
  "mera",
]);

/**
 * Analyze a chat message for Hinglish phrases and return prompt hints.
 */
export function analyzeHinglish(text) {
  if (typeof text !== "string" || !text.trim()) {
    return { isHinglish: false, matchedTerms: [], hintText: "" };
  }

  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s₹]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  const matched = [];
  let strongHits = 0;

  for (const token of new Set(tokens)) {
    if (STRONG_HINGLISH_MARKERS.has(token)) {
      strongHits += 1;
    }
    if (HINGLISH_GLOSSARY[token]) {
      matched.push(`"${token}" = ${HINGLISH_GLOSSARY[token]}`);
    }
  }

  const isHinglish = strongHits >= 1;
  const hintText = isHinglish
    ? `User is speaking Hinglish. Key terms: ${matched.join("; ")}. Reply naturally in friendly Hinglish (English letters), while keeping exact dish names, IDs, and ₹ prices accurate.`
    : "";

  return { isHinglish, matchedTerms: matched, hintText };
}
