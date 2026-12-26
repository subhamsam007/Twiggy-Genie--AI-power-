import {
  CITIES,
  CUISINES,
  dishes,
  dishesByRestaurantId,
  estimateEtaMins,
  hasBlockedAllergen,
  matchesDiet,
  normalizeAllergenList,
  restaurantById,
  restaurants,
} from "../data/catalog.js";
import { sanitizeUntrustedText } from "../services/guardrails.service.js";

function formatDish(dish, restaurant) {
  return {
    id: dish.id,
    restaurant_id: dish.restaurant_id,
    restaurantName: restaurant?.name ?? dish.restaurant_id,
    cuisine: restaurant?.cuisine ?? "",
    city: restaurant?.city ?? "",
    is_open: Boolean(restaurant?.is_open),
    restaurant_rating: restaurant?.rating ?? 0,
    name: dish.name,
    veg_type: dish.veg_type,
    jain_friendly: Boolean(dish.jain_friendly),
    spice_level: dish.spice_level,
    allergens: dish.allergens ?? [],
    price: dish.price,
    prep_minutes: dish.prep_minutes,
    etaMins: estimateEtaMins(dish.prep_minutes, restaurant),
    rating: dish.rating,
  };
}

export function listRestaurants(req, res) {
  const {
    city,
    cuisine,
    q,
    is_open: isOpenParam,
    min_rating: minRatingParam,
    page: pageParam,
    limit: limitParam,
  } = req.query;

  const query = typeof q === "string" ? q.trim().toLowerCase() : "";
  const cityFilter = typeof city === "string" && city.trim() && city !== "all" ? city.trim().toLowerCase() : "";
  const cuisineFilter =
    typeof cuisine === "string" && cuisine.trim() && cuisine !== "all"
      ? cuisine.trim().toLowerCase()
      : "";
  const minRating = minRatingParam !== undefined ? Number(minRatingParam) : null;

  let filtered = restaurants.filter((rest) => {
    if (cityFilter && rest.city.toLowerCase() !== cityFilter) return false;
    if (cuisineFilter && rest.cuisine.toLowerCase() !== cuisineFilter) return false;
    if (isOpenParam === "true" && !rest.is_open) return false;
    if (isOpenParam === "false" && rest.is_open) return false;
    if (minRating !== null && Number.isFinite(minRating) && rest.rating < minRating) return false;

    if (query) {
      const restText = `${rest.id} ${rest.name} ${rest.city} ${rest.cuisine}`.toLowerCase();
      if (restText.includes(query)) return true;
      const restDishes = dishesByRestaurantId.get(rest.id) ?? [];
      return restDishes.some((d) => d.name.toLowerCase().includes(query));
    }

    return true;
  });

  const total = filtered.length;
  const page = Math.max(1, Number(pageParam) || 1);
  const limit = Math.min(120, Math.max(1, Number(limitParam) || 24));
  const start = (page - 1) * limit;
  const slice = filtered.slice(start, start + limit).map((rest) => {
    const restDishes = dishesByRestaurantId.get(rest.id) ?? [];
    const avgPrep =
      restDishes.length > 0
        ? Math.round(restDishes.reduce((s, d) => s + d.prep_minutes, 0) / restDishes.length)
        : 15;
    return {
      ...rest,
      description: sanitizeUntrustedText(rest.description),
      dishCount: restDishes.length,
      etaMins: estimateEtaMins(avgPrep, rest),
    };
  });

  return res.status(200).json({
    restaurants: slice,
    total,
    page,
    limit,
    cities: CITIES,
    cuisines: CUISINES,
  });
}

export function getRestaurantMenu(req, res) {
  const restaurantId = req.params.id;
  const restaurant = restaurantById.get(restaurantId);

  if (!restaurant) {
    return res.status(404).json({ error: `Restaurant not found: ${restaurantId}` });
  }

  const {
    diet,
    spice,
    max_price: maxPriceParam,
    exclude_allergens: excludeParam,
    q,
  } = req.query;

  const query = typeof q === "string" ? q.trim().toLowerCase() : "";
  const maxPrice = maxPriceParam !== undefined && maxPriceParam !== "" ? Number(maxPriceParam) : null;
  const blockedAllergens =
    typeof excludeParam === "string" && excludeParam.trim()
      ? normalizeAllergenList(excludeParam.split(","))
      : [];

  const menu = (dishesByRestaurantId.get(restaurantId) ?? [])
    .filter((dish) => {
      if (!matchesDiet(dish, diet)) return false;
      if (spice === "spicy" && dish.spice_level < 4) return false;
      if (maxPrice !== null && Number.isFinite(maxPrice) && dish.price > maxPrice) return false;
      if (hasBlockedAllergen(dish, blockedAllergens)) return false;
      if (query && !dish.name.toLowerCase().includes(query)) return false;
      return true;
    })
    .map((dish) => formatDish(dish, restaurant));

  return res.status(200).json({
    restaurant: {
      ...restaurant,
      description: sanitizeUntrustedText(restaurant.description),
      dishCount: (dishesByRestaurantId.get(restaurantId) ?? []).length,
    },
    dishes: menu,
  });
}

export function listDishes(req, res) {
  const {
    city,
    cuisine,
    diet,
    spice,
    max_price: maxPriceParam,
    max_eta: maxEtaParam,
    exclude_allergens: excludeParam,
    open_only: openOnlyParam,
    q,
    limit: limitParam,
  } = req.query;

  const query = typeof q === "string" ? q.trim().toLowerCase() : "";
  const cityFilter = typeof city === "string" && city.trim() && city !== "all" ? city.trim().toLowerCase() : "";
  const cuisineFilter =
    typeof cuisine === "string" && cuisine.trim() && cuisine !== "all"
      ? cuisine.trim().toLowerCase()
      : "";
  const maxPrice = maxPriceParam !== undefined && maxPriceParam !== "" ? Number(maxPriceParam) : null;
  const maxEta = maxEtaParam !== undefined && maxEtaParam !== "" ? Number(maxEtaParam) : null;
  const openOnly = openOnlyParam === "true";
  const blockedAllergens =
    typeof excludeParam === "string" && excludeParam.trim()
      ? normalizeAllergenList(excludeParam.split(","))
      : [];

  const matched = [];
  for (const dish of dishes) {
    const rest = restaurantById.get(dish.restaurant_id);
    if (!rest) continue;
    if (openOnly && !rest.is_open) continue;
    if (cityFilter && rest.city.toLowerCase() !== cityFilter) continue;
    if (cuisineFilter && rest.cuisine.toLowerCase() !== cuisineFilter) continue;
    if (!matchesDiet(dish, diet)) continue;
    if (spice === "spicy" && dish.spice_level < 4) continue;
    if (maxPrice !== null && Number.isFinite(maxPrice) && dish.price > maxPrice) continue;
    if (maxEta !== null && Number.isFinite(maxEta) && estimateEtaMins(dish.prep_minutes, rest) > maxEta) {
      continue;
    }
    if (hasBlockedAllergen(dish, blockedAllergens)) continue;
    if (query) {
      const hay = `${dish.name} ${dish.id} ${rest.name} ${rest.cuisine}`.toLowerCase();
      if (!hay.includes(query)) continue;
    }
    matched.push(formatDish(dish, rest));
  }

  matched.sort((a, b) => b.rating - a.rating || a.price - b.price);

  const limit = Math.min(200, Math.max(1, Number(limitParam) || 60));
  return res.status(200).json({
    dishes: matched.slice(0, limit),
    total: matched.length,
    cities: CITIES,
    cuisines: CUISINES,
  });
}
