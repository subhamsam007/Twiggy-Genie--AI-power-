/**
 * ============================================================================
 * FILE: Backend/src/models/GroupOrder.js
 * ============================================================================
 * WHAT THIS FILE CONTAINS:
 *   Mongoose schema and model for shareable Group Orders.
 *
 * WHAT THIS FILE IS USED FOR:
 *   Lets a host create a shared link (e.g. `/?group=TWG8K2` or `/group/TWG8K2`)
 *   so friends can add their own dishes to one shared order before the host
 *   syncs all items into their cart and checks out safely through guardrails.
 *
 * WHAT THIS FILE DOES:
 *   Stores the unique 6-character group code, host metadata, target restaurant,
 *   each friend's added dish item (`memberName`, `dishId`, `price`, `quantity`),
 *   status ("OPEN" | "LOCKED" | "SYNCED"), and a 24-hour TTL expiry.
 * ============================================================================
 */

import mongoose from "mongoose";

const groupItemSchema = new mongoose.Schema(
  {
    memberName: { type: String, required: true, trim: true },
    dishId: { type: String, required: true },
    restaurantId: { type: String, required: true },
    restaurantName: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    vegType: { type: String, default: "veg" },
    jainFriendly: { type: Boolean, default: false },
    allergens: { type: [String], default: [] },
  },
  { _id: true }
);

const groupOrderSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, index: true },
    title: { type: String, default: "Team Order", trim: true },
    hostUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    hostName: { type: String, required: true },
    city: { type: String, required: true },
    restaurantId: { type: String, required: true },
    restaurantName: { type: String, required: true },
    status: { type: String, enum: ["OPEN", "LOCKED", "SYNCED"], default: "OPEN" },
    items: { type: [groupItemSchema], default: [] },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  { timestamps: true }
);

export const GroupOrder =
  mongoose.models.GroupOrder ?? mongoose.model("GroupOrder", groupOrderSchema);

export default GroupOrder;
