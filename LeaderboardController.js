export class LeaderboardController {
  constructor({ storage, api }) {
    this.storage = storage;
    this.api = api;
    this.period = 'GLOBAL';
  }

  async render() {
    const tabsEl = document.getElementById('leaderboard-tabs');
    const bodyEl = document.getElementById('leaderboard-table-body');
    if (!tabsEl || !bodyEl) return;

    const periods = [
      { id: 'GLOBAL', label: 'Global Rankings' },
      { id: 'WEEKLY', label: 'Weekly Rankings' },
      { id: 'MONTHLY', label: 'Monthly Rankings' },
      { id: 'FRIENDS', label: 'Friends Rankings' }
    ];

    tabsEl.innerHTML = periods.map((p) => `
      <button class="chip ${this.period === p.id ? 'active' : ''}" data-period="${p.id}">${p.label}</button>
    `).join('');
    tabsEl.querySelectorAll('button').forEach((btn) => {
      btn.onclick = () => {
        this.period = btn.dataset.period;
        this.render();
      };
    });

    let rows = [];
    try {
      const apiRows = this.period === 'FRIENDS'
        ? await this.api.getFriendsLeaderboards()
        : await this.api.getLeaderboards(this.period);
      if (Array.isArray(apiRows) && apiRows.length > 0) {
        rows = apiRows.map((r) => ({
          player: r.user?.username || 'Racer',
          track: r.track?.name || 'Circuit',
          vehicle: r.vehicle?.name || 'Car',
          timeMs: r.bestTimeMs,
          score: r.score
        }));
      }
    } catch {
      // Fallback to local + simulated global rankings when backend is offline
    }

    if (rows.length === 0) {
      const me = this.storage.state.user;
      const myScore = me.totalWins * 2500 + me.totalDriftScore + me.xp;
      const myBest = Object.values(this.storage.state.bestTimesMs)[0] || 74210;
      const base = [
        { player: 'HyperionMaster', track: 'Neon Midnight Bay', vehicle: 'Apex F1-Zero', timeMs: 61420, score: 48200 },
        { player: 'NeonShadow', track: 'Metro Skyline Circuit', vehicle: 'Hyperion Apex', timeMs: 65890, score: 39400 },
        { player: 'ApexKing', track: 'Alpine Frost Peak', vehicle: 'Valkyrie V12', timeMs: 69110, score: 31500 },
        { player: 'TurboValkyrie', track: 'Red Canyon Mirage', vehicle: 'Volt Pulse EV', timeMs: 71340, score: 26800 },
        { player: me.username, track: 'Personal Best', vehicle: this.storage.state.selectedVehicleCode, timeMs: myBest, score: myScore }
      ];
      rows = (this.period === 'FRIENDS'
        ? base.filter((r) => this.storage.state.friends.includes(r.player) || r.player === me.username)
        : base
      ).sort((a, b) => b.score - a.score);
    }

    bodyEl.innerHTML = rows.map((r, i) => `
      <tr>
        <td>#${i + 1}</td>
        <td><strong>${r.player}</strong></td>
        <td>${r.track}</td>
        <td>${r.vehicle}</td>
        <td>${(r.timeMs / 1000).toFixed(2)}s</td>
        <td>${r.score.toLocaleString()}</td>
      </tr>
    `).join('');
  }
}
