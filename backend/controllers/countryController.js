const Country = require("../models/Country");
const Cart = require("../models/Cart");

// GET /store/countries (JSON — bridge script for select-country.html)
exports.list = async (req, res, next) => {
  try {
    const countries = await Country.find({ active: true }).sort({ sortOrder: 1, name: 1 });
    res.json({ success: true, countries });
  } catch (err) {
    next(err);
  }
};

// POST /set-country  (form post from select-country.html / navbar dropdown)
exports.setCountry = async (req, res, next) => {
  try {
    const { country_id, redirect_to } = req.body;
    const country = await Country.findById(country_id);
    if (!country) {
      req.flash("error", "Please choose a valid delivery country.");
      return res.redirect("/select-country.html");
    }

    res.cookie("country", country._id.toString(), { maxAge: 180 * 24 * 60 * 60 * 1000 });

    if (req.user) {
      req.user.selectedCountry = country._id;
      await req.user.save();
    } else if (req.cookies.guest_id) {
      await Cart.findOneAndUpdate({ guestId: req.cookies.guest_id }, { country: country._id }, { upsert: false });
    }

    res.redirect(redirect_to || "/index.html");
  } catch (err) {
    next(err);
  }
};
