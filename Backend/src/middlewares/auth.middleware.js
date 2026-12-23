import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { TokenBlacklist } from "../models/TokenBlacklist.js";

export function extractToken(req) {
  const cookieToken = req.cookies?.token;
  if (cookieToken && typeof cookieToken === "string" && cookieToken.trim()) {
    return cookieToken.trim();
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) {
      return bearerToken;
    }
  }

  return null;
}

export async function authUser(req, res, next) {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({ error: "Authorization token is required" });
  }

  try {
    const isBlacklisted = await TokenBlacklist.exists({ token });
    if (isBlacklisted) {
      return res.status(401).json({ error: "Token has been revoked" });
    }

    const payload = jwt.verify(token, env.jwtSecret);
    req.user = payload;
    req.token = token;
    return next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Token has expired" });
    }
    if (err.name === "JsonWebTokenError" || err.name === "NotBeforeError") {
      return res.status(401).json({ error: "Invalid token" });
    }
    return next(err);
  }
}

export const requireAuth = authUser;
