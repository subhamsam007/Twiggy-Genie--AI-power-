import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { Router } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";

const router = Router();

/**
 * POST /api/eval/token
 * Body: { diet, allergens, city, budget }
 * Creates a fresh test user and returns { token } usable as Bearer token for /mcp and API routes.
 */
router.post("/token", async (req, res, next) => {
  try {
    const {
      diet = "veg",
      allergens = [],
      city = "Bengaluru",
      budget = 500,
    } = req.body ?? {};

    const uniqueId = crypto.randomBytes(6).toString("hex");
    const email = `eval-${uniqueId}@twiggy-eval.local`;
    const passwordHash = await bcrypt.hash(crypto.randomBytes(16).toString("hex"), 10);

    const user = await User.create({
      email,
      passwordHash,
      name: `Eval User ${uniqueId}`,
      address: `Eval Test Address, ${city}`,
      city,
      diet,
      allergens: Array.isArray(allergens) ? allergens : [],
      budget: Number(budget) > 0 ? Number(budget) : 500,
    });

    const token = jwt.sign({ email: user.email }, env.jwtSecret, {
      subject: user._id.toString(),
      expiresIn: "2h",
    });

    return res.status(201).json({
      token,
      user: {
        id: user._id,
        email: user.email,
        city: user.city,
        diet: user.diet,
        allergens: user.allergens,
        budget: user.budget,
      },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
