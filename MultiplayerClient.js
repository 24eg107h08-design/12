import { io } from '/vendor/socket.io.esm.min.js';
import { MULTIPLAYER_URL } from '../config/constants.js';

export class MultiplayerClient {
  constructor(storage, notifications) {
    this.storage = storage;
    this.notifications = notifications;
    this.socket = null;
    this.connected = false;
    this.currentRoom = null;
    this.listeners = {};
  }

  on(event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
  }

  emitLocal(event, data) {
    (this.listeners[event] || []).forEach((fn) => fn(data));
  }

  connect() {
    if (this.socket && this.connected) return Promise.resolve();

    return new Promise((resolve, reject) => {
      const auth = this.storage.state.token
        ? { token: this.storage.state.token }
        : { username: this.storage.state.user.username, guestId: this.storage.state.user.username };

      this.socket = io(MULTIPLAYER_URL, {
        auth,
        reconnection: true,
        reconnectionAttempts: 5,
        timeout: 4000
      });

      this.socket.on('connect', () => {
        this.connected = true;
        this.emitLocal('connected', true);
        resolve();
      });

      this.socket.on('connect_error', (err) => {
        this.connected = false;
        this.emitLocal('connected', false);
        reject(err);
      });

      this.socket.on('disconnect', () => {
        this.connected = false;
        this.emitLocal('connected', false);
      });

      this.socket.on('room:lobby_updated', (d) => this.emitLocal('lobbyUpdated', d));
      this.socket.on('room:updated', (d) => {
        this.currentRoom = d.room;
        this.emitLocal('roomUpdated', d);
      });
      this.socket.on('room:joined', (d) => {
        this.currentRoom = d.room;
        this.emitLocal('roomJoined', d);
      });
      this.socket.on('matchmaking:found', (d) => {
        this.currentRoom = d.room;
        this.emitLocal('matchFound', d);
      });
      this.socket.on('race:countdown', (d) => this.emitLocal('raceCountdown', d));
      this.socket.on('race:start', (d) => this.emitLocal('raceStart', d));
      this.socket.on('race:snapshot', (d) => this.emitLocal('raceSnapshot', d));
      this.socket.on('race:player_finished', (d) => this.emitLocal('playerFinished', d));
      this.socket.on('chat:message', (msg) => this.emitLocal('chatMessage', msg));
      this.socket.on('anticheat:warning', (w) => {
        this.notifications.toast(`Anti-Cheat Warning: ${w.reason}`, 'warning');
      });
      this.socket.on('voice:signal', (sig) => this.emitLocal('voiceSignal', sig));
    });
  }

  listRooms() {
    return new Promise((res) => {
      if (!this.socket) return res({ ok: false, rooms: [] });
      this.socket.emit('room:list', {}, res);
    });
  }

  createRoom(payload) {
    return new Promise((res) => {
      this.socket?.emit('room:create', payload, res);
    });
  }

  joinRoom(roomCode, asSpectator = false) {
    return new Promise((res) => {
      this.socket?.emit('room:join', {
        roomCode,
        asSpectator,
        vehicle: { code: this.storage.state.selectedVehicleCode }
      }, res);
    });
  }

  leaveRoom() {
    return new Promise((res) => {
      this.currentRoom = null;
      this.socket?.emit('room:leave', {}, res);
    });
  }

  findMatch(trackCode = 'any') {
    return new Promise((res) => {
      this.socket?.emit('matchmaking:join', {
        trackCode,
        vehicle: { code: this.storage.state.selectedVehicleCode }
      }, res);
    });
  }

  toggleReady(ready) {
    this.socket?.emit('player:ready', { ready });
  }

  startRace() {
    return new Promise((res) => {
      this.socket?.emit('race:start_request', {}, res);
    });
  }

  sendState(state) {
    this.socket?.emit('player:state', state);
  }

  emitFinish(payload) {
    this.socket?.emit('race:finish', payload);
  }

  sendChat(message) {
    this.socket?.emit('chat:message', { message });
  }
}
