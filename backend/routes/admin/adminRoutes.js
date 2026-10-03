const express = require("express");
const router = express.Router();

const { requireAdmin } = require("../../middleware/adminAuth");
const { productImagesUpload, brandFieldsUpload } = require("../../middleware/upload");

const adminAuth = require("../../controllers/admin/adminAuthController");
const dashboard = require("../../controllers/admin/adminDashboardController");
const products = require("../../controllers/admin/adminProductController");
const orders = require("../../controllers/admin/adminOrderController");
const customers = require("../../controllers/admin/adminCustomerController");
const reviews = require("../../controllers/admin/adminReviewController");
const cashback = require("../../controllers/admin/adminCashbackController");
const countries = require("../../controllers/admin/adminCountryController");
const categories = require("../../controllers/admin/adminCategoryController");
const settings = require("../../controllers/admin/adminSettingsController");

// ---- Auth (unprotected) ----
router.get("/login", adminAuth.loginPage);
router.post("/login", adminAuth.login);
router.get("/logout", adminAuth.logout);

// ---- Everything below requires an admin session ----
router.use(requireAdmin);

router.get("/", dashboard.dashboard);

router.get("/products", products.list);
router.get("/products/new", products.newForm);
router.post("/products", productImagesUpload, products.create);
router.get("/products/:id/edit", products.editForm);
router.post("/products/:id", productImagesUpload, products.update);
router.post("/products/:id/images/remove", products.removeImage);
router.post("/products/:id/images/:imagePath/delete", products.removeImage);
router.post("/products/:id/delete", products.remove);

router.get("/orders", orders.list);
router.get("/orders/:id", orders.show);
router.post("/orders/:id/status", orders.updateStatus);
router.post("/orders/:id/mark-paid", orders.markPaid);

router.get("/customers", customers.list);
router.get("/customers/:id", customers.show);
router.post("/customers/:id/toggle-status", customers.toggleStatus);

router.get("/reviews", reviews.list);
router.post("/reviews/:id/approve", reviews.approve);
router.post("/reviews/:id/reject", reviews.reject);

router.get("/cashback", cashback.index);
router.post("/cashback/settings", cashback.updateSettings);
router.post("/cashback/adjust", cashback.adjust);

router.get("/countries", countries.list);
router.post("/countries", countries.create);
router.post("/countries/:id", countries.update);
router.post("/countries/:id/delete", countries.remove);

router.get("/categories", categories.list);
router.post("/categories", categories.create);
router.post("/categories/:id", categories.update);
router.post("/categories/:id/delete", categories.remove);

router.get("/settings", settings.index);
router.post("/settings/general", settings.updateGeneral);
router.post("/settings/branding", brandFieldsUpload, settings.updateBranding);
router.post("/settings/admins", settings.addAdmin);
router.post("/settings/admins/:id/delete", settings.removeAdmin);

module.exports = router;
