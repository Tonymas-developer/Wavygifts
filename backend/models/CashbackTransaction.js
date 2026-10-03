const mongoose = require("mongoose");

const cashbackTransactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: ["review_photo", "order_threshold", "admin_adjustment", "redeemed"],
      required: true,
    },
    amount: { type: Number, required: true }, // positive = credit, negative = debit (redeemed)
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
    review: { type: mongoose.Schema.Types.ObjectId, ref: "Review" },
    note: String,
    expiresAt: Date,
    status: { type: String, enum: ["pending", "approved", "expired", "used"], default: "approved" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("CashbackTransaction", cashbackTransactionSchema);
