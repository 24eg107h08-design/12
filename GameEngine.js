import * as THREE from 'three';
import { VEHICLES_CATALOG } from '../config/vehiclesData.js';
import { TRACKS_CATALOG } from '../config/tracksData.js';
import { PhysicsEngine } from './PhysicsEngine.js';
import { buildVehicleMesh } from './VehicleBuilder.js';
import { TrackBuilder } from './TrackBuilder.js';
import { WeatherSystem } from './WeatherSystem.js';
import { AIOpponent } from './AIOpponent.js';
import { CameraSystem } from './CameraSystem.js';
import { ReplaySystem } from './ReplaySystem.js';

export class GameEngine {
  constructor({ canvas, storage, audio, input, notifications, api, multiplayer }) {
    this.canvas = canvas;
    this.storage = storage;
    this.audio = audio;
    this.input = input;
    this.notifications = notifications;
    this.api = api;
    this.multiplayer = multiplayer;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: storage.state.settings.graphics.antiAliasing });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.scene = new THREE.Scene();
    this.weather = new WeatherSystem(this.scene);
    this.trackBuilder = new TrackBuilder(this.scene);
    this.cameraSystem = new CameraSystem(window.innerWidth / window.innerHeight, storage);
    this.replay = new ReplaySystem();

    this.state = 'MENU'; // MENU | GARAGE_PREVIEW | COUNTDOWN | RACING | PAUSED | FINISHED | REPLAY
    this.mode = 'QUICK_RACE';
    this.trackDef = TRACKS_CATALOG[0];
    this.totalLaps = 3;
    this.currentLap = 1;
    this.nextCheckpoint = 1;
    this.playerProgress = 0;
    this.raceElapsedMs = 0;
    this.lapStartMs = 0;
    this.bestLapMs = null;
    this.driftScore = 0;
    this.speedBonus = 0;
    this.nitroBonus = 0;
    this.survivalTimer = 45;
    this.countdownRemaining = 0;

    this.playerMesh = null;
    this.physics = null;
    this.aiOpponents = [];
    this.remotePlayers = new Map();
    this.garagePivot = new THREE.Group();
    this.scene.add(this.garagePivot);

    this.hudListener = null;
    this.raceFinishListener = null;
    this.lastFrameTime = performance.now();
    this.elapsedSec = 0;
    this.netSyncAccum = 0;

    window.addEventListener('resize', () => this.handleResize());
    this.bindInputEvents();
    this.applyGraphicsSettings();
    this.startLoop();
  }

  bindInputEvents() {
    this.input.attach();
    this.input.on('cameraCycle', () => {
      if (this.state === 'RACING' || this.state === 'REPLAY') {
        const next = this.cameraSystem.cycleMode();
        this.notifications.toast(`Camera: ${next.label}`, 'info', 1500);
      }
    });
    this.input.on('resetCar', () => this.respawnPlayerOnTrack());
    this.input.on('gearUp', () => this.physics?.manualGearUp());
    this.input.on('gearDown', () => this.physics?.manualGearDown());
    this.input.on('pause', () => {
      if (this.state === 'RACING') this.togglePause();
    });
  }

  handleResize() {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.cameraSystem.setAspect(window.innerWidth / window.innerHeight);
  }

  applyGraphicsSettings() {
    const gfx = this.storage.state.settings.graphics;
    const scale = parseFloat(gfx.resolution) / 100 || 1.0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * scale);
    this.renderer.shadowMap.enabled = gfx.shadowQuality !== 'off';
    this.renderer.toneMappingExposure = (gfx.brightness || 100) / 100;

    let filter = '';
    if (gfx.colorBlindMode === 'protanopia') filter = 'sepia(0.25) hue-rotate(-15deg)';
    else if (gfx.colorBlindMode === 'deuteranopia') filter = 'sepia(0.2) hue-rotate(15deg)';
    else if (gfx.colorBlindMode === 'tritanopia') filter = 'saturate(1.25) hue-rotate(45deg)';
    this.canvas.style.filter = filter;

    this.trackBuilder.setRacingLineVisible(this.storage.state.settings.gameplay.racingLine);
  }

  showGaragePreview(vehicleDef, customization) {
    this.clearRaceActors();
    this.trackBuilder.clear();
    this.state = 'GARAGE_PREVIEW';
    this.weather.setWeather('NIGHT', this.trackDef, 350);

    // Showroom Floor
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(7, 7, 0.25, 36),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.2 })
    );
    floor.position.y = -0.13;
    floor.receiveShadow = true;
    this.garagePivot.add(floor);

    const previewCar = buildVehicleMesh(vehicleDef, customization);
    this.garagePivot.add(previewCar.root);
    this.cameraSystem.camera.position.set(5.4, 2.3, 6.2);
    this.cameraSystem.camera.lookAt(0, 0.8, 0);
  }

  startSession({ mode = 'QUICK_RACE', trackCode = 'modern-city', weather = 'SUNNY', difficulty = 'MEDIUM', laps = null, isMultiplayer = false }) {
    this.clearRaceActors();
    this.mode = mode;
    this.trackDef = TRACKS_CATALOG.find((t) => t.code === trackCode) || TRACKS_CATALOG[0];
    this.totalLaps = mode === 'FREE_ROAM' || mode === 'SURVIVAL' || mode === 'TEST_DRIVE' ? 999 : (laps || this.trackDef.lapsDefault);
    this.currentLap = 1;
    this.nextCheckpoint = 1;
    this.playerProgress = 0;
    this.raceElapsedMs = 0;
    this.lapStartMs = 0;
    this.bestLapMs = null;
    this.driftScore = 0;
    this.speedBonus = 0;
    this.nitroBonus = 0;
    this.survivalTimer = 45;

    this.weather.setWeather(weather, this.trackDef, this.storage.state.settings.graphics.renderDistance);
    this.trackBuilder.build(this.trackDef, {
      wetRoad: this.weather.isWetRoad(),
      showRacingLine: this.storage.state.settings.gameplay.racingLine
    });

    const owned = this.storage.getOwnedVehicle();
    const vehicleDef = VEHICLES_CATALOG.find((v) => v.code === owned.code) || VEHICLES_CATALOG[0];

    this.playerMesh = buildVehicleMesh(vehicleDef, owned.customization);
    this.scene.add(this.playerMesh.root);

    const startPt = this.trackBuilder.curve.getPointAt(0);
    const startTan = this.trackBuilder.curve.getTangentAt(0).normalize();
    const startHeading = Math.atan2(startTan.x, startTan.z);

    this.physics = new PhysicsEngine(vehicleDef, owned.upgrades, owned.customization, this.storage.state.settings);
    this.physics.reset({ x: startPt.x, y: startPt.y, z: startPt.z }, startHeading);
    this.syncPlayerMesh(0.016);

    // Spawn AI Opponents for competitive modes
    if (!isMultiplayer && ['CAREER', 'QUICK_RACE', 'SURVIVAL'].includes(mode)) {
      const aiCount = mode === 'SURVIVAL' ? 3 : 4;
      const aiNames = ['Vortex_AI', 'ApexRival', 'ShadowDrift', 'TurboNova'];
      for (let i = 0; i < aiCount; i++) {
        const aiVeh = VEHICLES_CATALOG[(i + 1) % VEHICLES_CATALOG.length];
        const aiMesh = buildVehicleMesh(aiVeh, { paintColor: aiVeh.primaryColor });
        this.scene.add(aiMesh.root);

        const ai = new AIOpponent({
          id: `ai-${i}`,
          name: aiNames[i % aiNames.length],
          vehicleDef: aiVeh,
          meshCtrl: aiMesh,
          trackCurve: this.trackBuilder.curve,
          startT: 0.992 - i * 0.006,
          laneOffset: i % 2 === 0 ? -4.5 : 4.5,
          difficulty
        });
        this.aiOpponents.push(ai);
      }
    }

    this.replay.startRecording();
    this.audio.init();

    if (mode === 'FREE_ROAM' || mode === 'TEST_DRIVE') {
      this.state = 'RACING';
      this.notifications.toast(`${mode === 'TEST_DRIVE' ? 'Test Drive' : 'Free Roam'}: ${this.trackDef.name}`, 'success');
    } else {
      this.startCountdown();
    }
  }

  startCountdown() {
    this.state = 'COUNTDOWN';
    this.countdownRemaining = 3;
    this.audio.playUiSound('countdown');
    this.emitHud();

    clearInterval(this._cdTimer);
    this._cdTimer = setInterval(() => {
      this.countdownRemaining -= 1;
      if (this.countdownRemaining > 0) {
        this.audio.playUiSound('countdown');
      } else {
        clearInterval(this._cdTimer);
        this.state = 'RACING';
        this.audio.playUiSound('go');
        this.notifications.announce('GO! Race started!');
      }
      this.emitHud();
    }, 1000);
  }

  togglePause() {
    if (this.state === 'RACING') {
      this.state = 'PAUSED';
      this.audio.updateDrivingAudio({ racing: false });
      document.getElementById('pause-overlay')?.classList.remove('hidden');
    } else if (this.state === 'PAUSED') {
      this.state = 'RACING';
      document.getElementById('pause-overlay')?.classList.add('hidden');
    }
  }

  respawnPlayerOnTrack() {
    if (!this.physics || !this.trackBuilder.curve) return;
    const { closestT } = this.trackBuilder.getTrackHeightAndDistance(this.physics.position.x, this.physics.position.z);
    const p = this.trackBuilder.curve.getPointAt(closestT);
    const tan = this.trackBuilder.curve.getTangentAt(closestT).normalize();
    this.physics.position.x = p.x;
    this.physics.position.y = p.y;
    this.physics.position.z = p.z;
    this.physics.velocity = { x: 0, z: 0 };
    this.physics.heading = Math.atan2(tan.x, tan.z);
    this.notifications.toast('Vehicle reset onto track', 'info', 1600);
  }

  stopToMenu() {
    clearInterval(this._cdTimer);
    this.replay.stopRecording();
    this.replay.stopPlayback();
    this.audio.updateDrivingAudio({ racing: false });
    this.clearRaceActors();
    this.trackBuilder.clear();
    this.state = 'MENU';
  }

  startReplay() {
    if (!this.replay.startPlayback()) {
      this.notifications.toast('No replay frames recorded yet', 'warning');
      return;
    }
    this.state = 'REPLAY';
    this.storage.state.settings.camera.cameraType = 'REPLAY';
    this.notifications.toast('Playing Race Replay', 'info');
  }

  updateRemotePlayers(snapshotPlayers) {
    if (!this.scene || !Array.isArray(snapshotPlayers)) return;
    const myId = String(this.storage.state.user.id || this.multiplayer?.socket?.id || '');

    for (const p of snapshotPlayers) {
      if (p.userId === myId) continue;
      let entry = this.remotePlayers.get(p.userId);
      if (!entry) {
        const def = VEHICLES_CATALOG[0];
        const meshCtrl = buildVehicleMesh(def, { paintColor: '#38bdf8' });
        this.scene.add(meshCtrl.root);
        entry = { meshCtrl, targetPos: new THREE.Vector3(), targetRot: 0, state: p.state };
        this.remotePlayers.set(p.userId, entry);
      }
      if (p.state?.position) {
        entry.targetPos.set(p.state.position.x, p.state.position.y || 0, p.state.position.z);
        entry.targetRot = p.state.rotation || 0;
        entry.state = p.state;
      }
    }
  }

  clearRaceActors() {
    while (this.garagePivot.children.length > 0) {
      this.garagePivot.remove(this.garagePivot.children[0]);
    }
    if (this.playerMesh) {
      this.scene.remove(this.playerMesh.root);
      this.playerMesh = null;
    }
    this.aiOpponents.forEach((ai) => this.scene.remove(ai.meshCtrl.root));
    this.aiOpponents = [];
    for (const r of this.remotePlayers.values()) {
      this.scene.remove(r.meshCtrl.root);
    }
    this.remotePlayers.clear();
  }

  startLoop() {
    const tick = (now) => {
      requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.elapsedSec += dt;

      if (this.state === 'GARAGE_PREVIEW') {
        this.garagePivot.rotation.y += dt * 0.45;
        this.renderer.render(this.scene, this.cameraSystem.camera);
        return;
      }

      if (this.state === 'REPLAY' && this.playerMesh) {
        const frame = this.replay.stepPlayback(dt);
        if (frame) {
          this.playerMesh.root.position.set(frame.x, frame.y, frame.z);
          this.playerMesh.root.rotation.y = frame.heading;
          this.cameraSystem.update(dt, this.playerMesh.root.position, frame.heading, frame.speedKmh);
        }
        this.renderSceneWithMirror();
        return;
      }

      if (this.state === 'COUNTDOWN' && this.physics) {
        this.cameraSystem.update(dt, this.playerMesh.root.position, this.physics.heading, 0);
        this.trackBuilder.update(dt, this.elapsedSec);
        this.weather.update(dt, this.physics.position);
        this.renderSceneWithMirror();
        return;
      }

      if (this.state === 'RACING' && this.physics) {
        this.stepRace(dt);
      }

      this.renderSceneWithMirror();
    };
    requestAnimationFrame(tick);
  }

  stepRace(dt) {
    this.raceElapsedMs += dt * 1000;
    const ctrl = this.input.pollControls();
    const trackInfo = this.trackBuilder.getTrackHeightAndDistance(this.physics.position.x, this.physics.position.z);

    const offRoad = trackInfo.distFromCenter > this.trackBuilder.roadWidth * 0.52;
    const surfaceGrip = offRoad ? 0.74 : 1.0;

    // Guardrail containment so player stays in playable world
    if (trackInfo.distFromCenter > this.trackBuilder.roadWidth * 0.92 && trackInfo.closestPoint) {
      const nx = (trackInfo.closestPoint.x - this.physics.position.x) / Math.max(1, trackInfo.distFromCenter);
      const nz = (trackInfo.closestPoint.z - this.physics.position.z) / Math.max(1, trackInfo.distFromCenter);
      this.physics.applyCrash(nx, nz, this.physics.speedMs);
      this.physics.position.x += nx * 1.2;
      this.physics.position.z += nz * 1.2;
      this.cameraSystem.addShake(0.45);
      this.audio.playCollision(0.5);
      this.input.vibrate(110, 0.45);
    }

    const prevNitro = this.physics.nitroActive;
    const stepRes = this.physics.step(dt, ctrl, {
      weatherGrip: this.weather.getGripMultiplier(),
      surfaceGrip
    });

    if (this.physics.nitroActive && !prevNitro) {
      this.audio.playNitroBurst();
    }

    this.physics.position.y = trackInfo.y;
    this.driftScore += stepRes.driftPointsDelta;
    if (this.physics.speedKmh > 220) this.speedBonus += Math.round(dt * 18);
    if (this.physics.nitroActive) this.nitroBonus += Math.round(dt * 24);

    this.syncPlayerMesh(dt, ctrl.brake > 0.1);
    this.trackBuilder.update(dt, this.elapsedSec);
    this.weather.update(dt, this.physics.position);

    // Update AI & check collisions
    const allRacers = [
      { id: 'player', position: this.playerMesh.root.position },
      ...this.aiOpponents.map((a) => ({ id: a.id, position: a.position }))
    ];
    this.aiOpponents.forEach((ai) => {
      ai.update(dt, this.playerProgress, allRacers);
      const d = this.playerMesh.root.position.distanceTo(ai.position);
      if (d < 3.2) {
        const nx = (this.physics.position.x - ai.position.x) / Math.max(0.5, d);
        const nz = (this.physics.position.z - ai.position.z) / Math.max(0.5, d);
        this.physics.applyCrash(nx, nz, Math.max(12, this.physics.speedMs));
        ai.triggerCrashRecovery();
        this.cameraSystem.addShake(0.8);
        this.audio.playCollision(0.8, { x: nx * 2, y: 0, z: nz * 2 });
        this.input.vibrate(180, 0.8);
      }
    });

    // Traffic car collisions
    this.trackBuilder.trafficCars.forEach((tc) => {
      const d = this.playerMesh.root.position.distanceTo(tc.position);
      if (d < 3.1) {
        const nx = (this.physics.position.x - tc.position.x) / Math.max(0.5, d);
        const nz = (this.physics.position.z - tc.position.z) / Math.max(0.5, d);
        this.physics.applyCrash(nx, nz, Math.max(14, this.physics.speedMs));
        this.cameraSystem.addShake(0.95);
        this.audio.playCollision(0.9);
      }
    });

    // Fuel Stations (refill nitro + repair damage)
    this.trackBuilder.fuelStations.forEach((fs) => {
      if (fs.cooldown <= 0 && this.playerMesh.root.position.distanceTo(fs.position) < fs.radius) {
        fs.cooldown = 8;
        this.physics.nitro = this.physics.getMaxNitro();
        this.physics.damage = Math.max(0, this.physics.damage - 50);
        this.notifications.toast('Pit Fuel Station: Nitro Refilled & Repaired!', 'success', 2000);
        this.audio.playUiSound('unlock');
      }
    });

    // Hidden Collectibles
    this.trackBuilder.collectibles.forEach((c) => {
      if (!c.collected && this.playerMesh.root.position.distanceTo(c.position) < 4.0) {
        c.collected = true;
        c.mesh.visible = false;
        this.storage.state.user.coins += 500;
        this.storage.state.collectiblesFound[c.id] = true;
        this.storage.save();
        this.notifications.toast('Hidden Collectible Found! +500 Coins', 'success', 2200);
        this.audio.playUiSound('unlock');
      }
    });

    // Interpolate Multiplayer Remote Cars
    for (const remote of this.remotePlayers.values()) {
      remote.meshCtrl.root.position.lerp(remote.targetPos, Math.min(1, 12 * dt));
      remote.meshCtrl.root.rotation.y = remote.targetRot;
    }

    // Checkpoints & Lap Progress
    this.updateCheckpoints(trackInfo.closestT);

    // Survival Mode Countdown
    if (this.mode === 'SURVIVAL') {
      this.survivalTimer -= dt;
      if (this.survivalTimer <= 0) {
        this.finishRace();
        return;
      }
    }

    // Audio & Camera & Replay
    this.audio.updateDrivingAudio({
      rpmRatio: this.physics.rpm / 8500,
      throttle: ctrl.throttle > 0.1,
      drifting: this.physics.drifting,
      speedKmh: this.physics.speedKmh,
      nitro: this.physics.nitroActive,
      racing: true,
      weather: this.weather.currentWeather
    });

    this.cameraSystem.update(dt, this.playerMesh.root.position, this.physics.heading, this.physics.speedKmh);
    this.replay.recordFrame(dt, {
      x: this.physics.position.x,
      y: this.physics.position.y,
      z: this.physics.position.z,
      heading: this.physics.heading,
      speedKmh: this.physics.speedKmh
    });

    // Multiplayer network sync at 20Hz
    if (this.mode === 'MULTIPLAYER' && this.multiplayer?.connected) {
      this.netSyncAccum += dt;
      if (this.netSyncAccum >= 0.05) {
        this.netSyncAccum = 0;
        this.multiplayer.sendState({
          position: this.physics.position,
          rotation: this.physics.heading,
          speedKmh: this.physics.speedKmh,
          steerAngle: this.physics.steerAngle,
          nitroActive: this.physics.nitroActive,
          drifting: this.physics.drifting,
          lap: this.currentLap,
          checkpoint: this.nextCheckpoint,
          progress: this.playerProgress,
          damage: this.physics.damage
        });
      }
    }

    this.emitHud();
  }

  updateCheckpoints(closestT) {
    const cps = this.trackBuilder.checkpoints;
    if (!cps.length) return;
    const targetCp = cps[this.nextCheckpoint % cps.length];
    const dist = this.playerMesh.root.position.distanceTo(targetCp.position);

    if (dist < 18) {
      if (this.mode === 'SURVIVAL') {
        this.survivalTimer = Math.min(60, this.survivalTimer + 4.5);
      }
      if (this.nextCheckpoint % cps.length === 0) {
        const lapTime = this.raceElapsedMs - this.lapStartMs;
        this.lapStartMs = this.raceElapsedMs;
        if (lapTime > 4000 && (!this.bestLapMs || lapTime < this.bestLapMs)) {
          this.bestLapMs = lapTime;
        }
        if (this.currentLap >= this.totalLaps && !['FREE_ROAM', 'TEST_DRIVE', 'SURVIVAL'].includes(this.mode)) {
          this.finishRace();
          return;
        }
        this.currentLap += 1;
        this.notifications.toast(`Lap ${this.currentLap} / ${this.totalLaps}`, 'info', 1800);
        this.audio.playCrowdCheer();
      }
      this.nextCheckpoint = (this.nextCheckpoint + 1) % cps.length;
    }

    this.playerProgress = (this.currentLap - 1) + closestT;
  }

  getPlayerPosition() {
    let rank = 1;
    for (const ai of this.aiOpponents) {
      if (ai.totalProgress > this.playerProgress) rank += 1;
    }
    return rank;
  }

  finishRace() {
    this.state = 'FINISHED';
    this.replay.stopRecording();
    this.audio.updateDrivingAudio({ racing: false });
    this.audio.playCrowdCheer();

    const position = this.getPlayerPosition();
    const totalRacers = this.aiOpponents.length + 1;
    const cleanBonus = Math.round(this.physics.cleanDriveTimer * 12);

    const summary = {
      trackCode: this.trackDef.code,
      vehicleCode: this.storage.state.selectedVehicleCode,
      mode: this.mode,
      weather: this.weather.currentWeather,
      position,
      totalRacers,
      totalTimeMs: Math.round(this.raceElapsedMs),
      bestLapMs: this.bestLapMs ? Math.round(this.bestLapMs) : Math.round(this.raceElapsedMs),
      driftScore: this.driftScore,
      speedBonus: this.speedBonus,
      cleanBonus,
      nitroBonus: this.nitroBonus,
      distanceKm: Number((this.trackDef.lengthKm * Math.min(this.currentLap, this.totalLaps)).toFixed(2)),
      topSpeedKmh: this.physics.topSpeedReachedKmh
    };

    const recorded = this.storage.recordRaceResult(summary);

    if (this.mode === 'MULTIPLAYER' && this.multiplayer?.connected) {
      this.multiplayer.emitFinish({ bestLapMs: summary.bestLapMs });
    }

    // Async backend persistence if logged in
    this.api.recordRace({
      trackCode: summary.trackCode,
      vehicleCode: summary.vehicleCode,
      gameMode: summary.mode,
      weather: summary.weather,
      position: summary.position,
      totalRacers: summary.totalRacers,
      totalTimeMs: summary.totalTimeMs,
      bestLapMs: summary.bestLapMs,
      driftScore: summary.driftScore,
      speedBonus: summary.speedBonus,
      cleanDrivingBonus: summary.cleanBonus,
      nitroBonus: summary.nitroBonus,
      distanceKm: summary.distanceKm,
      topSpeedReachedKmh: summary.topSpeedKmh,
      replayData: this.replay.exportCompactJson()
    }).catch(() => {});

    this.raceFinishListener?.({ summary, recorded });
  }

  syncPlayerMesh(dt, braking = false) {
    if (!this.playerMesh || !this.physics) return;
    this.playerMesh.root.position.set(this.physics.position.x, this.physics.position.y, this.physics.position.z);
    this.playerMesh.root.rotation.y = this.physics.heading;
    this.playerMesh.updateVisuals({
      speedKmh: this.physics.speedKmh,
      steerAngle: this.physics.steerAngle,
      braking,
      nitro: this.physics.nitroActive,
      pitch: this.physics.suspensionPitch,
      roll: this.physics.suspensionRoll
    }, dt);
  }

  renderSceneWithMirror() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setViewport(0, 0, w, h);
    this.renderer.setScissorTest(false);
    this.renderer.render(this.scene, this.cameraSystem.camera);

    const showMirror = this.state === 'RACING' && this.storage.state.settings.camera.rearViewMirror && w > 640;
    if (showMirror) {
      const mw = Math.round(w * 0.22);
      const mh = Math.round(h * 0.14);
      const mx = Math.round((w - mw) / 2);
      const my = h - mh - 18;
      this.renderer.setScissorTest(true);
      this.renderer.setScissor(mx, my, mw, mh);
      this.renderer.setViewport(mx, my, mw, mh);
      this.renderer.render(this.scene, this.cameraSystem.mirrorCamera);
      this.renderer.setScissorTest(false);
    }
  }

  emitHud() {
    if (!this.hudListener || !this.physics) return;
    this.hudListener({
      state: this.state,
      mode: this.mode,
      countdown: this.countdownRemaining,
      speedKmh: this.physics.speedKmh,
      rpm: this.physics.rpm,
      gear: this.physics.gear,
      nitro: this.physics.nitro,
      maxNitro: this.physics.getMaxNitro(),
      damage: this.physics.damage,
      lap: Math.min(this.currentLap, this.totalLaps),
      totalLaps: this.totalLaps,
      position: this.getPlayerPosition(),
      totalRacers: this.aiOpponents.length + 1,
      raceElapsedMs: this.raceElapsedMs,
      bestLapMs: this.bestLapMs,
      driftScore: this.driftScore,
      drifting: this.physics.drifting,
      survivalTimer: this.survivalTimer,
      playerPos: this.physics.position,
      playerHeading: this.physics.heading,
      aiPositions: this.aiOpponents.map((a) => a.position),
      trackCurve: this.trackBuilder.curve
    });
  }
}
