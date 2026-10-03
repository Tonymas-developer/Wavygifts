const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const { nanoid } = require("nanoid");

const addressSchema = new mongoose.Schema(
  {
    label: { type: String, default: "Home" },
    recipientName: { type: String, required: true },
    phone: { type: String, required: true },
    country: { type: mongoose.Schema.Types.ObjectId, ref: "Country" },
    state: String,
    city: String,
    street: { type: String, required: true },
    zip: String,
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: { type: String, trim: true },
    passwordHash: { type: String, select: false },
    googleId: { type: String, index: true, sparse: true },
    role: { type: String, enum: ["customer", "admin"], default: "customer" },
    status: { type: String, enum: ["active", "suspended"], default: "active" },

    addresses: [addressSchema],

    selectedCountry: { type: mongoose.Schema.Types.ObjectId, ref: "Country" },

    // Personal API key shown on /api-access.html
    apiKey: { type: String, unique: true, sparse: true, index: true },
    apiKeyCreatedAt: Date,

    cashbackBalance: { type: Number, default: 0 },

    resetPasswordToken: String,
    resetPasswordExpires: Date,

    lastLoginAt: Date,
  },
  { timestamps: true }
);

userSchema.methods.setPassword = async function (plainPassword) {
  this.passwordHash = await bcrypt.hash(plainPassword, 12);
};

userSchema.methods.comparePassword = function (plainPassword) {
  if (!this.passwordHash) return Promise.resolve(false);
  return bcrypt.compare(plainPassword, this.passwordHash);
};

userSchema.methods.generateApiKey = function () {
  this.apiKey = `wavygifts_${nanoid(40)}`;
  this.apiKeyCreatedAt = new Date();
  return this.apiKey;
};

userSchema.methods.toPublicJSON = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    phone: this.phone,
    role: this.role,
    cashbackBalance: this.cashbackBalance,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model("User", userSchema);
