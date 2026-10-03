const Product = require("../../models/Product");
const Category = require("../../models/Category");
const Country = require("../../models/Country");
const { slugify, paginate, buildPageMeta } = require("../../utils/helpers");
const { deleteMany, deleteIfUnused } = require("../../utils/images");

exports.list = async (req, res, next) => {
  try {
    const { page, limit, skip } = paginate(req.query);
    const { q, category, status } = req.query;

    const filter = {};
    if (q) filter.name = { $regex: q, $options: "i" };
    if (category) filter.category = category;
    if (status === "active") filter.active = true;
    if (status === "inactive") filter.active = false;

    const [products, total, categories] = await Promise.all([
      Product.find(filter).populate("category").sort({ createdAt: -1 }).skip(skip).limit(limit),
      Product.countDocuments(filter),
      Category.find().sort({ name: 1 }),
    ]);

    res.render("admin/products/list", {
      title: "Products",
      products,
      categories,
      meta: buildPageMeta(total, page, limit),
      filters: { q, category, status },
    });
  } catch (err) {
    next(err);
  }
};

exports.newForm = async (req, res, next) => {
  try {
    const [categories, countries] = await Promise.all([
      Category.find().sort({ name: 1 }),
      Country.find().sort({ name: 1 }),
    ]);
    res.render("admin/products/form", { title: "Add Product", product: null, categories, countries });
  } catch (err) {
    next(err);
  }
};

exports.editForm = async (req, res, next) => {
  try {
    const [product, categories, countries] = await Promise.all([
      Product.findById(req.params.id),
      Category.find().sort({ name: 1 }),
      Country.find().sort({ name: 1 }),
    ]);
    if (!product) {
      req.flash("error", "Product not found.");
      return res.redirect("/admin/products");
    }
    res.render("admin/products/form", { title: "Edit Product", product, categories, countries });
  } catch (err) {
    next(err);
  }
};

function buildPayload(body) {
  return {
    name: body.name,
    description: body.description || "",
    shortDescription: body.short_description || "",
    price: parseFloat(body.price) || 0,
    compareAtPrice: body.compare_at_price ? parseFloat(body.compare_at_price) : null,
    category: body.category || null,
    deliveryType: body.delivery_type || "Standard Delivery",
    customizable: body.customizable === "on",
    availableEverywhere: body.available_everywhere === "on",
    countriesAvailable: body.countries ? [].concat(body.countries) : [],
    stockStatus: body.stock_status || "in_stock",
    active: body.active === "on",
  };
}

// Cloudinary URLs of the files uploaded by the current request (see middleware/upload.js).
const uploadedUrls = (req) => (req.files || []).map((f) => f.url).filter(Boolean);

exports.create = async (req, res, next) => {
  try {
    const payload = buildPayload(req.body);
    payload.slug = slugify(req.body.slug || req.body.name);
    payload.images = uploadedUrls(req);
    payload.createdBy = req.admin._id;

    await Product.create(payload);
    req.flash("success", "Product created.");
    res.redirect("/admin/products");
  } catch (err) {
    await deleteMany(uploadedUrls(req)); // don't leave orphans in Cloudinary if the save failed
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      req.flash("error", "Product not found.");
      return res.redirect("/admin/products");
    }

    const payload = buildPayload(req.body);
    if (req.body.slug) payload.slug = slugify(req.body.slug);

    Object.assign(product, payload);

    const newImages = uploadedUrls(req);
    if (newImages.length) {
      product.images = [...product.images, ...newImages];
    }

    await product.save();
    req.flash("success", "Product updated.");
    res.redirect(`/admin/products/${product._id}/edit`);
  } catch (err) {
    await deleteMany(uploadedUrls(req));
    next(err);
  }
};

// Stored values may be Cloudinary URLs or legacy local paths ("/assets/..." or
// "assets/..."). Compare them in one normalised form.
const normaliseImagePath = (p) => String(p || "").trim().replace(/^\/+/, "");

exports.removeImage = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      req.flash("error", "Product not found.");
      return res.redirect("/admin/products");
    }

    // Image path comes from the form body (new) or the URL param (legacy route).
    let raw = req.body && req.body.image;
    if (!raw && req.params.imagePath) {
      try {
        raw = decodeURIComponent(req.params.imagePath);
      } catch (e) {
        raw = req.params.imagePath;
      }
    }
    const target = normaliseImagePath(raw);

    const before = product.images.length;
    product.images = product.images.filter((img) => normaliseImagePath(img) !== target);

    if (product.images.length === before) {
      req.flash("error", "Image not found on this product.");
      return res.redirect(`/admin/products/${product._id}/edit`);
    }
    await product.save();

    // Free the asset in Cloudinary too -- unless a past order still displays it.
    // (Only ever touches images inside this app's own Cloudinary folder.)
    await deleteIfUnused(raw);

    req.flash("success", "Image removed.");
    res.redirect(`/admin/products/${product._id}/edit`);
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (product && product.images && product.images.length) {
      await Promise.all(product.images.map(deleteIfUnused));
    }
    req.flash("success", "Product deleted.");
    res.redirect("/admin/products");
  } catch (err) {
    next(err);
  }
};
