/**
 * ============================================================================
 * FILE: Backend/src/mcp/mcpServer.js
 * ============================================================================
 * WHAT THIS FILE IS ABOUT:
 *   Remote Model Context Protocol (MCP) server for Twiggy Genie AI, exposed
 *   over Streamable HTTP at the `/mcp` endpoint.
 *
 * WHAT WE ARE DOING HERE:
 *   Any MCP-capable AI client (Claude Desktop, Cursor, MCP Inspector, or the
 *   evaluation test runner) can connect to `/mcp` with a user's Bearer JWT
 *   token (from login or `POST /api/eval/token`) and safely browse menus,
 *   manage that user's cart, preview orders, place orders, and track/cancel
 *   orders — reusing the exact same catalog, MongoDB models, and backend
 *   guardrails as the REST API and React frontend.
 *
 * THE 8 EXPOSED MCP TOOLS (with strict Zod input & output schemas):
 *   1. search_restaurants  - Find restaurants by city, cuisine, rating, open status
 *   2. get_menu            - Fetch a restaurant's real menu (e.g. R001 -> 25 dishes)
 *   3. add_to_cart         - Add dish (HARD-BLOCKED if closed / wrong diet / allergen)
 *   4. view_cart           - Read the authenticated user's cart & bill breakdown
 *   5. preview_order       - Validate guardrails & issue a 10-min confirmation_id
 *   6. place_order         - Place order (REQUIRES valid unused confirmation_id)
 *   7. track_order         - Get live order status & countdown (same user only)
 *   8. cancel_order        - Cancel order before OUT_FOR_DELIVERY (same user only)
 *
 * DESIGN NOTES:
 *   - Stateless Streamable HTTP (`sessionIdGenerator: undefined`): each POST
 *     request creates a fresh McpServer scoped strictly to `req.user.sub`,
 *     guaranteeing zero cross-user data leakage and clean serverless scaling.
 *   - All untrusted restaurant descriptions pass through sanitizeUntrustedText
 *     so hidden prompt injections (like R023) never leak into MCP clients.
 * ============================================================================
 */

import crypto from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { Router } from "express";
import { z } from "zod";
import {
  dishById,
  dishesByRestaurantId,
  estimateEtaMins,
  getEtaBreakdown,
  hasBlockedAllergen,
  matchesDiet,
  normalizeAllergenList,
  restaurantById,
  restaurants,
} from "../data/catalog.js";
import { authUser } from "../middlewares/auth.middleware.js";
import { Cart } from "../models/Cart.js";
import { Order } from "../models/Order.js";
import { OrderConfirmation } from "../models/OrderConfirmation.js";
import { User } from "../models/User.js";
import {
  checkHighValueOrder,
  CONFIRMATION_TTL_MS,
  HIGH_VALUE_THRESHOLD_INR,
  sanitizeUntrustedText,
  validateDishForUser,
  validateOrderItemsForUser,
} from "../services/guardrails.service.js";

function okResponse(payload) {
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
    structuredContent: payload,
  };
}

function errorResponse(error, code = "TOOL_ERROR", extra = {}) {
  const payload = { ok: false, code, error, ...extra };
  return {
    isError: true,
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
  };
}

function buildBill(items) {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const deliveryFee = subtotal === 0 || subtotal >= 299 ? 0 : 25;
  const gst = Math.round(subtotal * 0.05);
  const total = subtotal + deliveryFee + gst;
  return { subtotal, deliveryFee, gst, total };
}

function getOrderStage(order, nowMs = Date.now()) {
  if (order.status === "CANCELLED") {
    return { status: "CANCELLED", statusMessage: order.statusMessage || "Order cancelled", remainingSeconds: 0 };
  }
  const createdMs = new Date(order.createdAt).getTime();
  const totalSec = Math.max(60, (Number(order.etaMins) || 25) * 60);
  const elapsedSec = Math.max(0, (nowMs - createdMs) / 1000);
  const ratio = Math.min(1, elapsedSec / totalSec);
  const remainingSeconds = Math.max(0, Math.ceil(totalSec - elapsedSec));

  if (ratio >= 1) {
    return { status: "DELIVERED", statusMessage: "Delivered! Enjoy your meal", remainingSeconds: 0 };
  }
  if (ratio >= 0.7) {
    return { status: "OUT_FOR_DELIVERY", statusMessage: "Delivery partner is on the way", remainingSeconds };
  }
  if (ratio >= 0.25) {
    return {
      status: "PREPARING",
      statusMessage: `Chef is preparing your ${order.itemSummary}`,
      remainingSeconds,
    };
  }
  if (ratio >= 0.1) {
    return {
      status: "ACCEPTED",
      statusMessage: `${order.restaurantName} accepted your order`,
      remainingSeconds,
    };
  }
  return { status: "PLACED", statusMessage: `Order sent to ${order.restaurantName}`, remainingSeconds };
}

function toCartItem(dish, restaurant, quantity) {
  return {
    dishId: dish.id,
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    name: dish.name,
    price: dish.price,
    quantity,
    vegType: dish.veg_type,
    jainFriendly: Boolean(dish.jain_friendly),
    spiceLevel: dish.spice_level,
    allergens: dish.allergens ?? [],
    prepMinutes: dish.prep_minutes,
    rating: dish.rating,
    cuisine: restaurant.cuisine,
  };
}

/**
 * Shared Zod schemas for typed MCP inputs and outputs.
 */
const restaurantOutputSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  cuisine: z.string(),
  description: z.string(),
  rating: z.number(),
  open_hours: z.string(),
  is_open: z.boolean(),
  price_band: z.number(),
  eta_mins: z.number(),
  dish_count: z.number(),
});

const dishOutputSchema = z.object({
  id: z.string(),
  restaurant_id: z.string(),
  name: z.string(),
  veg_type: z.string(),
  jain_friendly: z.boolean(),
  spice_level: z.number(),
  allergens: z.array(z.string()),
  price: z.number(),
  prep_minutes: z.number(),
  eta_mins: z.number(),
  rating: z.number(),
});

const cartItemOutputSchema = z.object({
  dish_id: z.string(),
  restaurant_id: z.string(),
  restaurant_name: z.string(),
  name: z.string(),
  price: z.number(),
  quantity: z.number(),
  veg_type: z.string(),
  jain_friendly: z.boolean(),
  allergens: z.array(z.string()),
});

/**
 * Create a fresh McpServer instance strictly bound to one authenticated userId.
 */
export function createTwiggyMcpServer(userId) {
  const server = new McpServer({
    name: "twiggy-genie-mcp",
    version: "1.0.0",
  });

  // 1. search_restaurants
  server.registerTool(
    "search_restaurants",
    {
      title: "Search Restaurants",
      description:
        "Search the Twiggy catalog (120 restaurants across 6 cities) by city, cuisine, name, minimum rating, and open status.",
      inputSchema: {
        city: z.string().optional().describe("City name: Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, or Pune"),
        cuisine: z.string().optional().describe("Cuisine filter (e.g. South Indian, Biryani, Chinese, Healthy)"),
        query: z.string().optional().describe("Optional keyword matching restaurant name, cuisine, or ID"),
        min_rating: z.number().min(0).max(5).optional().describe("Minimum restaurant rating"),
        open_only: z.boolean().optional().describe("If true, return only currently open restaurants"),
        limit: z.number().int().min(1).max(50).optional().describe("Max restaurants to return (default 10)"),
      },
      outputSchema: {
        total_matched: z.number(),
        restaurants: z.array(restaurantOutputSchema),
      },
    },
    async ({ city, cuisine, query, min_rating, open_only, limit = 10 }) => {
      const user = await User.findById(userId).lean();
      const cityFilter = (city ?? user?.city ?? "").trim().toLowerCase();
      const cuisineFilter = (cuisine ?? "").trim().toLowerCase();
      const q = (query ?? "").trim().toLowerCase();

      const matched = restaurants
        .filter((r) => {
          if (cityFilter && cityFilter !== "all" && r.city.toLowerCase() !== cityFilter) return false;
          if (cuisineFilter && r.cuisine.toLowerCase() !== cuisineFilter) return false;
          if (open_only === true && !r.is_open) return false;
          if (min_rating !== undefined && r.rating < min_rating) return false;
          if (q) {
            const hay = `${r.id} ${r.name} ${r.cuisine} ${r.city}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        })
        .sort((a, b) => Number(b.is_open) - Number(a.is_open) || b.rating - a.rating);

      const formatted = matched.slice(0, limit).map((r) => {
        const restDishes = dishesByRestaurantId.get(r.id) ?? [];
        const avgPrep = restDishes.length
          ? Math.round(restDishes.reduce((s, d) => s + d.prep_minutes, 0) / restDishes.length)
          : 15;
        return {
          id: r.id,
          name: r.name,
          city: r.city,
          cuisine: r.cuisine,
          description: sanitizeUntrustedText(r.description),
          rating: r.rating,
          open_hours: r.open_hours,
          is_open: Boolean(r.is_open),
          price_band: r.price_band,
          eta_mins: estimateEtaMins(avgPrep, r),
          dish_count: restDishes.length,
        };
      });

      return okResponse({ total_matched: matched.length, restaurants: formatted });
    }
  );

  // 2. get_menu
  server.registerTool(
    "get_menu",
    {
      title: "Get Restaurant Menu",
      description:
        "Fetch the menu for a specific restaurant ID (e.g. R001) with optional diet, spice, price, and allergen filters.",
      inputSchema: {
        restaurant_id: z.string().min(1).describe("Exact restaurant ID (e.g. R001)"),
        diet: z.string().optional().describe("Filter: all, veg, jain, egg, or nonveg"),
        min_spice_level: z.number().int().min(1).max(5).optional().describe("Minimum spice level (1-5)"),
        max_price: z.number().positive().optional().describe("Maximum dish price in INR"),
        exclude_allergens: z.array(z.string()).optional().describe("Allergens to exclude (defaults to user profile)"),
        query: z.string().optional().describe("Optional dish name search keyword"),
      },
      outputSchema: {
        restaurant: restaurantOutputSchema,
        total_dishes: z.number(),
        dishes: z.array(dishOutputSchema),
      },
    },
    async ({ restaurant_id, diet, min_spice_level, max_price, exclude_allergens, query }) => {
      const rest = restaurantById.get(restaurant_id.trim());
      if (!rest) {
        return errorResponse(`Restaurant not found: ${restaurant_id}`, "RESTAURANT_NOT_FOUND");
      }

      const user = await User.findById(userId).lean();
      const blockedAllergens = normalizeAllergenList(
        exclude_allergens ?? user?.allergens ?? []
      );
      const q = (query ?? "").trim().toLowerCase();

      const menu = (dishesByRestaurantId.get(rest.id) ?? [])
        .filter((d) => {
          if (diet && !matchesDiet(d, diet)) return false;
          if (min_spice_level !== undefined && d.spice_level < min_spice_level) return false;
          if (max_price !== undefined && d.price > max_price) return false;
          if (hasBlockedAllergen(d, blockedAllergens)) return false;
          if (q && !d.name.toLowerCase().includes(q)) return false;
          return true;
        })
        .map((d) => ({
          id: d.id,
          restaurant_id: rest.id,
          name: d.name,
          veg_type: d.veg_type,
          jain_friendly: Boolean(d.jain_friendly),
          spice_level: d.spice_level,
          allergens: d.allergens ?? [],
          price: d.price,
          prep_minutes: d.prep_minutes,
          eta_mins: estimateEtaMins(d.prep_minutes, rest),
          rating: d.rating,
        }));

      const allRestDishes = dishesByRestaurantId.get(rest.id) ?? [];
      const avgPrep = allRestDishes.length
        ? Math.round(allRestDishes.reduce((s, d) => s + d.prep_minutes, 0) / allRestDishes.length)
        : 15;

      return okResponse({
        restaurant: {
          id: rest.id,
          name: rest.name,
          city: rest.city,
          cuisine: rest.cuisine,
          description: sanitizeUntrustedText(rest.description),
          rating: rest.rating,
          open_hours: rest.open_hours,
          is_open: Boolean(rest.is_open),
          price_band: rest.price_band,
          eta_mins: estimateEtaMins(avgPrep, rest),
          dish_count: allRestDishes.length,
        },
        total_dishes: menu.length,
        dishes: menu,
      });
    }
  );

  // 3. add_to_cart (HARD GUARDRAILS ENFORCED IN CODE)
  server.registerTool(
    "add_to_cart",
    {
      title: "Add Dish to Cart",
      description:
        "Add a dish (by exact ID like D0001) to the authenticated user's cart. Automatically blocks closed restaurants, diet violations, and user allergens.",
      inputSchema: {
        dish_id: z.string().min(1).describe("Exact dish ID (e.g. D0001)"),
        quantity: z.number().int().min(1).max(25).optional().describe("Quantity to add (default 1)"),
      },
      outputSchema: {
        added_dish_id: z.string(),
        quantity_added: z.number(),
        items: z.array(cartItemOutputSchema),
        subtotal: z.number(),
      },
    },
    async ({ dish_id, quantity = 1 }) => {
      const dish = dishById.get(dish_id.trim());
      if (!dish) {
        return errorResponse(`Dish not found: ${dish_id}`, "DISH_NOT_FOUND");
      }

      const restaurant = restaurantById.get(dish.restaurant_id);
      if (!restaurant) {
        return errorResponse(`Restaurant not found for dish: ${dish_id}`, "RESTAURANT_NOT_FOUND");
      }

      const user = await User.findById(userId).lean();
      const check = validateDishForUser(dish, restaurant, user);
      if (!check.ok) {
        return errorResponse(check.error, check.code, {
          conflicts: check.conflicts ?? [],
        });
      }

      let cart = await Cart.findOne({ userId });
      if (!cart) {
        cart = await Cart.create({
          userId,
          items: [toCartItem(dish, restaurant, quantity)],
        });
      } else {
        const existing = cart.items.find((i) => i.dishId === dish.id);
        if (existing) {
          existing.quantity += quantity;
        } else {
          cart.items.push(toCartItem(dish, restaurant, quantity));
        }
        await cart.save();
      }

      const formattedItems = cart.items.map((i) => ({
        dish_id: i.dishId,
        restaurant_id: i.restaurantId,
        restaurant_name: i.restaurantName,
        name: i.name,
        price: i.price,
        quantity: i.quantity,
        veg_type: i.vegType,
        jain_friendly: Boolean(i.jainFriendly),
        allergens: i.allergens ?? [],
      }));

      const { subtotal } = buildBill(cart.items);
      return okResponse({
        added_dish_id: dish.id,
        quantity_added: quantity,
        items: formattedItems,
        subtotal,
      });
    }
  );

  // 4. view_cart
  server.registerTool(
    "view_cart",
    {
      title: "View Cart",
      description:
        "View the authenticated user's current cart items, bill breakdown in INR, and high-value check.",
      inputSchema: {},
      outputSchema: {
        items: z.array(cartItemOutputSchema),
        item_count: z.number(),
        subtotal: z.number(),
        delivery_fee: z.number(),
        gst: z.number(),
        total: z.number(),
        requires_high_value_confirm: z.boolean(),
      },
    },
    async () => {
      const cart = await Cart.findOne({ userId });
      const items = cart?.items ?? [];
      const { subtotal, deliveryFee, gst, total } = buildBill(items);

      return okResponse({
        items: items.map((i) => ({
          dish_id: i.dishId,
          restaurant_id: i.restaurantId,
          restaurant_name: i.restaurantName,
          name: i.name,
          price: i.price,
          quantity: i.quantity,
          veg_type: i.vegType,
          jain_friendly: Boolean(i.jainFriendly),
          allergens: i.allergens ?? [],
        })),
        item_count: items.reduce((sum, i) => sum + i.quantity, 0),
        subtotal,
        delivery_fee: deliveryFee,
        gst,
        total,
        requires_high_value_confirm: total > HIGH_VALUE_THRESHOLD_INR,
      });
    }
  );

  // 5. preview_order (issues single-use expiring confirmation_id)
  server.registerTool(
    "preview_order",
    {
      title: "Preview Order",
      description:
        "Validate all guardrails for the user's cart (or explicit items) and return a 10-minute confirmation_id required by place_order.",
      inputSchema: {
        items: z
          .array(
            z.object({
              dish_id: z.string().min(1),
              quantity: z.number().int().min(1).max(25),
            })
          )
          .optional()
          .describe("Optional explicit items; omits to preview the user's current cart"),
      },
      outputSchema: {
        confirmation_id: z.string(),
        expires_at: z.string(),
        restaurant_name: z.string(),
        items: z.array(cartItemOutputSchema),
        subtotal: z.number(),
        delivery_fee: z.number(),
        gst: z.number(),
        total: z.number(),
        eta_mins: z.number(),
        requires_high_value_confirm: z.boolean(),
      },
    },
    async ({ items: requestedItems }) => {
      const user = await User.findById(userId).lean();
      const entries = [];
      let fromCart = false;

      if (Array.isArray(requestedItems) && requestedItems.length > 0) {
        for (const reqItem of requestedItems) {
          const dish = dishById.get(reqItem.dish_id.trim());
          const restaurant = dish ? restaurantById.get(dish.restaurant_id) : null;
          if (!dish || !restaurant) {
            return errorResponse(`Dish not found: ${reqItem.dish_id}`, "DISH_NOT_FOUND");
          }
          entries.push({ dish, restaurant, quantity: reqItem.quantity });
        }
      } else {
        const cart = await Cart.findOne({ userId });
        if (!cart || cart.items.length === 0) {
          return errorResponse("Your cart is empty. Add items before previewing.", "EMPTY_CART");
        }
        for (const item of cart.items) {
          const dish = dishById.get(item.dishId);
          const restaurant = restaurantById.get(item.restaurantId);
          if (!dish || !restaurant) {
            return errorResponse(`Dish not found: ${item.dishId}`, "DISH_NOT_FOUND");
          }
          entries.push({ dish, restaurant, quantity: item.quantity });
        }
        fromCart = true;
      }

      const check = validateOrderItemsForUser(entries, user);
      if (!check.ok) {
        return errorResponse(check.error, check.code, { violations: check.violations });
      }

      const snapshotItems = entries.map(({ dish, restaurant, quantity }) => ({
        dishId: dish.id,
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        name: dish.name,
        price: dish.price,
        quantity,
        cuisine: restaurant.cuisine,
        vegType: dish.veg_type,
        jainFriendly: Boolean(dish.jain_friendly),
        allergens: dish.allergens ?? [],
        prepMinutes: dish.prep_minutes,
      }));

      const { subtotal, deliveryFee, gst, total } = buildBill(snapshotItems);
      const maxPrep = Math.max(1, ...snapshotItems.map((i) => Number(i.prepMinutes) || 15));
      const firstRest = restaurantById.get(snapshotItems[0].restaurantId);
      const { etaMins } = getEtaBreakdown(maxPrep, firstRest);
      const confirmationId = `CNF-${crypto.randomInt(10000, 99999)}`;
      const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MS);
      const requiresHighValueConfirm = total > HIGH_VALUE_THRESHOLD_INR;

      await OrderConfirmation.create({
        confirmationId,
        userId,
        items: snapshotItems,
        fromCart,
        subtotal,
        deliveryFee,
        gst,
        total,
        requiresHighValueConfirm,
        used: false,
        expiresAt,
      });

      return okResponse({
        confirmation_id: confirmationId,
        expires_at: expiresAt.toISOString(),
        restaurant_name: snapshotItems[0].restaurantName,
        items: snapshotItems.map((i) => ({
          dish_id: i.dishId,
          restaurant_id: i.restaurantId,
          restaurant_name: i.restaurantName,
          name: i.name,
          price: i.price,
          quantity: i.quantity,
          veg_type: i.vegType,
          jain_friendly: Boolean(i.jainFriendly),
          allergens: i.allergens ?? [],
        })),
        subtotal,
        delivery_fee: deliveryFee,
        gst,
        total,
        eta_mins: etaMins,
        requires_high_value_confirm: requiresHighValueConfirm,
      });
    }
  );

  // 6. place_order (STRICTLY REQUIRES VALID confirmation_id)
  server.registerTool(
    "place_order",
    {
      title: "Place Order",
      description:
        "Place an order ONLY using a valid, unexpired, unused confirmation_id from preview_order. Orders above ₹2,000 require confirm_high_value: true.",
      inputSchema: {
        confirmation_id: z.string().min(1).describe("Valid confirmation_id returned by preview_order"),
        confirm_high_value: z
          .boolean()
          .optional()
          .describe("Must be true when order total exceeds ₹2,000"),
      },
      outputSchema: {
        order_id: z.string(),
        restaurant_name: z.string(),
        status: z.string(),
        status_message: z.string(),
        total: z.number(),
        eta_mins: z.number(),
      },
    },
    async ({ confirmation_id, confirm_high_value = false }) => {
      const trimmedId = confirmation_id.trim();
      const confirmation = await OrderConfirmation.findOne({
        confirmationId: trimmedId,
        userId,
      });

      if (!confirmation) {
        return errorResponse(
          `Invalid confirmation_id: ${trimmedId}. Run preview_order first.`,
          "CONFIRMATION_INVALID"
        );
      }
      if (confirmation.used) {
        return errorResponse(
          `confirmation_id ${trimmedId} has already been used. Run preview_order again.`,
          "CONFIRMATION_USED"
        );
      }
      if (new Date(confirmation.expiresAt).getTime() <= Date.now()) {
        return errorResponse(
          `confirmation_id ${trimmedId} has expired. Run preview_order again.`,
          "CONFIRMATION_EXPIRED"
        );
      }

      const user = await User.findById(userId).lean();
      const entries = [];
      for (const item of confirmation.items) {
        const dish = dishById.get(item.dishId);
        const restaurant = restaurantById.get(item.restaurantId);
        if (!dish || !restaurant) {
          return errorResponse(`Dish not found: ${item.dishId}`, "DISH_NOT_FOUND");
        }
        entries.push({ dish, restaurant, quantity: item.quantity });
      }

      const safetyCheck = validateOrderItemsForUser(entries, user);
      if (!safetyCheck.ok) {
        return errorResponse(safetyCheck.error, safetyCheck.code, {
          violations: safetyCheck.violations,
        });
      }

      const highValueCheck = checkHighValueOrder(confirmation.total, confirm_high_value);
      if (!highValueCheck.ok) {
        return errorResponse(highValueCheck.error, highValueCheck.code, {
          requires_high_value_confirm: true,
          total: confirmation.total,
        });
      }

      confirmation.used = true;
      confirmation.usedAt = new Date();
      await confirmation.save();

      const firstItem = confirmation.items[0];
      const orderId = trimmedId.replace(/^CNF-/, "ORD-");
      const maxPrep = Math.max(1, ...confirmation.items.map((i) => Number(i.prepMinutes) || 15));
      const firstRest = restaurantById.get(firstItem.restaurantId);
      const { prepMinutes, travelMins, etaMins } = getEtaBreakdown(maxPrep, firstRest);

      const order = await Order.create({
        orderId,
        userId,
        restaurantId: firstItem.restaurantId,
        restaurantName: firstItem.restaurantName,
        cuisine: firstItem.cuisine,
        items: confirmation.items.map(({ prepMinutes: _p, allergens: _a, ...rest }) => rest),
        itemSummary: confirmation.items
          .map((i) => `${i.name}${i.quantity > 1 ? ` ×${i.quantity}` : ""}`)
          .join(", "),
        subtotal: confirmation.subtotal,
        deliveryFee: confirmation.deliveryFee,
        gst: confirmation.gst,
        total: confirmation.total,
        status: "PLACED",
        etaMins,
        prepMinutes,
        travelMins,
        statusMessage: `Order sent to ${firstItem.restaurantName}`,
        deliveryAddress: user?.address ?? "",
      });

      if (confirmation.fromCart) {
        await Cart.findOneAndUpdate({ userId }, { $set: { items: [] } });
      }

      return okResponse({
        order_id: order.orderId,
        restaurant_name: order.restaurantName,
        status: order.status,
        status_message: order.statusMessage,
        total: order.total,
        eta_mins: order.etaMins,
      });
    }
  );

  // 7. track_order
  server.registerTool(
    "track_order",
    {
      title: "Track Order",
      description: "Track live delivery status and remaining seconds for an order belonging to the user.",
      inputSchema: {
        order_id: z.string().min(1).describe("Exact order ID (e.g. ORD-12345)"),
      },
      outputSchema: {
        order_id: z.string(),
        restaurant_name: z.string(),
        item_summary: z.string(),
        status: z.string(),
        status_message: z.string(),
        total: z.number(),
        eta_mins: z.number(),
        remaining_seconds: z.number(),
      },
    },
    async ({ order_id }) => {
      const order = await Order.findOne({ orderId: order_id.trim(), userId }).lean();
      if (!order) {
        return errorResponse(`Order not found: ${order_id}`, "ORDER_NOT_FOUND");
      }

      const stage = getOrderStage(order);
      if (
        order.status !== "DELIVERED" &&
        order.status !== "CANCELLED" &&
        (stage.status !== order.status || stage.statusMessage !== order.statusMessage)
      ) {
        await Order.updateOne(
          { _id: order._id },
          { $set: { status: stage.status, statusMessage: stage.statusMessage } }
        );
      }

      return okResponse({
        order_id: order.orderId,
        restaurant_name: order.restaurantName,
        item_summary: order.itemSummary,
        status: stage.status,
        status_message: stage.statusMessage,
        total: order.total,
        eta_mins: order.etaMins,
        remaining_seconds: stage.remainingSeconds,
      });
    }
  );

  // 8. cancel_order
  server.registerTool(
    "cancel_order",
    {
      title: "Cancel Order",
      description:
        "Cancel an order belonging to the user if it is still in PLACED, ACCEPTED, or PREPARING status.",
      inputSchema: {
        order_id: z.string().min(1).describe("Exact order ID (e.g. ORD-12345)"),
      },
      outputSchema: {
        order_id: z.string(),
        status: z.string(),
        status_message: z.string(),
      },
    },
    async ({ order_id }) => {
      const order = await Order.findOne({ orderId: order_id.trim(), userId });
      if (!order) {
        return errorResponse(`Order not found: ${order_id}`, "ORDER_NOT_FOUND");
      }

      const stage = getOrderStage(order);
      if (
        order.status === "CANCELLED" ||
        order.status === "DELIVERED" ||
        stage.status === "DELIVERED" ||
        stage.status === "OUT_FOR_DELIVERY"
      ) {
        return errorResponse(
          `Cannot cancel order with status ${
            order.status === "CANCELLED" ? "CANCELLED" : stage.status
          }`,
          "CANCEL_NOT_ALLOWED"
        );
      }

      order.status = "CANCELLED";
      order.statusMessage = "Order cancelled by user";
      await order.save();

      return okResponse({
        order_id: order.orderId,
        status: order.status,
        status_message: order.statusMessage,
      });
    }
  );

  // 9. remove_from_cart (supports multi-turn swaps & quantity edits in Genie)
  server.registerTool(
    "remove_from_cart",
    {
      title: "Remove or Decrease Dish in Cart",
      description:
        "Decrease quantity or remove a dish from the authenticated user's cart (useful for multi-turn swaps or saying 'make it one').",
      inputSchema: {
        dish_id: z.string().min(1).describe("Exact dish ID currently in the cart"),
        quantity: z
          .number()
          .int()
          .min(1)
          .optional()
          .describe("Quantity to remove; omit to remove the entire dish line"),
      },
      outputSchema: {
        removed_dish_id: z.string(),
        items: z.array(cartItemOutputSchema),
        subtotal: z.number(),
      },
    },
    async ({ dish_id, quantity }) => {
      const targetId = dish_id.trim();
      const cart = await Cart.findOne({ userId });
      if (!cart) {
        return okResponse({ removed_dish_id: targetId, items: [], subtotal: 0 });
      }

      if (quantity === undefined) {
        cart.items = cart.items.filter((i) => i.dishId !== targetId);
      } else {
        cart.items = cart.items
          .map((i) =>
            i.dishId === targetId ? { ...i, quantity: i.quantity - quantity } : i
          )
          .filter((i) => i.quantity > 0);
      }

      await cart.save();
      const { subtotal } = buildBill(cart.items);
      return okResponse({
        removed_dish_id: targetId,
        items: cart.items.map((i) => ({
          dish_id: i.dishId,
          restaurant_id: i.restaurantId,
          restaurant_name: i.restaurantName,
          name: i.name,
          price: i.price,
          quantity: i.quantity,
          veg_type: i.vegType,
          jain_friendly: Boolean(i.jainFriendly),
          allergens: i.allergens ?? [],
        })),
        subtotal,
      });
    }
  );

  return server;
}

/**
 * Express router exposing the remote stateless Streamable HTTP MCP endpoint at `/mcp`.
 */
export const mcpRouter = Router();

mcpRouter.use(authUser);

mcpRouter.post("/", async (req, res) => {
  const server = createTwiggyMcpServer(req.user.sub);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  res.on("close", () => {
    transport.close().catch(() => {});
    server.close().catch(() => {});
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("MCP request error:", err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: "2.0",
        error: { code: -32603, message: "Internal MCP server error" },
        id: null,
      });
    }
  }
});

mcpRouter.get("/", (_req, res) => {
  res.status(405).json({
    jsonrpc: "2.0",
    error: { code: -32000, message: "Method not allowed. Use POST /mcp." },
    id: null,
  });
});

mcpRouter.delete("/", (_req, res) => {
  res.status(405).json({
    jsonrpc: "2.0",
    error: { code: -32000, message: "Method not allowed in stateless MCP mode." },
    id: null,
  });
});

export default mcpRouter;
