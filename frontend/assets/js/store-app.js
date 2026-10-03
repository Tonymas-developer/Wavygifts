/**
 * store-app.js
 * -----------------------------------------------------------------------
 * The storefront pages (index.html, products.html, dashboard.html, etc.)
 * are plain static HTML. This script progressively enhances them with
 * real data from the backend's JSON "bridge" endpoints under /store/*,
 * without changing how the pages look. It runs on every page and quietly
 * does nothing on sections that don't apply to the current page.
 * -----------------------------------------------------------------------
 */
(function () {
  "use strict";

  function money(n) {
    return "₦" + Number(n || 0).toLocaleString("en-NG", { minimumFractionDigits: 2 });
  }

  // Cloudinary delivery helper: inserts a transformation (auto format + quality
  // + max width) into a stored Cloudinary URL. Anything else (legacy local
  // paths, empty values) is returned untouched. Keep presets in sync with
  // PRESETS in backend/utils/images.js.
  var CLD_PRESETS = {
    thumb: "c_fill,g_auto,w_160,h_160,f_auto,q_auto",
    card: "c_limit,w_700,f_auto,q_auto",
    gallery: "c_limit,w_1200,f_auto,q_auto",
  };
  function cld(url, preset) {
    if (typeof url !== "string") return url;
    var m = url.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/);
    return m ? m[1] + (CLD_PRESETS[preset] || CLD_PRESETS.card) + "/" + m[2] : url;
  }

  async function getJSON(url) {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) throw new Error("Request failed: " + url);
    return res.json();
  }

  // -----------------------------------------------------------------
  // 0. Show any error/success message left by the previous request
  //    (e.g. a failed registration, an empty-cart checkout attempt, a
  //    wrong current password on the profile page). Runs on every page.
  // -----------------------------------------------------------------
  async function renderFlash() {
    try {
      const { flash } = await getJSON("/store/flash");
      if (!flash) return;

      const message = flash.error || flash.success;
      if (!message) return;

      const banner = document.createElement("div");
      banner.className =
        "alert alert-dismissible fade show m-3 " + (flash.error ? "alert-danger" : "alert-success");
      banner.setAttribute("role", "alert");
      banner.innerHTML =
        '<i class="bi ' +
        (flash.error ? "bi-exclamation-circle-fill" : "bi-check-circle-fill") +
        ' me-2"></i>' +
        message +
        '<button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>';

      const main = document.querySelector("main");
      if (main) main.prepend(banner);
      else document.body.prepend(banner);
    } catch (e) {
      /* no flash to show, or request failed — nothing to do */
    }
  }

  // -----------------------------------------------------------------
  // 1. Fix the navbar's "Select Country" dropdown on every page.
  //    The scraped HTML hardcoded old numeric country IDs from the
  //    previous MySQL backend; those can never match MongoDB IDs, so
  //    the dropdown is rebuilt here from real /store/countries data.
  // -----------------------------------------------------------------
  async function fixCountryDropdown() {
    const toggle = document.getElementById("countryDropdown");
    if (!toggle) return;
    const menu = toggle.parentElement.querySelector(".dropdown-menu");
    if (!menu) return;

    try {
      const { countries } = await getJSON("/store/countries");
      menu.innerHTML = countries
        .map(
          (c) => `
        <li>
          <form method="POST" action="/set-country" class="m-0">
            <input type="hidden" name="country_id" value="${c._id}">
            <input type="hidden" name="redirect_to" value="${location.pathname}">
            <button type="submit" class="dropdown-item">${c.name}</button>
          </form>
        </li>`
        )
        .join("");
    } catch (e) {
      // leave the static menu in place if the request fails
    }
  }

  // -----------------------------------------------------------------
  // 2. Reflect real login state in the navbar (Login/Register vs
  //    account name + Logout), since a static scrape can only ever
  //    show one fixed state.
  // -----------------------------------------------------------------
  async function fixAuthState() {
    const loginLink = document.querySelector('a[href="login.html"]');
    const registerLink = document.querySelector('a[href="register.html"]');
    if (!loginLink && !registerLink) return; // page has no auth links (e.g. dashboard-only pages)

    try {
      const { user } = await getJSON("/store/me");
      if (!user) return;

      if (loginLink) {
        loginLink.innerHTML = '<i class="bi bi-person-circle"></i> ' + user.name;
        loginLink.href = "dashboard.html";
      }
      if (registerLink) {
        registerLink.innerHTML = '<i class="bi bi-box-arrow-right"></i> Logout';
        registerLink.href = "/logout";
      }
    } catch (e) {
      // not logged in / request failed -> leave Login/Register as-is
    }
  }

  // -----------------------------------------------------------------
  // 3. Dashboard: account summary + recent orders widget
  // -----------------------------------------------------------------
  async function renderDashboard() {
    if (!location.pathname.endsWith("dashboard.html")) return;

    try {
      const [{ user }, { orders }] = await Promise.all([getJSON("/store/me"), getJSON("/store/orders")]);

      document.querySelectorAll("[data-user-name]").forEach((el) => (el.textContent = user.name.split(" ")[0]));
      document.querySelectorAll("[data-user-cashback]").forEach((el) => (el.textContent = money(user.cashbackBalance)));
      document.querySelectorAll("[data-orders-count]").forEach((el) => (el.textContent = orders.length));

      const totalSpent = orders.filter((o) => o.paymentStatus === "paid").reduce((sum, o) => sum + o.total, 0);
      document.querySelectorAll("[data-user-spent]").forEach((el) => (el.textContent = money(totalSpent)));

      const list = document.querySelector("[data-recent-orders]");
      const empty = document.querySelector("[data-recent-orders-empty]");
      if (list && orders.length > 0) {
        list.innerHTML = orders
          .slice(0, 5)
          .map(
            (o) => `
          <div class="d-flex justify-content-between align-items-center border-bottom py-2">
            <div>
              <div class="fw-semibold small">${o.reference}</div>
              <div class="text-muted" style="font-size:.78rem;">${new Date(o.createdAt).toDateString()}</div>
            </div>
            <div class="text-end">
              <div class="small">${money(o.total)}</div>
              <span class="badge bg-light text-dark border text-capitalize">${o.status.replace("_", " ")}</span>
            </div>
          </div>`
          )
          .join("");
        list.style.display = "";
        if (empty) empty.style.display = "none";
      }
    } catch (e) {
      /* not logged in — page's own auth redirect / static content stands */
    }
  }

  // -----------------------------------------------------------------
  // 4. Orders page: full order history table
  // -----------------------------------------------------------------
  async function renderOrders() {
    if (!location.pathname.endsWith("orders.html")) return;
    const container = document.querySelector("[data-orders-list]");
    const empty = document.querySelector("[data-orders-empty]");
    if (!container) return;

    try {
      const { orders } = await getJSON("/store/orders");
      if (orders.length === 0) return; // leave the existing empty state as-is

      container.innerHTML = orders
        .map(
          (o) => `
        <div class="card p-3 mb-2">
          <div class="d-flex justify-content-between flex-wrap gap-2">
            <div>
              <div class="fw-semibold">${o.reference}</div>
              <div class="text-muted small">${new Date(o.createdAt).toDateString()} · ${o.items.length} item(s)</div>
            </div>
            <div class="text-end">
              <div class="fw-semibold">${money(o.total)}</div>
              <span class="badge bg-light text-dark border text-capitalize">${o.status.replace("_", " ")}</span>
            </div>
          </div>
        </div>`
        )
        .join("");
      container.style.display = "";
      if (empty) empty.style.display = "none";
    } catch (e) {
      /* not logged in — leave the static empty state */
    }
  }

  // -----------------------------------------------------------------
  // 5. Addresses page: saved address list
  // -----------------------------------------------------------------
  async function renderAddresses() {
    if (!location.pathname.endsWith("addresses.html")) return;
    const container = document.querySelector("[data-address-list]");
    const empty = document.querySelector("[data-address-empty]");
    const countEl = document.querySelector("[data-address-count]");
    if (!container) return;

    try {
      const { addresses } = await getJSON("/store/addresses");
      if (countEl) countEl.textContent = addresses.length + " saved";
      if (addresses.length === 0) return;

      container.innerHTML = addresses
        .map(
          (a) => `
        <div class="card p-3 mb-2">
          <div class="d-flex justify-content-between flex-wrap gap-2">
            <div>
              <div class="fw-semibold">${a.label || "Address"} ${a.isDefault ? '<span class="badge bg-brand">Default</span>' : ""}</div>
              <div class="small">${a.recipientName} · ${a.phone}</div>
              <div class="text-muted small">${a.street}, ${a.city || ""} ${a.state || ""}</div>
            </div>
            <div class="text-end">
              <form method="POST" action="/addresses/${a._id}/delete" data-confirm="Delete this address?">
                <button class="btn btn-sm btn-outline-danger"><i class="bi bi-trash"></i></button>
              </form>
            </div>
          </div>
        </div>`
        )
        .join("");
      container.style.display = "";
      if (empty) empty.style.display = "none";
    } catch (e) {
      /* not logged in */
    }
  }

  // -----------------------------------------------------------------
  // 5b. Login page: carry a ?redirect_to= query param into the form so
  //     a gated page (dashboard, checkout, etc.) that bounced someone to
  //     /login.html returns them to where they were headed after login.
  // -----------------------------------------------------------------
  function fixLoginRedirect() {
    const field = document.getElementById("loginRedirectTo");
    if (!field) return;
    const redirectTo = new URLSearchParams(location.search).get("redirect_to");
    if (redirectTo) field.value = redirectTo;
  }

  // -----------------------------------------------------------------
  // 5c. Login page: authController redirects here with its own simple
  //     query-string flags (?error=1, ?error=suspended, ?reset=1) rather
  //     than the cookie-based flash used elsewhere, so handle those here.
  // -----------------------------------------------------------------
  function fixLoginQueryMessages() {
    const form = document.getElementById("loginForm");
    if (!form) return;

    const params = new URLSearchParams(location.search);
    let message = null;
    let type = "danger";

    if (params.get("error") === "suspended") {
      message = "This account has been suspended. Contact support if you think that's a mistake.";
    } else if (params.get("error") === "google_not_configured") {
      message = "Sign in with Google isn't set up yet. Please log in with your email and password instead.";
    } else if (params.get("error")) {
      message = "Incorrect email or password.";
    } else if (params.get("reset") === "1") {
      message = "Your password has been reset. You can log in with it now.";
      type = "success";
    }

    if (!message) return;
    const banner = document.createElement("div");
    banner.className = "alert alert-" + type + " mb-3";
    banner.setAttribute("role", "alert");
    banner.textContent = message;
    form.parentNode.insertBefore(banner, form);
  }

  // -----------------------------------------------------------------
  // 5d. Checkout page: cart summary, country -> delivery fee, saved
  //     addresses quick-fill, live cashback toggle.
  // -----------------------------------------------------------------
  async function renderCheckout() {
    const form = document.getElementById("checkoutForm");
    if (!form) return;

    const countrySelect = document.getElementById("recipientCountry");
    const itemsEl = document.querySelector("[data-checkout-items]");
    const subtotalEl = document.querySelector("[data-checkout-subtotal]");
    const deliveryEl = document.querySelector("[data-checkout-delivery]");
    const totalEl = document.querySelector("[data-checkout-total]");
    const cashbackCheckbox = document.getElementById("useCashback");
    const cashbackSection = document.querySelector("[data-cashback-section]");
    const cashbackBalanceEl = document.querySelector("[data-checkout-cashback-balance]");
    const cashbackRow = document.querySelector("[data-checkout-cashback-row]");
    const cashbackAppliedEl = document.querySelector("[data-checkout-cashback-applied]");
    const emptyState = document.querySelector("[data-checkout-empty]");
    const content = document.querySelector("[data-checkout-content]");

    let subtotal = 0;
    let cashbackBalance = 0;
    let countries = [];

    function selectedCountry() {
      return countries.find((c) => c._id === countrySelect.value);
    }

    function recalc() {
      const country = selectedCountry();
      const deliveryFee = country ? country.shippingFee || 0 : 0;
      deliveryEl.textContent = country ? money(deliveryFee) : "\u2014";

      const wantsCashback = cashbackCheckbox && cashbackCheckbox.checked;
      const cashbackApplied = wantsCashback ? Math.min(cashbackBalance, subtotal + deliveryFee) : 0;
      if (cashbackRow) cashbackRow.style.display = cashbackApplied > 0 ? "" : "none";
      if (cashbackAppliedEl) cashbackAppliedEl.textContent = "\u2212" + money(cashbackApplied);

      totalEl.textContent = money(Math.max(subtotal + deliveryFee - cashbackApplied, 0));
    }

    try {
      const [{ cart, subtotal: cartSubtotal }, { countries: countryList }] = await Promise.all([
        getJSON("/store/cart"),
        getJSON("/store/countries"),
      ]);

      countries = countryList;
      subtotal = cartSubtotal;

      if (!cart.items || cart.items.length === 0) {
        if (content) content.style.display = "none";
        if (emptyState) emptyState.classList.remove("d-none");
        return;
      }

      itemsEl.innerHTML = cart.items
        .map(
          (item) => `
        <div class="d-flex justify-content-between gap-2 small border-bottom pb-2">
          <span>${item.name} <span class="text-muted">&times;${item.quantity}</span></span>
          <span class="fw-semibold text-nowrap">${money(item.price * item.quantity)}</span>
        </div>`
        )
        .join("");
      subtotalEl.textContent = money(subtotal);

      countrySelect.innerHTML =
        '<option value="" selected disabled>Choose a country&hellip;</option>' +
        countries.map((c) => `<option value="${c._id}" data-code="${c.code || ""}">${c.name}</option>`).join("");
      countrySelect.addEventListener("change", recalc);

      try {
        const { user } = await getJSON("/store/me");
        cashbackBalance = user.cashbackBalance || 0;
        if (cashbackBalance > 0 && cashbackSection) {
          cashbackSection.style.display = "";
          if (cashbackBalanceEl) cashbackBalanceEl.textContent = money(cashbackBalance);
        }
        if (cashbackCheckbox) cashbackCheckbox.addEventListener("change", recalc);
      } catch (e) {
        /* not logged in shouldn't happen on this auth-gated page, but degrade gracefully */
      }

      try {
        const { addresses } = await getJSON("/store/addresses");
        const savedBox = document.getElementById("checkout-saved-addresses");
        const list = document.querySelector("[data-saved-address-list]");
        if (addresses.length > 0 && savedBox && list) {
          savedBox.style.display = "";
          list.innerHTML = addresses
            .map(
              (a, idx) => `
            <button type="button" class="btn btn-outline-secondary text-start" data-fill-address="${idx}">
              <strong>${a.label || "Address"}</strong> &middot; ${a.recipientName}<br>
              <span class="small text-muted">${a.street}, ${a.city || ""} ${a.state || ""}</span>
            </button>`
            )
            .join("");
          list.querySelectorAll("[data-fill-address]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const a = addresses[Number(btn.dataset.fillAddress)];
              form.querySelector('[name="recipient_name"]').value = a.recipientName || "";
              form.querySelector('[name="phone"]').value = a.phone || "";
              form.querySelector('[name="street"]').value = a.street || "";
              form.querySelector('[name="city"]').value = a.city || "";
              form.querySelector('[name="state"]').value = a.state || "";
              form.querySelector('[name="zip"]').value = a.zip || "";
              if (a.country) {
                countrySelect.value = typeof a.country === "object" ? a.country._id : a.country;
                recalc();
              }
            });
          });
        }
      } catch (e) {
        /* no saved addresses / request failed — the manual form still works */
      }

      recalc();
    } catch (e) {
      /* not logged in — requireAuth on /checkout will bounce the actual submit to /login.html */
    }
  }

  // -----------------------------------------------------------------
  // 6. Profile page: prefill account fields + show API key controls
  // -----------------------------------------------------------------
  async function renderProfile() {
    if (!location.pathname.endsWith("profile.html")) return;

    try {
      const { user, apiKey } = await getJSON("/store/me");
      const nameInput = document.querySelector('input[name="name"]');
      const phoneInput = document.querySelector('input[name="phone"]');
      const emailInput = document.querySelector('input[name="email"]');
      if (nameInput) nameInput.value = user.name;
      if (phoneInput) phoneInput.value = user.phone || "";
      if (emailInput) emailInput.value = user.email;

      const cashbackEl = document.querySelector("[data-user-cashback]");
      if (cashbackEl) cashbackEl.textContent = money(user.cashbackBalance || 0);

      const apiKeyField = document.getElementById("apiKey");
      if (apiKeyField) apiKeyField.value = apiKey || "";
    } catch (e) {
      /* not logged in */
    }

    const copyBtn = document.getElementById("copyApiKey");
    const apiKeyField = document.getElementById("apiKey");
    if (copyBtn && apiKeyField) {
      copyBtn.addEventListener("click", async () => {
        await navigator.clipboard.writeText(apiKeyField.value);
        const original = copyBtn.innerHTML;
        copyBtn.innerHTML = '<i class="bi bi-check2"></i> Copied';
        setTimeout(() => (copyBtn.innerHTML = original), 1500);
      });
    }

    const passwordForm = document.getElementById("changePasswordForm");
    if (passwordForm) {
      const newPassword = document.getElementById("newPassword");
      const confirmPassword = document.getElementById("confirmNewPassword");
      const mismatchHint = document.getElementById("profilePasswordMismatch");
      passwordForm.addEventListener("submit", (e) => {
        if (newPassword.value !== confirmPassword.value) {
          e.preventDefault();
          mismatchHint.classList.remove("d-none");
          confirmPassword.focus();
        } else {
          mismatchHint.classList.add("d-none");
        }
      });
    }

    // authController redirects here with ?saved=1 / ?password_changed=1
    const params = new URLSearchParams(location.search);
    if (params.get("saved") === "1" || params.get("password_changed") === "1") {
      const main = document.querySelector("main");
      if (main) {
        const banner = document.createElement("div");
        banner.className = "alert alert-success mb-3";
        banner.textContent =
          params.get("password_changed") === "1" ? "Your password has been updated." : "Your profile has been saved.";
        main.querySelector(".container").prepend(banner);
      }
    }
  }

  // -----------------------------------------------------------------
  // 7. Cashback page: balance, transaction history, earning rules.
  // -----------------------------------------------------------------
  async function renderCashback() {
    const balanceEl = document.querySelector("[data-cashback-balance]");
    if (!balanceEl) return;

    const typeLabels = {
      review_photo: { label: "Photo review bonus", icon: "bi-camera-fill" },
      order_threshold: { label: "Order cashback", icon: "bi-bag-check-fill" },
      admin_adjustment: { label: "Balance adjustment", icon: "bi-sliders" },
      redeemed: { label: "Redeemed at checkout", icon: "bi-cart-check-fill" },
    };

    try {
      const { balance, transactions } = await getJSON("/store/cashback");
      balanceEl.textContent = money(balance || 0);

      const listEl = document.querySelector("[data-cashback-list]");
      const emptyEl = document.querySelector("[data-cashback-empty]");

      if (transactions && transactions.length > 0) {
        emptyEl.style.display = "none";
        listEl.style.display = "";
        listEl.innerHTML = transactions
          .map((tx) => {
            const meta = typeLabels[tx.type] || { label: tx.type, icon: "bi-gift" };
            const isCredit = tx.amount >= 0;
            return `
            <div class="card p-3 d-flex flex-row align-items-center justify-content-between gap-3">
              <div class="d-flex align-items-center gap-3">
                <span class="icon-tile"><i class="bi ${meta.icon}"></i></span>
                <div>
                  <div class="fw-semibold">${meta.label}</div>
                  <div class="text-muted small">${new Date(tx.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}${tx.note ? " &middot; " + tx.note : ""}</div>
                </div>
              </div>
              <div class="fw-bold ${isCredit ? "text-success" : "text-danger"}">${isCredit ? "+" : ""}${money(tx.amount)}</div>
            </div>`;
          })
          .join("");
      }
    } catch (e) {
      /* not logged in — page stays at the zero-balance default */
    }

    try {
      const { rules } = await getJSON("/store/cashback-rules");
      document.querySelector("[data-rule-review-amount]").textContent = money(rules.reviewPhotoAmount);
      document.querySelector("[data-rule-order-threshold]").textContent = money(rules.orderThreshold);
      document.querySelector("[data-rule-order-amount]").textContent = money(rules.orderAmount);
      document.querySelector("[data-rule-valid-days]").textContent = rules.validDays;
      document.querySelector("[data-cashback-rules]").style.display = "";
    } catch (e) {
      /* rules are a nice-to-have; balance/history above still work without them */
    }
  }

  // -----------------------------------------------------------------
  // 8. Order-track page: look up a single order by reference (public —
  //    no login required, matches GET /store/order?reference=...).
  // -----------------------------------------------------------------
  async function renderOrderTrack() {
    const form = document.getElementById("trackOrderForm");
    if (!form) return;

    const errorEl = document.getElementById("trackOrderError");
    const resultEl = document.getElementById("trackOrderResult");
    const statusLabels = {
      processing: "Processing",
      confirmed: "Confirmed",
      shipped: "Shipped",
      out_for_delivery: "Out for delivery",
      delivered: "Delivered",
      cancelled: "Cancelled",
    };

    async function track(reference) {
      errorEl.classList.add("d-none");
      resultEl.classList.add("d-none");

      let order;
      try {
        const data = await getJSON("/store/order?reference=" + encodeURIComponent(reference));
        order = data.order;
      } catch (e) {
        errorEl.textContent = "We couldn't find an order with that reference. Double-check it and try again.";
        errorEl.classList.remove("d-none");
        return;
      }

      document.getElementById("trackResultReference").textContent = order.reference;
      const statusBadge = document.getElementById("trackResultStatus");
      statusBadge.textContent = statusLabels[order.status] || order.status;

      const timeline = order.trackingUpdates && order.trackingUpdates.length > 0 ? order.trackingUpdates : [{ status: order.status, at: order.createdAt }];
      document.getElementById("trackResultTimeline").innerHTML = timeline
        .map(
          (t) => `
        <li class="d-flex gap-3">
          <i class="bi bi-check-circle-fill text-success mt-1"></i>
          <div>
            <div class="fw-semibold text-capitalize">${statusLabels[t.status] || t.status}</div>
            <div class="text-muted small">${new Date(t.at).toLocaleString()}${t.note ? " &middot; " + t.note : ""}</div>
          </div>
        </li>`
        )
        .join("");

      const r = order.recipient || {};
      document.getElementById("trackResultRecipient").textContent = [r.name, r.street, r.city, r.state].filter(Boolean).join(", ");

      document.getElementById("trackResultItems").innerHTML = (order.items || [])
        .map(
          (item) => `
        <div class="d-flex justify-content-between small border-bottom pb-2">
          <span>${item.name} <span class="text-muted">&times;${item.quantity}</span></span>
          <span class="fw-semibold">${money(item.price * item.quantity)}</span>
        </div>`
        )
        .join("");

      resultEl.classList.remove("d-none");
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const reference = document.getElementById("trackOrderReference").value.trim();
      if (reference) track(reference);
    });

    // Deep-link support: order-track.html?reference=WG-XXXX auto-searches.
    const preset = new URLSearchParams(location.search).get("reference");
    if (preset) {
      document.getElementById("trackOrderReference").value = preset;
      track(preset);
    }
  }

  // -----------------------------------------------------------------
  // 8b. Category pills (index.html + products.html): build them from the
  //     real categories in the database (GET /store/categories) so a
  //     category added, renamed, re-ordered or deleted in the admin panel
  //     shows up here. The static pills in the HTML stay as a fallback if
  //     the request fails.
  // -----------------------------------------------------------------
  function escapeHTML(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  async function renderCategoryPills() {
    const wrap = document.getElementById("categoryPills");
    if (!wrap) return;

    try {
      const { categories } = await getJSON("/store/categories");
      if (!Array.isArray(categories)) return;

      const active = new URLSearchParams(location.search).get("category") || "";
      const pills = ['<a href="products.html" class="category-pill' + (active === "" ? " active" : "") + '"><i class="bi bi-grid"></i> All Gifts</a>'];

      categories.forEach((c) => {
        const icon = /^bi-[a-z0-9-]+$/i.test(c.icon || "") ? c.icon : "bi-tag";
        pills.push(
          '<a href="products.html?category=' + encodeURIComponent(c.slug) + '" class="category-pill' + (active === c.slug ? " active" : "") + '">' +
            '<i class="bi ' + icon + '"></i> ' + escapeHTML(c.name) +
            "</a>"
        );
      });

      wrap.innerHTML = pills.join("");
    } catch (e) {
      /* categories endpoint unreachable — the static pills stay as-is */
    }
  }

  // -----------------------------------------------------------------
  // 9. Products catalog page: fetch real products from the database
  //    (GET /store/products) and render them into the grid, respecting
  //    ?category= / ?q= from the URL, with a simple "load more" for
  //    additional pages. Without this, the grid was a hardcoded, frozen
  //    snapshot from the original site scrape — admin-added or edited
  //    products never showed up here at all.
  // -----------------------------------------------------------------
  async function renderProductsGrid() {
    const grid = document.getElementById("productsGrid");
    if (!grid) return;

    const emptyEl = document.getElementById("productsGridEmpty");
    const loadMoreWrap = document.getElementById("productsLoadMoreWrap");
    const loadMoreBtn = document.getElementById("productsLoadMoreBtn");
    const searchInput = document.getElementById("productSearchInput");

    const params = new URLSearchParams(location.search);
    const category = params.get("category") || "";
    const q = params.get("q") || "";
    if (searchInput) searchInput.value = q;

    // Highlight whichever category pill matches the current filter.
    document.querySelectorAll("#categoryPills .category-pill").forEach((pill) => {
      const pillParams = new URLSearchParams(pill.getAttribute("href").split("?")[1] || "");
      const pillCategory = pillParams.get("category") || "";
      pill.classList.toggle("active", pillCategory === category);
    });

    function cardHTML(p) {
      const image = p.images && p.images[0] ? cld(p.images[0], "card") : "assets/brand/wavygifts-logo-horizontal-web.png";
      const ratingLabel = p.reviewsCount
        ? p.ratingAvg.toFixed(1) + " out of 5 from " + p.reviewsCount + " review" + (p.reviewsCount === 1 ? "" : "s")
        : "No reviews yet";
      const badges = [
        `<span class="badge bg-secondary"><i class="bi bi-truck"></i> ${p.deliveryType || "Standard Delivery"}</span>`,
        p.customizable ? '<span class="badge bg-light text-dark border"><i class="bi bi-magic"></i> Customizable</span>' : "",
      ].join("");
      return `
        <div class="col-6 col-md-4 col-lg-3">
          <a href="product.html?slug=${encodeURIComponent(p.slug)}" class="card product-card text-decoration-none text-reset">
            <div class="product-img-wrap"><img src="${image}" alt="${p.name}" loading="lazy"></div>
            <div class="card-body">
              <h6 class="mb-1">${p.name}</h6>
              <div class="product-price">${money(p.price)}</div>
              <div class="product-card-rating" aria-label="${ratingLabel}">
                <span class="small text-muted">${ratingLabel}</span>
              </div>
              <div class="mt-2 d-flex flex-wrap gap-1">${badges}</div>
            </div>
          </a>
        </div>`;
    }

    let currentPage = 1;
    let totalPages = 1;

    async function loadPage(page, append) {
      const qs = new URLSearchParams({ page, limit: 24 });
      if (category) qs.set("category", category);
      if (q) qs.set("q", q);

      const { products, meta } = await getJSON("/store/products?" + qs.toString());
      totalPages = meta.pages;
      currentPage = meta.page;

      if (!append) grid.innerHTML = "";
      if (products.length === 0 && !append) {
        emptyEl.classList.remove("d-none");
        loadMoreWrap.classList.add("d-none");
        return;
      }
      emptyEl.classList.add("d-none");
      grid.insertAdjacentHTML("beforeend", products.map(cardHTML).join(""));
      loadMoreWrap.classList.toggle("d-none", currentPage >= totalPages);
    }

    try {
      await loadPage(1, false);
    } catch (e) {
      grid.innerHTML = '<div class="col-12 text-center text-muted py-5">Couldn\'t load gifts right now. Please refresh the page.</div>';
      return;
    }

    if (loadMoreBtn) {
      loadMoreBtn.addEventListener("click", async () => {
        loadMoreBtn.disabled = true;
        try {
          await loadPage(currentPage + 1, true);
        } finally {
          loadMoreBtn.disabled = false;
        }
      });
    }
  }

  // -----------------------------------------------------------------
  // 10. Site-wide settings from the admin panel (brand colors, support
  //     contact info) — applied on every page so an admin edit in
  //     /admin/settings actually shows up on the live site without a
  //     code deploy. Falls back silently to whatever is already in the
  //     static HTML if this fails, so a settings-endpoint hiccup never
  //     breaks the page.
  // -----------------------------------------------------------------
  async function applySiteSettings() {
    try {
      const { settings } = await getJSON("/store/settings");
      if (!settings) return;

      if (settings.brandColorPrimary) {
        document.documentElement.style.setProperty("--brand", settings.brandColorPrimary);
      }
      if (settings.brandColorSecondary) {
        document.documentElement.style.setProperty("--brand-secondary", settings.brandColorSecondary);
      }

      // Admin-uploaded branding (Cloudinary). Only applied once a custom
      // logo/favicon exists; otherwise the static files keep working.
      if (settings.faviconUrl) {
        document.querySelectorAll('link[rel~="icon"]').forEach(function (l) {
          l.href = settings.faviconUrl;
        });
      }
      if (settings.logoUrl) {
        document.querySelectorAll('img[src*="wavygifts-logo-horizontal-web"]').forEach(function (img) {
          img.src = settings.logoUrl;
        });
      }

      const emailLink = document.getElementById("footerEmailLink");
      if (emailLink && settings.supportEmail) emailLink.href = "mailto:" + settings.supportEmail;

      const emailText = document.getElementById("footerSupportEmailText");
      if (emailText && settings.supportEmail) emailText.textContent = settings.supportEmail;

      const callLink = document.getElementById("footerCallLink");
      if (callLink && settings.supportPhone1) {
        callLink.href = "tel:" + settings.supportPhone1.replace(/\D/g, "");
      }

      const phoneText = document.getElementById("footerSupportPhoneText");
      if (phoneText) {
        const phones = [settings.supportPhone1, settings.supportPhone2].filter(Boolean);
        if (phones.length) phoneText.textContent = phones.join(", ");
      }
    } catch (e) {
      /* settings endpoint unreachable — the static HTML defaults stay as-is */
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    renderFlash();
    applySiteSettings();
    fixCountryDropdown();
    fixAuthState();
    fixLoginRedirect();
    fixLoginQueryMessages();
    renderDashboard();
    renderOrders();
    renderAddresses();
    renderProfile();
    renderCheckout();
    renderCashback();
    renderOrderTrack();
    renderCategoryPills().then(renderProductsGrid);

    // Generic delete-confirmation for any form/button carrying data-confirm
    document.querySelectorAll("[data-confirm]").forEach((el) => {
      el.addEventListener("submit", (e) => {
        if (!confirm(el.getAttribute("data-confirm"))) e.preventDefault();
      });
    });
  });
})();
