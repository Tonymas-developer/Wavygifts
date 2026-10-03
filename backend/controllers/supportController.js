const sendEmail = require("../utils/sendEmail");
const Settings = require("../models/Settings");

// POST /support  (contact form on support.html)
exports.submit = async (req, res, next) => {
  try {
    const { name, email, subject, message } = req.body;
    const settings = await Settings.getSingleton();

    await sendEmail({
      to: settings.supportEmail,
      subject: `[Wavygifts Support] ${subject || "New message"}`,
      text: `From: ${name} <${email}>\n\n${message}`,
    });

    res.redirect("/support.html?sent=1");
  } catch (err) {
    next(err);
  }
};
