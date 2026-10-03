const Settings = require("../../models/Settings");
const User = require("../../models/User");

exports.index = async (req, res, next) => {
  try {
    const [settings, admins] = await Promise.all([
      Settings.getSingleton(),
      User.find({ role: "admin" }).sort({ createdAt: 1 }),
    ]);
    res.render("admin/settings/index", { title: "Settings", settings, admins });
  } catch (err) {
    next(err);
  }
};

exports.updateGeneral = async (req, res, next) => {
  try {
    const settings = await Settings.getSingleton();
    settings.siteName = req.body.site_name || settings.siteName;
    settings.tagline = req.body.tagline || settings.tagline;
    settings.supportEmail = req.body.support_email || settings.supportEmail;
    settings.supportPhone1 = req.body.support_phone_1 || settings.supportPhone1;
    settings.supportPhone2 = req.body.support_phone_2 || settings.supportPhone2;
    settings.developedBy = req.body.developed_by ?? settings.developedBy;
    await settings.save();

    req.flash("success", "Settings updated.");
    res.redirect("/admin/settings");
  } catch (err) {
    next(err);
  }
};

exports.updateBranding = async (req, res, next) => {
  try {
    const settings = await Settings.getSingleton();
    if (req.body.brand_primary) settings.brandColorPrimary = req.body.brand_primary;
    if (req.body.brand_secondary) settings.brandColorSecondary = req.body.brand_secondary;
    // Logo/favicon are uploaded to Cloudinary at fixed public_ids (see
    // middleware/upload.js), so a new upload replaces the previous one in place.
    // Save the fresh versioned URLs so browsers/CDN fetch the new file.
    const files = req.files || {};
    if (files.logo && files.logo[0]) settings.logoPath = files.logo[0].url;
    if (files.favicon && files.favicon[0]) settings.faviconPath = files.favicon[0].url;
    await settings.save();

    req.flash("success", "Branding updated.");
    res.redirect("/admin/settings");
  } catch (err) {
    // No Cloudinary cleanup here: logo/favicon overwrite fixed public_ids, so
    // deleting would remove the *current* brand image rather than an orphan.
    next(err);
  }
};

exports.addAdmin = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    const existing = await User.findOne({ email: (email || "").toLowerCase() });
    if (existing) {
      req.flash("error", "That email is already registered.");
      return res.redirect("/admin/settings");
    }

    const admin = new User({ name, email: (email || "").toLowerCase(), role: "admin" });
    await admin.setPassword(password);
    await admin.save();

    req.flash("success", "Admin user added.");
    res.redirect("/admin/settings");
  } catch (err) {
    next(err);
  }
};

exports.removeAdmin = async (req, res, next) => {
  try {
    if (req.params.id === req.admin._id.toString()) {
      req.flash("error", "You can't remove your own account while logged in.");
      return res.redirect("/admin/settings");
    }
    await User.findOneAndDelete({ _id: req.params.id, role: "admin" });
    req.flash("success", "Admin user removed.");
    res.redirect("/admin/settings");
  } catch (err) {
    next(err);
  }
};
