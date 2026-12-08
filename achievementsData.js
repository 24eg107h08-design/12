export const ACHIEVEMENTS_CATALOG = [
  { code: 'first-win', title: 'First Win', description: 'Win your very first race in any competitive mode.', category: 'RACING', target: 1, rewardCoins: 1000, rewardXp: 500, icon: '🏆' },
  { code: '100-races', title: '100 Races', description: 'Complete 100 races across all game modes.', category: 'CAREER', target: 100, rewardCoins: 15000, rewardXp: 5000, icon: '🏁' },
  { code: 'drift-master', title: 'Drift Master', description: 'Accumulate 50,000 total drift points.', category: 'SKILL', target: 50000, rewardCoins: 3500, rewardXp: 1500, icon: '🔥' },
  { code: 'speed-demon', title: 'Speed Demon', description: 'Reach 350 KM/H on any track.', category: 'SKILL', target: 350, rewardCoins: 2500, rewardXp: 1200, icon: '⚡' },
  { code: 'collector', title: 'Collector', description: 'Own at least 5 vehicles in your garage.', category: 'GARAGE', target: 5, rewardCoins: 5000, rewardXp: 2000, icon: '🚗' },
  { code: 'mp-champion', title: 'Multiplayer Champion', description: 'Win 10 online multiplayer races.', category: 'MULTIPLAYER', target: 10, rewardCoins: 7500, rewardXp: 3000, icon: '👑' }
];

export const DAILY_REWARDS_PLAN = [
  { day: 1, title: 'Starter Boost', type: 'COINS', value: 1000, icon: '🪙' },
  { day: 2, title: 'XP Surge', type: 'XP', value: 500, icon: '⭐' },
  { day: 3, title: 'Nitro Pack', type: 'COINS', value: 2500, icon: '💨' },
  { day: 4, title: 'Carbon Wrap Skin', type: 'SKIN', value: 'carbon-weave', icon: '🎨' },
  { day: 5, title: 'Pro Purse', type: 'COINS', value: 5000, icon: '💰' },
  { day: 6, title: 'Mystery Crate', type: 'MYSTERY_BOX', value: 'epic-box', icon: '🎁' },
  { day: 7, title: 'Ironfang V8 / 24K', type: 'VEHICLE', value: 'muscle-viper', icon: '🏎️' }
];
