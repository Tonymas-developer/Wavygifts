const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    description: { type: String, default: "" },
    shortDescription: { type: String, default: "" },

    images: [{ type: String }], // Cloudinary URLs (legacy rows may hold local /assets/uploads/... paths)

    price: { type: Number, required: true, min: 0 }, // base price in NGN
    compareAtPrice: { type: Number, default: null }, // for showing a strikethrough price

    category: { type: mongoose.Schema.Types.ObjectId, ref: "Category" },

    deliveryType: {
      type: String,
      enum: ["Standard Delivery", "Same Day Delivery", "Express Delivery"],
      default: "Standard Delivery",
    },
    customizable: { type: Boolean, default: false },

    countriesAvailable: [{ type: mongoose.Schema.Types.ObjectId, ref: "Country" }],
    availableEverywhere: { type: Boolean, default: true },

    stockStatus: { type: String, enum: ["in_stock", "out_of_stock"], default: "in_stock" },
    active: { type: Boolean, default: true },

    ratingAvg: { type: Number, default: 0 },
    reviewsCount: { type: Number, default: 0 },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

productSchema.index({ name: "text", description: "text" });

productSchema.methods.recalculateRating = async function () {
  const Review = mongoose.model("Review");
  const stats = await Review.aggregate([
    { $match: { product: this._id, status: "approved" } },
    { $group: { _id: "$product", avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  if (stats.length) {
    this.ratingAvg = Math.round(stats[0].avg * 10) / 10;
    this.reviewsCount = stats[0].count;
  } else {
    this.ratingAvg = 0;
    this.reviewsCount = 0;
  }
  await this.save();
};

module.exports = mongoose.model("Product", productSchema);
