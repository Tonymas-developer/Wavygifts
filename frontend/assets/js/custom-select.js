// (() => {
//     'use strict';

//     document.documentElement.classList.add('custom-selects-enabled');
//     const SELECTOR = 'select:not([multiple]):not([size]):not([data-native-select])';
//     let counter = 0;

//     function closeAll(except = null) {
//         document.querySelectorAll('.custom-select-wrap.is-open').forEach((wrap) => {
//             if (wrap !== except) {
//                 wrap.classList.remove('is-open');
//                 wrap.querySelector('.custom-select-toggle') ?.setAttribute('aria-expanded', 'false');
//                 wrap._customSelectMenu ?.classList.remove('is-open');
//             }
//         });
//     }

//     function enhance(select) {
//         if (!(select instanceof HTMLSelectElement) || select.dataset.customSelectReady === '1' || select.multiple || select.size > 0) {
//             return;
//         }

//         select.dataset.customSelectReady = '1';
//         const wrap = document.createElement('div');
//         wrap.className = 'custom-select-wrap';
//         select.parentNode.insertBefore(wrap, select);
//         wrap.appendChild(select);
//         select.classList.add('custom-select-native');

//         const id = select.id || `custom-select-${++counter}`;
//         if (!select.id) select.id = id;

//         const toggle = document.createElement('button');
//         toggle.type = 'button';
//         toggle.className = 'custom-select-toggle';
//         if (select.classList.contains('form-select-lg')) toggle.classList.add('custom-select-toggle-lg');
//         toggle.setAttribute('aria-haspopup', 'listbox');
//         toggle.setAttribute('aria-expanded', 'false');
//         toggle.setAttribute('aria-controls', `${id}-menu`);
//         if (select.disabled) toggle.disabled = true;

//         const label = document.createElement('span');
//         label.className = 'custom-select-label';
//         const chevron = document.createElement('i');
//         chevron.className = 'bi bi-chevron-down custom-select-chevron';
//         toggle.append(label, chevron);

//         const menu = document.createElement('div');
//         menu.id = `${id}-menu`;
//         menu.className = 'custom-select-menu custom-select-menu-portal';
//         menu.setAttribute('role', 'listbox');

//         function positionMenu() {
//             const rect = toggle.getBoundingClientRect();
//             const menuHeight = Math.min(menu.scrollHeight || 280, 280);
//             const gap = 6;
//             const topBelow = rect.bottom + gap;
//             const top = topBelow + menuHeight <= window.innerHeight - 8 || rect.top < menuHeight + gap ?
//                 topBelow :
//                 rect.top - menuHeight - gap;
//             menu.style.left = `${Math.max(8, Math.round(rect.left))}px`;
//             menu.style.top = `${Math.max(8, Math.round(top))}px`;
//             menu.style.width = `${Math.round(rect.width)}px`;
//         }

//         function sync() {
//             const selected = select.options[select.selectedIndex];
//             label.textContent = selected ? selected.textContent.trim() : '';
//             toggle.classList.toggle('has-value', !!select.value);
//             toggle.classList.toggle('is-placeholder', !select.value);
//             menu.querySelectorAll('[role="option"]').forEach((optionButton) => {
//                 const selectedState = optionButton.dataset.value === select.value;
//                 optionButton.classList.toggle('is-selected', selectedState);
//                 optionButton.setAttribute('aria-selected', selectedState ? 'true' : 'false');
//             });
//         }

//         Array.from(select.options).forEach((option) => {
//             const optionButton = document.createElement('button');
//             optionButton.type = 'button';
//             optionButton.className = 'custom-select-option';
//             optionButton.textContent = option.textContent.trim();
//             optionButton.dataset.value = option.value;
//             optionButton.setAttribute('role', 'option');
//             optionButton.setAttribute('aria-selected', 'false');
//             optionButton.disabled = option.disabled;
//             optionButton.addEventListener('click', () => {
//                 if (option.disabled) return;
//                 select.value = option.value;
//                 select.dispatchEvent(new Event('change', {
//                     bubbles: true
//                 }));
//                 sync();
//                 closeAll();
//                 toggle.focus();
//             });
//             menu.appendChild(optionButton);
//         });

//         toggle.addEventListener('click', () => {
//             if (toggle.disabled) return;
//             const opening = !wrap.classList.contains('is-open');
//             closeAll(wrap);
//             wrap.classList.toggle('is-open', opening);
//             toggle.setAttribute('aria-expanded', opening ? 'true' : 'false');
//             menu.classList.toggle('is-open', opening);
//             if (opening) {
//                 positionMenu();
//                 menu.querySelector('.is-selected:not(:disabled)') ?.scrollIntoView({
//                     block: 'nearest'
//                 });
//             }
//         });

//         toggle.addEventListener('keydown', (event) => {
//             if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
//                 event.preventDefault();
//                 toggle.click();
//             }
//         });

//         select.addEventListener('change', sync);
//         select.form ?.addEventListener('reset', () => window.setTimeout(sync, 0));
//         select.addEventListener('invalid', () => {
//             wrap.classList.add('has-error');
//             toggle.focus();
//         }, true);
//         wrap.append(toggle);
//         wrap._customSelectMenu = menu;
//         document.body.appendChild(menu);
//         sync();
//     }

//     document.addEventListener('click', (event) => {
//         if (!event.target.closest('.custom-select-wrap') && !event.target.closest('.custom-select-menu')) closeAll();
//     });

//     window.addEventListener('resize', () => {
//         document.querySelectorAll('.custom-select-wrap.is-open').forEach((wrap) => {
//             const menu = wrap._customSelectMenu;
//             if (menu) {
//                 const rect = wrap.querySelector('.custom-select-toggle') ?.getBoundingClientRect();
//                 if (rect) {
//                     menu.style.left = `${Math.max(8, Math.round(rect.left))}px`;
//                     menu.style.top = `${Math.round(rect.bottom + 6)}px`;
//                     menu.style.width = `${Math.round(rect.width)}px`;
//                 }
//             }
//         });
//     });

//     document.querySelectorAll(SELECTOR).forEach(enhance);
//     new MutationObserver((mutations) => {
//         mutations.forEach((mutation) => mutation.addedNodes.forEach((node) => {
//             if (!(node instanceof Element)) return;
//             if (node.matches ?.(SELECTOR)) enhance(node);
//             node.querySelectorAll ?.(SELECTOR).forEach(enhance);
//         }));
//     }).observe(document.body, {
//         childList: true,
//         subtree: true
//     });
// })();

(() => {
  "use strict";

  document.documentElement.classList.add("custom-selects-enabled");
  const SELECTOR =
    "select:not([multiple]):not([size]):not([data-native-select])";
  let counter = 0;

  function closeAll(except = null) {
    document.querySelectorAll(".custom-select-wrap.is-open").forEach((wrap) => {
      if (wrap !== except) {
        wrap.classList.remove("is-open");
        wrap
          .querySelector(".custom-select-toggle")
          ?.setAttribute("aria-expanded", "false");
        wrap._customSelectMenu?.classList.remove("is-open");
      }
    });
  }

  function enhance(select) {
    if (
      !(select instanceof HTMLSelectElement) ||
      select.dataset.customSelectReady === "1" ||
      select.multiple ||
      select.size > 0
    ) {
      return;
    }

    select.dataset.customSelectReady = "1";
    const wrap = document.createElement("div");
    wrap.className = "custom-select-wrap";
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);
    select.classList.add("custom-select-native");

    const id = select.id || `custom-select-${++counter}`;
    if (!select.id) select.id = id;

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "custom-select-toggle";
    if (select.classList.contains("form-select-lg"))
      toggle.classList.add("custom-select-toggle-lg");
    toggle.setAttribute("aria-haspopup", "listbox");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", `${id}-menu`);
    if (select.disabled) toggle.disabled = true;

    const label = document.createElement("span");
    label.className = "custom-select-label";
    const chevron = document.createElement("i");
    chevron.className = "bi bi-chevron-down custom-select-chevron";
    toggle.append(label, chevron);

    const menu = document.createElement("div");
    menu.id = `${id}-menu`;
    menu.className = "custom-select-menu custom-select-menu-portal";
    menu.setAttribute("role", "listbox");

    function positionMenu() {
      const rect = toggle.getBoundingClientRect();
      const menuHeight = Math.min(menu.scrollHeight || 280, 280);
      const gap = 6;
      const topBelow = rect.bottom + gap;
      const top =
        topBelow + menuHeight <= window.innerHeight - 8 ||
        rect.top < menuHeight + gap
          ? topBelow
          : rect.top - menuHeight - gap;
      menu.style.left = `${Math.max(8, Math.round(rect.left))}px`;
      menu.style.top = `${Math.max(8, Math.round(top))}px`;
      menu.style.width = `${Math.round(rect.width)}px`;
    }

    function sync() {
      const selected = select.options[select.selectedIndex];
      label.textContent = selected ? selected.textContent.trim() : "";
      toggle.classList.toggle("has-value", !!select.value);
      toggle.classList.toggle("is-placeholder", !select.value);
      menu.querySelectorAll('[role="option"]').forEach((optionButton) => {
        const selectedState = optionButton.dataset.value === select.value;
        optionButton.classList.toggle("is-selected", selectedState);
        optionButton.setAttribute(
          "aria-selected",
          selectedState ? "true" : "false",
        );
      });
    }

    // Build (or rebuild) the visible option list from the native <select>.
    // Called once now, and again whenever the native options change, e.g. when
    // store-app.js fills the country list after fetching it from the server.
    function buildOptions() {
      menu.textContent = "";
      Array.from(select.options).forEach((option) => {
        const optionButton = document.createElement("button");
        optionButton.type = "button";
        optionButton.className = "custom-select-option";
        optionButton.textContent = option.textContent.trim();
        optionButton.dataset.value = option.value;
        optionButton.setAttribute("role", "option");
        optionButton.setAttribute("aria-selected", "false");
        optionButton.disabled = option.disabled;
        optionButton.addEventListener("click", () => {
          if (option.disabled) return;
          select.value = option.value;
          select.dispatchEvent(
            new Event("change", {
              bubbles: true,
            }),
          );
          sync();
          closeAll();
          toggle.focus();
        });
        menu.appendChild(optionButton);
      });
      sync();
    }

    buildOptions();
    new MutationObserver(() => {
      buildOptions();
      if (wrap.classList.contains("is-open")) positionMenu();
    }).observe(select, {
      childList: true,
      subtree: true,
    });

    toggle.addEventListener("click", () => {
      if (toggle.disabled) return;
      const opening = !wrap.classList.contains("is-open");
      closeAll(wrap);
      wrap.classList.toggle("is-open", opening);
      toggle.setAttribute("aria-expanded", opening ? "true" : "false");
      menu.classList.toggle("is-open", opening);
      if (opening) {
        positionMenu();
        menu.querySelector(".is-selected:not(:disabled)")?.scrollIntoView({
          block: "nearest",
        });
      }
    });

    toggle.addEventListener("keydown", (event) => {
      if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(event.key)) {
        event.preventDefault();
        toggle.click();
      }
    });

    select.addEventListener("change", sync);
    select.form?.addEventListener("reset", () => window.setTimeout(sync, 0));
    select.addEventListener(
      "invalid",
      () => {
        wrap.classList.add("has-error");
        toggle.focus();
      },
      true,
    );
    wrap.append(toggle);
    wrap._customSelectMenu = menu;
    document.body.appendChild(menu);
    sync();
  }

  document.addEventListener("click", (event) => {
    if (
      !event.target.closest(".custom-select-wrap") &&
      !event.target.closest(".custom-select-menu")
    )
      closeAll();
  });

  window.addEventListener("resize", () => {
    document.querySelectorAll(".custom-select-wrap.is-open").forEach((wrap) => {
      const menu = wrap._customSelectMenu;
      if (menu) {
        const rect = wrap
          .querySelector(".custom-select-toggle")
          ?.getBoundingClientRect();
        if (rect) {
          menu.style.left = `${Math.max(8, Math.round(rect.left))}px`;
          menu.style.top = `${Math.round(rect.bottom + 6)}px`;
          menu.style.width = `${Math.round(rect.width)}px`;
        }
      }
    });
  });

  document.querySelectorAll(SELECTOR).forEach(enhance);
  new MutationObserver((mutations) => {
    mutations.forEach((mutation) =>
      mutation.addedNodes.forEach((node) => {
        if (!(node instanceof Element)) return;
        if (node.matches?.(SELECTOR)) enhance(node);
        node.querySelectorAll?.(SELECTOR).forEach(enhance);
      }),
    );
  }).observe(document.body, {
    childList: true,
    subtree: true,
  });
})();
