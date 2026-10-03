const Product = require("../models/Product");
const Category = require("../models/Category");
const Review = require("../models/Review");
const { paginate, buildPageMeta } = require("../utils/helpers");

// GET /store/products  (JSON, consumed by products.html via fetch — see frontend note in README)
exports.list = async (req, res, next) => {
  try {
    const { category, q } = req.query;
    const { page, limit, skip } = paginate(req.query);

    const filter = { active: true };
    if (category) {
      const cat = await Category.findOne({ slug: category });
      if (cat) filter.category = cat._id;
      else filter.category = null; // unknown category -> no results
    }
    if (q) filter.$text = { $search: q };

    const [products, total] = await Promise.all([
      Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate("category"),
      Product.countDocuments(filter),
    ]);

    res.json({ success: true, products, meta: buildPageMeta(total, page, limit) });
  } catch (err) {
    next(err);
  }
};

// GET /store/product?slug=xyz
exports.getBySlug = async (req, res, next) => {
  try {
    const { slug } = req.query;
    const product = await Product.findOne({ slug, active: true }).populate("category");
    if (!product) return res.status(404).json({ success: false, message: "Product not found." });

    const reviews = await Review.find({ product: product._id, status: "approved" })
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({ success: true, product, reviews });
  } catch (err) {
    next(err);
  }
};

// GET /store/categories
exports.listCategories = async (req, res, next) => {
  try {
    const categories = await Category.find().sort({ sortOrder: 1, name: 1 });
    res.json({ success: true, categories });
  } catch (err) {
    next(err);
  }
};
