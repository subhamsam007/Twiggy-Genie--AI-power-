import { Router } from "express";
import {
  cancelOrder,
  listOrders,
  placeOrder,
  previewOrder,
  streamOrderTracking,
  trackOrder,
} from "../controllers/order.controller.js";
import { authUser } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(authUser);

router.get("/", listOrders);
router.post("/preview", previewOrder);
router.post("/", placeOrder);
router.get("/:id/stream", streamOrderTracking);
router.get("/:id", trackOrder);
router.post("/:id/cancel", cancelOrder);

export default router;
