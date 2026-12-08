import { ACHIEVEMENTS_CATALOG, DAILY_REWARDS_PLAN } from '../config/achievementsData.js';

export class RewardsController {
  constructor({ storage, audio, notifications, onStateChange }) {
    this.storage = storage;
    this.audio = audio;
    this.notifications = notifications;
    this.onStateChange = onStateChange;
  }

  renderDailyRewards() {
    const grid = document.getElementById('daily-rewards-grid');
    const streakEl = document.getElementById('daily-streak-label');
    if (!grid) return;

    const dr = this.storage.state.dailyRewards;
    if (streakEl) streakEl.textContent = `Current Streak: ${dr.streak} Day(s)`;

    const nextDay = (dr.streak % 7) + 1;
    grid.innerHTML = DAILY_REWARDS_PLAN.map((item) => {
      const claimed = dr.claimedDays.includes(item.day) && item.day <= dr.streak;
      const isNext = item.day === nextDay;
      return `
        <div class="reward-card ${claimed ? 'claimed' : ''} ${isNext ? 'highlight' : ''}">
          <div class="reward-day">Day ${item.day}</div>
          <div class="reward-icon">${item.icon}</div>
          <h4>${item.title}</h4>
          <span class="badge">${claimed ? 'CLAIMED' : isNext ? 'READY' : 'LOCKED'}</span>
        </div>
      `;
    }).join('');

    const claimBtn = document.getElementById('btn-claim-daily');
    if (claimBtn) {
      claimBtn.onclick = () => {
        const res = this.storage.claimDailyReward(DAILY_REWARDS_PLAN);
        if (!res.ok) return this.notifications.toast(res.error, 'warning');
        this.audio.playUiSound('unlock');
        this.notifications.toast(`Claimed Day ${res.reward.day}: ${res.summary}`, 'success');
        this.onStateChange?.();
        this.renderDailyRewards();
      };
    }
  }

  renderAchievements() {
    const grid = document.getElementById('achievements-grid');
    if (!grid) return;

    grid.innerHTML = ACHIEVEMENTS_CATALOG.map((ach) => {
      const prog = this.storage.state.achievements[ach.code] || { progress: 0, unlocked: false };
      const pct = Math.min(100, Math.round((prog.progress / ach.target) * 100));
      return `
        <div class="achievement-card ${prog.unlocked ? 'unlocked' : ''}">
          <div class="ach-icon">${ach.icon}</div>
          <div class="ach-body">
            <div class="ach-head">
              <h4>${ach.title}</h4>
              <span class="badge ${prog.unlocked ? 'badge-success' : ''}">${prog.unlocked ? 'UNLOCKED' : `${pct}%`}</span>
            </div>
            <p class="muted">${ach.description}</p>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            <small>Reward: 🪙 ${ach.rewardCoins.toLocaleString()} • ⭐ ${ach.rewardXp} XP</small>
          </div>
        </div>
      `;
    }).join('');
  }
}
