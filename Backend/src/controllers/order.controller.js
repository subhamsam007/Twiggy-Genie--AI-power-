import crypto from "node:crypto";
import { dishById, restaurantById } from "../data/catalog.js";
import { Cart } from "../models/Cart.js";
import { Order } from "../models/Order.js";
import { User } from "../models/User.js";

// 5-minute (300s) live demo delivery schedule driven by order.createdAt
const DEMO_ORDER_DURATION_MINS = 5;

function getOrderStage(order, nowMs = Date.now()) {
  const createdMs = new Date(order.createdAt).getTime();
  const totalSec = Math.max(60, (Number(order.etaMins) || DEMO_ORDER_DURATION_MINS) * 60);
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
      status: "OUT FOR DELIVERY",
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
      if (order.status === "DELIVERED") {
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

export async function placeOrder(req, res, next) {
  try {
    const { items: requestedItems, confirmationId } = req.body ?? {};
    const user = await User.findById(req.user.sub);

    let sourceItems = [];
    let fromCart = false;

    if (Array.isArray(requestedItems) && requestedItems.length > 0) {
      for (const reqItem of requestedItems) {
        const dishId = reqItem.dishId ?? reqItem.id;
        const dish = dishById.get(dishId);
        const rest = dish ? restaurantById.get(dish.restaurant_id) : null;
        if (!dish || !rest) {
          return res.status(404).json({ error: `Dish not found: ${dishId}` });
        }
        if (!rest.is_open) {
          return res.status(400).json({
            error: `${rest.name} is currently closed and cannot take orders.`,
          });
        }
        const qty = Math.max(1, Number(reqItem.quantity) || 1);
        sourceItems.push({
          dishId: dish.id,
          restaurantId: rest.id,
          restaurantName: rest.name,
          name: dish.name,
          price: dish.price,
          quantity: qty,
          cuisine: rest.cuisine,
          vegType: dish.veg_type,
          jainFriendly: Boolean(dish.jain_friendly),
          prepMinutes: dish.prep_minutes,
        });
      }
    } else {
      const cart = await Cart.findOne({ userId: req.user.sub });
      if (!cart || cart.items.length === 0) {
        return res.status(400).json({ error: "Your cart is empty. Add items before ordering." });
      }
      for (const item of cart.items) {
        const rest = restaurantById.get(item.restaurantId);
        if (rest && !rest.is_open) {
          return res.status(400).json({
            error: `${rest.name} is currently closed and cannot take orders.`,
          });
        }
      }
      sourceItems = cart.items.map((item) => ({
        dishId: item.dishId,
        restaurantId: item.restaurantId,
        restaurantName: item.restaurantName,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        cuisine: item.cuisine ?? "",
        vegType: item.vegType ?? "veg",
        jainFriendly: Boolean(item.jainFriendly),
        prepMinutes: item.prepMinutes ?? 15,
      }));
      fromCart = true;
    }

    const subtotal = sourceItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const deliveryFee = subtotal >= 299 ? 0 : 25;
    const gst = Math.round(subtotal * 0.05);
    const total = subtotal + deliveryFee + gst;
    const etaMins = DEMO_ORDER_DURATION_MINS;
    const uniqueSuffix = crypto.randomInt(10000, 99999);
    const orderId =
      typeof confirmationId === "string" && confirmationId.trim()
        ? confirmationId.trim().replace(/^CNF-/, "ORD-")
        : `ORD-${uniqueSuffix}`;

    const firstItem = sourceItems[0];
    const order = await Order.create({
      orderId,
      userId: req.user.sub,
      restaurantId: firstItem.restaurantId,
      restaurantName: firstItem.restaurantName,
      cuisine: firstItem.cuisine,
      items: sourceItems.map(({ prepMinutes: _p, ...rest }) => rest),
      itemSummary: sourceItems.map((i) => `${i.name}${i.quantity > 1 ? ` ×${i.quantity}` : ""}`).join(", "),
      subtotal,
      deliveryFee,
      gst,
      total,
      status: "PLACED",
      etaMins,
      statusMessage: `Order sent to ${firstItem.restaurantName}`,
      deliveryAddress: user?.address ?? "",
    });

    if (fromCart) {
      await Cart.findOneAndUpdate({ userId: req.user.sub }, { $set: { items: [] } });
    }

    return res.status(201).json({ order });
  } catch (err) {
    return next(err);
  }
}
