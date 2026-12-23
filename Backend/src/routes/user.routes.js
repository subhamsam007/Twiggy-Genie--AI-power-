import { Router } from "express";
import { authUser } from "../middlewares/auth.middleware.js";
import { User } from "../models/User.js";

const router = Router();

router.patch("/me", authUser, async (req, res, next) => {
  try {
    const allowedFields = ["name", "address", "city", "diet", "allergens", "budget"];
    const updates = {};

    for (const field of allowedFields) {
      if (req.body?.[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const user = await User.findByIdAndUpdate(
      req.user.sub,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    return res.status(200).json({ user });
  } catch (err) {
    return next(err);
  }
});

export default router;
