const express = require("express");
const router = express.Router();

const { requireAuth } = require("../middleware/auth");
const { reviewPhotoUpload } = require("../middleware/upload");
const { optimize, isCloudinaryUrl } = require("../utils/images");

const cartController = require("../controllers/cartController");
const checkoutController = require("../controllers/checkoutController");
const addressController = require("../controllers/addressController");
const orderController = require("../controllers/orderController");
const reviewController = require("../controllers/reviewController");
const supportController = require("../controllers/supportController");
const countryController = require("../controllers/countryController");
const accountController = require("../controllers/accountController");
const productController = require("../controllers/productController");

// ---- Country selection (public) ----
router.post("/set-country", countryController.setCountry);
router.post("/set-billing-region", checkoutController.setBillingRegion);

// ---- Cart (guest or logged in) ----
router.post("/cart-add", cartController.addToCart);
router.post("/cart", cartController.updateCart);

// ---- Checkout & payments ----
router.post("/checkout", requireAuth, checkoutController.startCheckout);
router.post("/payments/korapay/webhook", express.json(), checkoutController.korapayWebhook);

// ---- Addresses (logged in) ----
router.post("/addresses", requireAuth, addressController.save);
router.post("/addresses/:id/delete", requireAuth, addressController.remove);

// ---- Profile / account (logged in) ----
router.post("/profile", requireAuth, accountController.updateProfile);
router.post("/profile/password", requireAuth, accountController.changePassword);
router.post("/ajax/regenerate-api-key.php", requireAuth, accountController.regenerateApiKey);

// ---- Reviews ----
router.post("/reviews", requireAuth, reviewPhotoUpload, reviewController.create);

// ---- Support / contact ----
router.post("/support", supportController.submit);

// ---------------------------------------------------------------------
// JSON "bridge" endpoints under /store/* — used by the lightweight
// store-app.js script included on the static HTML pages so pages like
// products.html, cart.html, dashboard.html, orders.html render real data.
// ---------------------------------------------------------------------
router.get("/store/products", productController.list);
router.get("/store/product", productController.getBySlug);
router.get("/store/categories", productController.listCategories);
router.get("/store/cart", cartController.getCart);
router.get("/store/orders", requireAuth, orderController.myOrders);
router.get("/store/order", orderController.trackOrder);
router.get("/store/countries", countryController.list);

// GET /store/settings — public, safe subset of the admin-editable Settings
// document (site name/tagline, support contact info, brand colors) so the
// static frontend can reflect changes made in the admin panel without a
// code deploy. store-app.js applies these on every page load.
router.get("/store/settings", async (req, res, next) => {
  try {
    const Settings = require("../models/Settings");
    const settings = await Settings.getSingleton();
    res.json({
      success: true,
      settings: {
        siteName: settings.siteName,
        tagline: settings.tagline,
        supportEmail: settings.supportEmail,
        supportPhone1: settings.supportPhone1,
        supportPhone2: settings.supportPhone2,
        brandColorPrimary: settings.brandColorPrimary,
        brandColorSecondary: settings.brandColorSecondary,
        logoUrl: isCloudinaryUrl(settings.logoPath) ? optimize(settings.logoPath, "logo") : null,
        faviconUrl: isCloudinaryUrl(settings.faviconPath) ? optimize(settings.faviconPath, "thumb") : null,
      },
    });
  } catch (err) {
    next(err);
  }
});
router.get("/store/me", requireAuth, accountController.me);
router.get("/store/cashback", requireAuth, accountController.cashbackHistory);

// GET /store/cashback-rules — public, used by cashback.html to explain how
// to earn cashback (numbers are admin-configurable via Settings).
router.get("/store/cashback-rules", async (req, res, next) => {
  try {
    const Settings = require("../models/Settings");
    const settings = await Settings.getSingleton();
    res.json({
      success: true,
      rules: {
        reviewPhotoAmount: settings.cashbackReviewPhotoAmount,
        orderThreshold: settings.cashbackOrderThreshold,
        orderAmount: settings.cashbackOrderAmount,
        validDays: settings.cashbackValidDays,
      },
    });
  } catch (err) {
    next(err);
  }
});
router.get("/store/addresses", requireAuth, addressController.list);
router.get("/store/products/:productId/reviews", reviewController.listForProduct);

// GET /store/flash — one-time read of any error/success message left by the
// previous request (set via req.flash() in a controller before a redirect).
// The static frontend has no server-side templating to render res.locals.flash
// directly, so store-app.js fetches this on every page load and shows it as
// a dismissible banner. The underlying flash middleware already clears the
// cookie as soon as it's read, so refreshing the page won't repeat it.
router.get("/store/flash", (req, res) => {
  res.json({ success: true, flash: res.locals.flash || {} });
});

module.exports = router;
