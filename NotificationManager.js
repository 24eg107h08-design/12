export class NotificationManager {
  constructor(storage) {
    this.storage = storage;
  }

  toast(message, type = 'info', durationMs = 3400) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.setAttribute('role', 'status');
    el.textContent = message;
    container.appendChild(el);

    if (this.storage?.state?.settings?.accessibility?.screenReader) {
      this.announce(message);
    }

    setTimeout(() => {
      el.classList.add('toast-hide');
      setTimeout(() => el.remove(), 300);
    }, durationMs);
  }

  announce(text) {
    const region = document.getElementById('sr-live-region');
    if (region) region.textContent = text;
    if (this.storage?.state?.settings?.accessibility?.subtitles) {
      const sub = document.getElementById('subtitle-banner');
      if (sub) {
        sub.textContent = text;
        sub.classList.remove('hidden');
        clearTimeout(this._subTimer);
        this._subTimer = setTimeout(() => sub.classList.add('hidden'), 2800);
      }
    }
  }

  showLoading(label = 'Loading 3D Circuit...') {
    const overlay = document.getElementById('loading-overlay');
    const text = document.getElementById('loading-text');
    if (text) text.textContent = label;
    if (overlay) overlay.classList.remove('hidden');
  }

  hideLoading() {
    const overlay = document.getElementById('loading-overlay');
    if (overlay) overlay.classList.add('hidden');
  }

  showModal({ title, bodyHtml, actions = [] }) {
    const modal = document.getElementById('app-modal');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    const actionsEl = document.getElementById('modal-actions');
    if (!modal || !titleEl || !bodyEl || !actionsEl) return;

    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    actionsEl.innerHTML = '';

    actions.forEach((act) => {
      const btn = document.createElement('button');
      btn.className = `btn ${act.className || 'btn-primary'}`;
      btn.textContent = act.label;
      btn.onclick = () => {
        if (act.onClick) act.onClick();
        if (act.close !== false) this.closeModal();
      };
      actionsEl.appendChild(btn);
    });

    modal.classList.remove('hidden');
  }

  closeModal() {
    const modal = document.getElementById('app-modal');
    if (modal) modal.classList.add('hidden');
  }
}
