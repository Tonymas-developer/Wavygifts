const slugifyLib = require("slugify");
const { nanoid, customAlphabet } = require("nanoid");

const refAlphabet = customAlphabet("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 8);

function slugify(text) {
  return slugifyLib(text, { lower: true, strict: true });
}

function generateOrderReference() {
  // Matches the site's existing convention (see api-access.html docs),
  // e.g. WG-20260919-AB12CD34
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `WG-${date}-${refAlphabet()}`;
}

function generateGuestId() {
  return `guest_${nanoid(24)}`;
}

function paginate(query) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

function buildPageMeta(total, page, limit) {
  return {
    total,
    page,
    limit,
    pages: Math.max(Math.ceil(total / limit), 1),
  };
}

module.exports = { slugify, generateOrderReference, generateGuestId, paginate, buildPageMeta };
