import { Router } from "express";
import { listOrders, placeOrder } from "../controllers/order.controller.js";
import { authUser } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(authUser);

router.get("/", listOrders);
router.post("/", placeOrder);

export default router;
