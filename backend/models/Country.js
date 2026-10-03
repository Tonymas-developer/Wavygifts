const mongoose = require("mongoose");

const countrySchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    currency: { type: String, default: "NGN" },
    shippingFee: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

countrySchema.index({ sortOrder: 1, name: 1 });

module.exports = mongoose.model("Country", countrySchema);
