import test from 'node:test';
import assert from 'node:assert/strict';
import { StorageManager } from '../js/core/StorageManager.js';
import { VEHICLES_CATALOG } from '../js/config/vehiclesData.js';
import { DAILY_REWARDS_PLAN } from '../js/config/achievementsData.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v)
  };
}

test('StorageManager handles vehicle purchase, upgrade, race rewards, and daily rewards', () => {
  const storage = new StorageManager(createMemoryStorage());
  storage.state.user.coins = 50000;

  const target = VEHICLES_CATALOG.find((v) => v.code === 'sports-spectre');
  const buyRes = storage.buyVehicle(target);
  assert.equal(buyRes.ok, true);
  assert.equal(storage.state.user.coins, 50000 - target.price);

  const upRes = storage.upgradePart(target.code, 'engine');
  assert.equal(upRes.ok, true);
  assert.equal(upRes.level, 2);

  const daily = storage.claimDailyReward(DAILY_REWARDS_PLAN);
  assert.equal(daily.ok, true);
  assert.equal(daily.streak, 1);

  const race = storage.recordRaceResult({
    trackCode: 'modern-city',
    vehicleCode: target.code,
    mode: 'CAREER',
    position: 1,
    totalRacers: 5,
    totalTimeMs: 75000,
    bestLapMs: 24500,
    driftScore: 1200,
    speedBonus: 200,
    cleanBonus: 150,
    nitroBonus: 100,
    distanceKm: 4.2,
    topSpeedKmh: 360
  });

  assert.ok(race.coinsEarned > 0);
  assert.ok(race.unlockedNow.includes('first-win'));
  assert.ok(race.unlockedNow.includes('speed-demon'));
  assert.equal(storage.state.user.careerStage, 2);
});
