const jwt = require("jsonwebtoken");
const env = require("../config/env");

function signCustomerToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function verifyCustomerToken(token) {
  return jwt.verify(token, env.jwtSecret);
}

function signAdminToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: "admin" }, env.adminJwtSecret, {
    expiresIn: env.adminJwtExpiresIn,
  });
}

function verifyAdminToken(token) {
  return jwt.verify(token, env.adminJwtSecret);
}

module.exports = { signCustomerToken, verifyCustomerToken, signAdminToken, verifyAdminToken };
