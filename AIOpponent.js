import * as THREE from 'three';

/**
 * Intelligent AI Opponent featuring:
 * - Dynamic spline pathfinding
 * - Adaptive Difficulty (rubber-banding + skill scaling)
 * - Overtaking & Defensive lane blocking
 * - Crash recovery
 * - Randomized driving aggression & cornering styles
 */
export class AIOpponent {
  constructor({ id, name, vehicleDef, meshCtrl, trackCurve, startT = 0, laneOffset = 0, difficulty = 'MEDIUM' }) {
    this.id = id;
    this.name = name;
    this.vehicleDef = vehicleDef;
    this.meshCtrl = meshCtrl;
    this.curve = trackCurve;
    this.t = startT;
    this.baseLane = laneOffset;
    this.targetLane = laneOffset;
    this.currentLane = laneOffset;
    this.difficulty = difficulty;

    const diffMult = difficulty === 'EASY' ? 0.78 : difficulty === 'HARD' ? 1.04 : difficulty === 'EXTREME' ? 1.14 : 0.92;
    this.personality = {
      aggression: 0.4 + Math.random() * 0.6,
      skillFactor: diffMult * (0.94 + Math.random() * 0.12),
      laneChangeCooldown: 0
    };

    this.speedMs = 0;
    this.speedKmh = 0;
    this.lap = 1;
    this.totalProgress = startT;
    this.finished = false;
    this.finishTimeMs = null;
    this.recoveryTimer = 0;
    this.position = new THREE.Vector3();
    this.heading = 0;

    this.syncTransform(0.016);
  }

  update(dt, playerProgress, allRacers) {
    if (this.finished || !this.curve) return;

    if (this.recoveryTimer > 0) {
      this.recoveryTimer -= dt;
      this.speedMs *= 0.92;
      this.syncTransform(dt);
      return;
    }

    // Adaptive difficulty relative to player
    const gap = playerProgress - this.totalProgress;
    let adaptiveBoost = 1.0;
    if (gap > 0.12) adaptiveBoost = 1.12; // Catch up
    else if (gap < -0.18) adaptiveBoost = 0.91; // Ease off slightly

    // Look ahead for cornering speed modulation
    const pNow = this.curve.getTangentAt(this.t % 1);
    const pAhead = this.curve.getTangentAt((this.t + 0.04) % 1);
    const cornerSharpness = 1 - Math.max(0, pNow.dot(pAhead));
    const cornerBrake = Math.max(0.55, 1 - cornerSharpness * 2.2);

    const maxSpeedMs = ((this.vehicleDef.topSpeed || 260) / 3.6) * this.personality.skillFactor * adaptiveBoost * cornerBrake;
    const accel = (this.vehicleDef.acceleration || 8) * 3.2;

    if (this.speedMs < maxSpeedMs) {
      this.speedMs = Math.min(maxSpeedMs, this.speedMs + accel * dt);
    } else {
      this.speedMs = Math.max(maxSpeedMs, this.speedMs - accel * 1.4 * dt);
    }

    // Overtaking & Defensive Driving
    this.personality.laneChangeCooldown -= dt;
    if (this.personality.laneChangeCooldown <= 0) {
      let blocked = false;
      for (const other of allRacers) {
        if (other.id === this.id) continue;
        const dist = this.position.distanceTo(other.position);
        if (dist < 11) {
          blocked = true;
          this.targetLane = this.currentLane > 0 ? -4.5 : 4.5;
          this.personality.laneChangeCooldown = 1.8;
          break;
        }
      }
      if (!blocked && Math.random() < 0.03) {
        this.targetLane = this.baseLane + (Math.random() - 0.5) * 4;
        this.personality.laneChangeCooldown = 2.4;
      }
    }

    this.currentLane += (this.targetLane - this.currentLane) * Math.min(1, 2.5 * dt);

    const trackLengthM = this.curve.getLength();
    const deltaT = (this.speedMs * dt) / Math.max(100, trackLengthM);
    const prevT = this.t % 1;
    this.t += deltaT;
    const nextT = this.t % 1;
    if (nextT < prevT) {
      this.lap += 1;
    }
    this.totalProgress = (this.lap - 1) + nextT;
    this.speedKmh = this.speedMs * 3.6;

    this.syncTransform(dt);
  }

  triggerCrashRecovery() {
    this.recoveryTimer = 1.1;
    this.speedMs *= 0.25;
  }

  syncTransform(dt) {
    const tNorm = ((this.t % 1) + 1) % 1;
    const p = this.curve.getPointAt(tNorm);
    const tan = this.curve.getTangentAt(tNorm).normalize();
    const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

    this.position.copy(p).addScaledVector(side, this.currentLane);
    this.heading = Math.atan2(tan.x, tan.z);

    this.meshCtrl.root.position.copy(this.position);
    this.meshCtrl.root.rotation.y = this.heading;
    this.meshCtrl.updateVisuals({ speedKmh: this.speedKmh, steerAngle: 0 }, dt);
  }
}
