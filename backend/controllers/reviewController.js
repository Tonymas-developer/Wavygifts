const Review = require("../models/Review");
const Product = require("../models/Product");
const { deleteMany } = require("../utils/images");

// GET /store/products/:productId/reviews  (JSON)
exports.listForProduct = async (req, res, next) => {
  try {
    const reviews = await Review.find({ product: req.params.productId, status: "approved" }).sort({
      createdAt: -1,
    });
    res.json({ success: true, reviews });
  } catch (err) {
    next(err);
  }
};

// POST /reviews  (customer submits a review, optionally with a photo)
exports.create = async (req, res, next) => {
  try {
    const { product_id, rating, comment } = req.body;
    const product = await Product.findById(product_id);
    if (!product) {
      if (req.file && req.file.url) await deleteMany([req.file.url]);
      req.flash("error", "Product not found.");
      return res.redirect("back");
    }

    await Review.create({
      product: product._id,
      user: req.user?._id,
      authorName: req.user?.name || req.body.author_name || "Anonymous",
      rating: Math.min(Math.max(parseInt(rating, 10) || 5, 1), 5),
      comment,
      photo: req.file ? req.file.url : null,
      status: "pending", // reviews are moderated in the admin panel before going live
    });

    res.redirect(`/product.html?slug=${product.slug}&review=submitted`);
  } catch (err) {
    if (req.file && req.file.url) await deleteMany([req.file.url]);
    next(err);
  }
};
