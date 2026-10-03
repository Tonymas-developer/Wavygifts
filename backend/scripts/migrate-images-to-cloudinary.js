#!/usr/bin/env node
/**
 * One-time migration: local images  ->  Cloudinary.
 *
 *   npm run migrate:images -- --dry-run     # show what would happen, change nothing
 *   npm run migrate:images                  # upload + rewrite database + rewrite static pages
 *
 * What it does
 *   1. Uploads every file in frontend/assets/uploads/{products,reviews} to
 *      Cloudinary, using the file name as the public_id. Re-running is safe:
 *      the same file always maps to the same Cloudinary asset (overwrite).
 *   2. Writes backend/seed/data/cloudinary-map.json (local path -> Cloudinary URL).
 *   3. Rewrites image references in MongoDB: Product.images, Review.photo,
 *      Order items and Cart items.
 *   4. Rewrites hard-coded image paths inside frontend/*.html and backend/views/**.ejs
 *      (e.g. the homepage's featured products and customer-photo section).
 *
 * Options
 *   --dry-run     report only, no uploads / writes
 *   --skip-db     skip step 3
 *   --skip-html   skip step 4
 *
 * Brand files in frontend/assets/brand/ are part of the app itself and are left alone.
 */
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

const env = require("../config/env");
const { isConfigured, cloudName } = require("../config/cloudinary");
const { uploadBuffer, optimize } = require("../utils/images");

const args = new Set(process.argv.slice(2));
const DRY = args.has("--dry-run");
const SKIP_DB = args.has("--skip-db");
const SKIP_HTML = args.has("--skip-html");

const ROOT = path.join(__dirname, "..", "..");
const UPLOADS = path.join(ROOT, "frontend", "assets", "uploads");
const MAP_FILE = path.join(ROOT, "backend", "seed", "data", "cloudinary-map.json");
const IMAGE_EXT = /\.(jpe?g|png|webp|gif)$/i;

const norm = (p) => String(p || "").trim().replace(/^\/+/, "");

async function uploadAll() {
  const map = fs.existsSync(MAP_FILE) ? JSON.parse(fs.readFileSync(MAP_FILE, "utf8")) : {};
  const stats = { uploaded: 0, skipped: 0 };

  for (const kind of ["products", "reviews"]) {
    const dir = path.join(UPLOADS, kind);
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir).filter((f) => IMAGE_EXT.test(f));
    console.log(`\n[${kind}] ${files.length} file(s)`);

    for (const file of files) {
      const key = `assets/uploads/${kind}/${file}`;
      if (map[key]) {
        console.log(`  = ${file} (already migrated)`);
        stats.skipped++;
        continue;
      }
      if (DRY) {
        console.log(`  ~ ${file} (would upload)`);
        continue;
      }
      const publicId = path.basename(file, path.extname(file));
      const res = await uploadBuffer(fs.readFileSync(path.join(dir, file)), kind, { publicId, overwrite: true });
      map[key] = res.secure_url;
      stats.uploaded++;
      console.log(`  + ${file}  ->  ${res.secure_url}`);
      fs.mkdirSync(path.dirname(MAP_FILE), { recursive: true });
      fs.writeFileSync(MAP_FILE, JSON.stringify(map, null, 2) + "\n"); // save progress as we go
    }
  }
  console.log(`\nUploads: ${stats.uploaded} new, ${stats.skipped} already done.`);
  return map;
}

async function rewriteDatabase(map) {
  const Product = require("../models/Product");
  const Review = require("../models/Review");
  const Order = require("../models/Order");
  const Cart = require("../models/Cart");

  const swap = (v) => map[norm(v)] || v;
  const stats = { Product: 0, Review: 0, Order: 0, Cart: 0 };

  await mongoose.connect(env.mongoUri);
  console.log(`\n[db] connected -> ${mongoose.connection.name}`);

  for (const p of await Product.find({ images: /assets\/uploads\// })) {
    p.images = p.images.map(swap);
    await p.save();
    stats.Product++;
  }
  for (const r of await Review.find({ photo: /assets\/uploads\// })) {
    r.photo = swap(r.photo);
    await r.save();
    stats.Review++;
  }
  for (const [Model, name] of [[Order, "Order"], [Cart, "Cart"]]) {
    for (const doc of await Model.find({ "items.image": /assets\/uploads\// })) {
      doc.items.forEach((i) => {
        i.image = swap(i.image);
      });
      await doc.save();
      stats[name]++;
    }
  }
  await mongoose.disconnect();
  console.log(`[db] updated: ${JSON.stringify(stats)}`);
}

function listFiles(dir, ext, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name !== "node_modules" && e.name !== "assets") listFiles(full, ext, out);
    } else if (full.endsWith(ext)) out.push(full);
  }
  return out;
}

function rewriteStaticPages(map) {
  const files = [...listFiles(path.join(ROOT, "frontend"), ".html"), ...listFiles(path.join(ROOT, "backend", "views"), ".ejs")];
  const pattern = /(["'(])\/?assets\/uploads\/(products|reviews)\/([^"')\s?#]+)/g;
  let changedFiles = 0;
  let replaced = 0;
  const missing = new Set();

  for (const file of files) {
    const before = fs.readFileSync(file, "utf8");
    const after = before.replace(pattern, (full, quote, kind, name) => {
      const key = `assets/uploads/${kind}/${name}`;
      const url = map[key];
      if (!url) {
        // In a dry run nothing has been uploaded yet, so a local file counts as "will be rewritten".
        if (DRY && fs.existsSync(path.join(ROOT, "frontend", key))) {
          replaced++;
        } else {
          missing.add(key);
        }
        return full;
      }
      replaced++;
      return quote + optimize(url, kind === "reviews" ? "review" : "card");
    });
    if (after !== before) {
      changedFiles++;
      if (!DRY) fs.writeFileSync(file, after);
    }
  }
  console.log(`\n[pages] ${replaced} reference(s) rewritten in ${changedFiles} file(s)${DRY ? " (dry run)" : ""}.`);
  if (missing.size) {
    console.log(`[pages] ${missing.size} reference(s) have no local file to migrate and were left as-is:`);
    missing.forEach((m) => console.log(`   - ${m}`));
    console.log("        (re-upload these through the admin panel / add the files, then run this script again)");
  }
}

(async () => {
  if (!DRY && !isConfigured) {
    console.error("Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in .env first.");
    process.exit(1);
  }
  console.log(`Migrating local images to Cloudinary${cloudName ? ` (cloud: ${cloudName})` : ""}${DRY ? " — DRY RUN" : ""}`);

  const map = await uploadAll();
  if (!DRY && !SKIP_DB) await rewriteDatabase(map);
  if (!SKIP_HTML) rewriteStaticPages(map);

  console.log("\nDone.");
  process.exit(0);
})().catch((err) => {
  console.error("\nMigration failed:", err.publicMessage || err.message);
  process.exit(1);
});
