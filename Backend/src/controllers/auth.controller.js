import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { TokenBlacklist } from "../models/TokenBlacklist.js";
import { User } from "../models/User.js";
import { extractToken } from "../middlewares/auth.middleware.js";

const SALT_ROUNDS = 10;
const TOKEN_TTL = "7d";
const TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const isProduction = process.env.NODE_ENV === "production";

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: isProduction ? "none" : "lax",
  secure: isProduction,
};

function signAuthToken(user) {
  return jwt.sign({ email: user.email }, env.jwtSecret, {
    subject: user._id.toString(),
    expiresIn: TOKEN_TTL,
  });
}

function setAuthCookie(res, token) {
  res.cookie("token", token, {
    ...BASE_COOKIE_OPTIONS,
    maxAge: TOKEN_MAX_AGE_MS,
  });
}

/**
 * POST /api/auth/register
 * Registers a new user matching the User model and sets an HTTP-only JWT cookie.
 */
export async function registerUserController(req, res, next) {
  try {
    const { email, password, name, address, city, diet, allergens, budget } = req.body ?? {};

    if (typeof password !== "string" || password.length < 6) {
      return res.status(400).json({
        error: "Password is required and must be at least 6 characters long",
      });
    }

    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!normalizedEmail) {
      return res.status(400).json({ error: "Email is required" });
    }

    const existingUser = await User.exists({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ error: "User with this email already exists" });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await User.create({
      email: normalizedEmail,
      passwordHash,
      name,
      address,
      city,
      diet,
      allergens: allergens ?? [],
      budget: typeof budget === "string" && budget.trim() !== "" ? Number(budget) : budget,
    });

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({
      message: "User registered successfully",
      user,
      token,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/login
 * Authenticates a user with email and password and sets an HTTP-only JWT cookie.
 */
export async function loginUserController(req, res, next) {
  try {
    const { email, password } = req.body ?? {};

    if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");

    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const token = signAuthToken(user);
    setAuthCookie(res, token);

    return res.status(200).json({
      message: "User logged in successfully",
      user,
      token,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/auth/logout
 * Clears the auth cookie and adds the current JWT token to the blacklist.
 */
export async function logoutUserController(req, res, next) {
  try {
    const token = extractToken(req);

    if (token) {
      const decoded = jwt.decode(token);
      const expiresAt =
        decoded && typeof decoded === "object" && typeof decoded.exp === "number"
          ? new Date(decoded.exp * 1000)
          : new Date(Date.now() + TOKEN_MAX_AGE_MS);

      if (expiresAt > new Date()) {
        await TokenBlacklist.updateOne(
          { token },
          { $setOnInsert: { token, expiresAt } },
          { upsert: true }
        );
      }
    }

    res.clearCookie("token", BASE_COOKIE_OPTIONS);

    return res.status(200).json({
      message: "User logged out successfully",
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/auth/get-me
 * Returns the currently authenticated user's profile.
 */
export async function getMeController(req, res, next) {
  try {
    const userId = req.user?.sub;

    if (!userId) {
      return res.status(401).json({ error: "Invalid token payload" });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    return res.status(200).json({ user });
  } catch (err) {
    return next(err);
  }
}
