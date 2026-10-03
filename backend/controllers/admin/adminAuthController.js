const User = require("../../models/User");
const { signAdminToken } = require("../../utils/jwt");

const COOKIE_OPTS = { httpOnly: true, sameSite: "lax", maxAge: 12 * 60 * 60 * 1000 };

exports.loginPage = (req, res) => {
  res.render("admin/login", { title: "Admin Login", error: req.query.error, layout: false });
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || "").toLowerCase(), role: "admin" }).select(
      "+passwordHash"
    );

    if (!user || !(await user.comparePassword(password))) {
      return res.redirect("/admin/login?error=1");
    }
    if (user.status !== "active") {
      return res.redirect("/admin/login?error=suspended");
    }

    user.lastLoginAt = new Date();
    await user.save();

    res.cookie("admin_token", signAdminToken(user), COOKIE_OPTS);
    res.redirect("/admin");
  } catch (err) {
    next(err);
  }
};

exports.logout = (req, res) => {
  res.clearCookie("admin_token");
  res.redirect("/admin/login");
};
