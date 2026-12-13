/**
 * RoomManager for SocialSpace.
 *
 * Manages room state, avatar movement, proxemic personal-space collision prevention,
 * avatar gestures (Version B), collaborative task ranking, timer, and per-session metrics.
 */

const { TASKS, getPublicTask, scoreRanking } = require('./tasks');

const ROOM_WIDTH = 800;
const ROOM_HEIGHT = 500;
const AVATAR_RADIUS = 22;
const PERSONAL_SPACE_RADIUS = 75;
const ALLOWED_GESTURES = new Set(['wave', 'agree', 'hand', 'smile']);

const DEFAULT_SPAWN_POINTS = [
  { x: 220, y: 250 },
  { x: 400, y: 150 },
  { x: 580, y: 250 },
  { x: 400, y: 360 }
];

class RoomManager {
  constructor(logger) {
    this.logger = logger;
    this.rooms = new Map(); // roomCode -> room object
  }

  normalizeRoomCode(code) {
    return String(code || 'ROOM1')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 16) || 'ROOM1';
  }

  getOrCreateRoom(rawCode) {
    const roomCode = this.normalizeRoomCode(rawCode);
    if (!this.rooms.has(roomCode)) {
      const defaultTask = TASKS.island;
      this.rooms.set(roomCode, {
        roomCode,
        condition: 'A', // 'A' (Basic) or 'B' (Enhanced)
        taskId: defaultTask.id,
        rankedIds: [],
        submitted: false,
        submissionResult: null,
        timer: {
          running: false,
          durationSeconds: defaultTask.durationSeconds,
          remainingSeconds: defaultTask.durationSeconds,
          startedAtMs: null,
          elapsedAtPauseSec: 0
        },
        participants: new Map(), // socketId -> participant
        chatHistory: [],
        metrics: this._emptyMetrics(),
        createdAt: new Date().toISOString()
      });
    }
    return this.rooms.get(roomCode);
  }

  _emptyMetrics() {
    return {
      chatCounts: {},
      gestureCounts: { wave: 0, agree: 0, hand: 0, smile: 0 },
      gestureByUser: {},
      boundaryToggles: {},
      boundaryCollisionsBlocked: 0,
      taskEdits: 0,
      muteActions: 0
    };
  }

  addParticipant(rawCode, socketId, { participantId, color }) {
    const room = this.getOrCreateRoom(rawCode);
    const cleanId = String(participantId || 'P01')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 12) || 'P01';

    // Prevent duplicate Participant IDs (case-insensitive) in the same room
    const normalizedTarget = cleanId.toUpperCase();
    for (const existing of room.participants.values()) {
      if (existing.socketId !== socketId && existing.participantId.toUpperCase() === normalizedTarget) {
        return {
          error: `Participant ID "${cleanId}" is already in Room ${room.roomCode}. Please enter a different Participant ID.`
        };
      }
    }

    const spawnIndex = room.participants.size % DEFAULT_SPAWN_POINTS.length;
    const spawn = DEFAULT_SPAWN_POINTS[spawnIndex];

    const participant = {
      socketId,
      participantId: cleanId,
      color: color || '#3b82f6',
      x: spawn.x,
      y: spawn.y,
      gesture: null,
      gestureUpdatedAt: null,
      personalSpace: false,
      joinedAt: new Date().toISOString()
    };

    room.participants.set(socketId, participant);
    this.logger.logEvent({
      roomCode: room.roomCode,
      condition: room.condition,
      taskId: room.taskId,
      participantId: cleanId,
      eventType: 'participant_joined',
      eventDetail: `color=${participant.color}`
    });

    return { room, participant };
  }

  removeParticipant(socketId) {
    for (const room of this.rooms.values()) {
      if (room.participants.has(socketId)) {
        const participant = room.participants.get(socketId);
        room.participants.delete(socketId);
        this.logger.logEvent({
          roomCode: room.roomCode,
          condition: room.condition,
          taskId: room.taskId,
          participantId: participant.participantId,
          eventType: 'participant_left',
          eventDetail: ''
        });
        return { room, participant };
      }
    }
    return null;
  }

  findParticipantRoom(socketId) {
    for (const room of this.rooms.values()) {
      if (room.participants.has(socketId)) {
        return { room, participant: room.participants.get(socketId) };
      }
    }
    return null;
  }

  /**
   * Moves an avatar with room clamping and Version B personal-space collision prevention.
   */
  moveParticipant(socketId, targetX, targetY) {
    const found = this.findParticipantRoom(socketId);
    if (!found) return null;
    const { room, participant } = found;

    let x = Math.max(AVATAR_RADIUS + 4, Math.min(ROOM_WIDTH - AVATAR_RADIUS - 4, Number(targetX) || participant.x));
    let y = Math.max(AVATAR_RADIUS + 4, Math.min(ROOM_HEIGHT - AVATAR_RADIUS - 4, Number(targetY) || participant.y));

    let blockedByBoundary = false;

    if (room.condition === 'B') {
      const minPersonalDist = PERSONAL_SPACE_RADIUS + AVATAR_RADIUS;
      for (const other of room.participants.values()) {
        if (other.socketId === socketId) continue;
        if (!participant.personalSpace && !other.personalSpace) continue;

        const dx = x - other.x;
        const dy = y - other.y;
        const dist = Math.hypot(dx, dy);

        if (dist < minPersonalDist) {
          blockedByBoundary = true;
          const safeDist = dist < 0.001 ? 1 : dist;
          const nx = dist < 0.001 ? 1 : dx / safeDist;
          const ny = dist < 0.001 ? 0 : dy / safeDist;
          x = Math.max(
            AVATAR_RADIUS + 4,
            Math.min(ROOM_WIDTH - AVATAR_RADIUS - 4, other.x + nx * minPersonalDist)
          );
          y = Math.max(
            AVATAR_RADIUS + 4,
            Math.min(ROOM_HEIGHT - AVATAR_RADIUS - 4, other.y + ny * minPersonalDist)
          );
        }
      }
    }

    if (blockedByBoundary) {
      room.metrics.boundaryCollisionsBlocked += 1;
    }

    participant.x = Math.round(x);
    participant.y = Math.round(y);
    return { room, participant, blockedByBoundary };
  }

  /**
   * Sets or clears a Version B avatar gesture.
   */
  setGesture(socketId, gesture) {
    const found = this.findParticipantRoom(socketId);
    if (!found) return null;
    const { room, participant } = found;

    if (room.condition !== 'B') return null;

    if (!gesture || gesture === 'clear') {
      participant.gesture = null;
      participant.gestureUpdatedAt = null;
      this.logger.logEvent({
        roomCode: room.roomCode,
        condition: room.condition,
        taskId: room.taskId,
        participantId: participant.participantId,
        eventType: 'gesture_cleared',
        eventDetail: ''
      });
      return { room, participant };
    }

    if (!ALLOWED_GESTURES.has(gesture)) return null;

    participant.gesture = gesture;
    participant.gestureUpdatedAt = Date.now();
    room.metrics.gestureCounts[gesture] = (room.metrics.gestureCounts[gesture] || 0) + 1;
    room.metrics.gestureByUser[participant.participantId] =
      (room.metrics.gestureByUser[participant.participantId] || 0) + 1;

    this.logger.logEvent({
      roomCode: room.roomCode,
      condition: room.condition,
      taskId: room.taskId,
      participantId: participant.participantId,
      eventType: 'gesture_used',
      eventDetail: gesture
    });

    return { room, participant };
  }

  /**
   * Toggles the Version B personal space boundary.
   */
  togglePersonalSpace(socketId, enabled) {
    const found = this.findParticipantRoom(socketId);
    if (!found) return null;
    const { room, participant } = found;

    if (room.condition !== 'B') return null;

    participant.personalSpace = typeof enabled === 'boolean' ? enabled : !participant.personalSpace;
    room.metrics.boundaryToggles[participant.participantId] =
      (room.metrics.boundaryToggles[participant.participantId] || 0) + 1;

    this.logger.logEvent({
      roomCode: room.roomCode,
      condition: room.condition,
      taskId: room.taskId,
      participantId: participant.participantId,
      eventType: 'personal_space_toggled',
      eventDetail: `enabled=${participant.personalSpace}`
    });

    return { room, participant };
  }

  /**
   * Records a chat message (privacy-by-design: logs word count only, not message text).
   */
  addChatMessage(socketId, text) {
    const found = this.findParticipantRoom(socketId);
    if (!found) return null;
    const { room, participant } = found;

    const cleanText = String(text || '').trim().slice(0, 400);
    if (!cleanText) return null;

    const message = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      senderSocketId: socketId,
      participantId: participant.participantId,
      color: participant.color,
      text: cleanText,
      timestamp: new Date().toISOString()
    };

    room.chatHistory.push(message);
    if (room.chatHistory.length > 100) {
      room.chatHistory.shift();
    }

    room.metrics.chatCounts[participant.participantId] =
      (room.metrics.chatCounts[participant.participantId] || 0) + 1;

    const wordCount = cleanText.split(/\s+/).filter(Boolean).length;
    this.logger.logEvent({
      roomCode: room.roomCode,
      condition: room.condition,
      taskId: room.taskId,
      participantId: participant.participantId,
      eventType: 'message_sent',
      eventDetail: `word_count=${wordCount}`
    });

    return { room, message };
  }

  /**
   * Logs when a participant locally mutes/unmutes another participant (Safety control).
   */
  logMuteAction(socketId, targetParticipantId, muted) {
    const found = this.findParticipantRoom(socketId);
    if (!found) return null;
    const { room, participant } = found;

    room.metrics.muteActions += 1;
    this.logger.logEvent({
      roomCode: room.roomCode,
      condition: room.condition,
      taskId: room.taskId,
      participantId: participant.participantId,
      eventType: muted ? 'user_muted' : 'user_unmuted',
      eventDetail: `target=${targetParticipantId}`
    });
    return room;
  }

  /**
   * Updates the shared collaborative ranking list (max 5 items).
   */
  updateRanking(socketId, action, itemId) {
    const found = this.findParticipantRoom(socketId);
    if (!found) return null;
    const { room, participant } = found;
    if (room.submitted) return null;

    const task = TASKS[room.taskId];
    if (!task) return null;
    const validItem = task.items.some((i) => i.id === itemId);
    if (!validItem) return null;

    const idx = room.rankedIds.indexOf(itemId);
    let changed = false;

    if (action === 'add' && idx === -1 && room.rankedIds.length < task.maxRank) {
      room.rankedIds.push(itemId);
      changed = true;
    } else if (action === 'remove' && idx !== -1) {
      room.rankedIds.splice(idx, 1);
      changed = true;
    } else if (action === 'up' && idx > 0) {
      [room.rankedIds[idx - 1], room.rankedIds[idx]] = [room.rankedIds[idx], room.rankedIds[idx - 1]];
      changed = true;
    } else if (action === 'down' && idx !== -1 && idx < room.rankedIds.length - 1) {
      [room.rankedIds[idx + 1], room.rankedIds[idx]] = [room.rankedIds[idx], room.rankedIds[idx + 1]];
      changed = true;
    }

    let timerAutoStarted = false;
    if (changed) {
      if (!room.timer.running && room.timer.elapsedAtPauseSec === 0) {
        this.startTimer(room.roomCode);
        timerAutoStarted = true;
      }
      room.metrics.taskEdits += 1;
      this.logger.logEvent({
        roomCode: room.roomCode,
        condition: room.condition,
        taskId: room.taskId,
        participantId: participant.participantId,
        eventType: 'task_board_updated',
        eventDetail: `${action}:${itemId};count=${room.rankedIds.length}`
      });
    }

    return { room, changed, timerAutoStarted };
  }

  /**
   * Submits the group ranking, stops the timer, scores against rubric, and writes summary JSON.
   */
  submitTask(rawCode, submittedBy) {
    const room = this.getOrCreateRoom(rawCode);
    if (room.submitted) return { room, result: room.submissionResult };

    const elapsedSec = this.getElapsedSeconds(room);
    room.timer.running = false;
    room.timer.elapsedAtPauseSec = elapsedSec;
    room.timer.remainingSeconds = Math.max(0, room.timer.durationSeconds - Math.floor(elapsedSec));

    const score = scoreRanking(room.taskId, room.rankedIds);
    room.submitted = true;
    room.submissionResult = {
      ...score,
      rankedIds: [...room.rankedIds],
      completionTimeSec: Number(elapsedSec.toFixed(2)),
      submittedBy: submittedBy || 'GROUP'
    };

    this.logger.logEvent({
      roomCode: room.roomCode,
      condition: room.condition,
      taskId: room.taskId,
      participantId: submittedBy || 'SYSTEM',
      eventType: 'task_submitted',
      eventDetail: `score=${score.totalScore};time_sec=${room.submissionResult.completionTimeSec}`
    });

    const participantsList = [...room.participants.values()].map((p) => p.participantId);
    const files = this.logger.writeSummary(room.roomCode, {
      roomCode: room.roomCode,
      condition: room.condition,
      taskId: room.taskId,
      participants: participantsList,
      participantCount: participantsList.length,
      taskOutcome: room.submissionResult,
      metrics: room.metrics
    });

    return { room, result: room.submissionResult, files };
  }

  /**
   * Researcher Admin: Configure condition ('A'/'B') and task ('practice'/'island'/'mountain').
   * Cleanly resets gestures, personal space boundaries, chat, task board, and metrics.
   */
  configureRoom(rawCode, { condition, taskId }) {
    const room = this.getOrCreateRoom(rawCode);

    if (condition === 'A' || condition === 'B') {
      room.condition = condition;
    }
    if (taskId && TASKS[taskId]) {
      room.taskId = taskId;
    }

    const task = TASKS[room.taskId];
    room.rankedIds = [];
    room.submitted = false;
    room.submissionResult = null;
    room.chatHistory = [];
    room.metrics = this._emptyMetrics();
    room.timer = {
      running: false,
      durationSeconds: task.durationSeconds,
      remainingSeconds: task.durationSeconds,
      startedAtMs: null,
      elapsedAtPauseSec: 0
    };

    // Reset all Version B states so nothing leaks across conditions
    for (const p of room.participants.values()) {
      p.gesture = null;
      p.gestureUpdatedAt = null;
      p.personalSpace = false;
    }

    this.logger.startSessionLog(room.roomCode, room.condition, room.taskId);
    this.logger.logEvent({
      roomCode: room.roomCode,
      condition: room.condition,
      taskId: room.taskId,
      participantId: 'RESEARCHER',
      eventType: 'room_configured',
      eventDetail: `condition=${room.condition};task=${room.taskId}`
    });

    return room;
  }

  startTimer(rawCode) {
    const room = this.getOrCreateRoom(rawCode);
    if (room.submitted) return room;
    if (!room.timer.running) {
      if (room.timer.elapsedAtPauseSec === 0) {
        this.logger.anchorTaskStart(room.roomCode, room.condition, room.taskId);
      } else {
        this.logger.logEvent({
          roomCode: room.roomCode,
          condition: room.condition,
          taskId: room.taskId,
          participantId: 'RESEARCHER',
          eventType: 'timer_resumed',
          eventDetail: `remaining=${room.timer.remainingSeconds}`
        });
      }
      room.timer.running = true;
      room.timer.startedAtMs = Date.now();
    }
    return room;
  }

  pauseTimer(rawCode) {
    const room = this.getOrCreateRoom(rawCode);
    if (room.timer.running) {
      const elapsed = this.getElapsedSeconds(room);
      room.timer.running = false;
      room.timer.elapsedAtPauseSec = elapsed;
      room.timer.remainingSeconds = Math.max(0, Math.ceil(room.timer.durationSeconds - elapsed));
      room.timer.startedAtMs = null;
      this.logger.logEvent({
        roomCode: room.roomCode,
        condition: room.condition,
        taskId: room.taskId,
        participantId: 'RESEARCHER',
        eventType: 'timer_paused',
        eventDetail: `remaining=${room.timer.remainingSeconds}`
      });
    }
    return room;
  }

  resetTimer(rawCode) {
    const room = this.getOrCreateRoom(rawCode);
    const task = TASKS[room.taskId];
    room.timer = {
      running: false,
      durationSeconds: task.durationSeconds,
      remainingSeconds: task.durationSeconds,
      startedAtMs: null,
      elapsedAtPauseSec: 0
    };
    this.logger.logEvent({
      roomCode: room.roomCode,
      condition: room.condition,
      taskId: room.taskId,
      participantId: 'RESEARCHER',
      eventType: 'timer_reset',
      eventDetail: `duration=${task.durationSeconds}`
    });
    return room;
  }

  getElapsedSeconds(room) {
    if (!room.timer.running || !room.timer.startedAtMs) {
      return room.timer.elapsedAtPauseSec;
    }
    return room.timer.elapsedAtPauseSec + (Date.now() - room.timer.startedAtMs) / 1000;
  }

  getRemainingSeconds(room) {
    const elapsed = this.getElapsedSeconds(room);
    return Math.max(0, Math.ceil(room.timer.durationSeconds - elapsed));
  }

  /**
   * Serializes room state for connected participants.
   */
  serializeRoomForClients(room) {
    return {
      roomCode: room.roomCode,
      condition: room.condition,
      task: getPublicTask(room.taskId),
      rankedIds: room.rankedIds,
      submitted: room.submitted,
      submissionResult: room.submissionResult,
      timer: {
        running: room.timer.running,
        durationSeconds: room.timer.durationSeconds,
        remainingSeconds: this.getRemainingSeconds(room)
      },
      roomBounds: {
        width: ROOM_WIDTH,
        height: ROOM_HEIGHT,
        avatarRadius: AVATAR_RADIUS,
        personalSpaceRadius: PERSONAL_SPACE_RADIUS
      },
      participants: [...room.participants.values()],
      chatHistory: room.chatHistory
    };
  }

  /**
   * Serializes all rooms for the /admin dashboard.
   */
  serializeAllRoomsForAdmin() {
    return [...this.rooms.values()].map((room) => ({
      roomCode: room.roomCode,
      condition: room.condition,
      taskId: room.taskId,
      participantCount: room.participants.size,
      participants: [...room.participants.values()].map((p) => ({
        participantId: p.participantId,
        color: p.color,
        gesture: p.gesture,
        personalSpace: p.personalSpace
      })),
      rankedCount: room.rankedIds.length,
      submitted: room.submitted,
      submissionResult: room.submissionResult,
      timer: {
        running: room.timer.running,
        remainingSeconds: this.getRemainingSeconds(room),
        durationSeconds: room.timer.durationSeconds
      },
      metrics: room.metrics
    }));
  }
}

module.exports = {
  RoomManager,
  ROOM_WIDTH,
  ROOM_HEIGHT,
  AVATAR_RADIUS,
  PERSONAL_SPACE_RADIUS
};
