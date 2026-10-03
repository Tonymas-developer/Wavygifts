/**
 * A minimal flash-message implementation that doesn't require a session
 * store: the message is stashed in a short-lived cookie and read exactly
 * once, then cleared. Good enough for admin-panel "Saved successfully" /
 * "Something went wrong" banners.
 *
 * `res.locals.flash` is a lazy getter rather than an eagerly-read value.
 * That matters because this middleware runs on *every* request, including
 * the plain static-file GET that a redirect (e.g. POST /register -> 302 ->
 * GET /register.html) lands on. If the cookie were read/cleared
 * unconditionally here, it would already be gone by the time that static
 * page's own client-side JS asks for it a moment later via GET
 * /store/flash (see storeRoutes.js). Reading it lazily means it's only
 * consumed by whichever request actually looks at res.locals.flash — the
 * admin EJS views (which read it while rendering) or the /store/flash
 * bridge endpoint (which the storefront's static pages call from
 * store-app.js) — whichever comes first, exactly once.
 */
function flash(req, res, next) {
  let cached = null;

  Object.defineProperty(res.locals, "flash", {
    configurable: true,
    enumerable: true,
    get() {
      if (cached === null) {
        cached = {};
        if (req.cookies?.flash) {
          try {
            cached = JSON.parse(req.cookies.flash);
          } catch (e) {
            cached = {};
          }
          res.clearCookie("flash");
        }
      }
      return cached;
    },
  });

  req.flash = (type, message) => {
    res.cookie("flash", JSON.stringify({ [type]: message }), {
      httpOnly: true,
      maxAge: 15000, // just needs to survive one redirect + one page-load fetch
    });
  };

  next();
}

module.exports = { flash };
