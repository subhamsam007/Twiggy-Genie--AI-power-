/**
 * ============================================================================
 * FILE: Backend/src/models/OrderConfirmation.js
 * ============================================================================
 * WHAT THIS FILE CONTAINS:
 *   Mongoose schema and model for server-side order confirmation tokens
 *   (confirmationId, e.g. "CNF-48291").
 *
 * WHAT THIS FILE IS USED FOR:
 *   Powers the mandatory two-step safety flow:
 *     preview_order -> returns confirmationId
 *     place_order   -> requires that exact valid confirmationId
 *
 * WHAT THIS FILE DOES:
 *   Stores a snapshot of the previewed items, totals, user ownership,
 *   high-value flag (> ₹2,000), single-use status (used: false/true),
 *   and a 10-minute TTL expiry so MongoDB auto-cleans expired previews.
 * ============================================================================
 */

import mongoose from "mongoose";

const confirmationItemSchema = new mongoose.Schema(
  {
    dishId: { type: String, required: true },
    restaurantId: { type: String, required: true },
    restaurantName: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    cuisine: { type: String, default: "" },
    vegType: { type: String, default: "veg" },
    jainFriendly: { type: Boolean, default: false },
    allergens: { type: [String], default: [] },
    prepMinutes: { type: Number, default: 15 },
  },
  { _id: false }
);

const orderConfirmationSchema = new mongoose.Schema(
  {
    confirmationId: { type: String, required: true, unique: true, index: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    items: { type: [confirmationItemSchema], required: true },
    fromCart: { type: Boolean, default: false },
    subtotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    gst: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    requiresHighValueConfirm: { type: Boolean, default: false },
    used: { type: Boolean, default: false },
    usedAt: { type: Date, default: null },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  { timestamps: true }
);

export const OrderConfirmation =
  mongoose.models.OrderConfirmation ??
  mongoose.model("OrderConfirmation", orderConfirmationSchema);

export default OrderConfirmation;
