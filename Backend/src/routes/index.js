import { Router } from "express";
import authRouter from "./auth/auth.js";
import cartRoutes from "./cart.routes.js";
import catalogRoutes from "./catalog.routes.js";
import healthRoutes from "./health.routes.js";
import orderRoutes from "./order.routes.js";
import userRoutes from "./user.routes.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/api/auth", authRouter);
router.use("/api/users", userRoutes);
router.use("/api/cart", cartRoutes);
router.use("/api/orders", orderRoutes);
router.use("/api", catalogRoutes);

export default router;
