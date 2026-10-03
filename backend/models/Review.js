const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },

    authorName: { type: String, required: true }, // display name at time of review
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: "" },
    photo: { type: String, default: null }, // Cloudinary URL (legacy rows may hold a local /assets/uploads/... path)

    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },

    cashbackAwarded: { type: Boolean, default: false },
    cashbackAmount: { type: Number, default: 0 },

    moderatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    moderatedAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model("Review", reviewSchema);
