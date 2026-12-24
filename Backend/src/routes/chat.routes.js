import { Router } from "express";
import { authUser } from "../middlewares/auth.middleware.js";
import { User } from "../models/User.js";
import { chatWithGenie } from "../services/ai/genie.service.js";

const router = Router();

router.post("/", authUser, async (req, res, next) => {
    try {
        const { message, history = [] } = req.body ?? {};
        if (typeof message !== "string" || !message.trim()) {
            return res.status(400).json({ error: "message is required" });
        }

        const user = await User.findById(req.user.sub).lean();
        const result = await chatWithGenie(message.trim(), user ?? {}, history);
        return res.status(200).json(result);
    } catch (err) {
        return next(err);
    }
});

export default router;