const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const cors = require("cors");
const morgan = require("morgan");
const mongoSanitize = require("express-mongo-sanitize");
const rateLimit = require("express-rate-limit");
const expressLayouts = require("express-ejs-layouts");

const env = require("./config/env");
const { optimize } = require("./utils/images");
const { loadUser } = require("./middleware/auth");
const { ensureGuestId } = require("./middleware/guestCart");
const { flash } = require("./middleware/flash");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");

const authRoutes = require("./routes/authRoutes");
const storeRoutes = require("./routes/storeRoutes");
const apiRoutes = require("./routes/apiRoutes");
const adminRoutes = require("./routes/admin/adminRoutes");
const dynamicAssetRoutes = require("./routes/dynamicAssetRoutes");

const FRONTEND_DIR = path.join(__dirname, "..", "frontend");

const app = express();

app.set("trust proxy", 1);
app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
app.use(cors({ origin: true, credentials: true }));
app.use(morgan(env.nodeEnv === "development" ? "dev" : "combined"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(mongoSanitize());
app.use(cookieParser(env.cookieSecret));

app.use(loadUser); 
app.use(ensureGuestId); 
app.use(flash); 

// img(url, "card") in any EJS view -> Cloudinary URL with auto format/quality/size.
// Safe on legacy local paths and empty values (returned unchanged).
app.use((req, res, next) => {
  res.locals.img = optimize;
  next();
});

app.use((req, res, next) => {
  res.locals.qs = (overrides = {}) => {
    const merged = { ...req.query, ...overrides };
    return new URLSearchParams(
      Object.entries(merged).filter(([, v]) => v !== undefined && v !== null && v !== "")
    ).toString();
  };
  next();
});

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 50 });
app.use(["/login", "/register", "/forgot-password", "/admin/login"], authLimiter);

app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");
app.use(expressLayouts);
app.set("layout", "admin/layout");

app.use("/admin/assets", express.static(path.join(__dirname, "public", "admin")));

app.use("/admin", adminRoutes);

app.use("/assets/css", dynamicAssetRoutes);

app.use("/api/v1", apiRoutes);

app.use(authRoutes);
app.use(storeRoutes);

const storefrontView = require("./controllers/storefrontViewController");
app.get("/product.html", storefrontView.productPage);
app.get("/cart.html", storefrontView.cartPage);
app.get("/select-country.html", storefrontView.selectCountryPage);

app.use(express.static(FRONTEND_DIR, { extensions: ["html"] }));

app.get("/", (req, res) => res.redirect("/index.html"));

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
