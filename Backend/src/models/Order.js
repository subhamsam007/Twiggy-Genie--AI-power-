import mongoose from "mongoose";

export const ORDER_STATUS_VALUES = Object.freeze([
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);

const orderItemSchema = new mongoose.Schema(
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
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    restaurantId: { type: String, required: true },
    restaurantName: { type: String, required: true },
    cuisine: { type: String, default: "" },
    items: { type: [orderItemSchema], required: true },
    itemSummary: { type: String, required: true },
    subtotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    gst: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ORDER_STATUS_VALUES,
      default: "PLACED",
    },
    etaMins: { type: Number, required: true },
    prepMinutes: { type: Number, default: 15 },
    travelMins: { type: Number, default: 12 },
    statusMessage: { type: String, required: true },
    deliveryAddress: { type: String, default: "" },
  },
  { timestamps: true }
);

export const Order = mongoose.models.Order ?? mongoose.model("Order", orderSchema);
export default Order;
