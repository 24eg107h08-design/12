export const API_BASE_URL =
  window.__APEX_CONFIG__?.API_BASE_URL ||
  (window.location.hostname === 'localhost' ? 'http://localhost:8080/api' : '/api');

export const MULTIPLAYER_URL =
  window.__APEX_CONFIG__?.MULTIPLAYER_URL ||
  (window.location.hostname === 'localhost' ? 'http://localhost:3001' : window.location.origin);

export const GAME_MODES = [
  { id: 'CAREER', name: 'Career Mode', desc: 'Unlock stages, earn coins, and claim championship titles.' },
  { id: 'QUICK_RACE', name: 'Quick Race', desc: 'Pick any track, vehicle, weather, and AI difficulty.' },
  { id: 'TIME_TRIAL', name: 'Time Trial', desc: 'Solo hot-lap challenge against your personal best ghost.' },
  { id: 'SURVIVAL', name: 'Survival Mode', desc: 'Endless checkpoints with escalating traffic and speed targets.' },
  { id: 'FREE_ROAM', name: 'Free Roam', desc: 'Explore open environments, find hidden collectibles & fuel stations.' },
  { id: 'MULTIPLAYER', name: 'Multiplayer', desc: 'Real-time Socket.IO lobbies, matchmaking, and private rooms.' }
];

export const WEATHER_MODES = [
  { id: 'SUNNY', label: 'Sunny', gripFactor: 1.0, visibility: 1.0 },
  { id: 'RAIN', label: 'Rain', gripFactor: 0.78, visibility: 0.72 },
  { id: 'FOG', label: 'Fog', gripFactor: 0.92, visibility: 0.42 },
  { id: 'SNOW', label: 'Snow', gripFactor: 0.65, visibility: 0.65 },
  { id: 'THUNDERSTORM', label: 'Thunderstorm', gripFactor: 0.7, visibility: 0.55 },
  { id: 'SUNSET', label: 'Sunset', gripFactor: 0.98, visibility: 0.9 },
  { id: 'NIGHT', label: 'Night', gripFactor: 0.94, visibility: 0.68 }
];

export const CAMERA_MODES = [
  { id: 'THIRD_PERSON', label: 'Third Person' },
  { id: 'FIRST_PERSON', label: 'First Person' },
  { id: 'COCKPIT', label: 'Cockpit View' },
  { id: 'HOOD', label: 'Hood View' },
  { id: 'TOP', label: 'Top View' },
  { id: 'CINEMATIC', label: 'Cinematic Camera' },
  { id: 'REPLAY', label: 'Replay Camera' }
];

export const AVATARS = [
  { id: 'driver-01', label: 'Apex Pro', color: '#ef4444', badge: '🏁' },
  { id: 'driver-02', label: 'Drift King', color: '#3b82f6', badge: '🔥' },
  { id: 'driver-03', label: 'Night Owl', color: '#8b5cf6', badge: '⚡' },
  { id: 'driver-04', label: 'Track Marshal', color: '#10b981', badge: '🏆' },
  { id: 'driver-05', label: 'Desert Fox', color: '#f59e0b', badge: '🦊' },
  { id: 'driver-06', label: 'Cyber Pilot', color: '#06b6d4', badge: '🚀' }
];

export const CUSTOMIZATION_OPTIONS = {
  paintFinishes: ['metallic', 'matte', 'gloss', 'chrome', 'pearl'],
  vinylWraps: ['none', 'racing-stripes', 'carbon-weave', 'cyber-grid', 'flames', 'rally-number'],
  wheelStyles: ['sport-5', 'mesh-10', 'turbine', 'deep-dish', 'aero-disc'],
  tireTypes: ['street', 'sport', 'slick', 'offroad', 'winter'],
  spoilerStyles: ['none', 'lip', 'gt-wing', 'swan-neck', 'ducktail'],
  bodyKits: ['stock', 'street-aero', 'widebody', 'gt3-track']
};
