const express = require("express");
const router = express.Router();
const { requireApiKey } = require("../middleware/apiKeyAuth");
const api = require("../controllers/apiController");

router.use(requireApiKey);

router.get("/account", api.account);
router.get("/products", api.products);
router.get("/product", api.product);
router.get("/price", api.price);
router.get("/orders", api.orders);
router.get("/order", api.order);

module.exports = router;
