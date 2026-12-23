import crypto from "node:crypto";
import { dishById, estimateEtaMins, restaurantById } from "../data/catalog.js";
import { Cart } from "../models/Cart.js";
import { Order } from "../models/Order.js";
import { User } from "../models/User.js";

export async function listOrders(req, res, next) {
  try {
    const orders = await Order.find({ userId: req.user.sub }).sort({ createdAt: -1 }).lean();
    return res.status(200).json({ orders });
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
    const maxPrep = Math.max(...sourceItems.map((i) => i.prepMinutes ?? 15));
    const etaMins = estimateEtaMins(maxPrep);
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
