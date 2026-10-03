const env = require("../config/env");

function notFoundHandler(req, res, next) {
  if (req.path.startsWith("/api/") || req.path.startsWith("/store/") || req.path.startsWith("/admin")) {
    return res.status(404).json({ success: false, message: "Not found." });
  }
  res.status(404).render("store/404", { layout: false });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let publicMessage = err.publicMessage || err.message || "Something went wrong.";

  if (err.name === "MulterError") {
    status = 400;
    const multerMessages = {
      LIMIT_FILE_SIZE: "That image is too large. Please choose a smaller file.",
      LIMIT_FILE_COUNT: "Too many images. You can upload up to 8 at a time.",
      LIMIT_UNEXPECTED_FILE: "Unexpected file field in the upload.",
    };
    publicMessage = multerMessages[err.code] || err.message;
  }

  if (err.name === "UploadError") {
    status = err.status || 400;
    publicMessage = err.publicMessage;
    if (status >= 500) console.error("[upload]", err.cause || err);
  }

  if (env.nodeEnv !== "production") {
    console.error(err);
  }

  if (req.path.startsWith("/api/")) {
    return res.status(status).json({ success: false, message: publicMessage });
  }

  if (req.path.startsWith("/store/")) {
    return res.status(status).json({ success: false, message: publicMessage });
  }

  if (req.path.startsWith("/admin")) {
    req.flash?.("error", publicMessage);
    return res.redirect("back");
  }

  res.status(status).render("store/error", { message: publicMessage, layout: false });
}

module.exports = { notFoundHandler, errorHandler };
