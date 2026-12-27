import { Router } from "express";
import authRouter from "./auth/auth.js";
import bonusRoutes from "./bonus.routes.js";
import cartRoutes from "./cart.routes.js";
import catalogRoutes from "./catalog.routes.js";
import healthRoutes from "./health.routes.js";
import orderRoutes from "./order.routes.js";
import userRoutes from "./user.routes.js";
import chatRoutes from "./chat.routes.js";
import evalRoutes from "./eval.routes.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/api/auth", authRouter);
router.use("/api/eval", evalRoutes);
router.use("/api/users", userRoutes);
router.use("/api/cart", cartRoutes);
router.use("/api/orders", orderRoutes);
router.use("/api", bonusRoutes);
router.use("/api", catalogRoutes);
router.use("/api/chat", chatRoutes);

export default router;
