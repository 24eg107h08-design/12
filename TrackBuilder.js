import * as THREE from 'three';

/**
 * Procedurally constructs closed-loop 3D tracks for all 9 environments
 * including Bridges, Tunnels, Traffic Signals, Environment Buildings/Trees,
 * Pedestrians, Traffic Vehicles, Fuel Stations, Hidden Collectibles, and Checkpoints.
 */
export class TrackBuilder {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.curve = null;
    this.roadWidth = 18;
    this.checkpoints = [];
    this.trafficCars = [];
    this.pedestrians = [];
    this.trafficSignals = [];
    this.fuelStations = [];
    this.collectibles = [];
    this.racingLineMesh = null;
    this.roadMaterial = null;
    this.signalTimer = 0;
  }

  build(trackDef, { wetRoad = false, showRacingLine = true } = {}) {
    this.clear();

    // Ground plane
    const groundMat = new THREE.MeshStandardMaterial({
      color: trackDef.groundColor,
      roughness: 0.92,
      metalness: 0.05
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.08;
    ground.receiveShadow = true;
    this.group.add(ground);

    // Closed-loop spline points
    const pts = [];
    const numPts = 24;
    for (let i = 0; i < numPts; i++) {
      const a = (i / numPts) * Math.PI * 2;
      const wobble = Math.sin(a * 3) * trackDef.wobble + Math.cos(a * 2) * (trackDef.wobble * 0.5);
      const x = Math.cos(a) * (trackDef.radiusX + wobble);
      const z = Math.sin(a) * (trackDef.radiusZ + wobble * 0.65);
      // Elevate a section for a bridge
      const y = i >= 6 && i <= 9 ? Math.sin(((i - 6) / 3) * Math.PI) * 5.2 : 0;
      pts.push(new THREE.Vector3(x, y, z));
    }

    this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
    const segments = 240;
    const roadPoints = this.curve.getSpacedPoints(segments);

    // Build Road Ribbon Geometry
    const positions = [];
    const uvs = [];
    const indices = [];
    const linePositions = [];

    for (let i = 0; i <= segments; i++) {
      const t = (i % segments) / segments;
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t).normalize();
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

      const left = p.clone().addScaledVector(side, -this.roadWidth / 2);
      const right = p.clone().addScaledVector(side, this.roadWidth / 2);

      positions.push(left.x, left.y + 0.04, left.z, right.x, right.y + 0.04, right.z);
      uvs.push(0, i * 0.25, 1, i * 0.25);

      linePositions.push(p.x, p.y + 0.09, p.z);

      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();

    this.roadMaterial = new THREE.MeshStandardMaterial({
      color: trackDef.roadColor,
      roughness: wetRoad ? 0.16 : 0.78,
      metalness: wetRoad ? 0.55 : 0.12
    });
    const roadMesh = new THREE.Mesh(roadGeo, this.roadMaterial);
    roadMesh.receiveShadow = true;
    this.group.add(roadMesh);

    // Racing Line Guide
    const lineGeo = new THREE.BufferGeometry().setFromPoints(
      linePositions.reduce((arr, _, idx) => {
        if (idx % 3 === 0) arr.push(new THREE.Vector3(linePositions[idx], linePositions[idx + 1], linePositions[idx + 2]));
        return arr;
      }, [])
    );
    const lineMat = new THREE.LineBasicMaterial({ color: trackDef.accentColor, transparent: true, opacity: 0.75 });
    this.racingLineMesh = new THREE.LineLoop(lineGeo, lineMat);
    this.racingLineMesh.visible = showRacingLine;
    this.group.add(this.racingLineMesh);

    // Start / Finish Gantry & Checkpoints
    this.buildStartGate();
    this.buildCheckpoints(12);
    this.buildBridgeAndTunnel();
    this.buildTrafficSignals();
    this.buildFuelStations();
    this.buildHiddenCollectibles(trackDef);
    this.buildScenery(trackDef, roadPoints);
    this.spawnTrafficVehicles(8);
    this.spawnPedestrians(14);
  }

  setWetRoad(wet) {
    if (!this.roadMaterial) return;
    this.roadMaterial.roughness = wet ? 0.14 : 0.78;
    this.roadMaterial.metalness = wet ? 0.58 : 0.12;
  }

  setRacingLineVisible(visible) {
    if (this.racingLineMesh) this.racingLineMesh.visible = visible;
  }

  buildStartGate() {
    const p = this.curve.getPointAt(0);
    const tan = this.curve.getTangentAt(0).normalize();
    const angle = Math.atan2(tan.x, tan.z);

    const gate = new THREE.Group();
    gate.position.copy(p);
    gate.rotation.y = angle;

    const pillarMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.5 });
    [-this.roadWidth / 2 - 0.6, this.roadWidth / 2 + 0.6].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 7, 0.9), pillarMat);
      pillar.position.set(px, 3.5, 0);
      gate.add(pillar);
    });

    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(this.roadWidth + 2, 1.5, 0.8),
      new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#991b1b', emissiveIntensity: 0.5 })
    );
    banner.position.set(0, 6.5, 0);
    gate.add(banner);

    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(this.roadWidth, 2.2),
      new THREE.MeshBasicMaterial({ color: '#ffffff' })
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.08;
    gate.add(strip);

    this.group.add(gate);
  }

  buildCheckpoints(count) {
    this.checkpoints = [];
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t).normalize();
      this.checkpoints.push({ index: i, t, position: p, tangent: tan });
    }
  }

  buildBridgeAndTunnel() {
    // Bridge pillars under t = 0.25..0.38
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.7 });
    for (let t = 0.25; t <= 0.39; t += 0.035) {
      const p = this.curve.getPointAt(t);
      if (p.y > 0.6) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, p.y, 10), pillarMat);
        col.position.set(p.x, p.y / 2, p.z);
        this.group.add(col);
      }
    }

    // Tunnel around t = 0.62..0.71
    const tunnelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85, side: THREE.DoubleSide });
    const lightMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
    for (let t = 0.62; t <= 0.71; t += 0.015) {
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t).normalize();
      const arch = new THREE.Mesh(
        new THREE.CylinderGeometry(this.roadWidth * 0.65, this.roadWidth * 0.65, 9, 14, 1, true, 0, Math.PI),
        tunnelMat
      );
      arch.position.set(p.x, p.y, p.z);
      arch.rotation.z = Math.PI / 2;
      arch.rotation.y = Math.atan2(tan.x, tan.z) + Math.PI / 2;
      this.group.add(arch);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.2, 3), lightMat);
      strip.position.set(p.x, p.y + this.roadWidth * 0.56, p.z);
      strip.rotation.y = Math.atan2(tan.x, tan.z);
      this.group.add(strip);
    }
  }

  buildTrafficSignals() {
    this.trafficSignals = [];
    [0.14, 0.52, 0.84].forEach((t) => {
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t).normalize();
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const pos = p.clone().addScaledVector(side, this.roadWidth / 2 + 2.2);

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 6, 8),
        new THREE.MeshStandardMaterial({ color: '#334155' })
      );
      pole.position.set(pos.x, pos.y + 3, pos.z);
      this.group.add(pole);

      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.7, 1.8, 0.7),
        new THREE.MeshStandardMaterial({ color: '#0f172a' })
      );
      box.position.set(pos.x, pos.y + 5.5, pos.z);
      this.group.add(box);

      const bulbMat = new THREE.MeshBasicMaterial({ color: '#22c55e' });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), bulbMat);
      bulb.position.set(pos.x, pos.y + 5.5, pos.z);
      this.group.add(bulb);
      this.trafficSignals.push({ bulbMat });
    });
  }

  buildFuelStations() {
    this.fuelStations = [];
    [0.45, 0.9].forEach((t) => {
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t).normalize();
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const stationPos = p.clone().addScaledVector(side, this.roadWidth * 0.72);

      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(9, 0.6, 12),
        new THREE.MeshStandardMaterial({ color: '#0ea5e9', emissive: '#0369a1', emissiveIntensity: 0.4 })
      );
      canopy.position.set(stationPos.x, stationPos.y + 4.8, stationPos.z);
      canopy.rotation.y = Math.atan2(tan.x, tan.z);
      this.group.add(canopy);

      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(7, 0.1, 10),
        new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.35 })
      );
      pad.position.set(stationPos.x, stationPos.y + 0.08, stationPos.z);
      pad.rotation.y = Math.atan2(tan.x, tan.z);
      this.group.add(pad);

      this.fuelStations.push({ position: stationPos, radius: 6.5, cooldown: 0 });
    });
  }

  buildHiddenCollectibles(trackDef) {
    this.collectibles = [];
    const mat = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.8, metalness: 0.9 });
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t).normalize();
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const offset = (i % 2 === 0 ? 1 : -1) * (this.roadWidth * 0.38);
      const cPos = p.clone().addScaledVector(side, offset);

      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), mat);
      mesh.position.set(cPos.x, cPos.y + 1.35, cPos.z);
      this.group.add(mesh);

      this.collectibles.push({
        id: `${trackDef.code}-c${i}`,
        mesh,
        position: cPos,
        collected: false
      });
    }
  }

  buildScenery(trackDef, roadPoints) {
    const env = trackDef.environment;
    const isCity = env.includes('City') || env.includes('Industrial') || env.includes('Highway');
    const isSnow = env.includes('Snow');
    const isDesert = env.includes('Desert');

    for (let i = 0; i < 95; i++) {
      const angle = (i / 95) * Math.PI * 2;
      const dist = (i % 2 === 0 ? 1 : -1) * (22 + (i * 13) % 85);
      const t = (i / 95) % 1;
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t).normalize();
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const pos = p.clone().addScaledVector(side, dist);

      // Skip if too close to road
      let tooClose = false;
      for (let j = 0; j < roadPoints.length; j += 4) {
        if (pos.distanceTo(roadPoints[j]) < this.roadWidth + 4) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      if (isCity) {
        const h = 12 + ((i * 7) % 45);
        const w = 7 + ((i * 3) % 10);
        const building = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, w),
          new THREE.MeshStandardMaterial({
            color: env === 'Night City' ? '#1e1b4b' : '#475569',
            emissive: env === 'Night City' ? trackDef.accentColor : '#000000',
            emissiveIntensity: env === 'Night City' ? 0.25 : 0,
            roughness: 0.4
          })
        );
        building.position.set(pos.x, h / 2, pos.z);
        building.castShadow = true;
        this.group.add(building);
      } else if (isDesert) {
        const rock = new THREE.Mesh(
          new THREE.ConeGeometry(4 + (i % 5), 7 + (i % 12), 5),
          new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.95 })
        );
        rock.position.set(pos.x, 3.5, pos.z);
        this.group.add(rock);
      } else {
        // Trees / Pine / Palm
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.5, 4, 6),
          new THREE.MeshStandardMaterial({ color: '#78350f' })
        );
        trunk.position.set(pos.x, 2, pos.z);
        this.group.add(trunk);

        const crown = new THREE.Mesh(
          new THREE.ConeGeometry(2.8, 7, 7),
          new THREE.MeshStandardMaterial({ color: isSnow ? '#e2e8f0' : '#15803d', roughness: 0.8 })
        );
        crown.position.set(pos.x, 6.5, pos.z);
        crown.castShadow = true;
        this.group.add(crown);
      }
      void angle;
    }
  }

  spawnTrafficVehicles(count) {
    this.trafficCars = [];
    const colors = ['#94a3b8', '#f8fafc', '#eab308', '#38bdf8', '#22c55e'];
    for (let i = 0; i < count; i++) {
      const t = (i + 0.2) / count;
      const laneOffset = i % 2 === 0 ? -4.2 : 4.2;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 1.35, 4.2),
        new THREE.MeshStandardMaterial({ color: colors[i % colors.length], metalness: 0.4, roughness: 0.4 })
      );
      mesh.castShadow = true;
      this.group.add(mesh);
      this.trafficCars.push({ t, laneOffset, speedT: 0.008 + (i % 3) * 0.002, mesh, position: new THREE.Vector3() });
    }
  }

  spawnPedestrians(count) {
    this.pedestrians = [];
    const mat = new THREE.MeshStandardMaterial({ color: '#f43f5e' });
    for (let i = 0; i < count; i++) {
      const t = (i / count) % 1;
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t).normalize();
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const basePos = p.clone().addScaledVector(side, (i % 2 === 0 ? 1 : -1) * (this.roadWidth / 2 + 2.5));

      const ped = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.1, 4, 6), mat);
      ped.position.set(basePos.x, basePos.y + 0.9, basePos.z);
      this.group.add(ped);
      this.pedestrians.push({ mesh: ped, basePos, phase: i * 0.7, tangent: tan });
    }
  }

  getTrackHeightAndDistance(x, z) {
    if (!this.curve) return { y: 0, distFromCenter: 0, closestT: 0 };
    let bestDist = Infinity;
    let bestT = 0;
    let bestPt = null;
    const samples = 80;
    for (let i = 0; i < samples; i++) {
      const t = i / samples;
      const pt = this.curve.getPointAt(t);
      const d = Math.hypot(x - pt.x, z - pt.z);
      if (d < bestDist) {
        bestDist = d;
        bestT = t;
        bestPt = pt;
      }
    }
    return {
      y: bestPt ? bestPt.y : 0,
      distFromCenter: bestDist,
      closestT: bestT,
      closestPoint: bestPt
    };
  }

  update(dt, elapsed) {
    // Traffic Signal cycling
    this.signalTimer += dt;
    const cycle = Math.floor(this.signalTimer / 4) % 3;
    const sigColor = cycle === 0 ? '#22c55e' : cycle === 1 ? '#facc15' : '#ef4444';
    this.trafficSignals.forEach((s) => s.bulbMat.color.set(sigColor));

    // Move civilian traffic cars
    this.trafficCars.forEach((car) => {
      car.t = (car.t + car.speedT * dt) % 1;
      const p = this.curve.getPointAt(car.t);
      const tan = this.curve.getTangentAt(car.t).normalize();
      const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      car.position.copy(p).addScaledVector(side, car.laneOffset);
      car.mesh.position.set(car.position.x, car.position.y + 0.7, car.position.z);
      car.mesh.rotation.y = Math.atan2(tan.x, tan.z);
    });

    // Animate pedestrians walking beside road
    this.pedestrians.forEach((ped) => {
      const walk = Math.sin(elapsed * 2.2 + ped.phase) * 2.2;
      ped.mesh.position.x = ped.basePos.x + ped.tangent.x * walk;
      ped.mesh.position.z = ped.basePos.z + ped.tangent.z * walk;
    });

    // Spin hidden collectibles
    this.collectibles.forEach((c) => {
      if (!c.collected) {
        c.mesh.rotation.y += dt * 2.4;
        c.mesh.position.y = c.position.y + 1.35 + Math.sin(elapsed * 3) * 0.25;
      }
    });

    // Tick fuel station cooldowns
    this.fuelStations.forEach((fs) => {
      if (fs.cooldown > 0) fs.cooldown = Math.max(0, fs.cooldown - dt);
    });
  }

  clear() {
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
    }
    this.checkpoints = [];
    this.trafficCars = [];
    this.pedestrians = [];
    this.trafficSignals = [];
    this.fuelStations = [];
    this.collectibles = [];
  }
}
