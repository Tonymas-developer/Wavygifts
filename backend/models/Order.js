const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
    name: String,
    image: String,
    price: Number,
    quantity: Number,
    customization: String,
  },
  { _id: false }
);

const trackingUpdateSchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    note: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true, unique: true, index: true }, // e.g. WG-7F3K9Q

    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    guestEmail: String, // for guest checkouts

    items: [orderItemSchema],

    recipient: {
      name: String,
      phone: String,
      street: String,
      city: String,
      state: String,
      zip: String,
    },
    country: { type: mongoose.Schema.Types.ObjectId, ref: "Country" },

    subtotal: { type: Number, required: true },
    deliveryFee: { type: Number, default: 0 },
    cashbackApplied: { type: Number, default: 0 },
    total: { type: Number, required: true },
    currency: { type: String, default: "NGN" },

    paymentProvider: { type: String, default: "korapay" },
    paymentReference: String,
    paymentStatus: { type: String, enum: ["pending", "paid", "failed", "refunded"], default: "pending" },

    status: {
      type: String,
      enum: ["processing", "confirmed", "shipped", "out_for_delivery", "delivered", "cancelled"],
      default: "processing",
    },
    trackingUpdates: [trackingUpdateSchema],

    deliveredAt: Date,
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Order", orderSchema);
