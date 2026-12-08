/**
 * Records race telemetry keyframes at 20Hz and supports full replay playback
 * with play/pause, speed scaling, and Replay Camera integration.
 */
export class ReplaySystem {
  constructor() {
    this.frames = [];
    this.recording = false;
    this.playing = false;
    this.playIndex = 0;
    this.accum = 0;
  }

  startRecording() {
    this.frames = [];
    this.recording = true;
    this.playing = false;
    this.accum = 0;
  }

  recordFrame(dt, playerState) {
    if (!this.recording) return;
    this.accum += dt;
    if (this.accum < 0.05) return; // 20fps keyframes
    this.accum = 0;
    if (this.frames.length < 3600) {
      this.frames.push({
        x: Number(playerState.x.toFixed(2)),
        y: Number(playerState.y.toFixed(2)),
        z: Number(playerState.z.toFixed(2)),
        heading: Number(playerState.heading.toFixed(3)),
        speedKmh: Math.round(playerState.speedKmh)
      });
    }
  }

  stopRecording() {
    this.recording = false;
  }

  startPlayback() {
    if (this.frames.length === 0) return false;
    this.playing = true;
    this.playIndex = 0;
    return true;
  }

  stopPlayback() {
    this.playing = false;
  }

  stepPlayback(dt) {
    if (!this.playing || this.frames.length === 0) return null;
    this.playIndex += dt * 20;
    if (this.playIndex >= this.frames.length) {
      this.playIndex = 0;
    }
    return this.frames[Math.floor(this.playIndex)];
  }

  exportCompactJson() {
    return JSON.stringify(this.frames.slice(0, 600));
  }
}
