/**
 * Upload middleware — multer parses the multipart form into memory, then the
 * files are streamed straight to Cloudinary. Nothing is written to local disk,
 * so uploads work on Render/Vercel/Docker with no persistent storage.
 *
 * After these run, every file on req.file / req.files carries:
 *   file.url       -> Cloudinary secure URL (this is what gets saved in Mongo)
 *   file.publicId  -> Cloudinary public_id
 *   file.width / file.height / file.bytes
 *
 * The exports keep their original names, so routes needed no changes.
 */
const multer = require("multer");
const path = require("path");
const { uploadBuffer, deleteMany, UploadError } = require("../utils/images");

const ALLOWED_EXT = [".jpg", ".jpeg", ".png", ".webp", ".gif"];
const MB = 1024 * 1024;

const imageFileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const looksLikeImage = /^image\//.test(file.mimetype);
  if (!ALLOWED_EXT.includes(ext) || !looksLikeImage) {
    return cb(new UploadError("Only image files (JPG, PNG, WebP or GIF) are allowed.", 400));
  }
  cb(null, true);
};

function parser(maxMB) {
  return multer({
    storage: multer.memoryStorage(),
    fileFilter: imageFileFilter,
    limits: { fileSize: maxMB * MB },
  });
}

function collectFiles(req) {
  if (req.file) return [req.file];
  if (Array.isArray(req.files)) return req.files;
  return Object.values(req.files || {}).flat();
}

/**
 * Second stage: push every parsed file to Cloudinary in parallel.
 * `optionsFor(file)` lets a route choose a fixed public_id (branding).
 * If any file fails, the ones that already succeeded are removed again so a
 * half-finished request never leaves orphaned images behind.
 */
function sendToCloudinary(kind, optionsFor = () => ({})) {
  return async (req, res, next) => {
    const files = collectFiles(req);
    if (!files.length) return next();

    const results = await Promise.allSettled(files.map((f) => uploadBuffer(f.buffer, kind, optionsFor(f))));

    const failed = results.find((r) => r.status === "rejected");
    if (failed) {
      await deleteMany(results.filter((r) => r.status === "fulfilled").map((r) => r.value.secure_url));
      return next(failed.reason);
    }

    results.forEach((r, i) => {
      const f = files[i];
      f.url = r.value.secure_url;
      f.publicId = r.value.public_id;
      f.width = r.value.width;
      f.height = r.value.height;
      f.bytes = r.value.bytes;
      delete f.buffer; // free the memory as soon as the file is stored
    });
    next();
  };
}

// Admin: up to 8 product images per request, 8 MB each.
const productImagesUpload = [parser(8).array("images", 8), sendToCloudinary("products")];

// Customer review: one optional photo, 8 MB max.
const reviewPhotoUpload = [parser(8).single("photo"), sendToCloudinary("reviews")];

// Admin branding: logo + favicon live at fixed locations and are replaced in place.
const BRAND_PUBLIC_IDS = { logo: "logo", favicon: "favicon" };
const brandFieldsUpload = [
  parser(4).fields([
    { name: "logo", maxCount: 1 },
    { name: "favicon", maxCount: 1 },
  ]),
  sendToCloudinary("brand", (file) => ({ publicId: BRAND_PUBLIC_IDS[file.fieldname], overwrite: true })),
];

module.exports = { productImagesUpload, reviewPhotoUpload, brandFieldsUpload };
