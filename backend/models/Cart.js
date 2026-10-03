const mongoose = require("mongoose");

const cartItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    name: String, // snapshot at time of add, in case product changes later
    image: String,
    price: Number,
    quantity: { type: Number, default: 1, min: 1 },
    customization: { type: String, default: "" }, // free-text personalization note
  },
  { _id: true }
);

const cartSchema = new mongoose.Schema(
  {
    // A cart belongs to either a logged-in user or an anonymous guest identified
    // by a long-lived cookie (guestId). Exactly one of the two should be set.
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true, sparse: true },
    guestId: { type: String, index: true, sparse: true },

    items: [cartItemSchema],
    country: { type: mongoose.Schema.Types.ObjectId, ref: "Country" },
  },
  { timestamps: true }
);

cartSchema.methods.subtotal = function () {
  return this.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
};

module.exports = mongoose.model("Cart", cartSchema);
