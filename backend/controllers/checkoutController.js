const crypto = require("crypto");
const Cart = require("../models/Cart");
const Order = require("../models/Order");
const Country = require("../models/Country");
const CashbackTransaction = require("../models/CashbackTransaction");
const { generateOrderReference } = require("../utils/helpers");
const env = require("../config/env");

async function currentCart(req) {
  const query = req.user ? { user: req.user._id } : { guestId: req.cookies.guest_id };
  return Cart.findOne(query);
}

// POST /checkout — builds the order and kicks off payment
exports.startCheckout = async (req, res, next) => {
  try {
    const cart = await currentCart(req);
    if (!cart || cart.items.length === 0) {
      req.flash("error", "Your cart is empty.");
      return res.redirect("/cart.html");
    }

    const { recipient_name, phone, street, city, state, zip, country_id, use_cashback } = req.body;

    const country = country_id ? await Country.findById(country_id) : null;
    const subtotal = cart.subtotal();
    const deliveryFee = country?.shippingFee || 0;

    let cashbackApplied = 0;
    if (use_cashback === "1" && req.user) {
      cashbackApplied = Math.min(req.user.cashbackBalance, subtotal + deliveryFee);
    }

    const total = Math.max(subtotal + deliveryFee - cashbackApplied, 0);

    const order = await Order.create({
      reference: generateOrderReference(),
      user: req.user?._id,
      guestEmail: req.user ? undefined : req.body.email,
      items: cart.items.map((i) => ({
        product: i.product,
        name: i.name,
        image: i.image,
        price: i.price,
        quantity: i.quantity,
        customization: i.customization,
      })),
      recipient: { name: recipient_name, phone, street, city, state, zip },
      country: country?._id,
      subtotal,
      deliveryFee,
      cashbackApplied,
      total,
      trackingUpdates: [{ status: "processing", note: "Order placed" }],
    });

    if (cashbackApplied > 0 && req.user) {
      req.user.cashbackBalance -= cashbackApplied;
      await req.user.save();
      await CashbackTransaction.create({
        user: req.user._id,
        type: "redeemed",
        amount: -cashbackApplied,
        order: order._id,
        note: `Applied to order ${order.reference}`,
      });
    }

    await cart.deleteOne();

    // Send them to pay via Korapay's Checkout Redirect flow. If no secret
    // key is configured yet (local dev/testing), skip straight to the order
    // confirmation page so the rest of the checkout flow stays testable
    // without needing real payment credentials.
    if (env.korapay.secretKey) {
      try {
        const korapayRes = await fetch("https://api.korapay.com/merchant/api/v1/charges/initialize", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${env.korapay.secretKey}`,
          },
          body: JSON.stringify({
            amount: total,
            currency: country?.currency || "NGN",
            reference: order.reference,
            redirect_url: `${env.appUrl}/order-track.html`,
            notification_url: `${env.appUrl}/payments/korapay/webhook`,
            narration: `Wavygifts order ${order.reference}`,
            customer: {
              email: req.user.email,
              name: req.user.name,
            },
          }),
        });

        const korapayData = await korapayRes.json();

        if (korapayRes.ok && korapayData.status && korapayData.data?.checkout_url) {
          return res.redirect(korapayData.data.checkout_url);
        }

        // Korapay reached but declined the request (bad keys, invalid
        // amount, account not activated, etc.) — the order already exists
        // as unpaid, so send them to track it rather than lose the order,
        // but flag that payment still needs to be completed.
        req.flash("error", korapayData.message || "We couldn't start payment. Please try again or contact support.");
        return res.redirect(`/order-track.html?reference=${order.reference}`);
      } catch (paymentErr) {
        req.flash("error", "We couldn't reach the payment provider. Please try again shortly.");
        return res.redirect(`/order-track.html?reference=${order.reference}`);
      }
    }

    res.redirect(`/order-track.html?reference=${order.reference}`);
  } catch (err) {
    next(err);
  }
};

// POST /set-billing-region — remembers which country's price/shipping to show
exports.setBillingRegion = async (req, res, next) => {
  try {
    const { country_id } = req.body;
    res.cookie("billing_country", country_id, { maxAge: 180 * 24 * 60 * 60 * 1000 });
    res.redirect("back");
  } catch (err) {
    next(err);
  }
};

// POST /payments/korapay/webhook
exports.korapayWebhook = async (req, res, next) => {
  try {
    const signature = req.header("x-korapay-signature");
    const expected = crypto
      .createHmac("sha256", env.korapay.webhookSecret || "")
      .update(JSON.stringify(req.body?.data || {}))
      .digest("hex");

    if (!env.korapay.webhookSecret || signature !== expected) {
      return res.status(401).json({ success: false, message: "Invalid signature." });
    }

    const { event, data } = req.body;
    if (event === "charge.success") {
      await Order.findOneAndUpdate(
        { reference: data.reference },
        {
          paymentStatus: "paid",
          paymentReference: data.reference,
          status: "confirmed",
          $push: { trackingUpdates: { status: "confirmed", note: "Payment received" } },
        }
      );
    }

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};
