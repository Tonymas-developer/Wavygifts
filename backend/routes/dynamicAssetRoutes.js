const express = require("express");
const router = express.Router();
const Settings = require("../models/Settings");

// GET /assets/css/brand-overrides.css
// Linked on every storefront page *after* the static style.css, so admin-
// configured brand colors from Settings actually take effect without
// needing to regenerate the whole stylesheet.
router.get("/brand-overrides.css", async (req, res, next) => {
  try {
    const settings = await Settings.getSingleton();
    res.set("Content-Type", "text/css");
    res.set("Cache-Control", "no-cache");
    res.send(`:root {
  --brand: ${settings.brandColorPrimary};
  --brand-2: ${settings.brandColorSecondary};
  --sidebar-active: ${settings.brandColorPrimary};
  --brand-rgb: ${hexToRgb(settings.brandColorPrimary)};
  --brand-gradient: linear-gradient(135deg, ${settings.brandColorPrimary} 0%, ${settings.brandColorSecondary} 100%);
}`);
  } catch (err) {
    next(err);
  }
});

function hexToRgb(hex) {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!m) return "236, 72, 153";
  return `${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}`;
}

module.exports = router;
