export const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
];

export const ALLERGEN_CHOICES = [
  { value: "peanut", label: "Peanuts" },
  { value: "tree_nut", label: "Tree Nuts" },
  { value: "dairy", label: "Dairy" },
  { value: "gluten", label: "Gluten" },
  { value: "soy", label: "Soy" },
  { value: "egg", label: "Egg" },
  { value: "shellfish", label: "Shellfish" },
];

const ALLERGEN_ALIASES = {
  peanuts: "peanut",
  peanut: "peanut",
  "tree nuts": "tree_nut",
  tree_nuts: "tree_nut",
  treenut: "tree_nut",
  tree_nut: "tree_nut",
  dairy: "dairy",
  gluten: "gluten",
  soy: "soy",
  egg: "egg",
  eggs: "egg",
  shellfish: "shellfish",
};

export function normalizeAllergen(value) {
  if (typeof value !== "string") return "";
  const key = value.trim().toLowerCase();
  return ALLERGEN_ALIASES[key] ?? key;
}

export function formatAllergenLabel(value) {
  const norm = normalizeAllergen(value);
  const found = ALLERGEN_CHOICES.find((a) => a.value === norm);
  if (found) return found.label;
  return value
    .replace(/_/g, " ")
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function cuisineToThumb(cuisine = "") {
  const c = cuisine.toLowerCase();
  if (c.includes("south")) return "dosa";
  if (c.includes("biryani")) return "biryani";
  if (c.includes("healthy")) return "salad";
  if (c.includes("dessert")) return "coffee";
  if (c.includes("street")) return "idli";
  if (c.includes("chinese")) return "bowl";
  if (c.includes("seafood")) return "curry";
  return "bowl";
}

export const DIET_META = {
  veg: {
    label: "Veg",
    strictLabel: "Strict Veg",
    badgeClass: "bg-[#16A34A] text-white",
    softClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dotColor: "#16A34A",
  },
  jain: {
    label: "Jain",
    strictLabel: "Strict Jain",
    badgeClass: "bg-emerald-700 text-white",
    softClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotColor: "#047857",
  },
  eggetarian: {
    label: "Eggetarian",
    strictLabel: "Eggetarian",
    badgeClass: "bg-amber-600 text-white",
    softClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotColor: "#D97706",
  },
  egg: {
    label: "Egg",
    strictLabel: "Eggetarian",
    badgeClass: "bg-amber-600 text-white",
    softClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotColor: "#D97706",
  },
  nonveg: {
    label: "Non-Veg",
    strictLabel: "All Diets",
    badgeClass: "bg-rose-600 text-white",
    softClass: "bg-rose-50 text-rose-700 border-rose-200",
    dotColor: "#E11D48",
  },
};

export const ORDER_STEPS = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export const initialChatMessages = [
  {
    id: "msg-welcome",
    role: "assistant",
    content:
      "Hi! I'm **Twiggy Genie AI**. Tell me what you're craving, your budget, or spice level — I'll search the real catalog of 120 restaurants & 3,000 dishes, enforce your diet & allergen guardrails, and only add or place orders when you confirm.",
    timestamp: "Now",
    toolCalls: [],
  },
];
