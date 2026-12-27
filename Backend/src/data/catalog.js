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

const CITY_CENTERS = {
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.209 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  pune: { lat: 18.5204, lng: 73.8567 },
};

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function getEtaBreakdown(prepMinutes = 15, restaurant = null) {
  const safePrep = Math.max(1, Number(prepMinutes) || 15);
  let travelMins = 12;

  if (restaurant?.lat != null && restaurant?.lng != null) {
    const center = CITY_CENTERS[(restaurant.city || "").toLowerCase()];
    if (center) {
      const distanceKm = haversineKm(center.lat, center.lng, restaurant.lat, restaurant.lng);
      // Assume ~20 km/h city delivery speed + 5 min pickup buffer
      travelMins = Math.max(8, Math.round(distanceKm * 3 + 5));
    }
  }

  return {
    prepMinutes: safePrep,
    travelMins,
    etaMins: safePrep + travelMins,
  };
}

export function estimateEtaMins(prepMinutes = 15, restaurant = null) {
  return getEtaBreakdown(prepMinutes, restaurant).etaMins;
}
