// GET /store/addresses (JSON)
exports.list = async (req, res) => {
  res.json({ success: true, addresses: req.user.addresses });
};

// POST /addresses  (create or update — matches addresses.html's single form)
exports.save = async (req, res, next) => {
  try {
    const { address_id, label, recipient_name, phone, country_id, state, city, street, zip, is_default } = req.body;

    if (is_default === "1") {
      req.user.addresses.forEach((a) => (a.isDefault = false));
    }

    if (address_id) {
      const addr = req.user.addresses.id(address_id);
      if (addr) {
        Object.assign(addr, {
          label,
          recipientName: recipient_name,
          phone,
          country: country_id,
          state,
          city,
          street,
          zip,
          isDefault: is_default === "1",
        });
      }
    } else {
      req.user.addresses.push({
        label,
        recipientName: recipient_name,
        phone,
        country: country_id,
        state,
        city,
        street,
        zip,
        isDefault: is_default === "1" || req.user.addresses.length === 0,
      });
    }

    await req.user.save();
    res.redirect("/addresses.html");
  } catch (err) {
    next(err);
  }
};

// POST /addresses/:id/delete
exports.remove = async (req, res, next) => {
  try {
    const addr = req.user.addresses.id(req.params.id);
    if (addr) {
      addr.deleteOne();
      await req.user.save();
    }
    res.redirect("/addresses.html");
  } catch (err) {
    next(err);
  }
};
