import { Router } from "express";
import authRouter from "./auth/auth.js";
import healthRoutes from "./health.routes.js";

const router = Router();

router.use("/health", healthRoutes);
router.use("/api/auth", authRouter);

export default router;
