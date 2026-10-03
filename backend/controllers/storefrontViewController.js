const Product = require("../models/Product");
const Review = require("../models/Review");
const Cart = require("../models/Cart");
const Settings = require("../models/Settings");
const Country = require("../models/Country");

async function currentCart(req) {
  const query = req.user ? { user: req.user._id } : { guestId: req.cookies.guest_id };
  let cart = await Cart.findOne(query);
  if (!cart) cart = await Cart.create(query);
  return cart;
}

// GET /product.html?slug=xyz
exports.productPage = async (req, res, next) => {
  try {
    const { slug } = req.query;
    const [product, settings] = await Promise.all([
      Product.findOne({ slug, active: true }).populate("category"),
      Settings.getSingleton(),
    ]);

    if (!product) {
      return res.status(404).send("Product not found.");
    }

    const reviews = await Review.find({ product: product._id, status: "approved" }).sort({ createdAt: -1 });

    res.render("store/product", { product, reviews, settings, user: req.user, reviewSubmitted: req.query.review === "submitted", layout: false });
  } catch (err) {
    next(err);
  }
};

// GET /cart.html
exports.cartPage = async (req, res, next) => {
  try {
    const cart = await currentCart(req);
    res.render("store/cart", { cart, subtotal: cart.subtotal(), layout: false });
  } catch (err) {
    next(err);
  }
};

// GET /select-country.html
exports.selectCountryPage = async (req, res, next) => {
  try {
    const countries = await Country.find({ active: true }).sort({ sortOrder: 1, name: 1 });
    const redirectTo = req.query.redirect_to || "/index.html";
    res.render("store/select-country", { countries, redirectTo, layout: false });
  } catch (err) {
    next(err);
  }
};
