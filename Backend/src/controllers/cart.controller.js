import { dishById, restaurantById } from "../data/catalog.js";
import { Cart } from "../models/Cart.js";
import { User } from "../models/User.js";
import { validateDishForUser } from "../services/guardrails.service.js";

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

export async function getCart(req, res, next) {
  try {
    const cart = await Cart.findOne({ userId: req.user.sub });
    return res.status(200).json({ items: cart?.items ?? [] });
  } catch (err) {
    return next(err);
  }
}

export async function addCartItem(req, res, next) {
  try {
    const { dishId, quantity = 1 } = req.body ?? {};
    const qty = Number(quantity);

    if (!dishId || typeof dishId !== "string") {
      return res.status(400).json({ error: "dishId is required" });
    }
    if (!Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({ error: "quantity must be a positive integer" });
    }

    const dish = dishById.get(dishId.trim());
    if (!dish) {
      return res.status(404).json({ error: `Dish not found: ${dishId}` });
    }

    const restaurant = restaurantById.get(dish.restaurant_id);
    if (!restaurant) {
      return res.status(404).json({ error: `Restaurant not found for dish: ${dishId}` });
    }
    // Hard backend guardrails: closed restaurant, diet, and allergens
    const user = await User.findById(req.user.sub).lean();
    const guardrailCheck = validateDishForUser(dish, restaurant, user);
    if (!guardrailCheck.ok) {
      return res.status(400).json({
        error: guardrailCheck.error,
        code: guardrailCheck.code,
        conflicts: guardrailCheck.conflicts ?? [],
      });
    }

    let cart = await Cart.findOne({ userId: req.user.sub });
    if (!cart) {
      cart = await Cart.create({
        userId: req.user.sub,
        items: [toCartItem(dish, restaurant, qty)],
      });
    } else {
      const existing = cart.items.find((item) => item.dishId === dish.id);
      if (existing) {
        existing.quantity += qty;
      } else {
        cart.items.push(toCartItem(dish, restaurant, qty));
      }
      await cart.save();
    }

    return res.status(200).json({ items: cart.items });
  } catch (err) {
    return next(err);
  }
}

export async function updateCartItemQuantity(req, res, next) {
  try {
    const { dishId } = req.params;
    const { quantity } = req.body ?? {};
    const qty = Number(quantity);

    if (!Number.isInteger(qty)) {
      return res.status(400).json({ error: "quantity must be an integer" });
    }

    const cart = await Cart.findOne({ userId: req.user.sub });
    if (!cart) {
      return res.status(200).json({ items: [] });
    }

    if (qty <= 0) {
      cart.items = cart.items.filter((item) => item.dishId !== dishId);
    } else {
      const existing = cart.items.find((item) => item.dishId === dishId);
      if (!existing) {
        return res.status(404).json({ error: `Item not in cart: ${dishId}` });
      }
      existing.quantity = qty;
    }

    await cart.save();
    return res.status(200).json({ items: cart.items });
  } catch (err) {
    return next(err);
  }
}

export async function removeCartItem(req, res, next) {
  try {
    const { dishId } = req.params;
    const cart = await Cart.findOne({ userId: req.user.sub });

    if (!cart) {
      return res.status(200).json({ items: [] });
    }

    cart.items = cart.items.filter((item) => item.dishId !== dishId);
    await cart.save();
    return res.status(200).json({ items: cart.items });
  } catch (err) {
    return next(err);
  }
}

export async function clearCart(req, res, next) {
  try {
    await Cart.findOneAndUpdate(
      { userId: req.user.sub },
      { $set: { items: [] } },
      { upsert: true }
    );
    return res.status(200).json({ items: [] });
  } catch (err) {
    return next(err);
  }
}
