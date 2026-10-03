const { verifyCustomerToken } = require("../utils/jwt");
const User = require("../models/User");

/**
 * Reads the "token" cookie if present and, if valid, attaches req.user.
 * Never blocks the request -- pages/routes decide what to do when there's
 * no logged-in user (e.g. redirect to /login.html).
 */
async function loadUser(req, res, next) {
  try {
    const token = req.cookies?.token;
    if (!token) return next();

    const payload = verifyCustomerToken(token);
    const user = await User.findById(payload.sub);
    if (user && user.status === "active") {
      req.user = user;
    }
  } catch (err) {
    // invalid/expired token -> treat as logged out
  }
  next();
}

/** Blocks the request unless a valid customer is logged in. */
function requireAuth(req, res, next) {
  if (!req.user) {
    if (req.accepts("html")) {
      const redirectTo = encodeURIComponent(req.originalUrl || "/dashboard.html");
      return res.redirect(`/login.html?redirect_to=${redirectTo}`);
    }
    return res.status(401).json({ error: "Authentication required." });
  }
  next();
}

module.exports = { loadUser, requireAuth };
