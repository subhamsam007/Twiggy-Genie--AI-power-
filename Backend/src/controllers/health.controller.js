import { getDatabaseStatus } from "../config/db.js";

export function getHealth(_req, res) {
  res.status(200).json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    database: getDatabaseStatus(),
  });
}
