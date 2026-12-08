export class HudController {
  constructor(storage, gameEngine, multiplayer) {
    this.storage = storage;
    this.game = gameEngine;
    this.multiplayer = multiplayer;
    this.minimapCanvas = document.getElementById('hud-minimap');
    this.minimapCtx = this.minimapCanvas?.getContext('2d') || null;
  }

  applyHudSettings() {
    const hud = this.storage.state.settings.hud;
    const overlay = document.getElementById('race-hud');
    if (!overlay) return;
    overlay.style.opacity = String((hud.hudOpacity ?? 92) / 100);
    overlay.style.transform = `scale(${(hud.hudScale ?? 100) / 100})`;

    document.getElementById('hud-minimap-wrap')?.classList.toggle('hidden', !hud.miniMap);
    document.getElementById('hud-speed-box')?.classList.toggle('hidden', !hud.speedometer);
    document.getElementById('hud-rpm-box')?.classList.toggle('hidden', !hud.tachometer);
    document.getElementById('hud-nitro-box')?.classList.toggle('hidden', !hud.nitroMeter);
    document.getElementById('hud-damage-box')?.classList.toggle('hidden', !hud.damageIndicator);
  }

  formatTime(ms) {
    if (!ms || ms < 0) return '--:--.--';
    const mins = Math.floor(ms / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    const hundredths = Math.floor((ms % 1000) / 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
  }

  update(data) {
    const useMph = this.storage.state.settings.gameplay.speedUnits === 'MPH';
    const speedVal = Math.round(useMph ? data.speedKmh * 0.621371 : data.speedKmh);
    const unitLabel = useMph ? 'MPH' : 'KM/H';

    const el = (id) => document.getElementById(id);
    if (el('hud-speed')) el('hud-speed').textContent = String(speedVal);
    if (el('hud-unit')) el('hud-unit').textContent = unitLabel;
    if (el('hud-gear')) el('hud-gear').textContent = data.gear === 0 ? 'R' : data.gear === 1 ? 'N' : String(data.gear - 1);
    if (el('hud-rpm-bar')) el('hud-rpm-bar').style.width = `${Math.min(100, (data.rpm / 8400) * 100)}%`;
    if (el('hud-nitro-bar')) el('hud-nitro-bar').style.width = `${Math.min(100, (data.nitro / data.maxNitro) * 100)}%`;
    if (el('hud-damage-bar')) el('hud-damage-bar').style.width = `${Math.min(100, data.damage)}%`;

    if (el('hud-pos')) el('hud-pos').textContent = `${data.position}/${data.totalRacers}`;
    if (el('hud-lap')) el('hud-lap').textContent = data.mode === 'FREE_ROAM' || data.mode === 'TEST_DRIVE' ? 'OPEN' : `${data.lap}/${data.totalLaps}`;
    if (el('hud-timer')) el('hud-timer').textContent = this.formatTime(data.raceElapsedMs);
    if (el('hud-best-lap')) el('hud-best-lap').textContent = this.formatTime(data.bestLapMs);
    if (el('hud-drift')) el('hud-drift').textContent = `${data.driftScore.toLocaleString()}${data.drifting ? ' 🔥' : ''}`;

    const survBox = el('hud-survival-box');
    if (survBox) {
      survBox.classList.toggle('hidden', data.mode !== 'SURVIVAL');
      if (el('hud-survival-time')) el('hud-survival-time').textContent = `${Math.ceil(data.survivalTimer)}s`;
    }

    const cdOverlay = el('countdown-overlay');
    if (cdOverlay) {
      if (data.state === 'COUNTDOWN' && data.countdown > 0) {
        cdOverlay.classList.remove('hidden');
        cdOverlay.textContent = String(data.countdown);
      } else {
        cdOverlay.classList.add('hidden');
      }
    }

    this.drawMiniMap(data);
  }

  drawMiniMap(data) {
    if (!this.minimapCtx || !data.trackCurve || !this.storage.state.settings.hud.miniMap) return;
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const scale = 0.24;
    const cx = w / 2;
    const cy = h / 2;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    const pts = data.trackCurve.getSpacedPoints(60);
    pts.forEach((p, idx) => {
      const mx = cx + p.x * scale;
      const my = cy + p.z * scale;
      if (idx === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.closePath();
    ctx.stroke();

    // AI Dots
    ctx.fillStyle = '#f97316';
    data.aiPositions.forEach((p) => {
      ctx.beginPath();
      ctx.arc(cx + p.x * scale, cy + p.z * scale, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Player Dot
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx + data.playerPos.x * scale, cy + data.playerPos.z * scale, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}
