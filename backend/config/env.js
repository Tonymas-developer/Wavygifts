require("dotenv").config();

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  return value;
}

module.exports = {
  nodeEnv: required("NODE_ENV", "development"),
  port: parseInt(required("PORT", "4000"), 10),
  appUrl: required("APP_URL", "http://localhost:4000"),

  mongoUri: required("MONGO_URI", "mongodb://127.0.0.1:27017/wavygifts"),

  jwtSecret: required("JWT_SECRET", "dev_secret_change_me"),
  jwtExpiresIn: required("JWT_EXPIRES_IN", "7d"),
  adminJwtSecret: required("ADMIN_JWT_SECRET", "dev_admin_secret_change_me"),
  adminJwtExpiresIn: required("ADMIN_JWT_EXPIRES_IN", "12h"),
  cookieSecret: required("COOKIE_SECRET", "dev_cookie_secret_change_me"),

  admin: {
    name: required("ADMIN_NAME", "Site Admin"),
    email: required("ADMIN_EMAIL", "admin@wavygifts.com"),
    password: required("ADMIN_PASSWORD", "ChangeMe123!"),
  },

  google: {
    clientId: required("GOOGLE_CLIENT_ID", ""),
    clientSecret: required("GOOGLE_CLIENT_SECRET", ""),
    callbackUrl: required("GOOGLE_CALLBACK_URL", ""),
  },

  korapay: {
    publicKey: required("KORAPAY_PUBLIC_KEY", ""),
    secretKey: required("KORAPAY_SECRET_KEY", ""),
    webhookSecret: required("KORAPAY_WEBHOOK_SECRET", ""),
  },

  smtp: {
    host: required("SMTP_HOST", ""),
    port: parseInt(required("SMTP_PORT", "587"), 10),
    user: required("SMTP_USER", ""),
    pass: required("SMTP_PASS", ""),
    from: required("MAIL_FROM", "Wavygifts <no-reply@wavygifts.com>"),
  },

  cloudinary: {
    cloudName: required("CLOUDINARY_CLOUD_NAME", ""),
    apiKey: required("CLOUDINARY_API_KEY", ""),
    apiSecret: required("CLOUDINARY_API_SECRET", ""),
    // Everything Wavygifts uploads lives under this root folder, so the
    // account can be shared with other projects without collisions.
    folder: required("CLOUDINARY_FOLDER", "wavygifts"),
  },

  siteDefaults: {
    supportEmail: required("SUPPORT_EMAIL", "wavygifts247@gmail.com"),
    supportPhone1: required("SUPPORT_PHONE_1", "09014940714"),
    supportPhone2: required("SUPPORT_PHONE_2", "07025152383"),
  },
};
