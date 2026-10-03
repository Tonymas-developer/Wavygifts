const { generateGuestId } = require("../utils/helpers");

/**
 * Anonymous shoppers get a long-lived "guest_id" cookie so their cart
 * survives across requests without needing an account. Once they log in,
 * cartController merges the guest cart into their user cart.
 */
function ensureGuestId(req, res, next) {
  if (!req.user && !req.cookies?.guest_id) {
    const guestId = generateGuestId();
    res.cookie("guest_id", guestId, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 90 * 24 * 60 * 60 * 1000, // 90 days
    });
    req.cookies.guest_id = guestId;
  }
  next();
}

module.exports = { ensureGuestId };
