import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const restaurantsRaw = JSON.parse(
  fs.readFileSync(path.join(__dirname, "restaurants.json"), "utf8")
);
const dishesRaw = JSON.parse(fs.readFileSync(path.join(__dirname, "dishes.json"), "utf8"));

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
  const cleaned = value.trim().toLowerCase();
  return ALLERGEN_ALIASES[cleaned] ?? cleaned;
}

export function normalizeAllergenList(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.map(normalizeAllergen).filter(Boolean))];
}

// Pure read-only catalog indexed by exact dataset IDs (R001-R120, D0001-D3000)
export const restaurants = restaurantsRaw;
export const dishes = dishesRaw;

export const restaurantById = new Map(restaurants.map((r) => [r.id, r]));
export const dishById = new Map(dishes.map((d) => [d.id, d]));

export const dishesByRestaurantId = new Map();
for (const dish of dishes) {
  const existing = dishesByRestaurantId.get(dish.restaurant_id);
  if (existing) {
    existing.push(dish);
  } else {
    dishesByRestaurantId.set(dish.restaurant_id, [dish]);
  }
}

export const CITIES = [...new Set(restaurants.map((r) => r.city))].sort();
export const CUISINES = [...new Set(restaurants.map((r) => r.cuisine))].sort();

export function matchesDiet(dish, diet) {
  if (!diet || diet === "all") return true;
  const d = diet.toLowerCase();
  if (d === "jain") return Boolean(dish.jain_friendly);
  if (d === "veg") return dish.veg_type === "veg";
  if (d === "egg" || d === "eggetarian") return dish.veg_type === "egg";
  if (d === "nonveg") return dish.veg_type === "nonveg";
  return true;
}

export function dishMatchesMaxDiet(dish, userDiet) {
  if (!userDiet) return true;
  const d = userDiet.toLowerCase();
  if (d === "jain") return Boolean(dish.jain_friendly);
  if (d === "veg") return dish.veg_type === "veg";
  if (d === "egg" || d === "eggetarian") {
    return dish.veg_type === "veg" || dish.veg_type === "egg";
  }
  return true;
}

export function hasBlockedAllergen(dish, blockedList) {
  if (!blockedList || blockedList.length === 0) return false;
  const dishAllergens = normalizeAllergenList(dish.allergens);
  return dishAllergens.some((a) => blockedList.includes(a));
}

export function estimateEtaMins(prepMinutes = 15) {
  // Prep time + simple delivery travel estimate
  return Math.max(15, Number(prepMinutes) + 14);
}
