const Order = require("../../models/Order");
const { paginate, buildPageMeta } = require("../../utils/helpers");

exports.list = async (req, res, next) => {
  try {
    const { page, limit, skip } = paginate(req.query);
    const { status, q } = req.query;

    const filter = {};
    if (status) filter.status = status;
    if (q) filter.reference = { $regex: q, $options: "i" };

    const [orders, total] = await Promise.all([
      Order.find(filter).populate("user", "name email").sort({ createdAt: -1 }).skip(skip).limit(limit),
      Order.countDocuments(filter),
    ]);

    res.render("admin/orders/list", {
      title: "Orders",
      orders,
      meta: buildPageMeta(total, page, limit),
      filters: { status, q },
    });
  } catch (err) {
    next(err);
  }
};

exports.show = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id).populate("user", "name email phone").populate("country");
    if (!order) {
      req.flash("error", "Order not found.");
      return res.redirect("/admin/orders");
    }
    res.render("admin/orders/show", { title: `Order ${order.reference}`, order });
  } catch (err) {
    next(err);
  }
};

const STATUS_FLOW = ["processing", "confirmed", "shipped", "out_for_delivery", "delivered", "cancelled"];

exports.updateStatus = async (req, res, next) => {
  try {
    const { status, note } = req.body;
    if (!STATUS_FLOW.includes(status)) {
      req.flash("error", "Invalid status.");
      return res.redirect("back");
    }

    const order = await Order.findById(req.params.id);
    if (!order) return res.redirect("/admin/orders");

    order.status = status;
    order.trackingUpdates.push({ status, note });
    if (status === "delivered") order.deliveredAt = new Date();

    await order.save();
    req.flash("success", "Order status updated.");
    res.redirect(`/admin/orders/${order._id}`);
  } catch (err) {
    next(err);
  }
};

exports.markPaid = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.redirect("/admin/orders");

    order.paymentStatus = "paid";
    if (order.status === "processing") {
      order.status = "confirmed";
      order.trackingUpdates.push({ status: "confirmed", note: "Payment confirmed manually by admin" });
    }
    await order.save();

    req.flash("success", "Order marked as paid.");
    res.redirect(`/admin/orders/${order._id}`);
  } catch (err) {
    next(err);
  }
};
