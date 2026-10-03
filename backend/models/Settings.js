const mongoose = require("mongoose");

// Singleton document (there is always exactly one Settings row) so the
// admin panel can edit site-wide values without touching code or .env.
const settingsSchema = new mongoose.Schema(
  {
    singleton: { type: String, default: "main", unique: true },

    siteName: { type: String, default: "Wavygifts" },
    tagline: { type: String, default: "Send flowers, cakes, and gifts to your loved ones anywhere in the world." },

    supportEmail: { type: String, default: "wavygifts247@gmail.com" },
    supportPhone1: { type: String, default: "09014940714" },
    supportPhone2: { type: String, default: "07025152383" },

    brandColorPrimary: { type: String, default: "#ec4899" }, // pink
    brandColorSecondary: { type: String, default: "#3b82f6" }, // blue

    logoPath: { type: String, default: "/assets/brand/wavygifts-logo-horizontal-web.png" },
    faviconPath: { type: String, default: "/assets/brand/favicon-32.png" },

    cashbackReviewPhotoAmount: { type: Number, default: 1000 },
    cashbackOrderThreshold: { type: Number, default: 100000 },
    cashbackOrderAmount: { type: Number, default: 5000 },
    cashbackValidDays: { type: Number, default: 30 },

    developedBy: { type: String, default: "" },
  },
  { timestamps: true }
);

settingsSchema.statics.getSingleton = async function () {
  let doc = await this.findOne({ singleton: "main" });
  if (!doc) {
    doc = await this.create({ singleton: "main" });
  }
  return doc;
};

module.exports = mongoose.model("Settings", settingsSchema);
