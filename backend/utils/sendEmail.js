const nodemailer = require("nodemailer");
const env = require("../config/env");

let transporter = null;
if (env.smtp.host && env.smtp.user) {
  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: { user: env.smtp.user, pass: env.smtp.pass },
  });
}

/**
 * Sends an email if SMTP is configured; otherwise logs it to the console.
 * This keeps the app fully runnable in local/dev without any mail setup.
 */
async function sendEmail({ to, subject, html, text }) {
  if (!transporter) {
    console.log("\n[mail:dev] --------------------------------------------");
    console.log(`[mail:dev] To: ${to}`);
    console.log(`[mail:dev] Subject: ${subject}`);
    console.log(`[mail:dev] Body:\n${text || html}`);
    console.log("[mail:dev] --------------------------------------------\n");
    return { delivered: false, dev: true };
  }

  await transporter.sendMail({
    from: env.smtp.from,
    to,
    subject,
    html,
    text,
  });
  return { delivered: true };
}

module.exports = sendEmail;
