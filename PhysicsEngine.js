/**
 * Realistic Vehicle Physics Engine supporting Arcade & Simulation modes,
 * 6-speed + Reverse transmission, suspension, tire grip, gravity, momentum,
 * friction, air resistance, weight distribution, drift, nitro, ABS/TCS/ESC, and crash physics.
 */

const GEAR_RATIOS = [-3.1, 0, 3.4, 2.35, 1.72, 1.32, 1.04, 0.84]; // Index 0 = R, 1 = N, 2..7 = 1..6

export class PhysicsEngine {
  constructor(vehicleDef, upgrades = {}, customization = {}, settings = {}) {
    this.vehicleDef = vehicleDef;
    this.upgrades = upgrades;
    this.customization = customization;
    this.settings = settings;

    this.reset({ x: 0, y: 0, z: 0 }, 0);
  }

  reset(position = { x: 0, y: 0, z: 0 }, heading = 0) {
    this.position = { ...position };
    this.velocity = { x: 0, z: 0 };
    this.heading = heading; // radians, 0 = +Z forward
    this.angularVelocity = 0;
    this.speedMs = 0;
    this.speedKmh = 0;
    this.steerAngle = 0;
    this.gear = 2; // 1st gear
    this.rpm = 900;
    this.nitro = this.getMaxNitro();
    this.nitroActive = false;
    this.drifting = false;
    this.driftAngle = 0;
    this.damage = 0; // 0..100
    this.suspensionPitch = 0;
    this.suspensionRoll = 0;
    this.topSpeedReachedKmh = 0;
    this.cleanDriveTimer = 0;
  }

  getEffectiveStats() {
    const u = this.upgrades || {};
    const eng = 1 + ((u.engine || 1) - 1) * 0.08;
    const susp = 1 + ((u.suspension || 1) - 1) * 0.07;
    const brk = 1 + ((u.brake || 1) - 1) * 0.08;
    const turbo = 1 + ((u.turbo || 1) - 1) * 0.07;

    const tireGripMap = { street: 1.0, sport: 1.08, slick: 1.18, offroad: 0.96, winter: 1.05 };
    const tireFactor = tireGripMap[this.customization?.tireType || 'street'] || 1.0;

    return {
      maxSpeedMs: ((this.vehicleDef.topSpeed * eng * turbo) / 3.6),
      powerFactor: (this.vehicleDef.acceleration * eng * turbo) * 3.1,
      handlingFactor: (this.vehicleDef.handling * susp * tireFactor) * 0.12,
      brakeFactor: (this.vehicleDef.braking * brk) * 4.2,
      massKg: Math.max(700, this.vehicleDef.weightKg - ((u.engine || 1) - 1) * 20)
    };
  }

  getMaxNitro() {
    const nLvl = this.upgrades?.nitro || 1;
    return (this.vehicleDef.nitroCapacity || 100) * (1 + (nLvl - 1) * 0.15);
  }

  manualGearUp() {
    if (this.gear < 7) this.gear += 1;
  }

  manualGearDown() {
    if (this.gear > 0) this.gear -= 1;
    if (this.gear === 1) this.gear = 0; // Skip neutral directly to reverse
  }

  step(dt, input, env = {}) {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    const stats = this.getEffectiveStats();
    const gp = this.settings.gameplay || {};
    const isSim = gp.handlingPreset === 'SIMULATION';
    const weatherGrip = env.weatherGrip ?? 1.0;
    const surfaceGrip = env.surfaceGrip ?? 1.0;
    const damagePenalty = gp.damageLevel === 'REALISTIC' ? Math.max(0.45, 1 - this.damage / 160) : 1.0;

    const forwardX = Math.sin(this.heading);
    const forwardZ = Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);

    let forwardSpeed = this.velocity.x * forwardX + this.velocity.z * forwardZ;
    let lateralSpeed = this.velocity.x * rightX + this.velocity.z * rightZ;

    // Nitro handling
    this.nitroActive = Boolean(input.nitro && this.nitro > 1 && input.throttle > 0.1);
    if (this.nitroActive) {
      this.nitro = Math.max(0, this.nitro - 24 * clampedDt);
    } else {
      this.nitro = Math.min(this.getMaxNitro(), this.nitro + (this.drifting ? 14 : 5) * clampedDt);
    }

    // Automatic transmission shifting
    if (gp.transmission !== 'MANUAL') {
      if (input.brake > 0.2 && forwardSpeed < 1.5) {
        this.gear = 0; // Reverse
      } else if (this.gear === 0 && input.throttle > 0.2 && forwardSpeed >= -1) {
        this.gear = 2;
      } else if (this.gear >= 2) {
        const speedRatio = Math.max(0, forwardSpeed) / stats.maxSpeedMs;
        this.gear = Math.min(7, Math.max(2, Math.floor(speedRatio * 5.6) + 2));
      }
    }

    // Engine Drive & Braking Forces
    const gearRatio = Math.abs(GEAR_RATIOS[this.gear] || 1.0);
    let accelForce = 0;

    if (this.gear === 0) {
      // Reverse
      accelForce = -input.brake * stats.powerFactor * 0.65;
      if (input.throttle > 0.1 && forwardSpeed < 0) {
        accelForce = input.throttle * stats.brakeFactor;
      }
    } else if (this.gear >= 2) {
      const tractionMult = gp.tractionControl ? 0.96 : 1.08;
      const nitroBoost = this.nitroActive ? 1.52 : 1.0;
      const torqueCurve = Math.max(0.42, 1.15 - (Math.abs(forwardSpeed) / stats.maxSpeedMs) * 0.55);
      accelForce = input.throttle * stats.powerFactor * (gearRatio / 2.2) * torqueCurve * tractionMult * nitroBoost * damagePenalty;

      if (input.brake > 0) {
        const absFactor = gp.abs ? 1.0 : 0.85;
        if (forwardSpeed > 0.8) {
          accelForce -= input.brake * stats.brakeFactor * absFactor;
        } else {
          // Auto switch to reverse if holding brake at stop
          this.gear = 0;
        }
      }
    }

    // Handbrake
    if (input.handbrake) {
      accelForce -= Math.sign(forwardSpeed) * stats.brakeFactor * 0.45;
    }

    // Aerodynamic Air Resistance & Rolling Friction
    const dragCoeff = isSim ? 0.0022 : 0.0018;
    const airDrag = -dragCoeff * forwardSpeed * Math.abs(forwardSpeed);
    const rollingFriction = -0.35 * forwardSpeed - (surfaceGrip < 0.8 ? 1.8 * forwardSpeed * 0.05 : 0);

    const netForwardAccel = accelForce + airDrag + rollingFriction;
    forwardSpeed += netForwardAccel * clampedDt;

    const effectiveMax = stats.maxSpeedMs * (this.nitroActive ? 1.18 : 1.0) * damagePenalty;
    forwardSpeed = Math.max(-effectiveMax * 0.35, Math.min(effectiveMax, forwardSpeed));

    // Steering & Weight Distribution
    const targetSteer = input.steer * (isSim ? 0.72 : 0.85);
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, 10 * clampedDt);

    const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 10);
    const highSpeedDamp = 1 / (1 + Math.abs(forwardSpeed) * (isSim ? 0.016 : 0.011));
    const steerSign = forwardSpeed >= -0.2 ? 1 : -1;

    const totalGrip = weatherGrip * surfaceGrip * (input.handbrake ? 0.42 : 1.0);
    // The camera follows the car facing +Z, where screen-right points toward world -X.
    const turnRate = -this.steerAngle * stats.handlingFactor * 2.35 * speedFactor * highSpeedDamp * steerSign * (input.handbrake ? 1.38 : 1.0);
    this.heading += turnRate * clampedDt;

    // Lateral Grip & Drift Mechanics
    const lateralGripCoeff = (gp.stabilityControl ? 6.8 : 4.6) * totalGrip * (isSim ? 0.86 : 1.0);
    lateralSpeed -= lateralSpeed * Math.min(1, lateralGripCoeff * clampedDt);

    // Induce controlled drift when cornering hard or using handbrake
    if (Math.abs(this.steerAngle) > 0.35 && Math.abs(forwardSpeed) > 15 && (input.handbrake || !gp.stabilityControl || isSim)) {
      lateralSpeed += this.steerAngle * Math.abs(forwardSpeed) * 0.045 * (input.handbrake ? 1.7 : 0.65) * clampedDt;
    }

    const newFwdX = Math.sin(this.heading);
    const newFwdZ = Math.cos(this.heading);
    const newRightX = Math.cos(this.heading);
    const newRightZ = -Math.sin(this.heading);

    this.velocity.x = newFwdX * forwardSpeed + newRightX * lateralSpeed;
    this.velocity.z = newFwdZ * forwardSpeed + newRightZ * lateralSpeed;

    this.position.x += this.velocity.x * clampedDt;
    this.position.z += this.velocity.z * clampedDt;

    this.speedMs = Math.hypot(this.velocity.x, this.velocity.z);
    this.speedKmh = this.speedMs * 3.6;
    if (this.speedKmh > this.topSpeedReachedKmh) {
      this.topSpeedReachedKmh = this.speedKmh;
    }

    // Drift state & RPM
    this.driftAngle = Math.atan2(Math.abs(lateralSpeed), Math.max(1, Math.abs(forwardSpeed)));
    this.drifting = (this.driftAngle > 0.22 || input.handbrake) && this.speedKmh > 35;

    const gearSpan = stats.maxSpeedMs / 6;
    const speedInGear = Math.abs(forwardSpeed) % Math.max(8, gearSpan);
    const targetRpm = 1000 + (speedInGear / Math.max(8, gearSpan)) * 6800 + (input.throttle * 700);
    this.rpm += (Math.min(8400, targetRpm) - this.rpm) * Math.min(1, 12 * clampedDt);

    // Suspension Weight Transfer (Pitch & Roll)
    const targetPitch = Math.max(-0.06, Math.min(0.06, -netForwardAccel * 0.0025));
    const targetRoll = Math.max(-0.08, Math.min(0.08, turnRate * 0.045));
    this.suspensionPitch += (targetPitch - this.suspensionPitch) * Math.min(1, 9 * clampedDt);
    this.suspensionRoll += (targetRoll - this.suspensionRoll) * Math.min(1, 9 * clampedDt);

    this.cleanDriveTimer += clampedDt;

    return {
      speedKmh: this.speedKmh,
      rpm: this.rpm,
      gear: this.gear,
      drifting: this.drifting,
      driftPointsDelta: this.drifting ? Math.round(this.speedKmh * this.driftAngle * clampedDt * 2.4) : 0
    };
  }

  applyCrash(normalX, normalZ, impactSpeedMs) {
    this.cleanDriveTimer = 0;
    const bounce = Math.max(6, impactSpeedMs * 0.55);
    this.velocity.x = this.velocity.x * 0.45 + normalX * bounce;
    this.velocity.z = this.velocity.z * 0.45 + normalZ * bounce;

    const damageMode = this.settings?.gameplay?.damageLevel || 'COSMETIC';
    if (damageMode !== 'OFF') {
      const dmg = Math.min(28, impactSpeedMs * 0.55);
      this.damage = Math.min(100, this.damage + dmg);
    }
  }
}
