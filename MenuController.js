import { TRACKS_CATALOG } from '../config/tracksData.js';
import { WEATHER_MODES, AVATARS } from '../config/constants.js';
import { VEHICLES_CATALOG } from '../config/vehiclesData.js';

export class MenuController {
  constructor({ storage, api, game, audio, notifications, garage, settings, leaderboards, rewards, hud, multiplayer }) {
    this.storage = storage;
    this.api = api;
    this.game = game;
    this.audio = audio;
    this.notifications = notifications;
    this.garage = garage;
    this.settings = settings;
    this.leaderboards = leaderboards;
    this.rewards = rewards;
    this.hud = hud;
    this.multiplayer = multiplayer;

    this.activeScreen = 'home';
    this.selectedTrack = TRACKS_CATALOG[0].code;
    this.selectedWeather = 'SUNNY';
    this.selectedDifficulty = 'MEDIUM';
  }

  init() {
    this.bindNavigation();
    this.bindRaceLauncher();
    this.bindAuthAndProfile();
    this.bindMultiplayerLobby();
    this.bindPauseAndFinish();
    this.refreshHeaderStats();
    this.settings.applyAllLiveEffects();
    this.showScreen('home');
  }

  showScreen(name) {
    this.activeScreen = name;
    document.querySelectorAll('.sidebar .nav-btn[data-nav]').forEach((button) => {
      const isActive = button.dataset.nav === name;
      button.classList.toggle('nav-active', isActive);
      if (isActive) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    document.querySelectorAll('.app-screen').forEach((el) => el.classList.add('hidden'));
    document.getElementById(`screen-${name}`)?.classList.remove('hidden');

    if (name !== 'garage' && this.game.state === 'GARAGE_PREVIEW') {
      this.game.stopToMenu();
    }

    if (name === 'garage') this.garage.open();
    else if (name === 'settings') this.settings.render();
    else if (name === 'leaderboards') this.leaderboards.render();
    else if (name === 'daily-rewards') this.rewards.renderDailyRewards();
    else if (name === 'achievements') this.rewards.renderAchievements();
    else if (name === 'career') this.renderCareerStages();
    else if (name === 'profile') this.renderProfile();
    else if (name === 'multiplayer') this.openMultiplayerLobby();
  }

  refreshHeaderStats() {
    const u = this.storage.state.user;
    const avatar = AVATARS.find((a) => a.id === u.avatarId) || AVATARS[0];
    const el = (id) => document.getElementById(id);

    if (el('nav-username')) el('nav-username').textContent = u.username;
    if (el('nav-avatar')) el('nav-avatar').textContent = avatar.badge;
    if (el('nav-level')) el('nav-level').textContent = `Lv.${u.level}`;
    if (el('nav-coins')) el('nav-coins').textContent = `🪙 ${u.coins.toLocaleString()}`;
    if (el('nav-xp')) el('nav-xp').textContent = `⭐ ${u.xp.toLocaleString()} XP`;
    const car = VEHICLES_CATALOG.find((v) => v.code === this.storage.state.selectedVehicleCode) || VEHICLES_CATALOG[0];
    if (el('home-active-car')) el('home-active-car').textContent = `${car.name} (${car.category})`;
  }

  bindNavigation() {
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      const navigate = () => {
        this.audio.init();
        this.audio.playUiSound('click');
        const target = btn.dataset.nav;
        if (target === 'exit') {
          this.notifications.showModal({
            title: 'Exit Game Session',
            bodyHtml: '<p>Your local progress is saved automatically. Would you like to sync to Cloud or reset to the Welcome screen?</p>',
            actions: [
              { label: 'Stay in Menu', className: 'btn-primary' },
              {
                label: 'Sync & Return Home',
                className: 'btn-accent',
                onClick: () => {
                  this.api.syncCloudSave().catch(() => {});
                  this.showScreen('home');
                }
              }
            ]
          });
          return;
        }
        this.showScreen(target);
      };
      btn.addEventListener('click', navigate);
      if (btn.getAttribute('role') === 'button') {
        btn.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            navigate();
          }
        });
      }
    });

    document.getElementById('btn-theme-toggle')?.addEventListener('click', () => {
      const cur = this.storage.state.settings.account.themeMode;
      this.storage.state.settings.account.themeMode = cur === 'dark' ? 'light' : 'dark';
      this.storage.save();
      this.settings.applyAllLiveEffects();
    });
  }

  bindRaceLauncher() {
    const trackGrid = document.getElementById('play-track-grid');
    if (trackGrid) {
      trackGrid.innerHTML = TRACKS_CATALOG.map((t) => `
        <div class="track-card ${t.code === this.selectedTrack ? 'active' : ''}" data-track="${t.code}">
          <div class="track-card-top">
            <span class="badge">${t.environment}</span>
            <span class="badge">${t.difficulty}</span>
          </div>
          <h4>${t.name}</h4>
          <p class="muted">${t.lengthKm} km • ${t.lapsDefault} Laps</p>
        </div>
      `).join('');
      trackGrid.querySelectorAll('.track-card').forEach((card) => {
        card.onclick = () => {
          trackGrid.querySelectorAll('.track-card').forEach((c) => c.classList.remove('active'));
          card.classList.add('active');
          this.selectedTrack = card.dataset.track;
        };
      });
    }

    const weatherSel = document.getElementById('play-weather-select');
    if (weatherSel) {
      weatherSel.innerHTML = WEATHER_MODES.map((w) => `<option value="${w.id}">${w.label}</option>`).join('');
      weatherSel.onchange = () => { this.selectedWeather = weatherSel.value; };
    }

    const diffSel = document.getElementById('play-difficulty-select');
    if (diffSel) {
      diffSel.onchange = () => { this.selectedDifficulty = diffSel.value; };
    }

    document.querySelectorAll('[data-launch-mode]').forEach((btn) => {
      btn.onclick = () => {
        const mode = btn.dataset.launchMode;
        const trackCode = btn.dataset.track || this.selectedTrack;
        this.launchRace({
          mode,
          trackCode,
          weather: this.selectedWeather,
          difficulty: this.selectedDifficulty
        });
      };
    });
  }

  renderCareerStages() {
    const container = document.getElementById('career-stages-grid');
    if (!container) return;
    const stage = this.storage.state.user.careerStage || 1;

    container.innerHTML = TRACKS_CATALOG.map((t, idx) => {
      const stageNum = idx + 1;
      const unlocked = stage >= t.unlockCareerStage;
      return `
        <div class="career-card ${unlocked ? '' : 'locked'}">
          <div class="track-card-top">
            <span class="badge">Stage ${stageNum}</span>
            <span class="badge">${unlocked ? 'UNLOCKED' : `Requires Stage ${t.unlockCareerStage}`}</span>
          </div>
          <h4>${t.name}</h4>
          <p class="muted">${t.description}</p>
          <button class="btn btn-primary btn-career-race" data-track="${t.code}" ${unlocked ? '' : 'disabled'}>
            ${unlocked ? 'Start Career Race' : 'Locked'}
          </button>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.btn-career-race').forEach((btn) => {
      btn.onclick = () => this.launchRace({
        mode: 'CAREER',
        trackCode: btn.dataset.track,
        weather: this.selectedWeather,
        difficulty: 'MEDIUM'
      });
    });
  }

  launchRace({ mode, trackCode, weather, difficulty, isMultiplayer = false }) {
    document.getElementById('main-shell')?.classList.add('hidden');
    document.getElementById('race-hud')?.classList.remove('hidden');
    document.getElementById('finish-overlay')?.classList.add('hidden');
    document.getElementById('pause-overlay')?.classList.add('hidden');
    this.hud.applyHudSettings();
    this.game.startSession({ mode, trackCode, weather, difficulty, isMultiplayer });
  }

  bindAuthAndProfile() {
    document.getElementById('btn-open-auth')?.addEventListener('click', () => {
      this.notifications.showModal({
        title: 'Player Account & JWT Authentication',
        bodyHtml: `
          <div class="auth-tabs">
            <label>Username <input type="text" id="auth-user" placeholder="racer_one"></label>
            <label>Email (Register / Reset) <input type="email" id="auth-email" placeholder="racer@apexvelocity.io"></label>
            <label>Password <input type="password" id="auth-pass" placeholder="Password123!"></label>
          </div>
        `,
        actions: [
          {
            label: 'Login',
            className: 'btn-primary',
            close: false,
            onClick: async () => {
              const u = document.getElementById('auth-user').value.trim();
              const p = document.getElementById('auth-pass').value;
              try {
                await this.api.login(u, p);
                this.refreshHeaderStats();
                this.notifications.closeModal();
                this.notifications.toast(`Welcome back, ${this.storage.state.user.username}!`, 'success');
              } catch (err) {
                this.notifications.toast(`Login failed: ${err.message}`, 'error');
              }
            }
          },
          {
            label: 'Register',
            className: 'btn-accent',
            close: false,
            onClick: async () => {
              const u = document.getElementById('auth-user').value.trim();
              const e = document.getElementById('auth-email').value.trim();
              const p = document.getElementById('auth-pass').value;
              try {
                await this.api.register(u, e, p, this.storage.state.user.avatarId);
                this.refreshHeaderStats();
                this.notifications.closeModal();
                this.notifications.toast(`Account created! Welcome, ${u}!`, 'success');
              } catch (err) {
                this.notifications.toast(`Register failed: ${err.message}`, 'error');
              }
            }
          },
          {
            label: 'Guest Mode',
            close: false,
            onClick: async () => {
              try {
                await this.api.guestLogin();
              } catch {
                // Local guest works offline
              }
              this.refreshHeaderStats();
              this.notifications.closeModal();
              this.notifications.toast('Playing in Guest Mode', 'info');
            }
          },
          {
            label: 'Reset Password',
            close: false,
            onClick: async () => {
              const email = document.getElementById('auth-email').value.trim();
              try {
                const res = await this.api.requestPasswordReset(email);
                this.notifications.toast(`Reset token generated: ${res.resetToken}`, 'info', 6000);
              } catch (err) {
                this.notifications.toast(err.message, 'error');
              }
            }
          }
        ]
      });
    });
  }

  renderProfile() {
    const u = this.storage.state.user;
    const statsEl = document.getElementById('profile-stats-grid');
    const histEl = document.getElementById('profile-history-list');
    const friendsEl = document.getElementById('profile-friends-list');

    if (statsEl) {
      statsEl.innerHTML = `
        <div class="stat-bar"><span>Player</span><strong>${u.username}</strong></div>
        <div class="stat-bar"><span>Level & XP</span><strong>Lv.${u.level} (${u.xp.toLocaleString()} XP)</strong></div>
        <div class="stat-bar"><span>Total Races</span><strong>${u.totalRaces}</strong></div>
        <div class="stat-bar"><span>Total Wins</span><strong>${u.totalWins}</strong></div>
        <div class="stat-bar"><span>Win Rate</span><strong>${u.totalRaces ? Math.round((u.totalWins / u.totalRaces) * 100) : 0}%</strong></div>
        <div class="stat-bar"><span>Drift Score</span><strong>${u.totalDriftScore.toLocaleString()}</strong></div>
        <div class="stat-bar"><span>Distance Driven</span><strong>${u.totalDistanceKm.toFixed(1)} km</strong></div>
        <div class="stat-bar"><span>Career Stage</span><strong>Stage ${u.careerStage}</strong></div>
      `;
    }

    if (histEl) {
      const hist = this.storage.state.raceHistory;
      histEl.innerHTML = hist.length
        ? hist.slice(0, 12).map((r) => `
          <div class="history-row">
            <span><strong>${r.mode}</strong> • ${r.trackCode}</span>
            <span>P${r.position}/${r.totalRacers} • ${(r.totalTimeMs / 1000).toFixed(2)}s • +🪙${r.coinsEarned}</span>
          </div>
        `).join('')
        : '<p class="muted">No races completed yet. Hit the track!</p>';
    }

    if (friendsEl) {
      friendsEl.innerHTML = this.storage.state.friends.map((f) => `<span class="chip">${f}</span>`).join('');
      document.getElementById('btn-add-friend')?.addEventListener('click', () => {
        const inp = document.getElementById('input-add-friend');
        const name = inp?.value.trim();
        if (name && !this.storage.state.friends.includes(name)) {
          this.storage.state.friends.push(name);
          this.storage.save();
          inp.value = '';
          this.renderProfile();
          this.notifications.toast(`Added ${name} to friends`, 'success');
        }
      });
    }
  }

  async openMultiplayerLobby() {
    const statusEl = document.getElementById('mp-status');
    try {
      await this.multiplayer.connect();
      if (statusEl) statusEl.textContent = 'Connected to Real-Time Server';
      const res = await this.multiplayer.listRooms();
      this.renderPublicRooms(res.rooms || []);
    } catch {
      if (statusEl) statusEl.textContent = 'Multiplayer server offline (start multiplayer service on port 3001)';
    }
  }

  renderPublicRooms(rooms) {
    const listEl = document.getElementById('mp-rooms-list');
    if (!listEl) return;
    listEl.innerHTML = rooms.length
      ? rooms.map((r) => `
        <div class="history-row">
          <div>
            <strong>${r.roomName}</strong> <span class="badge">${r.roomCode}</span>
            <small class="muted"> • ${r.trackCode} • ${r.playerCount}/${r.maxPlayers}</small>
          </div>
          <div>
            <button class="btn btn-sm btn-primary btn-mp-join" data-code="${r.roomCode}">Join</button>
            <button class="btn btn-sm btn-mp-spec" data-code="${r.roomCode}">Spectate</button>
          </div>
        </div>
      `).join('')
      : '<p class="muted">No active public rooms. Create one or join Matchmaking!</p>';

    listEl.querySelectorAll('.btn-mp-join').forEach((b) => {
      b.onclick = () => this.multiplayer.joinRoom(b.dataset.code, false);
    });
    listEl.querySelectorAll('.btn-mp-spec').forEach((b) => {
      b.onclick = () => this.multiplayer.joinRoom(b.dataset.code, true);
    });
  }

  bindMultiplayerLobby() {
    document.getElementById('btn-mp-create')?.addEventListener('click', async () => {
      const name = document.getElementById('mp-room-name')?.value || `${this.storage.state.user.username}'s Lobby`;
      const type = document.getElementById('mp-room-type')?.value || 'PUBLIC';
      const res = await this.multiplayer.createRoom({
        roomName: name,
        roomType: type,
        trackCode: this.selectedTrack,
        weather: this.selectedWeather,
        vehicle: { code: this.storage.state.selectedVehicleCode }
      });
      if (res?.ok) this.notifications.toast(`Room created: ${res.room.roomCode}`, 'success');
    });

    document.getElementById('btn-mp-join-code')?.addEventListener('click', async () => {
      const code = document.getElementById('mp-join-code-input')?.value.trim();
      if (!code) return;
      const res = await this.multiplayer.joinRoom(code, false);
      if (!res?.ok) this.notifications.toast(res?.error || 'Could not join room', 'error');
    });

    document.getElementById('btn-mp-matchmaking')?.addEventListener('click', async () => {
      const res = await this.multiplayer.findMatch(this.selectedTrack);
      if (res?.queued) this.notifications.toast(`In matchmaking queue (Position #${res.position})`, 'info');
    });

    document.getElementById('btn-mp-start')?.addEventListener('click', async () => {
      const res = await this.multiplayer.startRace();
      if (res && !res.ok) this.notifications.toast(res.error, 'warning');
    });

    document.getElementById('btn-mp-chat-send')?.addEventListener('click', () => {
      const inp = document.getElementById('mp-chat-input');
      if (inp?.value.trim()) {
        this.multiplayer.sendChat(inp.value.trim());
        inp.value = '';
      }
    });

    this.multiplayer.on('lobbyUpdated', (d) => this.renderPublicRooms(d.rooms || []));
    this.multiplayer.on('roomJoined', (d) => this.renderActiveRoom(d.room));
    this.multiplayer.on('roomUpdated', (d) => this.renderActiveRoom(d.room));
    this.multiplayer.on('matchFound', (d) => this.renderActiveRoom(d.room));
    this.multiplayer.on('chatMessage', (msg) => {
      const box = document.getElementById('mp-chat-log');
      if (box) {
        box.innerHTML += `<div><strong>${msg.username}:</strong> ${msg.message}</div>`;
        box.scrollTop = box.scrollHeight;
      }
    });
    this.multiplayer.on('raceStart', (d) => {
      this.launchRace({
        mode: 'MULTIPLAYER',
        trackCode: d.trackCode || this.selectedTrack,
        weather: d.weather || this.selectedWeather,
        isMultiplayer: true
      });
    });
    this.multiplayer.on('raceSnapshot', (d) => {
      this.game.updateRemotePlayers(d.players);
    });
  }

  renderActiveRoom(room) {
    const el = document.getElementById('mp-active-room');
    if (!el || !room) return;
    el.classList.remove('hidden');
    document.getElementById('mp-active-room-title').textContent = `${room.roomName} [${room.roomCode}] (${room.roomType})`;
    document.getElementById('mp-active-players').innerHTML = room.players.map((p) => `
      <span class="chip">${p.username} ${p.ready ? '✓' : ''}</span>
    `).join('');
  }

  bindPauseAndFinish() {
    document.getElementById('btn-pause-resume')?.addEventListener('click', () => this.game.togglePause());
    document.getElementById('btn-pause-restart')?.addEventListener('click', () => {
      document.getElementById('pause-overlay')?.classList.add('hidden');
      this.launchRace({ mode: this.game.mode, trackCode: this.game.trackDef.code, weather: this.game.weather.currentWeather, difficulty: this.selectedDifficulty });
    });
    document.getElementById('btn-pause-exit')?.addEventListener('click', () => this.exitRaceToMenu());
    document.getElementById('btn-hud-pause')?.addEventListener('click', () => this.game.togglePause());
    document.getElementById('btn-hud-cam')?.addEventListener('click', () => this.game.cameraSystem.cycleMode());

    document.getElementById('btn-finish-replay')?.addEventListener('click', () => {
      document.getElementById('finish-overlay')?.classList.add('hidden');
      this.game.startReplay();
    });
    document.getElementById('btn-finish-menu')?.addEventListener('click', () => this.exitRaceToMenu());

    this.game.raceFinishListener = ({ summary, recorded }) => {
      this.refreshHeaderStats();
      const overlay = document.getElementById('finish-overlay');
      const details = document.getElementById('finish-details');
      if (details) {
        details.innerHTML = `
          <div class="stats-grid">
            <div class="stat-bar"><span>Final Position</span><strong>P${summary.position} / ${summary.totalRacers}</strong></div>
            <div class="stat-bar"><span>Total Time</span><strong>${(summary.totalTimeMs / 1000).toFixed(2)}s</strong></div>
            <div class="stat-bar"><span>Best Lap</span><strong>${(summary.bestLapMs / 1000).toFixed(2)}s</strong></div>
            <div class="stat-bar"><span>Drift Score</span><strong>${summary.driftScore.toLocaleString()}</strong></div>
            <div class="stat-bar"><span>Coins Earned</span><strong>+🪙 ${recorded.coinsEarned.toLocaleString()}</strong></div>
            <div class="stat-bar"><span>XP Earned</span><strong>+⭐ ${recorded.xpEarned.toLocaleString()}</strong></div>
          </div>
        `;
      }
      overlay?.classList.remove('hidden');
    };
  }

  exitRaceToMenu() {
    this.game.stopToMenu();
    document.getElementById('pause-overlay')?.classList.add('hidden');
    document.getElementById('finish-overlay')?.classList.add('hidden');
    document.getElementById('race-hud')?.classList.add('hidden');
    document.getElementById('main-shell')?.classList.remove('hidden');
    this.refreshHeaderStats();
    this.showScreen('home');
  }
}
