import * as THREE from 'three';
import { WEATHER_MODES } from '../config/constants.js';

/**
 * Dynamic Weather System supporting Sunny, Rain, Fog, Snow, Thunderstorm, Sunset, and Night
 * with dynamic lighting, wet road reflections, fog visibility, and rain/snow particle systems.
 */
export class WeatherSystem {
  constructor(scene) {
    this.scene = scene;
    this.currentWeather = 'SUNNY';
    this.particles = null;
    this.ambientLight = new THREE.AmbientLight('#ffffff', 0.65);
    this.sunLight = new THREE.DirectionalLight('#fffbeb', 1.25);
    this.sunLight.position.set(120, 180, 90);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 500;
    const d = 220;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;

    this.scene.add(this.ambientLight);
    this.scene.add(this.sunLight);
    this.lightningTimer = 0;
  }

  setWeather(weatherId, trackDef, renderDistance = 450) {
    this.currentWeather = weatherId || 'SUNNY';

    if (this.particles) {
      this.scene.remove(this.particles);
      this.particles.geometry.dispose();
      this.particles.material.dispose();
      this.particles = null;
    }

    let sky = trackDef?.skyColor || '#60a5fa';
    let fogDist = renderDistance;
    this.ambientLight.intensity = 0.65;
    this.sunLight.intensity = 1.25;
    this.sunLight.color.set('#fffbeb');

    switch (this.currentWeather) {
      case 'RAIN':
        sky = '#475569';
        fogDist = renderDistance * 0.68;
        this.ambientLight.intensity = 0.5;
        this.sunLight.intensity = 0.65;
        this.createParticles(1600, '#93c5fd', 0.35, 3.2);
        break;
      case 'THUNDERSTORM':
        sky = '#1e293b';
        fogDist = renderDistance * 0.52;
        this.ambientLight.intensity = 0.35;
        this.sunLight.intensity = 0.45;
        this.createParticles(2400, '#cbd5e1', 0.45, 4.0);
        break;
      case 'FOG':
        sky = '#cbd5e1';
        fogDist = renderDistance * 0.32;
        this.ambientLight.intensity = 0.7;
        this.sunLight.intensity = 0.5;
        break;
      case 'SNOW':
        sky = '#cbd5e1';
        fogDist = renderDistance * 0.58;
        this.ambientLight.intensity = 0.78;
        this.sunLight.intensity = 0.75;
        this.createParticles(1500, '#ffffff', 0.75, 0.9);
        break;
      case 'SUNSET':
        sky = '#fb7185';
        fogDist = renderDistance * 0.85;
        this.ambientLight.intensity = 0.55;
        this.sunLight.color.set('#fb923c');
        this.sunLight.intensity = 1.1;
        this.sunLight.position.set(-160, 55, 110);
        break;
      case 'NIGHT':
        sky = '#090d16';
        fogDist = renderDistance * 0.62;
        this.ambientLight.intensity = 0.25;
        this.sunLight.color.set('#93c5fd');
        this.sunLight.intensity = 0.42;
        break;
      default:
        break;
    }

    this.scene.background = new THREE.Color(sky);
    this.scene.fog = new THREE.Fog(sky, fogDist * 0.25, fogDist);
  }

  createParticles(count, color, size, stretchY) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 180;
      positions[i * 3 + 1] = Math.random() * 60;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 180;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.75 });
    this.particles = new THREE.Points(geo, mat);
    this.particles.userData.stretchY = stretchY;
    this.scene.add(this.particles);
  }

  getGripMultiplier() {
    return WEATHER_MODES.find((w) => w.id === this.currentWeather)?.gripFactor ?? 1.0;
  }

  isWetRoad() {
    return this.currentWeather === 'RAIN' || this.currentWeather === 'THUNDERSTORM';
  }

  update(dt, playerPos) {
    if (this.particles && playerPos) {
      this.particles.position.set(playerPos.x, 0, playerPos.z);
      const posAttr = this.particles.geometry.getAttribute('position');
      const fallSpeed = this.currentWeather === 'SNOW' ? 9 : 44;
      for (let i = 0; i < posAttr.count; i++) {
        let y = posAttr.getY(i) - fallSpeed * dt;
        if (y < 0) y = 55;
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }

    if (this.currentWeather === 'THUNDERSTORM') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.sunLight.intensity = 3.2;
        this.lightningTimer = 4 + Math.random() * 8;
      } else {
        this.sunLight.intensity += (0.45 - this.sunLight.intensity) * Math.min(1, 5 * dt);
      }
    }
  }
}
