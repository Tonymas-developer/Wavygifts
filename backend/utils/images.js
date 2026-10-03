/**
 * Image service — the single place that talks to Cloudinary.
 *
 * Storage model
 * -------------
 * Mongo keeps the plain Cloudinary delivery URL (https://res.cloudinary.com/
 * <cloud>/image/upload/v123/wavygifts/products/abc.jpg) in the same string
 * fields the app always used (Product.images[], Review.photo, Settings.*Path,
 * cart/order item snapshots). No schema change, no extra bookkeeping.
 *
 * Delivery optimisation (format, quality, size) is applied at *render* time
 * with optimize(), so one stored original can serve every layout and you can
 * tune the presets here without touching the database.
 *
 * Deletion only ever targets assets inside this app's own Cloudinary folder
 * (see extractPublicId), so legacy local paths and foreign URLs are ignored.
 */
const { nanoid } = require("nanoid");
const { cloudinary, isConfigured, cloudName, folder, FOLDERS } = require("../config/cloudinary");

const ALLOWED_FORMATS = ["jpg", "jpeg", "png", "webp", "gif"];

class UploadError extends Error {
  constructor(publicMessage, status = 400, cause) {
    super(publicMessage);
    this.name = "UploadError";
    this.status = status;
    this.publicMessage = publicMessage;
    if (cause) this.cause = cause;
  }
}

// ---------------------------------------------------------------------
// URL helpers
// ---------------------------------------------------------------------
const DELIVERY_PREFIX = cloudName ? `https://res.cloudinary.com/${cloudName}/image/upload/` : null;

function isCloudinaryUrl(url) {
  return Boolean(DELIVERY_PREFIX) && typeof url === "string" && url.startsWith(DELIVERY_PREFIX);
}

/**
 * Named delivery presets. f_auto picks WebP/AVIF per browser, q_auto picks
 * the lowest quality that still looks identical, c_limit never upscales.
 */
const PRESETS = {
  original: "f_auto,q_auto",
  thumb: "c_fill,g_auto,w_160,h_160,f_auto,q_auto",
  card: "c_limit,w_700,f_auto,q_auto",
  gallery: "c_limit,w_1200,f_auto,q_auto",
  review: "c_limit,w_800,f_auto,q_auto",
  logo: "c_limit,w_600,f_auto,q_auto",
};

/**
 * optimize(url, "card") -> same image, delivered resized + auto format/quality.
 * Non-Cloudinary values (legacy local paths, empty strings, other hosts) are
 * returned untouched, so it is always safe to call on any stored value.
 */
function optimize(url, preset = "original") {
  if (!isCloudinaryUrl(url)) return url;
  const transformation = PRESETS[preset] || PRESETS.original;
  const rest = url.slice(DELIVERY_PREFIX.length);
  // Only inject into canonical stored URLs ("v123/...") — never double-transform.
  if (!/^v\d+\//.test(rest)) return url;
  return `${DELIVERY_PREFIX}${transformation}/${rest}`;
}

/** Cloudinary public_id for one of *our* assets, or null for anything else. */
function extractPublicId(url) {
  if (!isCloudinaryUrl(url)) return null;
  const path = decodeURIComponent(url.slice(DELIVERY_PREFIX.length).split(/[?#]/)[0]);
  const start = path.indexOf(`${folder}/`);
  if (start === -1) return null;
  return path.slice(start).replace(/\.[a-z0-9]+$/i, "");
}

// ---------------------------------------------------------------------
// Upload / delete
// ---------------------------------------------------------------------
function assertConfigured() {
  if (!isConfigured) {
    throw new UploadError(
      "Image uploads are not configured yet. Add the CLOUDINARY_* values to the server environment.",
      503
    );
  }
}

/**
 * Upload an in-memory buffer. `kind` is one of "products" | "reviews" | "brand".
 * Pass { publicId, overwrite } to write to a fixed, stable location (used for
 * logo/favicon so replacing one never leaves an orphan behind).
 */
function uploadBuffer(buffer, kind, { publicId, overwrite = false } = {}) {
  assertConfigured();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        resource_type: "image",
        folder: FOLDERS[kind],
        public_id: publicId || nanoid(14),
        overwrite,
        invalidate: overwrite, // purge CDN cache when replacing in place
        allowed_formats: ALLOWED_FORMATS,
        // Cap huge phone photos once, on the way in. Delivery sizing happens in optimize().
        transformation: [{ width: 2000, height: 2000, crop: "limit" }],
        timeout: 60000,
      },
      (err, result) => {
        if (err) {
          const bad = err.http_code && err.http_code < 500;
          return reject(
            new UploadError(
              bad ? `Image rejected: ${err.message}` : "Image storage is temporarily unavailable. Please try again.",
              bad ? 400 : 502,
              err
            )
          );
        }
        resolve(result);
      }
    );
    stream.end(buffer);
  });
}

/** Delete one stored image by its URL. Never throws; returns true if removed. */
async function deleteByUrl(url) {
  const publicId = extractPublicId(url);
  if (!publicId || !isConfigured) return false;
  try {
    const res = await cloudinary.uploader.destroy(publicId, { resource_type: "image", invalidate: true });
    return res.result === "ok";
  } catch (err) {
    console.warn(`[images] could not delete ${publicId}: ${err.message}`);
    return false;
  }
}

/**
 * Delete an image unless a past order still shows it. Order lines keep a copy
 * of the product image URL (so receipts/tracking stay intact after a product
 * is edited or removed) — destroying that asset would leave broken images in
 * customers' order history.
 */
async function deleteIfUnused(url) {
  if (!extractPublicId(url)) return false;
  const Order = require("../models/Order");
  if (await Order.exists({ "items.image": url })) return false;
  return deleteByUrl(url);
}

/** Best-effort cleanup of many URLs (e.g. after a failed save). */
async function deleteMany(urls = []) {
  await Promise.all(urls.filter(Boolean).map(deleteByUrl));
}

module.exports = {
  UploadError,
  PRESETS,
  isConfigured,
  isCloudinaryUrl,
  optimize,
  extractPublicId,
  uploadBuffer,
  deleteByUrl,
  deleteIfUnused,
  deleteMany,
};
