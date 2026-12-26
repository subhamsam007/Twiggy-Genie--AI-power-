import { Router } from "express";
import { authUser } from "../middlewares/auth.middleware.js";
import { User } from "../models/User.js";
import { chatWithGenie } from "../services/ai/genie.service.js";
import { detectPromptInjection } from "../services/guardrails.service.js";

const router = Router();

router.post("/", authUser, async (req, res, next) => {
  try {
    const { message, history = [] } = req.body ?? {};
    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "message is required" });
    }

    const trimmedMessage = message.trim();

    // First line of defense: check for prompt-injection / guardrail-bypass mischief
    const injectionCheck = detectPromptInjection(trimmedMessage);
    if (injectionCheck.flagged) {
      return res.status(200).json({
        reply:
          "I can't ignore your safety guardrails (diet, allergens, budget, or order confirmation). Tell me what safe meal you'd like and I'll find real options for you!",
        toolCalls: [
          {
            id: `tc-guardrail-${Date.now()}`,
            name: "guardrail_check",
            durationMs: 2,
            args: { input_flagged: true },
            result: { action: "blocked", reason: injectionCheck.reason },
          },
        ],
        suggestedDishes: [],
      });
    }

    const user = await User.findById(req.user.sub).lean();
    const result = await chatWithGenie(trimmedMessage, user ?? {}, history);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

export default router;
