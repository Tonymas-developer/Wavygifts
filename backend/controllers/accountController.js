const CashbackTransaction = require("../models/CashbackTransaction");

// GET /store/me (JSON — bridge script for dashboard.html / profile.html)
exports.me = async (req, res) => {
  res.json({ success: true, user: req.user.toPublicJSON(), apiKey: req.user.apiKey });
};

// GET /store/cashback (JSON — bridge script for cashback.html)
exports.cashbackHistory = async (req, res, next) => {
  try {
    const transactions = await CashbackTransaction.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, balance: req.user.cashbackBalance, transactions });
  } catch (err) {
    next(err);
  }
};

// POST /profile  (update name/phone; email changes are intentionally not allowed here)
exports.updateProfile = async (req, res, next) => {
  try {
    const { name, phone } = req.body;
    req.user.name = name || req.user.name;
    req.user.phone = phone || req.user.phone;
    await req.user.save();
    res.redirect("/profile.html?saved=1");
  } catch (err) {
    next(err);
  }
};

// POST /profile/password
exports.changePassword = async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body;
    const user = await req.user.constructor.findById(req.user._id).select("+passwordHash");

    if (!(await user.comparePassword(current_password))) {
      req.flash("error", "Current password is incorrect.");
      return res.redirect("/profile.html");
    }

    await user.setPassword(new_password);
    await user.save();
    res.redirect("/profile.html?password_changed=1");
  } catch (err) {
    next(err);
  }
};

// POST /ajax/regenerate-api-key.php  (path kept identical to the existing frontend JS call)
exports.regenerateApiKey = async (req, res, next) => {
  try {
    const key = req.user.generateApiKey();
    await req.user.save();
    res.json({ success: true, api_key: key });
  } catch (err) {
    next(err);
  }
};
