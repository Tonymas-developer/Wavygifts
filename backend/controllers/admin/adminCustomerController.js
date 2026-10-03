const User = require("../../models/User");
const Order = require("../../models/Order");
const CashbackTransaction = require("../../models/CashbackTransaction");
const { paginate, buildPageMeta } = require("../../utils/helpers");

exports.list = async (req, res, next) => {
  try {
    const { page, limit, skip } = paginate(req.query);
    const { q } = req.query;

    const filter = { role: "customer" };
    if (q) {
      filter.$or = [{ name: { $regex: q, $options: "i" } }, { email: { $regex: q, $options: "i" } }];
    }

    const [customers, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);

    res.render("admin/customers/list", {
      title: "Customers",
      customers,
      meta: buildPageMeta(total, page, limit),
      filters: { q },
    });
  } catch (err) {
    next(err);
  }
};

exports.show = async (req, res, next) => {
  try {
    const [customer, orders, cashbackHistory] = await Promise.all([
      User.findById(req.params.id),
      Order.find({ user: req.params.id }).sort({ createdAt: -1 }),
      CashbackTransaction.find({ user: req.params.id }).sort({ createdAt: -1 }),
    ]);
    if (!customer) {
      req.flash("error", "Customer not found.");
      return res.redirect("/admin/customers");
    }
    res.render("admin/customers/show", { title: customer.name, customer, orders, cashbackHistory });
  } catch (err) {
    next(err);
  }
};

exports.toggleStatus = async (req, res, next) => {
  try {
    const customer = await User.findById(req.params.id);
    if (!customer) return res.redirect("/admin/customers");

    customer.status = customer.status === "active" ? "suspended" : "active";
    await customer.save();

    req.flash("success", `Customer ${customer.status === "active" ? "reactivated" : "suspended"}.`);
    res.redirect(`/admin/customers/${customer._id}`);
  } catch (err) {
    next(err);
  }
};
