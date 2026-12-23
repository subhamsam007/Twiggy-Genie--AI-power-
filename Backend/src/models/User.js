import mongoose from "mongoose";

export const DIET_OPTIONS = Object.freeze(["veg", "jain", "eggetarian", "nonveg"]);

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please provide a valid email address"],
    },
    passwordHash: {
      type: String,
      required: [true, "Password hash is required"],
      select: false,
    },
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    address: {
      type: String,
      required: [true, "Address is required"],
      trim: true,
    },
    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
    },
    diet: {
      type: String,
      required: [true, "Diet is required"],
      enum: {
        values: DIET_OPTIONS,
        message: "{VALUE} is not a valid diet option",
      },
      lowercase: true,
      trim: true,
    },
    allergens: {
      type: [String],
      default: [],
      set: (items) =>
        Array.isArray(items)
          ? [
              ...new Set(
                items
                  .map((item) => (typeof item === "string" ? item.trim().toLowerCase() : item))
                  .filter((item) => item !== "")
              ),
            ]
          : items,
      validate: {
        validator: (items) =>
          Array.isArray(items) && items.every((item) => typeof item === "string"),
        message: "Allergens must be an array of strings",
      },
    },
    budget: {
      type: Number,
      required: [true, "Budget is required"],
      validate: {
        validator: (value) => typeof value === "number" && Number.isFinite(value) && value > 0,
        message: "Budget must be greater than 0",
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const User = mongoose.models.User ?? mongoose.model("User", userSchema);
export default User;
