/**
 * Procedural Web Audio API Sound System with 3D Positional Audio (PannerNode),
 * RPM-coupled engine synthesis, tire skid noise, nitro boost, collisions,
 * dynamic weather ambience, crowd cheers, background music, and UI feedback.
 */
export class AudioEngine {
  constructor(storage) {
    this.storage = storage;
    this.ctx = null;
    this.masterGain = null;
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineGain = null;
    this.skidGain = null;
    this.weatherGain = null;
    this.musicGain = null;
    this.musicInterval = null;
    this.initialized = false;
  }

  init() {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);

    // Engine Synth
    this.engineOsc = this.ctx.createOscillator();
    this.engineSubOsc = this.ctx.createOscillator();
    const engineFilter = this.ctx.createBiquadFilter();
    this.engineGain = this.ctx.createGain();

    this.engineOsc.type = 'sawtooth';
    this.engineSubOsc.type = 'triangle';
    this.engineOsc.frequency.value = 65;
    this.engineSubOsc.frequency.value = 32.5;
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 380;
    this.engineGain.gain.value = 0;

    this.engineOsc.connect(engineFilter);
    this.engineSubOsc.connect(engineFilter);
    engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);
    this.engineOsc.start();
    this.engineSubOsc.start();

    // Tire Skid Noise Buffer
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const out = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) out[i] = Math.random() * 2 - 1;

    const skidNoise = this.ctx.createBufferSource();
    skidNoise.buffer = noiseBuffer;
    skidNoise.loop = true;
    const skidFilter = this.ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1150;
    skidFilter.Q.value = 3.5;
    this.skidGain = this.ctx.createGain();
    this.skidGain.gain.value = 0;

    skidNoise.connect(skidFilter);
    skidFilter.connect(this.skidGain);
    this.skidGain.connect(this.masterGain);
    skidNoise.start();

    // Weather Ambient Noise
    const weatherNoise = this.ctx.createBufferSource();
    weatherNoise.buffer = noiseBuffer;
    weatherNoise.loop = true;
    const weatherFilter = this.ctx.createBiquadFilter();
    weatherFilter.type = 'lowpass';
    weatherFilter.frequency.value = 600;
    this.weatherGain = this.ctx.createGain();
    this.weatherGain.gain.value = 0;
    weatherNoise.connect(weatherFilter);
    weatherFilter.connect(this.weatherGain);
    this.weatherGain.connect(this.masterGain);
    weatherNoise.start();

    // Background Music Gain
    this.musicGain = this.ctx.createGain();
    this.musicGain.connect(this.masterGain);

    this.initialized = true;
    this.applySettings();
    this.startBackgroundMusic();
  }

  applySettings() {
    if (!this.initialized) return;
    const audio = this.storage.state.settings.audio;
    this.masterGain.gain.setTargetAtTime(audio.masterVolume, this.ctx.currentTime, 0.05);
    this.musicGain.gain.setTargetAtTime(audio.musicVolume * 0.14, this.ctx.currentTime, 0.05);
  }

  updateDrivingAudio({ rpmRatio = 0, throttle = false, drifting = false, speedKmh = 0, nitro = false, racing = false, weather = 'SUNNY' }) {
    if (!this.initialized) return;
    const audio = this.storage.state.settings.audio;
    const t = this.ctx.currentTime;

    if (!racing) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.08);
      this.skidGain.gain.setTargetAtTime(0, t, 0.05);
      this.weatherGain.gain.setTargetAtTime(0, t, 0.1);
      return;
    }

    const baseFreq = 48 + rpmRatio * 145 + (nitro ? 35 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, t, 0.04);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, t, 0.04);
    const engVol = audio.engineVolume * (throttle ? 0.14 : 0.07);
    this.engineGain.gain.setTargetAtTime(engVol, t, 0.05);

    const skidLevel = drifting && speedKmh > 28 ? audio.effectsVolume * 0.11 : 0;
    this.skidGain.gain.setTargetAtTime(skidLevel, t, 0.04);

    const weatherLevel = ['RAIN', 'THUNDERSTORM', 'SNOW'].includes(weather)
      ? audio.ambientVolume * 0.08
      : 0;
    this.weatherGain.gain.setTargetAtTime(weatherLevel, t, 0.2);
  }

  playCollision(intensity = 0.5, spatialOffset = null) {
    if (!this.initialized) return;
    const audio = this.storage.state.settings.audio;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.25);

    gain.gain.setValueAtTime(Math.min(0.45, audio.effectsVolume * 0.35 * intensity), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

    if (spatialOffset && this.ctx.createPanner) {
      const panner = this.ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.setPosition(spatialOffset.x, spatialOffset.y, spatialOffset.z);
      osc.connect(gain);
      gain.connect(panner);
      panner.connect(this.masterGain);
    } else {
      osc.connect(gain);
      gain.connect(this.masterGain);
    }

    osc.start(t);
    osc.stop(t + 0.3);
  }

  playNitroBurst() {
    if (!this.initialized) return;
    const audio = this.storage.state.settings.audio;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(640, t + 0.22);
    gain.gain.setValueAtTime(audio.effectsVolume * 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  playUiSound(type = 'click') {
    if (!this.initialized) return;
    const audio = this.storage.state.settings.audio;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (type === 'countdown') {
      osc.frequency.setValueAtTime(520, t);
    } else if (type === 'go') {
      osc.frequency.setValueAtTime(880, t);
    } else if (type === 'unlock') {
      osc.frequency.setValueAtTime(660, t);
      osc.frequency.setValueAtTime(990, t + 0.08);
    } else {
      osc.frequency.setValueAtTime(420, t);
    }

    osc.type = 'sine';
    gain.gain.setValueAtTime(audio.uiVolume * 0.1, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  playCrowdCheer() {
    if (!this.initialized) return;
    const audio = this.storage.state.settings.audio;
    const t = this.ctx.currentTime;
    [440, 554, 659, 880].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(audio.ambientVolume * 0.06, t + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t + idx * 0.06);
      osc.stop(t + 0.7);
    });
  }

  startBackgroundMusic() {
    if (this.musicInterval) return;
    const notes = [110, 110, 146.83, 130.81, 98, 98, 130.81, 164.81];
    let step = 0;
    this.musicInterval = setInterval(() => {
      if (!this.initialized || this.ctx.state !== 'running') return;
      const audio = this.storage.state.settings.audio;
      if (audio.musicVolume <= 0.01) return;

      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = notes[step % notes.length];
      g.gain.setValueAtTime(0.35, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(t);
      osc.stop(t + 0.25);
      step += 1;
    }, 280);
  }
}
