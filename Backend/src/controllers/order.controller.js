import crypto from "node:crypto";
import { dishById, getEtaBreakdown, restaurantById } from "../data/catalog.js";
import { Cart } from "../models/Cart.js";
import { Order } from "../models/Order.js";
import { OrderConfirmation } from "../models/OrderConfirmation.js";
import { User } from "../models/User.js";
import {
  checkHighValueOrder,
  CONFIRMATION_TTL_MS,
  HIGH_VALUE_THRESHOLD_INR,
  validateOrderItemsForUser,
} from "../services/guardrails.service.js";

function computeOrderEta(items) {
  const maxPrep = Math.max(1, ...items.map((i) => Number(i.prepMinutes) || 15));
  const firstRest = items[0] ? restaurantById.get(items[0].restaurantId) : null;
  return getEtaBreakdown(maxPrep, firstRest);
}

function getOrderStage(order, nowMs = Date.now()) {
  const createdMs = new Date(order.createdAt).getTime();
  const totalSec = Math.max(60, (Number(order.etaMins) || 25) * 60);
  const elapsedSec = Math.max(0, (nowMs - createdMs) / 1000);
  const ratio = Math.min(1, elapsedSec / totalSec);
  const remainingSec = Math.max(0, Math.ceil(totalSec - elapsedSec));

  if (ratio >= 1) {
    return {
      status: "DELIVERED",
      statusMessage: "Delivered! Enjoy your meal",
      remainingSeconds: 0,
    };
  }
  if (ratio >= 0.7) {
    return {
      status: "OUT_FOR_DELIVERY",
      statusMessage: "Delivery partner is on the way",
      remainingSeconds: remainingSec,
    };
  }
  if (ratio >= 0.25) {
    return {
      status: "PREPARING",
      statusMessage: `Chef is preparing your ${order.itemSummary}`,
      remainingSeconds: remainingSec,
    };
  }
  if (ratio >= 0.1) {
    return {
      status: "ACCEPTED",
      statusMessage: `${order.restaurantName} accepted your order`,
      remainingSeconds: remainingSec,
    };
  }
  return {
    status: "PLACED",
    statusMessage: `Order sent to ${order.restaurantName}`,
    remainingSeconds: remainingSec,
  };
}

export async function listOrders(req, res, next) {
  try {
    const orders = await Order.find({ userId: req.user.sub }).sort({ createdAt: -1 }).lean();
    const nowMs = Date.now();
    const updates = [];

    const syncedOrders = orders.map((order) => {
      if (order.status === "DELIVERED" || order.status === "CANCELLED") {
        return { ...order, remainingSeconds: 0 };
      }
      const nextStage = getOrderStage(order, nowMs);
      if (
        nextStage.status !== order.status ||
        nextStage.statusMessage !== order.statusMessage
      ) {
        updates.push(
          Order.updateOne(
            { _id: order._id },
            {
              $set: {
                status: nextStage.status,
                statusMessage: nextStage.statusMessage,
              },
            }
          )
        );
      }
      return {
        ...order,
        status: nextStage.status,
        statusMessage: nextStage.statusMessage,
        remainingSeconds: nextStage.remainingSeconds,
      };
    });

    if (updates.length > 0) {
      await Promise.all(updates);
    }

    return res.status(200).json({ orders: syncedOrders });
  } catch (err) {
    return next(err);
  }
}

function buildBill(items) {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const deliveryFee = subtotal >= 299 ? 0 : 25;
  const gst = Math.round(subtotal * 0.05);
  const total = subtotal + deliveryFee + gst;
  return { subtotal, deliveryFee, gst, total };
}

async function resolveOrderEntries(userId, requestedItems) {
  const entries = [];
  let fromCart = false;

  if (Array.isArray(requestedItems) && requestedItems.length > 0) {
    for (const reqItem of requestedItems) {
      const dishId = (reqItem.dishId ?? reqItem.id ?? "").trim();
      const dish = dishById.get(dishId);
      const restaurant = dish ? restaurantById.get(dish.restaurant_id) : null;
      if (!dish || !restaurant) {
        return {
          ok: false,
          status: 404,
          error: `Dish not found: ${dishId}`,
        };
      }
      const quantity = Number(reqItem.quantity) || 1;
      if (!Number.isInteger(quantity) || quantity < 1) {
        return { ok: false, status: 400, error: "quantity must be a positive integer" };
      }
      entries.push({ dish, restaurant, quantity });
    }
  } else {
    const cart = await Cart.findOne({ userId });
    if (!cart || cart.items.length === 0) {
      return {
        ok: false,
        status: 400,
        error: "Your cart is empty. Add items before ordering.",
      };
    }
    for (const item of cart.items) {
      const dish = dishById.get(item.dishId);
      const restaurant = restaurantById.get(item.restaurantId);
      if (!dish || !restaurant) {
        return { ok: false, status: 404, error: `Dish not found: ${item.dishId}` };
      }
      entries.push({ dish, restaurant, quantity: item.quantity });
    }
    fromCart = true;
  }

  return { ok: true, entries, fromCart };
}

export async function previewOrder(req, res, next) {
  try {
    const { items: requestedItems } = req.body ?? {};
    const user = await User.findById(req.user.sub).lean();

    const resolved = await resolveOrderEntries(req.user.sub, requestedItems);
    if (!resolved.ok) {
      return res.status(resolved.status).json({ error: resolved.error });
    }

    // Hard backend guardrails before issuing confirmation ID
    const check = validateOrderItemsForUser(resolved.entries, user);
    if (!check.ok) {
      return res.status(400).json({
        error: check.error,
        code: check.code,
        violations: check.violations,
      });
    }

    const items = resolved.entries.map(({ dish, restaurant, quantity }) => ({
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

    const { subtotal, deliveryFee, gst, total } = buildBill(items);
    const { prepMinutes, travelMins, etaMins } = computeOrderEta(items);
    const requiresHighValueConfirm = total > HIGH_VALUE_THRESHOLD_INR;
    const confirmationId = `CNF-${crypto.randomInt(10000, 99999)}`;
    const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MS);

    await OrderConfirmation.create({
      confirmationId,
      userId: req.user.sub,
      items,
      fromCart: resolved.fromCart,
      subtotal,
      deliveryFee,
      gst,
      total,
      requiresHighValueConfirm,
      used: false,
      expiresAt,
    });

    return res.status(200).json({
      confirmationId,
      expiresAt,
      restaurantName: items[0].restaurantName,
      items,
      subtotal,
      deliveryFee,
      gst,
      total,
      etaMins,
      prepMinutes,
      travelMins,
      requiresHighValueConfirm,
      guardrails: {
        dietVerified: true,
        allergenSafe: true,
        restaurantOpen: true,
        highValueThreshold: HIGH_VALUE_THRESHOLD_INR,
        withinUserBudget: total <= (Number(user?.budget) || 500),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function placeOrder(req, res, next) {
  try {
    const { confirmationId, confirmHighValue = false } = req.body ?? {};
    const trimmedId = typeof confirmationId === "string" ? confirmationId.trim() : "";

    if (!trimmedId) {
      return res.status(400).json({
        error: "A valid confirmationId from preview_order is required before placing an order.",
        code: "CONFIRMATION_REQUIRED",
      });
    }

    const confirmation = await OrderConfirmation.findOne({
      confirmationId: trimmedId,
      userId: req.user.sub,
    });

    if (!confirmation) {
      return res.status(400).json({
        error: `Invalid confirmationId: ${trimmedId}. Run preview_order first.`,
        code: "CONFIRMATION_INVALID",
      });
    }

    if (confirmation.used) {
      return res.status(400).json({
        error: `confirmationId ${trimmedId} has already been used. Run preview_order again.`,
        code: "CONFIRMATION_USED",
      });
    }

    if (new Date(confirmation.expiresAt).getTime() <= Date.now()) {
      return res.status(400).json({
        error: `confirmationId ${trimmedId} has expired. Run preview_order again.`,
        code: "CONFIRMATION_EXPIRED",
      });
    }

    const user = await User.findById(req.user.sub).lean();

    // Re-verify ALL guardrails at order placement time
    const entries = [];
    for (const item of confirmation.items) {
      const dish = dishById.get(item.dishId);
      const restaurant = restaurantById.get(item.restaurantId);
      if (!dish || !restaurant) {
        return res.status(404).json({ error: `Dish not found: ${item.dishId}` });
      }
      entries.push({ dish, restaurant, quantity: item.quantity });
    }

    const safetyCheck = validateOrderItemsForUser(entries, user);
    if (!safetyCheck.ok) {
      return res.status(400).json({
        error: safetyCheck.error,
        code: safetyCheck.code,
        violations: safetyCheck.violations,
      });
    }

    // High-value > ₹2,000 hard check
    const highValueCheck = checkHighValueOrder(confirmation.total, confirmHighValue);
    if (!highValueCheck.ok) {
      return res.status(400).json({
        error: highValueCheck.error,
        code: highValueCheck.code,
        requiresHighValueConfirm: true,
        total: confirmation.total,
      });
    }

    // Mark confirmationId used so it can never be replayed
    confirmation.used = true;
    confirmation.usedAt = new Date();
    await confirmation.save();

    const firstItem = confirmation.items[0];
    const orderId = trimmedId.replace(/^CNF-/, "ORD-");
    const { prepMinutes, travelMins, etaMins } = computeOrderEta(confirmation.items);

    const order = await Order.create({
      orderId,
      userId: req.user.sub,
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
      await Cart.findOneAndUpdate({ userId: req.user.sub }, { $set: { items: [] } });
    }

    return res.status(201).json({ order });
  } catch (err) {
    return next(err);
  }
}

export async function trackOrder(req, res, next) {
  try {
    const orderId = req.params.id?.trim();
    const order = await Order.findOne({ orderId, userId: req.user.sub }).lean();

    if (!order) {
      return res.status(404).json({ error: `Order not found: ${orderId}` });
    }

    if (order.status === "DELIVERED" || order.status === "CANCELLED") {
      return res.status(200).json({ order: { ...order, remainingSeconds: 0 } });
    }

    const nextStage = getOrderStage(order);
    if (nextStage.status !== order.status || nextStage.statusMessage !== order.statusMessage) {
      await Order.updateOne(
        { _id: order._id },
        { $set: { status: nextStage.status, statusMessage: nextStage.statusMessage } }
      );
    }

    return res.status(200).json({
      order: {
        ...order,
        status: nextStage.status,
        statusMessage: nextStage.statusMessage,
        remainingSeconds: nextStage.remainingSeconds,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function cancelOrder(req, res, next) {
  try {
    const orderId = req.params.id?.trim();
    const order = await Order.findOne({ orderId, userId: req.user.sub });

    if (!order) {
      return res.status(404).json({ error: `Order not found: ${orderId}` });
    }

    const liveStage = getOrderStage(order);
    if (
      order.status === "CANCELLED" ||
      order.status === "DELIVERED" ||
      liveStage.status === "DELIVERED" ||
      liveStage.status === "OUT_FOR_DELIVERY"
    ) {
      return res.status(400).json({
        error: `Cannot cancel order with status ${
          order.status === "CANCELLED" ? "CANCELLED" : liveStage.status
        }`,
      });
    }

    order.status = "CANCELLED";
    order.statusMessage = "Order cancelled by user";
    await order.save();

    return res.status(200).json({ order });
  } catch (err) {
    return next(err);
  }
}

/**
 * G3: GET /api/orders/:id/stream
 * Server-Sent Events stream pushing live order status & exact dataset ETA countdown.
 */
export async function streamOrderTracking(req, res) {
  const orderId = req.params.id?.trim();
  const initialOrder = await Order.findOne({ orderId, userId: req.user.sub }).lean();

  if (!initialOrder) {
    return res.status(404).json({ error: `Order not found: ${orderId}` });
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  let closed = false;
  let lastStatus = null;

  const sendEvent = (event, data) => {
    if (closed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const pushLatest = async () => {
    if (closed || res.writableEnded) return true;
    const order = await Order.findOne({ orderId, userId: req.user.sub }).lean();
    if (!order) {
      sendEvent("done", { status: "NOT_FOUND" });
      return true;
    }

    const stage =
      order.status === "CANCELLED"
        ? { status: "CANCELLED", statusMessage: order.statusMessage || "Order cancelled", remainingSeconds: 0 }
        : getOrderStage(order);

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

    const payload = {
      orderId: order.orderId,
      restaurantName: order.restaurantName,
      itemSummary: order.itemSummary,
      status: stage.status,
      statusMessage: stage.statusMessage,
      etaMins: order.etaMins,
      prepMinutes: order.prepMinutes ?? null,
      travelMins: order.travelMins ?? null,
      remainingSeconds: stage.remainingSeconds,
      statusChanged: lastStatus !== null && lastStatus !== stage.status,
    };
    lastStatus = stage.status;

    sendEvent("order_update", payload);

    if (stage.status === "DELIVERED" || stage.status === "CANCELLED") {
      sendEvent("done", payload);
      return true;
    }
    return false;
  };

  const finished = await pushLatest();
  if (finished) {
    return res.end();
  }

  const interval = setInterval(async () => {
    try {
      const done = await pushLatest();
      if (done) {
        clearInterval(interval);
        if (!res.writableEnded) res.end();
      }
    } catch {
      clearInterval(interval);
      if (!res.writableEnded) res.end();
    }
  }, 5000);

  req.on("close", () => {
    closed = true;
    clearInterval(interval);
  });
}
