import mongoose from "mongoose";

const cartItemSchema = new mongoose.Schema(
  {
    dishId: { type: String, required: true },
    restaurantId: { type: String, required: true },
    restaurantName: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    vegType: { type: String, enum: ["veg", "egg", "nonveg"], required: true },
    jainFriendly: { type: Boolean, default: false },
    spiceLevel: { type: Number, default: 1 },
    allergens: { type: [String], default: [] },
    prepMinutes: { type: Number, default: 15 },
    rating: { type: Number, default: 0 },
    cuisine: { type: String, default: "" },
  },
  { _id: false }
);

const cartSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    items: {
      type: [cartItemSchema],
      default: [],
    },
  },
  { timestamps: true }
);

export const Cart = mongoose.models.Cart ?? mongoose.model("Cart", cartSchema);
export default Cart;
