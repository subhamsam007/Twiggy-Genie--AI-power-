import mongoose from "mongoose";

const tokenBlacklistSchema = new mongoose.Schema(
  {
    token: {
      type: String,
      required: true,
      unique: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  {
    timestamps: true,
  }
);

export const TokenBlacklist =
  mongoose.models.TokenBlacklist ?? mongoose.model("TokenBlacklist", tokenBlacklistSchema);

export default TokenBlacklist;
