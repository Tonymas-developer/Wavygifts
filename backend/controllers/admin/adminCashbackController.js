const Settings = require("../../models/Settings");
const CashbackTransaction = require("../../models/CashbackTransaction");
const User = require("../../models/User");
const { paginate, buildPageMeta } = require("../../utils/helpers");

exports.index = async (req, res, next) => {
  try {
    const { page, limit, skip } = paginate(req.query);

    const [settings, transactions, total] = await Promise.all([
      Settings.getSingleton(),
      CashbackTransaction.find().populate("user", "name email").sort({ createdAt: -1 }).skip(skip).limit(limit),
      CashbackTransaction.countDocuments(),
    ]);

    res.render("admin/cashback/index", {
      title: "Cashback",
      settings,
      transactions,
      meta: buildPageMeta(total, page, limit),
    });
  } catch (err) {
    next(err);
  }
};

exports.updateSettings = async (req, res, next) => {
  try {
    const settings = await Settings.getSingleton();
    settings.cashbackReviewPhotoAmount = parseFloat(req.body.review_photo_amount) || 0;
    settings.cashbackOrderThreshold = parseFloat(req.body.order_threshold) || 0;
    settings.cashbackOrderAmount = parseFloat(req.body.order_amount) || 0;
    settings.cashbackValidDays = parseInt(req.body.valid_days, 10) || 30;
    await settings.save();

    req.flash("success", "Cashback settings updated.");
    res.redirect("/admin/cashback");
  } catch (err) {
    next(err);
  }
};

// Manual credit/debit adjustment for support cases
exports.adjust = async (req, res, next) => {
  try {
    const { user_id, amount, note, redirect_to } = req.body;
    const user = await User.findById(user_id);
    if (!user) {
      req.flash("error", "Customer not found.");
      return res.redirect(redirect_to || "/admin/cashback");
    }

    const value = parseFloat(amount);
    user.cashbackBalance = Math.max(user.cashbackBalance + value, 0);
    await user.save();

    await CashbackTransaction.create({
      user: user._id,
      type: "admin_adjustment",
      amount: value,
      note: note || "Manual adjustment by admin",
    });

    req.flash("success", "Cashback balance adjusted.");
    res.redirect(redirect_to || "/admin/cashback");
  } catch (err) {
    next(err);
  }
};
