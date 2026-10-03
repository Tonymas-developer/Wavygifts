const Country = require("../../models/Country");

exports.list = async (req, res, next) => {
  try {
    const countries = await Country.find().sort({ sortOrder: 1, name: 1 });
    res.render("admin/countries/list", { title: "Countries", countries });
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { code, name, currency, shipping_fee, sort_order } = req.body;
    await Country.create({
      code: (code || "").toUpperCase(),
      name,
      currency: currency || "NGN",
      shippingFee: parseFloat(shipping_fee) || 0,
      sortOrder: parseInt(sort_order, 10) || 0,
    });
    req.flash("success", "Country added.");
    res.redirect("/admin/countries");
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const { code, name, currency, shipping_fee, sort_order, active } = req.body;
    await Country.findByIdAndUpdate(req.params.id, {
      code: (code || "").toUpperCase(),
      name,
      currency,
      shippingFee: parseFloat(shipping_fee) || 0,
      sortOrder: parseInt(sort_order, 10) || 0,
      active: active === "on",
    });
    req.flash("success", "Country updated.");
    res.redirect("/admin/countries");
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    await Country.findByIdAndDelete(req.params.id);
    req.flash("success", "Country removed.");
    res.redirect("/admin/countries");
  } catch (err) {
    next(err);
  }
};
