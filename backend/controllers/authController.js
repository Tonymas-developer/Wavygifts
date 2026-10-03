// const crypto = require("crypto");
// const User = require("../models/User");
// const Cart = require("../models/Cart");
// const { signCustomerToken } = require("../utils/jwt");
// const sendEmail = require("../utils/sendEmail");
// const env = require("../config/env");

// const COOKIE_OPTS = {
//   httpOnly: true,
//   sameSite: "lax",
//   maxAge: 7 * 24 * 60 * 60 * 1000,
// };

// function setAuthCookie(res, user) {
//   res.cookie("token", signCustomerToken(user), COOKIE_OPTS);
// }

// /** Merges an anonymous guest cart (if any) into the now-identified user's cart. */
// async function mergeGuestCart(req, user) {
//   const guestId = req.cookies?.guest_id;
//   if (!guestId) return;

//   const guestCart = await Cart.findOne({ guestId });
//   if (!guestCart || guestCart.items.length === 0) return;

//   let userCart = await Cart.findOne({ user: user._id });
//   if (!userCart) {
//     guestCart.user = user._id;
//     guestCart.guestId = undefined;
//     await guestCart.save();
//     return;
//   }

//   for (const item of guestCart.items) {
//     const existing = userCart.items.find((i) => i.product.toString() === item.product.toString());
//     if (existing) existing.quantity += item.quantity;
//     else userCart.items.push(item);
//   }
//   await userCart.save();
//   await guestCart.deleteOne();
// }

// // GET /auth/google/callback — Google redirects here after the user
// // approves (or denies) access on the consent screen shown by
// // /auth/google/start.php.
// exports.googleCallback = async (req, res, next) => {
//   try {
//     const { code, error: googleError } = req.query;
//     if (googleError || !code) {
//       return res.redirect("/login.html?error=1");
//     }

//     // Exchange the one-time authorization code for tokens.
//     const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
//       method: "POST",
//       headers: { "Content-Type": "application/x-www-form-urlencoded" },
//       body: new URLSearchParams({
//         code,
//         client_id: env.google.clientId,
//         client_secret: env.google.clientSecret,
//         redirect_uri: env.google.callbackUrl,
//         grant_type: "authorization_code",
//       }),
//     });
//     const tokenData = await tokenRes.json();
//     if (!tokenRes.ok || !tokenData.access_token) {
//       return res.redirect("/login.html?error=1");
//     }

//     // Fetch the authenticated person's profile.
//     const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
//       headers: { Authorization: `Bearer ${tokenData.access_token}` },
//     });
//     const profile = await profileRes.json();
//     if (!profileRes.ok || !profile.email) {
//       return res.redirect("/login.html?error=1");
//     }

//     // Match an existing account by Google ID first, then by email (so
//     // someone who originally registered with a password can also sign in
//     // with Google afterwards, on the same account).
//     let user = await User.findOne({ googleId: profile.sub });
//     if (!user) {
//       user = await User.findOne({ email: profile.email.toLowerCase() });
//     }

//     if (user) {
//       if (!user.googleId) user.googleId = profile.sub;
//       user.lastLoginAt = new Date();
//       await user.save();
//     } else {
//       user = new User({
//         name: profile.name || profile.email.split("@")[0],
//         email: profile.email.toLowerCase(),
//         googleId: profile.sub,
//         lastLoginAt: new Date(),
//       });
//       await user.save();
//     }

//     if (user.status !== "active") {
//       return res.redirect("/login.html?error=suspended");
//     }

//     setAuthCookie(res, user);
//     await mergeGuestCart(req, user);

//     res.redirect("/dashboard.html");
//   } catch (err) {
//     next(err);
//   }
// };

// // POST /register
// exports.register = async (req, res, next) => {
//   try {
//     const { name, email, password, phone } = req.body;

//     if (!name || !email || !password) {
//       req.flash("error", "Name, email and password are required.");
//       return res.redirect("/register.html");
//     }

//     const existing = await User.findOne({ email: email.toLowerCase() });
//     if (existing) {
//       req.flash("error", "An account with that email already exists.");
//       return res.redirect("/register.html");
//     }

//     const user = new User({ name, email: email.toLowerCase(), phone });
//     await user.setPassword(password);
//     await user.save();

//     setAuthCookie(res, user);
//     await mergeGuestCart(req, user);

//     res.redirect("/dashboard.html");
//   } catch (err) {
//     next(err);
//   }
// };

// // POST /login
// exports.login = async (req, res, next) => {
//   try {
//     const { email, password } = req.body;
//     const user = await User.findOne({ email: (email || "").toLowerCase() }).select("+passwordHash");

//     if (!user || !(await user.comparePassword(password))) {
//       return res.redirect("/login.html?error=1");
//     }
//     if (user.status !== "active") {
//       return res.redirect("/login.html?error=suspended");
//     }

//     user.lastLoginAt = new Date();
//     await user.save();

//     setAuthCookie(res, user);
//     await mergeGuestCart(req, user);

//     const redirectTo = req.body.redirect_to || "/dashboard.html";
//     res.redirect(redirectTo);
//   } catch (err) {
//     next(err);
//   }
// };

// // GET/POST /logout
// exports.logout = (req, res) => {
//   res.clearCookie("token");
//   res.redirect("/index.html");
// };

// // POST /forgot-password
// exports.forgotPassword = async (req, res, next) => {
//   try {
//     const { email } = req.body;
//     const user = await User.findOne({ email: (email || "").toLowerCase() });

//     // Always respond the same way whether or not the account exists,
//     // so the form can't be used to enumerate registered emails.
//     if (user) {
//       const token = crypto.randomBytes(32).toString("hex");
//       user.resetPasswordToken = crypto.createHash("sha256").update(token).digest("hex");
//       user.resetPasswordExpires = Date.now() + 60 * 60 * 1000; // 1 hour
//       await user.save();

//       const resetUrl = `${env.appUrl}/reset-password.html?token=${token}`;
//       await sendEmail({
//         to: user.email,
//         subject: "Reset your Wavygifts password",
//         text: `Reset your password here: ${resetUrl}\nThis link expires in 1 hour.`,
//       });
//     }

//     res.redirect("/forgot-password.html?sent=1");
//   } catch (err) {
//     next(err);
//   }
// };

// // POST /reset-password
// exports.resetPassword = async (req, res, next) => {
//   try {
//     const { token, password } = req.body;
//     const hashed = crypto.createHash("sha256").update(token || "").digest("hex");

//     const user = await User.findOne({
//       resetPasswordToken: hashed,
//       resetPasswordExpires: { $gt: Date.now() },
//     });

//     if (!user) {
//       return res.redirect("/forgot-password.html?error=expired");
//     }

//     await user.setPassword(password);
//     user.resetPasswordToken = undefined;
//     user.resetPasswordExpires = undefined;
//     await user.save();

//     res.redirect("/login.html?reset=1");
//   } catch (err) {
//     next(err);
//   }
// };


const crypto = require("crypto");
const User = require("../models/User");
const Cart = require("../models/Cart");
const { signCustomerToken } = require("../utils/jwt");
const sendEmail = require("../utils/sendEmail");
const env = require("../config/env");

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function setAuthCookie(res, user) {
  res.cookie("token", signCustomerToken(user), COOKIE_OPTS);
}

/** Merges an anonymous guest cart (if any) into the now-identified user's cart. */
async function mergeGuestCart(req, user) {
  const guestId = req.cookies?.guest_id;
  if (!guestId) return;

  const guestCart = await Cart.findOne({ guestId });
  if (!guestCart || guestCart.items.length === 0) return;

  let userCart = await Cart.findOne({ user: user._id });
  if (!userCart) {
    guestCart.user = user._id;
    guestCart.guestId = undefined;
    await guestCart.save();
    return;
  }

  for (const item of guestCart.items) {
    const existing = userCart.items.find((i) => i.product.toString() === item.product.toString());
    if (existing) existing.quantity += item.quantity;
    else userCart.items.push(item);
  }
  await userCart.save();
  await guestCart.deleteOne();
}

// GET /auth/google/callback — Google redirects here after the user
// approves (or denies) access on the consent screen shown by
// /auth/google/start.php.
exports.googleCallback = async (req, res, next) => {
  try {
    const { code, error: googleError } = req.query;
    if (googleError || !code) {
      // e.g. the person clicked "Cancel" on Google's consent screen
      console.warn(`[google] sign-in not completed: ${googleError || "no code returned"}`);
      return res.redirect("/login.html?error=google_cancelled");
    }

    // Exchange the one-time authorization code for tokens.
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.google.clientId,
        client_secret: env.google.clientSecret,
        redirect_uri: env.google.callbackUrl,
        grant_type: "authorization_code",
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      // Google explains exactly what is wrong here (invalid_client = wrong client id/secret,
      // redirect_uri_mismatch = callback URL differs from the one registered, invalid_grant = code reused/expired).
      console.error("[google] token exchange failed:", tokenData.error, "-", tokenData.error_description);
      return res.redirect("/login.html?error=google_failed");
    }

    // Fetch the authenticated person's profile.
    const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await profileRes.json();
    if (!profileRes.ok || !profile.email) {
      console.error("[google] could not read the Google profile:", profile.error || profileRes.status);
      return res.redirect("/login.html?error=google_failed");
    }

    // Match an existing account by Google ID first, then by email (so
    // someone who originally registered with a password can also sign in
    // with Google afterwards, on the same account).
    let user = await User.findOne({ googleId: profile.sub });
    if (!user) {
      user = await User.findOne({ email: profile.email.toLowerCase() });
    }

    if (user) {
      if (!user.googleId) user.googleId = profile.sub;
      user.lastLoginAt = new Date();
      await user.save();
    } else {
      user = new User({
        name: profile.name || profile.email.split("@")[0],
        email: profile.email.toLowerCase(),
        googleId: profile.sub,
        lastLoginAt: new Date(),
      });
      await user.save();
    }

    if (user.status !== "active") {
      return res.redirect("/login.html?error=suspended");
    }

    setAuthCookie(res, user);
    await mergeGuestCart(req, user);

    res.redirect("/dashboard.html");
  } catch (err) {
    next(err);
  }
};

// POST /register
exports.register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      req.flash("error", "Name, email and password are required.");
      return res.redirect("/register.html");
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      req.flash("error", "An account with that email already exists.");
      return res.redirect("/register.html");
    }

    const user = new User({ name, email: email.toLowerCase(), phone });
    await user.setPassword(password);
    await user.save();

    setAuthCookie(res, user);
    await mergeGuestCart(req, user);

    res.redirect("/dashboard.html");
  } catch (err) {
    next(err);
  }
};

// POST /login
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || "").toLowerCase() }).select("+passwordHash");

    if (!user || !(await user.comparePassword(password))) {
      return res.redirect("/login.html?error=1");
    }
    if (user.status !== "active") {
      return res.redirect("/login.html?error=suspended");
    }

    user.lastLoginAt = new Date();
    await user.save();

    setAuthCookie(res, user);
    await mergeGuestCart(req, user);

    const redirectTo = req.body.redirect_to || "/dashboard.html";
    res.redirect(redirectTo);
  } catch (err) {
    next(err);
  }
};

// GET/POST /logout
exports.logout = (req, res) => {
  res.clearCookie("token");
  res.redirect("/index.html");
};

// POST /forgot-password
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: (email || "").toLowerCase() });

    // Always respond the same way whether or not the account exists,
    // so the form can't be used to enumerate registered emails.
    if (user) {
      const token = crypto.randomBytes(32).toString("hex");
      user.resetPasswordToken = crypto.createHash("sha256").update(token).digest("hex");
      user.resetPasswordExpires = Date.now() + 60 * 60 * 1000; // 1 hour
      await user.save();

      const resetUrl = `${env.appUrl}/reset-password.html?token=${token}`;
      await sendEmail({
        to: user.email,
        subject: "Reset your Wavygifts password",
        text: `Reset your password here: ${resetUrl}\nThis link expires in 1 hour.`,
      });
    }

    res.redirect("/forgot-password.html?sent=1");
  } catch (err) {
    next(err);
  }
};

// POST /reset-password
exports.resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    const hashed = crypto.createHash("sha256").update(token || "").digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashed,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.redirect("/forgot-password.html?error=expired");
    }

    await user.setPassword(password);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.redirect("/login.html?reset=1");
  } catch (err) {
    next(err);
  }
};