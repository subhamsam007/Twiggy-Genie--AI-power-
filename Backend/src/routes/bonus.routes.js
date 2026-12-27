/**
 * ============================================================================
 * FILE: Backend/src/routes/bonus.routes.js
 * ============================================================================
 * WHAT THIS FILE CONTAINS:
 *   Express routes for the Twiggy Genie AI bonus features:
 *     - Time-of-day & live weather suggestions (`GET /api/context`)
 *     - Shareable Group Orders (`/api/group-orders/*`)
 *
 * WHAT THIS FILE IS USED FOR:
 *   1. Feeds real IST meal-slot + Open-Meteo weather context to Dashboard & Genie.
 *   2. Allows a logged-in host to create a group order share link, friends to
 *      add/remove items by link (without needing an account), and the host to
 *      sync all items into their cart for safe guarded checkout.
 * ============================================================================
 */

import crypto from "node:crypto";
import { Router } from "express";
import { dishById, dishesByRestaurantId, restaurantById } from "../data/catalog.js";
import { authUser } from "../middlewares/auth.middleware.js";
import { Cart } from "../models/Cart.js";
import { GroupOrder } from "../models/GroupOrder.js";
import { User } from "../models/User.js";
import { getContextualSuggestions } from "../services/bonus/context.service.js";
import { validateDishForUser } from "../services/guardrails.service.js";

const router = Router();

// GET /api/context?city=Bengaluru (time-of-day + live weather suggestions)
router.get("/context", async (req, res, next) => {
  try {
    const city = typeof req.query.city === "string" && req.query.city.trim()
      ? req.query.city.trim()
      : "Bengaluru";
    const context = await getContextualSuggestions(city);
    return res.status(200).json(context);
  } catch (err) {
    return next(err);
  }
});

// List group orders hosted by the authenticated user
router.get("/group-orders", authUser, async (req, res, next) => {
  try {
    const groups = await GroupOrder.find({ hostUserId: req.user.sub })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();
    return res.status(200).json({ groups });
  } catch (err) {
    return next(err);
  }
});

// Host creates a new shareable group order
router.post("/group-orders", authUser, async (req, res, next) => {
  try {
    const { restaurantId, title = "Group Order" } = req.body ?? {};
    const rest = restaurantById.get((restaurantId ?? "").trim());
    if (!rest) {
      return res.status(404).json({ error: `Restaurant not found: ${restaurantId}` });
    }
    if (!rest.is_open) {
      return res.status(400).json({ error: `${rest.name} is currently closed.` });
    }

    const user = await User.findById(req.user.sub).lean();
    const code = crypto.randomBytes(3).toString("hex").toUpperCase();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const group = await GroupOrder.create({
      code,
      title: String(title || "Group Order").trim().slice(0, 60),
      hostUserId: req.user.sub,
      hostName: user?.name || "Host",
      city: rest.city,
      restaurantId: rest.id,
      restaurantName: rest.name,
      status: "OPEN",
      items: [],
      expiresAt,
    });

    return res.status(201).json({ group });
  } catch (err) {
    return next(err);
  }
});

// Public read: anyone with the link code can view the group order + restaurant menu
router.get("/group-orders/:code", async (req, res, next) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const group = await GroupOrder.findOne({ code }).lean();
    if (!group) {
      return res.status(404).json({ error: `Group order not found: ${code}` });
    }

    const menu = (dishesByRestaurantId.get(group.restaurantId) ?? []).map((d) => ({
      id: d.id,
      name: d.name,
      price: d.price,
      veg_type: d.veg_type,
      jain_friendly: Boolean(d.jain_friendly),
      spice_level: d.spice_level,
      allergens: d.allergens ?? [],
      prep_minutes: d.prep_minutes,
      rating: d.rating,
    }));

    return res.status(200).json({ group, menu });
  } catch (err) {
    return next(err);
  }
});

// Public write: friends add their dish using their name + dishId
router.post("/group-orders/:code/items", async (req, res, next) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const { memberName, dishId, quantity = 1 } = req.body ?? {};
    const qty = Number(quantity);

    if (typeof memberName !== "string" || !memberName.trim()) {
      return res.status(400).json({ error: "Please enter your name." });
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      return res.status(400).json({ error: "quantity must be between 1 and 20." });
    }

    const group = await GroupOrder.findOne({ code });
    if (!group) {
      return res.status(404).json({ error: `Group order not found: ${code}` });
    }
    if (group.status !== "OPEN") {
      return res.status(400).json({ error: "This group order is no longer open for edits." });
    }

    const dish = dishById.get((dishId ?? "").trim());
    const rest = dish ? restaurantById.get(dish.restaurant_id) : null;
    if (!dish || !rest || rest.id !== group.restaurantId) {
      return res.status(400).json({ error: `Dish must belong to ${group.restaurantName}.` });
    }
    if (!rest.is_open) {
      return res.status(400).json({ error: `${rest.name} is currently closed.` });
    }

    group.items.push({
      memberName: memberName.trim().slice(0, 40),
      dishId: dish.id,
      restaurantId: rest.id,
      restaurantName: rest.name,
      name: dish.name,
      price: dish.price,
      quantity: qty,
      vegType: dish.veg_type,
      jainFriendly: Boolean(dish.jain_friendly),
      allergens: dish.allergens ?? [],
    });

    await group.save();
    return res.status(200).json({ group });
  } catch (err) {
    return next(err);
  }
});

// Remove an item from an open group order
router.delete("/group-orders/:code/items/:itemId", async (req, res, next) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const group = await GroupOrder.findOne({ code });
    if (!group) {
      return res.status(404).json({ error: `Group order not found: ${code}` });
    }
    if (group.status !== "OPEN") {
      return res.status(400).json({ error: "This group order is locked." });
    }

    group.items = group.items.filter((i) => i._id.toString() !== req.params.itemId);
    await group.save();
    return res.status(200).json({ group });
  } catch (err) {
    return next(err);
  }
});

// Host syncs all safe group items into their MongoDB Cart for guarded checkout
router.post("/group-orders/:code/sync-to-cart", authUser, async (req, res, next) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const { skipFlagged = true } = req.body ?? {};
    const group = await GroupOrder.findOne({ code, hostUserId: req.user.sub });

    if (!group) {
      return res.status(404).json({ error: "Group order not found for your account." });
    }
    if (group.items.length === 0) {
      return res.status(400).json({ error: "No items in this group order yet." });
    }

    const host = await User.findById(req.user.sub).lean();
    const rest = restaurantById.get(group.restaurantId);
    const added = [];
    const skipped = [];

    for (const item of group.items) {
      const dish = dishById.get(item.dishId);
      if (!dish || !rest) continue;

      const check = validateDishForUser(dish, rest, host);
      if (!check.ok && skipFlagged) {
        skipped.push({
          memberName: item.memberName,
          dishName: item.name,
          reason: check.error,
        });
        continue;
      }
      if (!check.ok) {
        return res.status(400).json({ error: check.error, code: check.code });
      }
      added.push({ dish, rest, quantity: item.quantity });
    }

    if (added.length === 0) {
      return res.status(400).json({
        error: "No items passed your host safety guardrails.",
        skipped,
      });
    }

    let cart = await Cart.findOne({ userId: req.user.sub });
    const nextItems = added.map(({ dish, rest: r, quantity }) => ({
      dishId: dish.id,
      restaurantId: r.id,
      restaurantName: r.name,
      name: dish.name,
      price: dish.price,
      quantity,
      vegType: dish.veg_type,
      jainFriendly: Boolean(dish.jain_friendly),
      spiceLevel: dish.spice_level,
      allergens: dish.allergens ?? [],
      prepMinutes: dish.prep_minutes,
      rating: dish.rating,
      cuisine: r.cuisine,
    }));

    if (!cart) {
      cart = await Cart.create({ userId: req.user.sub, items: nextItems });
    } else {
      for (const ni of nextItems) {
        const existing = cart.items.find((ci) => ci.dishId === ni.dishId);
        if (existing) existing.quantity += ni.quantity;
        else cart.items.push(ni);
      }
      await cart.save();
    }

    group.status = "SYNCED";
    await group.save();

    return res.status(200).json({
      items: cart.items,
      addedCount: added.length,
      skipped,
      group,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
