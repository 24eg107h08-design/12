import { StorageManager } from './core/StorageManager.js';
import { ApiClient } from './core/ApiClient.js';
import { AudioEngine } from './core/AudioEngine.js';
import { InputManager } from './core/InputManager.js';
import { NotificationManager } from './core/NotificationManager.js';
import { GameEngine } from './game/GameEngine.js';
import { MultiplayerClient } from './network/MultiplayerClient.js';
import { HudController } from './ui/HudController.js';
import { GarageController } from './ui/GarageController.js';
import { SettingsController } from './ui/SettingsController.js';
import { LeaderboardController } from './ui/LeaderboardController.js';
import { RewardsController } from './ui/RewardsController.js';
import { MenuController } from './ui/MenuController.js';

function bootstrap() {
  const storage = new StorageManager();
  const notifications = new NotificationManager(storage);
  const api = new ApiClient(storage);
  const audio = new AudioEngine(storage);
  const input = new InputManager(storage);
  const multiplayer = new MultiplayerClient(storage, notifications);

  const canvas = document.getElementById('game-canvas');
  const game = new GameEngine({ canvas, storage, audio, input, notifications, api, multiplayer });
  const hud = new HudController(storage, game, multiplayer);

  game.hudListener = (data) => hud.update(data);

  let menu = null;
  const onStateChange = () => menu?.refreshHeaderStats();

  const garage = new GarageController({ storage, game, audio, notifications, onStateChange });
  const settings = new SettingsController({ storage, game, audio, hud, api, notifications, onStateChange });
  const leaderboards = new LeaderboardController({ storage, api });
  const rewards = new RewardsController({ storage, audio, notifications, onStateChange });

  menu = new MenuController({
    storage, api, game, audio, notifications,
    garage, settings, leaderboards, rewards, hud, multiplayer
  });

  menu.init();
  notifications.hideLoading();
}

window.addEventListener('DOMContentLoaded', bootstrap);
