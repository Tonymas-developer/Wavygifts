const Cart = require("../models/Cart");
const Product = require("../models/Product");

async function findOrCreateCart(req) {
  const query = req.user ? { user: req.user._id } : { guestId: req.cookies.guest_id };
  let cart = await Cart.findOne(query);
  if (!cart) cart = await Cart.create(query);
  return cart;
}

// GET /store/cart  (JSON — used by the cart page bridge script)
exports.getCart = async (req, res, next) => {
  try {
    const cart = await findOrCreateCart(req);
    res.json({ success: true, cart, subtotal: cart.subtotal() });
  } catch (err) {
    next(err);
  }
};

// POST /cart-add  (form post from product.html "Add to cart" button)
exports.addToCart = async (req, res, next) => {
  try {
    const { product_id, quantity, customization } = req.body;
    const product = await Product.findById(product_id);
    if (!product || !product.active) {
      req.flash("error", "That product is no longer available.");
      return res.redirect("back");
    }

    const cart = await findOrCreateCart(req);
    const qty = Math.max(parseInt(quantity, 10) || 1, 1);

    const existing = cart.items.find(
      (i) => i.product.toString() === product._id.toString() && i.customization === (customization || "")
    );
    if (existing) {
      existing.quantity += qty;
    } else {
      cart.items.push({
        product: product._id,
        name: product.name,
        image: product.images?.[0] || "",
        price: product.price,
        quantity: qty,
        customization: customization || "",
      });
    }
    await cart.save();

    res.redirect("/cart.html");
  } catch (err) {
    next(err);
  }
};

// POST /cart  (form post from cart.html for quantity update / remove)
exports.updateCart = async (req, res, next) => {
  try {
    const { item_id, quantity, action } = req.body;
    const cart = await findOrCreateCart(req);
    const item = cart.items.id(item_id);

    if (item) {
      if (action === "remove") {
        item.deleteOne();
      } else {
        const qty = Math.max(parseInt(quantity, 10) || 1, 1);
        item.quantity = qty;
      }
      await cart.save();
    }

    res.redirect("/cart.html");
  } catch (err) {
    next(err);
  }
};
