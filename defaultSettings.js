export function createDefaultSettings() {
  return {
    graphics: {
      resolution: '100%',
      fullscreen: false,
      textureQuality: 'high',
      shadowQuality: 'medium',
      reflectionQuality: 'medium',
      antiAliasing: true,
      vsync: true,
      fpsLimit: 60,
      motionBlur: false,
      bloom: true,
      hdr: true,
      brightness: 100,
      gamma: 2.2,
      renderDistance: 450,
      particleQuality: 'high',
      colorBlindMode: 'none'
    },
    audio: {
      masterVolume: 0.8,
      musicVolume: 0.45,
      engineVolume: 0.85,
      effectsVolume: 0.8,
      ambientVolume: 0.6,
      voiceChatVolume: 0.75,
      microphoneVolume: 0.75,
      uiVolume: 0.7,
      audioOutput: 'stereo'
    },
    controls: {
      keyAccelerate: 'KeyW',
      keyBrake: 'KeyS',
      keyLeft: 'KeyA',
      keyRight: 'KeyD',
      keyHandbrake: 'Space',
      keyNitro: 'ShiftLeft',
      keyGearUp: 'KeyE',
      keyGearDown: 'KeyQ',
      keyCamera: 'KeyC',
      keyResetCar: 'KeyR',
      controllerProfile: 'standard',
      steeringSensitivity: 1.0,
      brakeSensitivity: 1.0,
      mouseSensitivity: 0.8,
      controllerVibration: true,
      deadZone: 0.12,
      autoAccelerate: false,
      autoBrake: false
    },
    gameplay: {
      difficulty: 'MEDIUM',
      handlingPreset: 'ARCADE',
      transmission: 'AUTOMATIC',
      abs: true,
      tractionControl: true,
      stabilityControl: true,
      racingLine: true,
      damageLevel: 'COSMETIC',
      speedUnits: 'KMH'
    },
    camera: {
      cameraType: 'THIRD_PERSON',
      cameraDistance: 8.5,
      cameraHeight: 3.4,
      fov: 68,
      cameraShake: true,
      autoCameraReset: true,
      rearViewMirror: true
    },
    accessibility: {
      subtitles: true,
      subtitleSize: 'medium',
      highContrast: false,
      textScaling: 100,
      uiScaling: 100,
      screenReader: false,
      simplifiedControls: false
    },
    language: {
      uiLanguage: 'en',
      voiceLanguage: 'en',
      subtitleLanguage: 'en'
    },
    online: {
      matchmakingRegion: 'global',
      crossPlatformPlay: true,
      privacy: 'public',
      voiceChatEnabled: false,
      friendRequestsEnabled: true
    },
    notifications: {
      dailyRewards: true,
      events: true,
      achievements: true,
      friendRequests: true
    },
    account: {
      cloudSyncAuto: true,
      themeMode: 'dark'
    },
    hud: {
      miniMap: true,
      speedometer: true,
      tachometer: true,
      nitroMeter: true,
      damageIndicator: true,
      hudScale: 100,
      hudOpacity: 92
    },
    privacy: {
      twoFactorAuth: false,
      connectedAccounts: 'None',
      dataSharing: false
    }
  };
}
