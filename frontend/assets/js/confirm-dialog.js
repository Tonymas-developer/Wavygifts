(() => {
    const element = document.getElementById('confirmDialog');
    if (!element || typeof bootstrap === 'undefined') return;

    const modal = bootstrap.Modal.getOrCreateInstance(element, {
        backdrop: 'static'
    });
    const title = document.getElementById('confirmDialogTitle');
    const message = document.getElementById('confirmDialogMessage');
    const icon = document.getElementById('confirmDialogIcon');
    const accept = document.getElementById('confirmDialogAccept');
    const bypass = new WeakSet();
    let settle = null;

    window.modernConfirm = (text, options = {}) => new Promise((resolve) => {
        if (settle) settle(false);
        title.textContent = options.title || 'Please confirm';
        message.textContent = text || 'Are you sure you want to continue?';
        accept.textContent = options.confirmLabel || 'Confirm';
        accept.className = `btn btn-${options.variant || 'danger'} px-4 order-1 order-sm-2`;
        icon.className = `confirm-dialog-icon text-${options.variant || 'danger'}`;
        icon.innerHTML = `<i class="bi ${options.icon || 'bi-exclamation-triangle-fill'}"></i>`;
        settle = resolve;
        modal.show();
    });

    accept.addEventListener('click', () => {
        const done = settle;
        settle = null;
        modal.hide();
        if (done) done(true);
    });

    element.addEventListener('hidden.bs.modal', () => {
        const done = settle;
        settle = null;
        if (done) done(false);
    });

    function optionsFrom(source) {
        return {
            title: source.dataset.confirmTitle,
            confirmLabel: source.dataset.confirmLabel,
            variant: source.dataset.confirmVariant,
            icon: source.dataset.confirmIcon,
        };
    }

    document.addEventListener('submit', async (event) => {
        const form = event.target;
        if (!(form instanceof HTMLFormElement)) return;
        if (bypass.has(form)) {
            bypass.delete(form);
            return;
        }
        const source = event.submitter ?.closest('[data-confirm]') || (form.matches('[data-confirm]') ? form : null);
        if (!source) return;
        event.preventDefault();
        if (await window.modernConfirm(source.dataset.confirm, optionsFrom(source))) {
            bypass.add(form);
            form.requestSubmit(event.submitter || undefined);
        }
    });

    document.addEventListener('click', async (event) => {
        const source = event.target.closest('a[data-confirm]');
        if (!source) return;
        event.preventDefault();
        if (await window.modernConfirm(source.dataset.confirm, optionsFrom(source))) {
            window.location.assign(source.href);
        }
    });
})();