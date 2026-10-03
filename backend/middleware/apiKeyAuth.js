const User = require("../models/User");

/**
 * Matches the auth scheme already documented on the storefront's
 * /api-access.html page: send the personal key in an "X-API-KEY" header.
 */
async function requireApiKey(req, res, next) {
  const key = req.header("X-API-KEY");
  if (!key) {
    return res.status(401).json({ success: false, message: "Missing X-API-KEY header." });
  }

  const user = await User.findOne({ apiKey: key });
  if (!user || user.status !== "active") {
    return res.status(401).json({ success: false, message: "Invalid API key." });
  }

  req.apiUser = user;
  next();
}

module.exports = { requireApiKey };
