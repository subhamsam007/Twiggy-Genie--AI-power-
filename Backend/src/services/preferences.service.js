/**
 * ============================================================================
 * FILE: Backend/src/services/preferences.service.js
 * ============================================================================
 * WHAT THIS FILE CONTAINS:
 *   G2 Preference Memory builder derived from a user's real MongoDB orders.
 *
 * WHAT THIS FILE IS USED FOR:
 *   Lets Genie remember what the user actually likes ("your usual from...")
 *   based on past non-cancelled orders — zero hardcoded dummy preferences.
 *
 * WHAT THIS FILE DOES:
 *   Aggregates past orders to compute top favorite restaurants, top dishes,
 *   favorite cuisines, total order count, and average order value (₹).
 * ============================================================================
 */

import { Order } from "../models/Order.js";

export async function getUserOrderPreferences(userId) {
  if (!userId) {
    return {
      totalOrders: 0,
      avgOrderTotal: 0,
      topRestaurants: [],
      topDishes: [],
      topCuisines: [],
      summaryText: "No past orders yet.",
    };
  }

  let orders = [];
  try {
    const query = Order.find({ userId, status: { $ne: "CANCELLED" } });
    orders = typeof query?.sort === "function" ? await query.sort({ createdAt: -1 }).limit(30).lean() : [];
  } catch {
    return {
      totalOrders: 0,
      avgOrderTotal: 0,
      topRestaurants: [],
      topDishes: [],
      topCuisines: [],
      summaryText: "No past orders yet.",
    };
  }

  if (!Array.isArray(orders) || orders.length === 0) {
    return {
      totalOrders: 0,
      avgOrderTotal: 0,
      topRestaurants: [],
      topDishes: [],
      topCuisines: [],
      summaryText: "No past orders yet.",
    };
  }

  const restCounts = new Map();
  const dishCounts = new Map();
  const cuisineCounts = new Map();
  let sumTotal = 0;

  for (const order of orders) {
    sumTotal += Number(order.total) || 0;

    if (order.restaurantId && order.restaurantName) {
      const prev = restCounts.get(order.restaurantId) ?? {
        restaurantId: order.restaurantId,
        restaurantName: order.restaurantName,
        count: 0,
      };
      prev.count += 1;
      restCounts.set(order.restaurantId, prev);
    }

    if (order.cuisine) {
      cuisineCounts.set(order.cuisine, (cuisineCounts.get(order.cuisine) ?? 0) + 1);
    }

    for (const item of order.items ?? []) {
      const key = item.dishId;
      if (!key) continue;
      const prev = dishCounts.get(key) ?? {
        dishId: item.dishId,
        name: item.name,
        restaurantId: item.restaurantId,
        restaurantName: item.restaurantName,
        price: item.price,
        count: 0,
      };
      prev.count += Number(item.quantity) || 1;
      dishCounts.set(key, prev);
    }
  }

  const topRestaurants = [...restCounts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
  const topDishes = [...dishCounts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);
  const topCuisines = [...cuisineCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([cuisine, count]) => ({ cuisine, count }));

  const avgOrderTotal = Math.round(sumTotal / orders.length);

  const usualDish = topDishes[0];
  const usualRest = topRestaurants[0];
  const parts = [];
  if (usualRest) {
    parts.push(`Favorite restaurant: ${usualRest.restaurantName} (${usualRest.restaurantId}, ordered ${usualRest.count}x)`);
  }
  if (usualDish) {
    parts.push(`Most ordered dish: ${usualDish.name} (${usualDish.dishId}, ₹${usualDish.price}, ${usualDish.count}x)`);
  }
  if (topCuisines.length > 0) {
    parts.push(`Top cuisines: ${topCuisines.map((c) => c.cuisine).join(", ")}`);
  }
  parts.push(`Average order total: ₹${avgOrderTotal}`);

  return {
    totalOrders: orders.length,
    avgOrderTotal,
    topRestaurants,
    topDishes,
    topCuisines,
    summaryText: parts.join(". "),
  };
}
