import { API_BASE_URL } from '../config/constants.js';

/**
 * REST API Client communicating with the Spring Boot backend.
 * Automatically attaches JWT Bearer tokens and degrades gracefully in offline/guest mode.
 */
export class ApiClient {
  constructor(storage) {
    this.storage = storage;
    this.online = false;
  }

  async request(path, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };

    const token = this.storage.state.token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    try {
      const res = await fetch(`${API_BASE_URL}${path}`, {
        ...options,
        headers,
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      this.online = true;

      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (!res.ok) {
        throw new Error(data.message || data.error || `HTTP ${res.status}`);
      }
      return data;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError' || err.message?.includes('Failed to fetch')) {
        this.online = false;
      }
      throw err;
    }
  }

  async login(username, password) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });
    this.applyAuthResponse(data);
    return data;
  }

  async register(username, email, password, avatarId) {
    const data = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password, avatarId })
    });
    this.applyAuthResponse(data);
    return data;
  }

  async guestLogin() {
    const data = await this.request('/auth/guest', { method: 'POST' });
    this.applyAuthResponse(data);
    return data;
  }

  async requestPasswordReset(email) {
    return this.request('/auth/password-reset/request', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  }

  async confirmPasswordReset(token, newPassword) {
    return this.request('/auth/password-reset/confirm', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword })
    });
  }

  async syncCloudSave() {
    if (!this.storage.state.token) return null;
    const payload = this.storage.exportBackup();
    return this.request('/cloud-saves', {
      method: 'PUT',
      body: JSON.stringify({
        slotName: 'cloud-main',
        saveData: payload,
        checksum: String(payload.length)
      })
    });
  }

  async fetchCloudSave() {
    if (!this.storage.state.token) return [];
    return this.request('/cloud-saves');
  }

  async recordRace(payload) {
    if (!this.storage.state.token) return null;
    return this.request('/races/record', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  async getLeaderboards(period = 'GLOBAL') {
    return this.request(`/leaderboards?period=${encodeURIComponent(period)}`);
  }

  async getFriendsLeaderboards() {
    if (!this.storage.state.token) return [];
    return this.request('/leaderboards/friends');
  }

  async syncSettings() {
    if (!this.storage.state.token) return null;
    return this.request('/settings', {
      method: 'PUT',
      body: JSON.stringify({ settingsJson: JSON.stringify(this.storage.state.settings) })
    });
  }

  applyAuthResponse(data) {
    if (data?.accessToken) {
      this.storage.state.token = data.accessToken;
      this.storage.state.refreshToken = data.refreshToken;
      if (data.user) {
        this.storage.state.user = { ...this.storage.state.user, ...data.user };
      }
      this.storage.save();
    }
  }
}
