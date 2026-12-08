import { VEHICLES_CATALOG } from '../config/vehiclesData.js';
import { CUSTOMIZATION_OPTIONS } from '../config/constants.js';

export class GarageController {
  constructor({ storage, game, audio, notifications, onStateChange }) {
    this.storage = storage;
    this.game = game;
    this.audio = audio;
    this.notifications = notifications;
    this.onStateChange = onStateChange;
    this.activeCategory = 'ALL';
    this.inspectedCode = storage.state.selectedVehicleCode;
  }

  open() {
    this.inspectedCode = this.storage.state.selectedVehicleCode;
    this.render();
    this.previewCurrent();
  }

  previewCurrent() {
    const vDef = VEHICLES_CATALOG.find((v) => v.code === this.inspectedCode) || VEHICLES_CATALOG[0];
    const owned = this.storage.state.garage[vDef.code];
    const cust = owned?.customization || { paintColor: vDef.primaryColor };
    this.game.showGaragePreview(vDef, cust);
  }

  render() {
    const listEl = document.getElementById('garage-vehicle-list');
    const detailEl = document.getElementById('garage-details');
    const tabsEl = document.getElementById('garage-category-tabs');
    if (!listEl || !detailEl || !tabsEl) return;

    const categories = ['ALL', 'SPORTS', 'SUPER', 'SUV', 'TRUCK', 'ELECTRIC', 'MUSCLE', 'FORMULA'];
    tabsEl.innerHTML = categories.map((cat) => `
      <button class="chip ${this.activeCategory === cat ? 'active' : ''}" data-cat="${cat}">${cat}</button>
    `).join('');
    tabsEl.querySelectorAll('button').forEach((btn) => {
      btn.onclick = () => {
        this.activeCategory = btn.dataset.cat;
        this.render();
      };
    });

    const filtered = this.activeCategory === 'ALL'
      ? VEHICLES_CATALOG
      : VEHICLES_CATALOG.filter((v) => v.category === this.activeCategory);

    listEl.innerHTML = filtered.map((v) => {
      const owned = Boolean(this.storage.state.garage[v.code]);
      const selected = this.storage.state.selectedVehicleCode === v.code;
      const active = this.inspectedCode === v.code;
      return `
        <div class="garage-card ${active ? 'active' : ''}" data-code="${v.code}">
          <div class="garage-card-head">
            <span class="badge">${v.category}</span>
            ${selected ? '<span class="badge badge-success">ACTIVE</span>' : owned ? '<span class="badge badge-info">OWNED</span>' : `<span class="price-tag">🪙 ${v.price.toLocaleString()}</span>`}
          </div>
          <h4>${v.name}</h4>
          <small>${v.horsepower} HP • ${v.topSpeed} KM/H</small>
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('.garage-card').forEach((card) => {
      card.onclick = () => {
        this.inspectedCode = card.dataset.code;
        this.render();
        this.previewCurrent();
      };
    });

    const vDef = VEHICLES_CATALOG.find((v) => v.code === this.inspectedCode) || VEHICLES_CATALOG[0];
    const ownedEntry = this.storage.state.garage[vDef.code];

    detailEl.innerHTML = `
      <div class="garage-header">
        <div>
          <span class="badge">${vDef.category}</span>
          <h3>${vDef.name}</h3>
          <p class="muted">${vDef.description}</p>
        </div>
        <div class="garage-actions">
          ${ownedEntry
            ? `
              <button class="btn btn-primary" id="btn-select-car">${this.storage.state.selectedVehicleCode === vDef.code ? 'Selected ✓' : 'Select Car'}</button>
              <button class="btn btn-accent" id="btn-test-drive">Test Drive</button>
              <button class="btn btn-danger" id="btn-sell-car">Sell (🪙 ${Math.max(500, Math.round(vDef.price * 0.6)).toLocaleString()})</button>
            `
            : `<button class="btn btn-primary" id="btn-buy-car">Buy for 🪙 ${vDef.price.toLocaleString()}</button>`}
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-bar"><span>Horsepower</span><strong>${vDef.horsepower} HP</strong></div>
        <div class="stat-bar"><span>Top Speed</span><strong>${vDef.topSpeed} KM/H</strong></div>
        <div class="stat-bar"><span>Acceleration</span><strong>${vDef.acceleration}/10</strong></div>
        <div class="stat-bar"><span>Handling</span><strong>${vDef.handling}/10</strong></div>
        <div class="stat-bar"><span>Braking</span><strong>${vDef.braking}/10</strong></div>
        <div class="stat-bar"><span>Weight</span><strong>${vDef.weightKg} kg</strong></div>
        <div class="stat-bar"><span>Nitro Capacity</span><strong>${vDef.nitroCapacity}</strong></div>
      </div>

      ${ownedEntry ? this.renderTuningAndCustomization(ownedEntry) : '<p class="muted" style="margin-top:1rem;">Purchase this vehicle to unlock performance upgrades and visual customization.</p>'}
    `;

    this.bindDetailActions(vDef, ownedEntry);
  }

  renderTuningAndCustomization(ownedEntry) {
    const up = ownedEntry.upgrades;
    const c = ownedEntry.customization;
    const parts = [
      { key: 'engine', label: 'Engine Upgrade' },
      { key: 'suspension', label: 'Suspension Upgrade' },
      { key: 'brake', label: 'Brake Upgrade' },
      { key: 'turbo', label: 'Turbo Upgrade' },
      { key: 'nitro', label: 'Nitro Upgrade' }
    ];

    const optionHtml = (arr, cur) => arr.map((o) => `<option value="${o}" ${o === cur ? 'selected' : ''}>${o}</option>`).join('');

    return `
      <div class="tuning-split">
        <div class="panel-sub">
          <h4>Performance Upgrades</h4>
          ${parts.map((p) => {
            const lvl = up[p.key] || 1;
            const cost = lvl * 2000;
            return `
              <div class="upgrade-row">
                <div>
                  <strong>${p.label}</strong>
                  <div class="muted">Level ${lvl} / 5</div>
                </div>
                <button class="btn btn-sm btn-upgrade" data-part="${p.key}" ${lvl >= 5 ? 'disabled' : ''}>
                  ${lvl >= 5 ? 'MAX' : `Upgrade 🪙 ${cost.toLocaleString()}`}
                </button>
              </div>
            `;
          }).join('')}
        </div>

        <div class="panel-sub">
          <h4>Visual Customization</h4>
          <div class="form-grid-2">
            <label>Paint Color <input type="color" id="cust-paint" value="${c.paintColor}"></label>
            <label>Paint Finish <select id="cust-finish">${optionHtml(CUSTOMIZATION_OPTIONS.paintFinishes, c.paintFinish)}</select></label>
            <label>Vinyl Wrap <select id="cust-vinyl">${optionHtml(CUSTOMIZATION_OPTIONS.vinylWraps, c.vinylWrap)}</select></label>
            <label>Wheels <select id="cust-wheels">${optionHtml(CUSTOMIZATION_OPTIONS.wheelStyles, c.wheelStyle)}</select></label>
            <label>Rim Color <input type="color" id="cust-rim" value="${c.rimColor}"></label>
            <label>Tires <select id="cust-tires">${optionHtml(CUSTOMIZATION_OPTIONS.tireTypes, c.tireType)}</select></label>
            <label>Spoiler <select id="cust-spoiler">${optionHtml(CUSTOMIZATION_OPTIONS.spoilerStyles, c.spoilerStyle)}</select></label>
            <label>Body Kit <select id="cust-bodykit">${optionHtml(CUSTOMIZATION_OPTIONS.bodyKits, c.bodyKit)}</select></label>
            <label>Neon Color <input type="color" id="cust-neon-color" value="${c.neonColor}"></label>
            <label class="checkbox-inline"><input type="checkbox" id="cust-neon-on" ${c.neonEnabled ? 'checked' : ''}> Neon Underglow</label>
            <label>Window Tint <input type="range" id="cust-tint" min="0.1" max="0.95" step="0.05" value="${c.windowTint}"></label>
            <label>License Plate <input type="text" id="cust-plate" maxlength="12" value="${c.licensePlate}"></label>
          </div>
        </div>
      </div>
    `;
  }

  bindDetailActions(vDef, ownedEntry) {
    document.getElementById('btn-buy-car')?.addEventListener('click', () => {
      const res = this.storage.buyVehicle(vDef);
      if (!res.ok) return this.notifications.toast(res.error, 'error');
      this.audio.playUiSound('unlock');
      this.notifications.toast(`Purchased ${vDef.name}!`, 'success');
      this.onStateChange?.();
      this.render();
      this.previewCurrent();
    });

    document.getElementById('btn-sell-car')?.addEventListener('click', () => {
      const res = this.storage.sellVehicle(vDef);
      if (!res.ok) return this.notifications.toast(res.error, 'error');
      this.notifications.toast(`Sold ${vDef.name} for 🪙 ${res.refund.toLocaleString()}`, 'info');
      this.inspectedCode = this.storage.state.selectedVehicleCode;
      this.onStateChange?.();
      this.render();
      this.previewCurrent();
    });

    document.getElementById('btn-select-car')?.addEventListener('click', () => {
      this.storage.state.selectedVehicleCode = vDef.code;
      this.storage.save();
      this.audio.playUiSound('click');
      this.notifications.toast(`${vDef.name} selected`, 'success');
      this.onStateChange?.();
      this.render();
    });

    document.getElementById('btn-test-drive')?.addEventListener('click', () => {
      this.storage.state.selectedVehicleCode = vDef.code;
      this.storage.save();
      document.getElementById('screen-garage')?.classList.add('hidden');
      document.getElementById('main-shell')?.classList.add('hidden');
      document.getElementById('race-hud')?.classList.remove('hidden');
      this.game.startSession({ mode: 'TEST_DRIVE', trackCode: 'modern-city', weather: 'SUNNY' });
    });

    if (!ownedEntry) return;

    document.querySelectorAll('.btn-upgrade').forEach((btn) => {
      btn.onclick = () => {
        const res = this.storage.upgradePart(vDef.code, btn.dataset.part);
        if (!res.ok) return this.notifications.toast(res.error, 'error');
        this.audio.playUiSound('unlock');
        this.notifications.toast(`Upgraded ${btn.dataset.part} to Level ${res.level}!`, 'success');
        this.onStateChange?.();
        this.render();
      };
    });

    const syncCustom = () => {
      this.storage.updateCustomization(vDef.code, {
        paintColor: document.getElementById('cust-paint')?.value,
        paintFinish: document.getElementById('cust-finish')?.value,
        vinylWrap: document.getElementById('cust-vinyl')?.value,
        wheelStyle: document.getElementById('cust-wheels')?.value,
        rimColor: document.getElementById('cust-rim')?.value,
        tireType: document.getElementById('cust-tires')?.value,
        spoilerStyle: document.getElementById('cust-spoiler')?.value,
        bodyKit: document.getElementById('cust-bodykit')?.value,
        neonColor: document.getElementById('cust-neon-color')?.value,
        neonEnabled: document.getElementById('cust-neon-on')?.checked,
        windowTint: parseFloat(document.getElementById('cust-tint')?.value || '0.35'),
        licensePlate: document.getElementById('cust-plate')?.value || 'APEX-01'
      });
      this.previewCurrent();
    };

    ['cust-paint', 'cust-finish', 'cust-vinyl', 'cust-wheels', 'cust-rim', 'cust-tires', 'cust-spoiler', 'cust-bodykit', 'cust-neon-color', 'cust-neon-on', 'cust-tint', 'cust-plate'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', syncCustom);
      document.getElementById(id)?.addEventListener('change', syncCustom);
    });
  }
}
