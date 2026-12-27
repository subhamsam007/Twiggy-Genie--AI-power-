/**
 * ============================================================================
 * FILE: Backend/src/models/ChatMessage.js
 * ============================================================================
 * WHAT THIS FILE CONTAINS:
 *   Mongoose schema and model for persisting Genie Chat messages per user.
 *
 * WHAT THIS FILE IS USED FOR:
 *   Keeps each user's full Genie AI conversation (including tool-call traces,
 *   suggested dish cards, order previews, and placed order receipts) saved in
 *   MongoDB so reloading the browser never loses the chat history.
 *
 * WHAT THIS FILE DOES:
 *   Stores role ("user" | "assistant"), text content, structured toolCalls,
 *   suggestedDishes, orderPreview, and placedOrder scoped to `userId`.
 * ============================================================================
 */

import mongoose from "mongoose";

const chatMessageSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    clientId: { type: String, default: "" },
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, default: "" },
    toolCalls: { type: [mongoose.Schema.Types.Mixed], default: [] },
    suggestedDishes: { type: [mongoose.Schema.Types.Mixed], default: [] },
    orderPreview: { type: mongoose.Schema.Types.Mixed, default: null },
    placedOrder: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

export const ChatMessage =
  mongoose.models.ChatMessage ?? mongoose.model("ChatMessage", chatMessageSchema);

export default ChatMessage;
