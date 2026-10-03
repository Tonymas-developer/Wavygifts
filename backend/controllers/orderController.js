const Order = require("../models/Order");

// GET /store/orders  (JSON — bridge script for orders.html / dashboard.html)
exports.myOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ success: true, orders });
  } catch (err) {
    next(err);
  }
};

// GET /store/order?reference=WG-XXXX  (JSON — bridge script for order-track.html)
exports.trackOrder = async (req, res, next) => {
  try {
    const { reference } = req.query;
    const order = await Order.findOne({ reference });
    if (!order) return res.status(404).json({ success: false, message: "Order not found." });

    // Guests may only track by knowing the exact reference; logged-in users
    // can only see their own orders through this endpoint.
    if (order.user && req.user && order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Not your order." });
    }

    res.json({ success: true, order });
  } catch (err) {
    next(err);
  }
};
