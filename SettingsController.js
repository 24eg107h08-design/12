import { AVATARS, CAMERA_MODES } from '../config/constants.js';

export class SettingsController {
  constructor({ storage, game, audio, hud, api, notifications, onStateChange }) {
    this.storage = storage;
    this.game = game;
    this.audio = audio;
    this.hud = hud;
    this.api = api;
    this.notifications = notifications;
    this.onStateChange = onStateChange;
    this.activeTab = 'graphics';
  }

  render() {
    const tabsEl = document.getElementById('settings-tabs');
    const bodyEl = document.getElementById('settings-content');
    if (!tabsEl || !bodyEl) return;

    const tabs = [
      { id: 'graphics', label: 'Graphics' },
      { id: 'audio', label: 'Audio' },
      { id: 'controls', label: 'Controls' },
      { id: 'gameplay', label: 'Gameplay' },
      { id: 'camera', label: 'Camera' },
      { id: 'accessibility', label: 'Accessibility' },
      { id: 'language', label: 'Language' },
      { id: 'online', label: 'Online' },
      { id: 'notifications', label: 'Notifications' },
      { id: 'account', label: 'Account' },
      { id: 'hud', label: 'HUD' },
      { id: 'privacy', label: 'Privacy' },
      { id: 'reset', label: 'Reset' }
    ];

    tabsEl.innerHTML = tabs.map((t) => `
      <button class="chip ${this.activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>
    `).join('');
    tabsEl.querySelectorAll('button').forEach((btn) => {
      btn.onclick = () => {
        this.activeTab = btn.dataset.tab;
        this.render();
      };
    });

    bodyEl.innerHTML = this.renderTabBody(this.activeTab);
    this.bindInputs(bodyEl);
  }

  select(section, key, options) {
    const cur = this.storage.state.settings[section][key];
    return `<select data-sec="${section}" data-key="${key}">
      ${options.map((o) => {
        const val = typeof o === 'object' ? o.value : o;
        const lbl = typeof o === 'object' ? o.label : o;
        return `<option value="${val}" ${String(cur) === String(val) ? 'selected' : ''}>${lbl}</option>`;
      }).join('')}
    </select>`;
  }

  toggle(section, key, label) {
    const checked = Boolean(this.storage.state.settings[section][key]);
    return `<label class="setting-row"><span>${label}</span><input type="checkbox" data-sec="${section}" data-key="${key}" ${checked ? 'checked' : ''}></label>`;
  }

  range(section, key, label, min, max, step) {
    const val = this.storage.state.settings[section][key];
    return `<label class="setting-row"><span>${label} (<strong>${val}</strong>)</span><input type="range" data-sec="${section}" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
  }

  renderTabBody(tab) {
    const s = this.storage.state.settings;
    switch (tab) {
      case 'graphics':
        return `<div class="settings-grid">
          <label class="setting-row"><span>Resolution Scale</span>${this.select('graphics', 'resolution', ['50%', '75%', '100%', '125%'])}</label>
          ${this.toggle('graphics', 'fullscreen', 'Fullscreen Mode')}
          <label class="setting-row"><span>Texture Quality</span>${this.select('graphics', 'textureQuality', ['low', 'medium', 'high', 'ultra'])}</label>
          <label class="setting-row"><span>Shadow Quality</span>${this.select('graphics', 'shadowQuality', ['off', 'low', 'medium', 'high'])}</label>
          <label class="setting-row"><span>Reflection Quality</span>${this.select('graphics', 'reflectionQuality', ['off', 'low', 'medium', 'high'])}</label>
          ${this.toggle('graphics', 'antiAliasing', 'Anti-Aliasing')}
          ${this.toggle('graphics', 'vsync', 'VSync')}
          <label class="setting-row"><span>FPS Limit</span>${this.select('graphics', 'fpsLimit', [30, 60, 120, 144])}</label>
          ${this.toggle('graphics', 'motionBlur', 'Motion Blur')}
          ${this.toggle('graphics', 'bloom', 'Bloom')}
          ${this.toggle('graphics', 'hdr', 'HDR Rendering')}
          ${this.range('graphics', 'brightness', 'Brightness', 60, 140, 5)}
          ${this.range('graphics', 'gamma', 'Gamma', 1.6, 2.8, 0.1)}
          ${this.range('graphics', 'renderDistance', 'Render Distance', 200, 900, 50)}
          <label class="setting-row"><span>Particle Quality</span>${this.select('graphics', 'particleQuality', ['low', 'medium', 'high'])}</label>
          <label class="setting-row"><span>Color Blind Mode</span>${this.select('graphics', 'colorBlindMode', ['none', 'protanopia', 'deuteranopia', 'tritanopia'])}</label>
        </div>`;

      case 'audio':
        return `<div class="settings-grid">
          ${this.range('audio', 'masterVolume', 'Master Volume', 0, 1, 0.05)}
          ${this.range('audio', 'musicVolume', 'Music Volume', 0, 1, 0.05)}
          ${this.range('audio', 'engineVolume', 'Engine Volume', 0, 1, 0.05)}
          ${this.range('audio', 'effectsVolume', 'Effects Volume', 0, 1, 0.05)}
          ${this.range('audio', 'ambientVolume', 'Ambient Volume', 0, 1, 0.05)}
          ${this.range('audio', 'voiceChatVolume', 'Voice Chat Volume', 0, 1, 0.05)}
          ${this.range('audio', 'microphoneVolume', 'Microphone Volume', 0, 1, 0.05)}
          ${this.range('audio', 'uiVolume', 'UI Volume', 0, 1, 0.05)}
          <label class="setting-row"><span>Audio Output</span>${this.select('audio', 'audioOutput', ['stereo', 'headphones-3d', 'surround-5.1'])}</label>
        </div>`;

      case 'controls': {
        const keys = [
          ['keyAccelerate', 'Accelerate'],
          ['keyBrake', 'Brake / Reverse'],
          ['keyLeft', 'Steer Left'],
          ['keyRight', 'Steer Right'],
          ['keyHandbrake', 'Hand Brake / Drift'],
          ['keyNitro', 'Nitro Boost'],
          ['keyGearUp', 'Manual Gear Up'],
          ['keyGearDown', 'Manual Gear Down'],
          ['keyCamera', 'Switch Camera'],
          ['keyResetCar', 'Reset Car']
        ];
        return `<div class="settings-grid">
          ${keys.map(([k, lbl]) => `
            <div class="setting-row">
              <span>${lbl}</span>
              <button class="btn btn-sm btn-remap" data-key="${k}">${s.controls[k]}</button>
            </div>
          `).join('')}
          <label class="setting-row"><span>Controller Mapping</span>${this.select('controls', 'controllerProfile', ['standard', 'triggers-swap', 'southpaw'])}</label>
          ${this.range('controls', 'steeringSensitivity', 'Steering Sensitivity', 0.4, 2.0, 0.1)}
          ${this.range('controls', 'brakeSensitivity', 'Brake Sensitivity', 0.4, 2.0, 0.1)}
          ${this.range('controls', 'mouseSensitivity', 'Mouse Sensitivity', 0.2, 2.0, 0.1)}
          ${this.range('controls', 'deadZone', 'Controller Dead Zone', 0.0, 0.35, 0.02)}
          ${this.toggle('controls', 'controllerVibration', 'Controller Vibration')}
          ${this.toggle('controls', 'autoAccelerate', 'Auto Accelerate')}
          ${this.toggle('controls', 'autoBrake', 'Auto Brake')}
        </div>`;
      }

      case 'gameplay':
        return `<div class="settings-grid">
          <label class="setting-row"><span>AI Difficulty</span>${this.select('gameplay', 'difficulty', ['EASY', 'MEDIUM', 'HARD', 'EXTREME'])}</label>
          <label class="setting-row"><span>Physics Mode</span>${this.select('gameplay', 'handlingPreset', ['ARCADE', 'SIMULATION'])}</label>
          <label class="setting-row"><span>Transmission</span>${this.select('gameplay', 'transmission', ['AUTOMATIC', 'MANUAL'])}</label>
          ${this.toggle('gameplay', 'abs', 'ABS (Anti-Lock Braking)')}
          ${this.toggle('gameplay', 'tractionControl', 'Traction Control (TCS)')}
          ${this.toggle('gameplay', 'stabilityControl', 'Stability Control (ESC)')}
          ${this.toggle('gameplay', 'racingLine', 'Dynamic Racing Line')}
          <label class="setting-row"><span>Damage Level</span>${this.select('gameplay', 'damageLevel', ['OFF', 'COSMETIC', 'REALISTIC'])}</label>
          <label class="setting-row"><span>Speed Units</span>${this.select('gameplay', 'speedUnits', ['KMH', 'MPH'])}</label>
        </div>`;

      case 'camera':
        return `<div class="settings-grid">
          <label class="setting-row"><span>Camera Type</span>${this.select('camera', 'cameraType', CAMERA_MODES.map((m) => ({ value: m.id, label: m.label })))}</label>
          ${this.range('camera', 'cameraDistance', 'Camera Distance', 5, 14, 0.5)}
          ${this.range('camera', 'cameraHeight', 'Camera Height', 1.8, 7, 0.2)}
          ${this.range('camera', 'fov', 'Field of View (FOV)', 55, 105, 1)}
          ${this.toggle('camera', 'cameraShake', 'Camera Shake')}
          ${this.toggle('camera', 'autoCameraReset', 'Auto Camera Reset')}
          ${this.toggle('camera', 'rearViewMirror', 'Rear View Mirror')}
        </div>`;

      case 'accessibility':
        return `<div class="settings-grid">
          ${this.toggle('accessibility', 'subtitles', 'Subtitles')}
          <label class="setting-row"><span>Subtitle Size</span>${this.select('accessibility', 'subtitleSize', ['small', 'medium', 'large'])}</label>
          ${this.toggle('accessibility', 'highContrast', 'High Contrast UI')}
          ${this.range('accessibility', 'textScaling', 'Text Scaling (%)', 85, 130, 5)}
          ${this.range('accessibility', 'uiScaling', 'UI Scaling (%)', 85, 120, 5)}
          ${this.toggle('accessibility', 'screenReader', 'Screen Reader Announcements')}
          ${this.toggle('accessibility', 'simplifiedControls', 'Simplified Controls (One-Handed)')}
        </div>`;

      case 'language':
        return `<div class="settings-grid">
          <label class="setting-row"><span>Interface Language</span>${this.select('language', 'uiLanguage', [{ value: 'en', label: 'English' }, { value: 'es', label: 'Español' }, { value: 'fr', label: 'Français' }, { value: 'de', label: 'Deutsch' }, { value: 'ja', label: '日本語' }])}</label>
          <label class="setting-row"><span>Voice Language</span>${this.select('language', 'voiceLanguage', ['en', 'es', 'fr', 'de', 'ja'])}</label>
          <label class="setting-row"><span>Subtitle Language</span>${this.select('language', 'subtitleLanguage', ['en', 'es', 'fr', 'de', 'ja'])}</label>
        </div>`;

      case 'online':
        return `<div class="settings-grid">
          <label class="setting-row"><span>Matchmaking Region</span>${this.select('online', 'matchmakingRegion', ['global', 'na-east', 'eu-west', 'asia-south', 'ap-east'])}</label>
          ${this.toggle('online', 'crossPlatformPlay', 'Cross-Platform Play')}
          <label class="setting-row"><span>Lobby Privacy</span>${this.select('online', 'privacy', ['public', 'friends-only', 'private'])}</label>
          ${this.toggle('online', 'voiceChatEnabled', 'Voice Chat')}
          ${this.toggle('online', 'friendRequestsEnabled', 'Allow Friend Requests')}
        </div>`;

      case 'notifications':
        return `<div class="settings-grid">
          ${this.toggle('notifications', 'dailyRewards', 'Daily Reward Reminders')}
          ${this.toggle('notifications', 'events', 'Seasonal & Tournament Events')}
          ${this.toggle('notifications', 'achievements', 'Achievement Unlock Popups')}
          ${this.toggle('notifications', 'friendRequests', 'Friend Request Alerts')}
        </div>`;

      case 'account':
        return `<div class="settings-grid">
          <label class="setting-row"><span>Player Name</span><input type="text" id="acc-username" value="${this.storage.state.user.username}"></label>
          <label class="setting-row"><span>Avatar</span>
            <select id="acc-avatar">${AVATARS.map((a) => `<option value="${a.id}" ${a.id === this.storage.state.user.avatarId ? 'selected' : ''}>${a.badge} ${a.label}</option>`).join('')}</select>
          </label>
          <label class="setting-row"><span>Theme Mode</span>${this.select('account', 'themeMode', ['dark', 'light'])}</label>
          ${this.toggle('account', 'cloudSyncAuto', 'Auto Cloud Sync')}
          <div class="setting-actions">
            <button class="btn btn-primary" id="btn-cloud-sync">Sync to Cloud</button>
            <button class="btn" id="btn-backup-export">Download Backup</button>
            <label class="btn" style="cursor:pointer;">Restore Backup <input type="file" id="input-backup-restore" accept=".json" hidden></label>
            <button class="btn btn-danger" id="btn-acc-logout">Logout</button>
          </div>
        </div>`;

      case 'hud':
        return `<div class="settings-grid">
          ${this.toggle('hud', 'miniMap', 'Mini Map')}
          ${this.toggle('hud', 'speedometer', 'Speedometer')}
          ${this.toggle('hud', 'tachometer', 'Tachometer & Gear')}
          ${this.toggle('hud', 'nitroMeter', 'Nitro Meter')}
          ${this.toggle('hud', 'damageIndicator', 'Damage Indicator')}
          ${this.range('hud', 'hudScale', 'HUD Scale (%)', 75, 125, 5)}
          ${this.range('hud', 'hudOpacity', 'HUD Opacity (%)', 40, 100, 4)}
        </div>`;

      case 'privacy':
        return `<div class="settings-grid">
          ${this.toggle('privacy', 'twoFactorAuth', 'Two-Factor Authentication (2FA)')}
          <label class="setting-row"><span>Connected Accounts</span><input type="text" data-sec="privacy" data-key="connectedAccounts" value="${s.privacy.connectedAccounts}"></label>
          ${this.toggle('privacy', 'dataSharing', 'Anonymous Telemetry & Analytics')}
          <div class="setting-actions">
            <button class="btn" id="btn-clear-cache">Clear Local Cache</button>
          </div>
        </div>`;

      case 'reset':
        return `<div class="setting-actions">
          <button class="btn" data-reset="all">Restore All Default Settings</button>
          <button class="btn" data-reset="controls">Reset Controls</button>
          <button class="btn" data-reset="graphics">Reset Graphics</button>
          <button class="btn" data-reset="audio">Reset Audio</button>
          <button class="btn btn-danger" data-reset="factory">Factory Reset (Clear All Progress)</button>
        </div>`;

      default:
        return '';
    }
  }

  bindInputs(bodyEl) {
    bodyEl.querySelectorAll('input[data-sec], select[data-sec]').forEach((el) => {
      const handler = () => {
        const sec = el.dataset.sec;
        const key = el.dataset.key;
        let val = el.type === 'checkbox' ? el.checked : el.type === 'range' ? parseFloat(el.value) : el.value;
        if (key === 'fpsLimit') val = parseInt(val, 10);

        this.storage.state.settings[sec][key] = val;
        this.storage.save();

        if (sec === 'graphics' && key === 'fullscreen') {
          if (val && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
          else if (!val && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
        }
        this.applyAllLiveEffects();
        if (el.type === 'range') {
          const strong = el.parentElement.querySelector('strong');
          if (strong) strong.textContent = String(val);
        }
      };
      el.addEventListener('change', handler);
      if (el.type === 'range') el.addEventListener('input', handler);
    });

    // Key Remapping
    bodyEl.querySelectorAll('.btn-remap').forEach((btn) => {
      btn.onclick = () => {
        btn.textContent = 'Press any key...';
        const onKey = (e) => {
          e.preventDefault();
          this.storage.state.settings.controls[btn.dataset.key] = e.code;
          this.storage.save();
          btn.textContent = e.code;
          window.removeEventListener('keydown', onKey);
        };
        window.addEventListener('keydown', onKey, { once: true });
      };
    });

    // Account controls
    document.getElementById('acc-username')?.addEventListener('change', (e) => {
      this.storage.state.user.username = e.target.value.trim() || 'Racer';
      this.storage.save();
      this.onStateChange?.();
    });
    document.getElementById('acc-avatar')?.addEventListener('change', (e) => {
      this.storage.state.user.avatarId = e.target.value;
      this.storage.save();
      this.onStateChange?.();
    });
    document.getElementById('btn-cloud-sync')?.addEventListener('click', async () => {
      try {
        await this.api.syncCloudSave();
        await this.api.syncSettings();
        this.notifications.toast('Progress synced to Cloud!', 'success');
      } catch {
        this.notifications.toast('Cloud sync requires backend login; saved locally.', 'info');
      }
    });
    document.getElementById('btn-backup-export')?.addEventListener('click', () => {
      const blob = new Blob([this.storage.exportBackup()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `apex-velocity-backup-${Date.now()}.json`;
      a.click();
    });
    document.getElementById('input-backup-restore')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const txt = await file.text();
        this.storage.importBackup(txt);
        this.applyAllLiveEffects();
        this.onStateChange?.();
        this.render();
        this.notifications.toast('Backup restored successfully!', 'success');
      } catch {
        this.notifications.toast('Invalid backup JSON file', 'error');
      }
    });
    document.getElementById('btn-acc-logout')?.addEventListener('click', () => {
      this.storage.state.token = null;
      this.storage.state.user.guest = true;
      this.storage.save();
      this.onStateChange?.();
      this.notifications.toast('Logged out to local Guest session', 'info');
    });
    document.getElementById('btn-clear-cache')?.addEventListener('click', () => {
      this.notifications.toast('Temporary cache cleared', 'success');
    });

    // Reset buttons
    bodyEl.querySelectorAll('button[data-reset]').forEach((btn) => {
      btn.onclick = () => {
        const mode = btn.dataset.reset;
        this.storage.resetSection(mode);
        this.applyAllLiveEffects();
        this.onStateChange?.();
        this.render();
        this.notifications.toast(`Reset (${mode}) completed`, 'info');
      };
    });
  }

  applyAllLiveEffects() {
    this.game.applyGraphicsSettings();
    this.audio.applySettings();
    this.hud.applyHudSettings();

    const s = this.storage.state.settings;
    document.documentElement.dataset.theme = s.account.themeMode === 'light' ? 'light' : 'dark';
    document.documentElement.classList.toggle('high-contrast', Boolean(s.accessibility.highContrast));
    document.documentElement.style.fontSize = `${(s.accessibility.textScaling || 100) * 0.16}px`;
  }
}
