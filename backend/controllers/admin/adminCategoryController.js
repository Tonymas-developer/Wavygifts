const Category = require("../../models/Category");
const { slugify } = require("../../utils/helpers");

exports.list = async (req, res, next) => {
  try {
    const categories = await Category.find().sort({ sortOrder: 1, name: 1 });
    res.render("admin/categories/list", { title: "Categories", categories });
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { name, icon, sort_order } = req.body;
    await Category.create({
      name,
      slug: slugify(name),
      icon: icon || "bi-gift",
      sortOrder: parseInt(sort_order, 10) || 0,
    });
    req.flash("success", "Category added.");
    res.redirect("/admin/categories");
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const { name, icon, sort_order } = req.body;
    await Category.findByIdAndUpdate(req.params.id, {
      name,
      slug: slugify(name),
      icon,
      sortOrder: parseInt(sort_order, 10) || 0,
    });
    req.flash("success", "Category updated.");
    res.redirect("/admin/categories");
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    await Category.findByIdAndDelete(req.params.id);
    req.flash("success", "Category removed.");
    res.redirect("/admin/categories");
  } catch (err) {
    next(err);
  }
};
