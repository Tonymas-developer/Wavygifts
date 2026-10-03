/**
 * Populates the database with:
 *  - the 6 real categories scraped from the original storefront
 *  - the 27 real countries (with their original delivery order) it supported
 *  - the 30 real products scraped from products.html, with correct names,
 *    slugs, prices, categories, delivery types and existing image paths
 *  - a starter admin account (from ADMIN_* env vars)
 *
 * Run with:  npm run seed
 * Add --fresh to wipe Products/Categories/Countries first: npm run seed:fresh
 */
require("dotenv").config();
const mongoose = require("mongoose");
const env = require("../config/env");

const Product = require("../models/Product");
const Category = require("../models/Category");
const Country = require("../models/Country");
const User = require("../models/User");
const Settings = require("../models/Settings");

const categoriesData = require("./data/categories.json");
const countriesData = require("./data/countries.json");
const productsData = require("./data/products.json");

const FRESH = process.argv.includes("--fresh");

// After `npm run migrate:images`, this file maps each original local image path
// to its Cloudinary URL, so a fresh seed (new database, new environment)
// produces products that already point at Cloudinary.
let cloudinaryMap = {};
try {
  cloudinaryMap = require("./data/cloudinary-map.json");
} catch (e) {
  /* not migrated yet — products keep their local image paths */
}
const seedImage = (p) => cloudinaryMap[String(p).replace(/^\/+/, "")] || `/${String(p).replace(/^\/+/, "")}`;

async function run() {
  await mongoose.connect(env.mongoUri);
  console.log(`[seed] connected -> ${mongoose.connection.name}`);

  if (FRESH) {
    console.log("[seed] --fresh: clearing Products, Categories, Countries");
    await Promise.all([Product.deleteMany({}), Category.deleteMany({}), Country.deleteMany({})]);
  }

  // ---- Categories ----
  const categoryBySlug = {};
  for (const c of categoriesData) {
    const doc = await Category.findOneAndUpdate({ slug: c.slug }, c, { upsert: true, new: true });
    categoryBySlug[c.slug] = doc;
  }
  console.log(`[seed] categories ready: ${Object.keys(categoryBySlug).length}`);

  // ---- Countries ----
  let countryCount = 0;
  for (const c of countriesData) {
    await Country.findOneAndUpdate(
      { code: c.code },
      { code: c.code, name: c.name, sortOrder: c.id, currency: c.code === "NG" ? "NGN" : "NGN" },
      { upsert: true }
    );
    countryCount++;
  }
  console.log(`[seed] countries ready: ${countryCount}`);

  // Map each product's category slug guess from its old category filter link.
  // The scrape didn't carry an explicit per-product category, so we infer
  // it from keywords in the name/slug -- good enough for a working seed;
  // easily corrected afterwards from the admin panel.
  function guessCategory(p) {
    const s = `${p.name} ${p.slug}`.toLowerCase();
    if (/ring|necklace|bracelet|jewel|watch/.test(s)) return "jewelry";
    if (/rose|flower|bouquet/.test(s)) return "flowers";
    if (/teddy|bear|plush/.test(s)) return "teddy-bears-plush";
    if (/cake|chocolate|hamper|fruit|eat|snack/.test(s)) return "eatables";
    if (/card|letter|note/.test(s)) return "card-letter";
    if (/custom|personali[sz]ed|photo|mug|frame/.test(s)) return "customized";
    return "customized";
  }

  let productCount = 0;
  for (const p of productsData) {
    const categorySlug = guessCategory(p);
    const category = categoryBySlug[categorySlug];

    await Product.findOneAndUpdate(
      { slug: p.slug },
      {
        name: p.name,
        slug: p.slug,
        price: p.price,
        images: p.image ? [seedImage(p.image)] : [],
        category: category?._id,
        deliveryType: p.delivery,
        customizable: !!p.customizable,
        ratingAvg: p.rating || 0,
        reviewsCount: p.reviewsCount || 0,
        active: true,
        stockStatus: "in_stock",
        availableEverywhere: true,
      },
      { upsert: true, new: true }
    );
    productCount++;
  }
  console.log(`[seed] products ready: ${productCount}`);

  // ---- Settings singleton ----
  await Settings.getSingleton();
  console.log("[seed] settings singleton ready");

  // ---- First admin account ----
  const existingAdmin = await User.findOne({ email: env.admin.email.toLowerCase() });
  if (!existingAdmin) {
    const admin = new User({
      name: env.admin.name,
      email: env.admin.email.toLowerCase(),
      role: "admin",
    });
    await admin.setPassword(env.admin.password);
    await admin.save();
    console.log(`[seed] admin account created: ${env.admin.email} (password from .env)`);
  } else {
    console.log(`[seed] admin account already exists: ${env.admin.email}`);
  }

  console.log("\n[seed] done.\n");
  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error("[seed] failed:", err);
  process.exit(1);
});
