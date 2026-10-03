const mongoose = require("mongoose");
const Product = require("../models/Product");
const Order = require("../models/Order");
const Country = require("../models/Country");
const { paginate, buildPageMeta } = require("../utils/helpers");

function isObjectId(v) {
  return mongoose.Types.ObjectId.isValid(v);
}

function formatMoney(amount, currency = "NGN") {
  const formatted = new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(amount);
  return formatted;
}

// GET /api/v1/account
exports.account = async (req, res) => {
  const u = req.apiUser;
  res.json({
    success: true,
    account: { id: u._id, name: u.name, email: u.email, created_at: u.createdAt },
  });
};

// GET /api/v1/products?page&limit&category&country&search
exports.products = async (req, res, next) => {
  try {
    const { category, country, search } = req.query;
    const { page, limit, skip } = paginate(req.query);

    const filter = { active: true };
    if (category) {
      const Category = require("../models/Category");
      const cat = await Category.findOne({ slug: category });
      filter.category = cat ? cat._id : null;
    }
    if (country) {
      const c = await Country.findOne({ code: country.toUpperCase() });
      if (c) {
        filter.$or = [{ availableEverywhere: true }, { countriesAvailable: c._id }];
      }
    }
    if (search) filter.$text = { $search: search };

    const [products, total] = await Promise.all([
      Product.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Product.countDocuments(filter),
    ]);

    res.json({
      success: true,
      products: products.map((p) => ({
        id: p._id,
        name: p.name,
        slug: p.slug,
        price: p.price,
        currency: "NGN",
        formatted_price: formatMoney(p.price),
        images: p.images,
        category: p.category,
        delivery_type: p.deliveryType,
        customizable: p.customizable,
        rating: p.ratingAvg,
        reviews_count: p.reviewsCount,
      })),
      pagination: buildPageMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/product?id=|slug=
exports.product = async (req, res, next) => {
  try {
    const { id, slug } = req.query;
    if (!id && !slug) {
      return res.status(400).json({ success: false, message: "Supply id or slug." });
    }
    const query = id && isObjectId(id) ? { _id: id } : { slug };
    const product = await Product.findOne({ ...query, active: true }).populate("category");
    if (!product) return res.status(404).json({ success: false, message: "Product not found." });

    res.json({
      success: true,
      product: {
        id: product._id,
        name: product.name,
        slug: product.slug,
        description: product.description,
        price: product.price,
        currency: "NGN",
        formatted_price: formatMoney(product.price),
        category: product.category,
        delivery_type: product.deliveryType,
        customizable: product.customizable,
        rating: product.ratingAvg,
        reviews_count: product.reviewsCount,
      },
      gallery: product.images,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/price?id=|slug=&country=&billing_country=
exports.price = async (req, res, next) => {
  try {
    const { id, slug, country } = req.query;
    if (!id && !slug) {
      return res.status(400).json({ success: false, message: "Supply id or slug." });
    }
    const query = id && isObjectId(id) ? { _id: id } : { slug };
    const product = await Product.findOne({ ...query, active: true });
    if (!product) return res.status(404).json({ success: false, message: "Product not found." });

    let available = product.availableEverywhere || product.stockStatus === "in_stock";
    if (country && !product.availableEverywhere) {
      const c = await Country.findOne({ code: country.toUpperCase() });
      available = !!c && product.countriesAvailable.some((id) => id.toString() === c._id.toString());
    }

    res.json({
      success: true,
      price: product.price,
      currency: "NGN",
      formatted: formatMoney(product.price),
      base_price: product.price,
      available: available && product.stockStatus === "in_stock",
      delivery_type: product.deliveryType,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/orders?page&limit  (only the API-key owner's orders)
exports.orders = async (req, res, next) => {
  try {
    const { page, limit, skip } = paginate(req.query);
    const filter = { user: req.apiUser._id };

    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      Order.countDocuments(filter),
    ]);

    res.json({
      success: true,
      orders: orders.map((o) => ({
        reference: o.reference,
        status: o.status,
        payment_status: o.paymentStatus,
        total: o.total,
        currency: o.currency,
        created_at: o.createdAt,
      })),
      pagination: buildPageMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/order?reference=  (only if it belongs to the API-key owner)
exports.order = async (req, res, next) => {
  try {
    const { reference } = req.query;
    if (!reference) {
      return res.status(400).json({ success: false, message: "reference is required." });
    }

    const order = await Order.findOne({ reference, user: req.apiUser._id });
    if (!order) return res.status(404).json({ success: false, message: "Order not found." });

    res.json({
      success: true,
      order: {
        reference: order.reference,
        status: order.status,
        payment_status: order.paymentStatus,
        subtotal: order.subtotal,
        delivery_fee: order.deliveryFee,
        cashback_applied: order.cashbackApplied,
        total: order.total,
        currency: order.currency,
        recipient: order.recipient,
        created_at: order.createdAt,
        items: order.items.map((i) => ({
          name: i.name,
          price: i.price,
          quantity: i.quantity,
          customization: i.customization,
        })),
        options: {
          tracking_updates: order.trackingUpdates,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};
