const Order = require("../../models/Order");
const Product = require("../../models/Product");
const User = require("../../models/User");
const Review = require("../../models/Review");

exports.dashboard = async (req, res, next) => {
  try {
    const [
      totalRevenueAgg,
      ordersToday,
      totalOrders,
      pendingOrders,
      totalCustomers,
      totalProducts,
      outOfStock,
      pendingReviews,
      recentOrders,
      topProducts,
    ] = await Promise.all([
      Order.aggregate([
        { $match: { paymentStatus: "paid" } },
        { $group: { _id: null, sum: { $sum: "$total" } } },
      ]),
      Order.countDocuments({ createdAt: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) } }),
      Order.countDocuments(),
      Order.countDocuments({ status: { $in: ["processing", "confirmed"] } }),
      User.countDocuments({ role: "customer" }),
      Product.countDocuments(),
      Product.countDocuments({ stockStatus: "out_of_stock" }),
      Review.countDocuments({ status: "pending" }),
      Order.find().sort({ createdAt: -1 }).limit(8),
      Product.find().sort({ reviewsCount: -1 }).limit(5),
    ]);

    res.render("admin/dashboard", {
      title: "Dashboard",
      stats: {
        totalRevenue: totalRevenueAgg[0]?.sum || 0,
        ordersToday,
        totalOrders,
        pendingOrders,
        totalCustomers,
        totalProducts,
        outOfStock,
        pendingReviews,
      },
      recentOrders,
      topProducts,
    });
  } catch (err) {
    next(err);
  }
};
