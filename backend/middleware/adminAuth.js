const { verifyAdminToken } = require("../utils/jwt");
const User = require("../models/User");

/**
 * Requires a valid admin session (separate cookie from the storefront login,
 * so a staff member can be logged into the admin panel and a customer
 * account in the same browser at the same time without conflicts).
 */
async function requireAdmin(req, res, next) {
  try {
    const token = req.cookies?.admin_token;
    if (!token) return res.redirect("/admin/login");

    const payload = verifyAdminToken(token);
    const admin = await User.findById(payload.sub);
    if (!admin || admin.role !== "admin" || admin.status !== "active") {
      res.clearCookie("admin_token");
      return res.redirect("/admin/login");
    }
    req.admin = admin;
    res.locals.admin = admin;
    res.locals.currentPath = req.path;
    next();
  } catch (err) {
    res.clearCookie("admin_token");
    return res.redirect("/admin/login");
  }
}

module.exports = { requireAdmin };
