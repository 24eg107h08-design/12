import { createDefaultSettings } from '../config/defaultSettings.js';
import { VEHICLES_CATALOG } from '../config/vehiclesData.js';
import { ACHIEVEMENTS_CATALOG } from '../config/achievementsData.js';

const STORAGE_KEY = 'apex_velocity_save_v1';

function createInitialState() {
  const starter = VEHICLES_CATALOG[0];
  return {
    version: 1,
    token: null,
    refreshToken: null,
    user: {
      id: null,
      username: 'Guest_Racer',
      email: 'guest@apexvelocity.local',
      avatarId: 'driver-01',
      guest: true,
      twoFactorEnabled: false,
      coins: 15000,
      xp: 0,
      level: 1,
      totalRaces: 0,
      totalWins: 0,
      totalDriftScore: 0,
      totalDistanceKm: 0,
      careerStage: 1
    },
    selectedVehicleCode: starter.code,
    garage: {
      [starter.code]: {
        code: starter.code,
        upgrades: { engine: 1, suspension: 1, brake: 1, turbo: 1, nitro: 1 },
        customization: {
          paintColor: starter.primaryColor,
          paintFinish: 'metallic',
          vinylWrap: 'none',
          wheelStyle: 'sport-5',
          rimColor: '#e2e8f0',
          tireType: 'street',
          spoilerStyle: 'none',
          bodyKit: 'stock',
          neonColor: '#06b6d4',
          neonEnabled: false,
          windowTint: 0.35,
          licensePlate: 'APEX-01'
        }
      }
    },
    bestTimesMs: {},
    raceHistory: [],
    achievements: ACHIEVEMENTS_CATALOG.reduce((acc, a) => {
      acc[a.code] = { progress: 0, unlocked: false, unlockedAt: null };
      return acc;
    }, {}),
    dailyRewards: {
      streak: 0,
      lastClaimedAt: null,
      claimedDays: []
    },
    unlockedSkins: [],
    friends: ['NeonShadow', 'ApexKing', 'TurboValkyrie'],
    settings: createDefaultSettings(),
    collectiblesFound: {}
  };
}

export class StorageManager {
  constructor(storageBackend = typeof window !== 'undefined' ? window.localStorage : null) {
    this.storage = storageBackend;
    this.state = this.load();
  }

  load() {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      return this.mergeWithDefaults(parsed);
    } catch {
      return createInitialState();
    }
  }

  mergeWithDefaults(parsed) {
    const base = createInitialState();
    return {
      ...base,
      ...parsed,
      user: { ...base.user, ...(parsed.user || {}) },
      garage: { ...base.garage, ...(parsed.garage || {}) },
      achievements: { ...base.achievements, ...(parsed.achievements || {}) },
      dailyRewards: { ...base.dailyRewards, ...(parsed.dailyRewards || {}) },
      settings: this.deepMerge(base.settings, parsed.settings || {})
    };
  }

  deepMerge(target, source) {
    const out = { ...target };
    for (const key of Object.keys(source)) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        out[key] = this.deepMerge(target[key] || {}, source[key]);
      } else {
        out[key] = source[key];
      }
    }
    return out;
  }

  save() {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Storage quota fallback
    }
  }

  getOwnedVehicle(code = this.state.selectedVehicleCode) {
    return this.state.garage[code] || Object.values(this.state.garage)[0];
  }

  buyVehicle(vehicle) {
    if (this.state.garage[vehicle.code]) return { ok: false, error: 'Already owned' };
    if (this.state.user.coins < vehicle.price) return { ok: false, error: 'Insufficient coins' };

    this.state.user.coins -= vehicle.price;
    this.state.garage[vehicle.code] = {
      code: vehicle.code,
      upgrades: { engine: 1, suspension: 1, brake: 1, turbo: 1, nitro: 1 },
      customization: {
        paintColor: vehicle.primaryColor,
        paintFinish: 'metallic',
        vinylWrap: 'none',
        wheelStyle: 'sport-5',
        rimColor: '#e2e8f0',
        tireType: 'street',
        spoilerStyle: 'none',
        bodyKit: 'stock',
        neonColor: '#06b6d4',
        neonEnabled: false,
        windowTint: 0.35,
        licensePlate: 'APEX-01'
      }
    };
    this.updateAchievement('collector', Object.keys(this.state.garage).length);
    this.save();
    return { ok: true };
  }

  sellVehicle(vehicle) {
    const ownedCodes = Object.keys(this.state.garage);
    if (ownedCodes.length <= 1) return { ok: false, error: 'Cannot sell your last vehicle' };
    if (!this.state.garage[vehicle.code]) return { ok: false, error: 'Not owned' };

    const refund = Math.max(500, Math.round(vehicle.price * 0.6));
    delete this.state.garage[vehicle.code];
    if (this.state.selectedVehicleCode === vehicle.code) {
      this.state.selectedVehicleCode = Object.keys(this.state.garage)[0];
    }
    this.state.user.coins += refund;
    this.save();
    return { ok: true, refund };
  }

  upgradePart(code, part) {
    const entry = this.state.garage[code];
    if (!entry) return { ok: false, error: 'Vehicle not owned' };
    const lvl = entry.upgrades[part] || 1;
    if (lvl >= 5) return { ok: false, error: 'Max level reached' };
    const cost = lvl * 2000;
    if (this.state.user.coins < cost) return { ok: false, error: `Need ${cost.toLocaleString()} coins` };

    this.state.user.coins -= cost;
    entry.upgrades[part] = lvl + 1;
    this.save();
    return { ok: true, level: entry.upgrades[part], cost };
  }

  updateCustomization(code, patch) {
    const entry = this.state.garage[code];
    if (!entry) return;
    entry.customization = { ...entry.customization, ...patch };
    this.save();
  }

  recordRaceResult(result) {
    const { trackCode, vehicleCode, mode, position, totalRacers, totalTimeMs, bestLapMs, driftScore, speedBonus, cleanBonus, nitroBonus, distanceKm, topSpeedKmh } = result;
    const positionCoins = Math.max(200, (totalRacers - position + 1) * 450);
    const coinsEarned = positionCoins + Math.round(driftScore * 0.1 + speedBonus + cleanBonus + nitroBonus);
    const xpEarned = Math.max(100, (totalRacers - position + 1) * 150 + Math.floor(driftScore / 50));

    this.state.user.coins += coinsEarned;
    this.state.user.xp += xpEarned;
    this.state.user.level = Math.max(1, Math.floor(this.state.user.xp / 1000) + 1);
    this.state.user.totalRaces += 1;
    if (position === 1) {
      this.state.user.totalWins += 1;
      if (mode === 'CAREER') {
        this.state.user.careerStage = Math.min(10, this.state.user.careerStage + 1);
      }
    }
    this.state.user.totalDriftScore += driftScore;
    this.state.user.totalDistanceKm += distanceKm;

    if (bestLapMs && (!this.state.bestTimesMs[trackCode] || bestLapMs < this.state.bestTimesMs[trackCode])) {
      this.state.bestTimesMs[trackCode] = bestLapMs;
    }

    const record = {
      id: Date.now(),
      trackCode,
      vehicleCode,
      mode,
      position,
      totalRacers,
      totalTimeMs,
      bestLapMs,
      driftScore,
      coinsEarned,
      xpEarned,
      date: new Date().toISOString()
    };
    this.state.raceHistory.unshift(record);
    this.state.raceHistory = this.state.raceHistory.slice(0, 50);

    const unlockedNow = [];
    if (this.state.user.totalWins >= 1 && this.updateAchievement('first-win', this.state.user.totalWins)) unlockedNow.push('first-win');
    if (this.updateAchievement('100-races', this.state.user.totalRaces)) unlockedNow.push('100-races');
    if (this.updateAchievement('drift-master', this.state.user.totalDriftScore)) unlockedNow.push('drift-master');
    if (topSpeedKmh >= 350 && this.updateAchievement('speed-demon', Math.round(topSpeedKmh))) unlockedNow.push('speed-demon');
    if (mode === 'MULTIPLAYER' && position === 1) {
      const mpWins = (this.state.achievements['mp-champion']?.progress || 0) + 1;
      if (this.updateAchievement('mp-champion', mpWins)) unlockedNow.push('mp-champion');
    }

    this.save();
    return { coinsEarned, xpEarned, unlockedNow, record };
  }

  updateAchievement(code, value) {
    const def = ACHIEVEMENTS_CATALOG.find((a) => a.code === code);
    const current = this.state.achievements[code];
    if (!def || !current || current.unlocked) return false;
    current.progress = Math.max(current.progress, value);
    if (current.progress >= def.target) {
      current.unlocked = true;
      current.unlockedAt = new Date().toISOString();
      this.state.user.coins += def.rewardCoins;
      this.state.user.xp += def.rewardXp;
      this.state.user.level = Math.max(1, Math.floor(this.state.user.xp / 1000) + 1);
      return true;
    }
    return false;
  }

  claimDailyReward(plan) {
    const now = Date.now();
    const last = this.state.dailyRewards.lastClaimedAt;
    if (last && now - last < 20 * 3600 * 1000) {
      return { ok: false, error: 'Already claimed today! Come back tomorrow.' };
    }
    const streak = last && now - last <= 48 * 3600 * 1000 ? this.state.dailyRewards.streak + 1 : 1;
    const dayIdx = ((streak - 1) % 7);
    const reward = plan[dayIdx];
    let summary = reward.title;

    if (reward.type === 'COINS') {
      this.state.user.coins += reward.value;
    } else if (reward.type === 'XP') {
      this.state.user.xp += reward.value;
    } else if (reward.type === 'SKIN') {
      if (!this.state.unlockedSkins.includes(reward.value)) this.state.unlockedSkins.push(reward.value);
    } else if (reward.type === 'MYSTERY_BOX') {
      const bonusCoins = 2000 + Math.floor(Math.random() * 4500);
      const bonusXp = 600 + Math.floor(Math.random() * 1200);
      this.state.user.coins += bonusCoins;
      this.state.user.xp += bonusXp;
      summary = `Mystery Box: +${bonusCoins} Coins & +${bonusXp} XP!`;
    } else if (reward.type === 'VEHICLE') {
      const car = VEHICLES_CATALOG.find((v) => v.code === reward.value);
      if (car && !this.state.garage[car.code]) {
        this.state.garage[car.code] = {
          code: car.code,
          upgrades: { engine: 1, suspension: 1, brake: 1, turbo: 1, nitro: 1 },
          customization: { paintColor: car.primaryColor, paintFinish: 'metallic', vinylWrap: 'none', wheelStyle: 'sport-5', rimColor: '#e2e8f0', tireType: 'street', spoilerStyle: 'none', bodyKit: 'stock', neonColor: '#06b6d4', neonEnabled: false, windowTint: 0.35, licensePlate: 'DAY-07' }
        };
      } else {
        this.state.user.coins += 24000;
        summary = 'Duplicate Bonus: +24,000 Coins!';
      }
    }

    this.state.user.level = Math.max(1, Math.floor(this.state.user.xp / 1000) + 1);
    this.state.dailyRewards.streak = streak;
    this.state.dailyRewards.lastClaimedAt = now;
    if (!this.state.dailyRewards.claimedDays.includes(reward.day)) {
      this.state.dailyRewards.claimedDays.push(reward.day);
    }
    this.save();
    return { ok: true, reward, streak, summary };
  }

  exportBackup() {
    return JSON.stringify(this.state, null, 2);
  }

  importBackup(jsonStr) {
    const parsed = JSON.parse(jsonStr);
    this.state = this.mergeWithDefaults(parsed);
    this.save();
    return this.state;
  }

  resetSection(section) {
    const defaults = createDefaultSettings();
    if (section === 'all') {
      this.state.settings = defaults;
    } else if (section === 'factory') {
      this.state = createInitialState();
    } else if (defaults[section]) {
      this.state.settings[section] = defaults[section];
    }
    this.save();
  }
}
