document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.getElementById("sidebarToggle");
  const sidebar = document.getElementById("adminSidebar");
  if (toggle && sidebar) {
    toggle.addEventListener("click", () => sidebar.classList.toggle("open"));
  }

  // Any form/button with data-confirm="..." shows a native confirm() first.
  document.querySelectorAll("[data-confirm]").forEach((el) => {
    el.addEventListener("submit", (e) => {
      if (!confirm(el.getAttribute("data-confirm"))) e.preventDefault();
    });
    el.addEventListener("click", (e) => {
      if (el.tagName === "BUTTON" && !confirm(el.getAttribute("data-confirm"))) {
        e.preventDefault();
      }
    });
  });

  // Auto-dismiss flash banners after a few seconds
  document.querySelectorAll(".flash-banner").forEach((el) => {
    setTimeout(() => el.classList.add("d-none"), 5000);
  });
});
