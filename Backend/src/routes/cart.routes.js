import { Router } from "express";
import {
  addCartItem,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItemQuantity,
} from "../controllers/cart.controller.js";
import { authUser } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(authUser);

router.get("/", getCart);
router.post("/items", addCartItem);
router.patch("/items/:dishId", updateCartItemQuantity);
router.delete("/items/:dishId", removeCartItem);
router.delete("/", clearCart);

export default router;
