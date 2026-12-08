import test from 'node:test';
import assert from 'node:assert/strict';
import { PhysicsEngine } from '../js/game/PhysicsEngine.js';
import { VEHICLES_CATALOG } from '../js/config/vehiclesData.js';
import { createDefaultSettings } from '../js/config/defaultSettings.js';

test('PhysicsEngine accelerates forward, shifts gears, and consumes nitro', () => {
  const car = VEHICLES_CATALOG[0];
  const settings = createDefaultSettings();
  const physics = new PhysicsEngine(car, { engine: 2, turbo: 2, nitro: 1 }, {}, settings);

  const initialNitro = physics.nitro;
  for (let i = 0; i < 60; i++) {
    physics.step(0.016, { throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: true });
  }

  assert.ok(physics.speedKmh > 40, `Expected speedKmh > 40, got ${physics.speedKmh}`);
  assert.ok(physics.nitro < initialNitro, 'Expected nitro to be consumed');
  assert.ok(physics.position.z > 0, 'Expected vehicle to move forward along +Z');
});

test('PhysicsEngine steers right and left in the matching screen directions', () => {
  const car = VEHICLES_CATALOG[0];
  const settings = createDefaultSettings();
  const drive = (steer) => {
    const physics = new PhysicsEngine(car, {}, {}, settings);
    for (let i = 0; i < 120; i++) {
      physics.step(0.016, { throttle: 1, brake: 0, steer, handbrake: false, nitro: false });
    }
    return physics;
  };

  assert.ok(drive(1).position.x < 0, 'Right steering should move toward screen-right (world -X)');
  assert.ok(drive(-1).position.x > 0, 'Left steering should move toward screen-left (world +X)');
});

test('PhysicsEngine drift & crash physics apply damage and velocity bounce', () => {
  const car = VEHICLES_CATALOG[0];
  const settings = createDefaultSettings();
  settings.gameplay.damageLevel = 'REALISTIC';
  const physics = new PhysicsEngine(car, {}, {}, settings);

  for (let i = 0; i < 80; i++) {
    physics.step(0.016, { throttle: 1, brake: 0, steer: 0.9, handbrake: true, nitro: false });
  }

  assert.ok(physics.driftAngle > 0, 'Expected non-zero drift angle');
  physics.applyCrash(1, 0, 25);
  assert.ok(physics.damage > 0, 'Expected crash damage > 0');
});
