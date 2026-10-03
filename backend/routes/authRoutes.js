const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");

router.post("/register", authController.register);
router.post("/login", authController.login);
router.get("/logout", authController.logout);
router.post("/logout", authController.logout);
router.post("/forgot-password", authController.forgotPassword);
router.post("/reset-password", authController.resetPassword);

// Google OAuth is referenced by the frontend as a link to
// /auth/google/start.php. We keep the same path (Express doesn't care
// about the .php extension) so no frontend change is needed once real
// Google credentials are added to .env.
router.get("/auth/google/start.php", (req, res) => {
  const env = require("../config/env");
  if (!env.google.clientId) {
    return res.redirect("/login.html?error=google_not_configured");
  }
  const params = new URLSearchParams({
    client_id: env.google.clientId,
    redirect_uri: env.google.callbackUrl,
    response_type: "code",
    scope: "openid email profile",
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

router.get("/auth/google/callback", authController.googleCallback);

module.exports = router;
