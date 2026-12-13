/**
 * SocialSpace — Main Express + Socket.IO Server.
 *
 * Hosts the 2D multi-user virtual environment (Version A & Version B),
 * the Researcher Control Panel (/admin), and automated CSV/JSON research logging.
 */

const http = require('http');
const os = require('os');
const path = require('path');
const express = require('express');
const { Server } = require('socket.io');

const { ResearchLogger } = require('./logger');
const { RoomManager } = require('./roomManager');
const { TASKS } = require('./tasks');

function getLanUrls(port) {
  const urls = [`http://localhost:${port}`];
  const interfaces = os.networkInterfaces();
  for (const iface of Object.values(interfaces)) {
    for (const addr of iface || []) {
      if (addr.family === 'IPv4' && !addr.internal) {
        urls.push(`http://${addr.address}:${port}`);
      }
    }
  }
  return urls;
}

function createSocialSpaceServer() {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server);

  const logger = new ResearchLogger();
  const roomManager = new RoomManager(logger);

  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/admin', (_req, res) => {
    res.sendFile(path.join(__dirname, '..', 'public', 'admin.html'));
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', rooms: roomManager.rooms.size });
  });

  app.get('/api/admin/state', (_req, res) => {
    const port = server.address()?.port || process.env.PORT || 3000;
    res.json({
      rooms: roomManager.serializeAllRoomsForAdmin(),
      files: logger.listSessionFiles(),
      tasks: Object.values(TASKS).map(({ id, title, durationSeconds }) => ({
        id,
        title,
        durationSeconds
      })),
      lanUrls: getLanUrls(port)
    });
  });

  app.get('/api/admin/files/:filename', (req, res) => {
    const filePath = logger.getSafeFilePath(req.params.filename);
    if (!filePath) {
      return res.status(404).json({ error: 'Log file not found' });
    }
    return res.download(filePath);
  });

  function broadcastAdminState() {
    io.to('__ADMIN__').emit('admin:state', {
      rooms: roomManager.serializeAllRoomsForAdmin(),
      files: logger.listSessionFiles()
    });
  }

  function broadcastRoomState(room) {
    io.to(room.roomCode).emit('room:state', roomManager.serializeRoomForClients(room));
    broadcastAdminState();
  }

  io.on('connection', (socket) => {
    // --- Researcher Admin Events ---
    socket.on('admin:subscribe', () => {
      socket.join('__ADMIN__');
      socket.emit('admin:state', {
        rooms: roomManager.serializeAllRoomsForAdmin(),
        files: logger.listSessionFiles()
      });
    });

    socket.on('admin:configureRoom', ({ roomCode, condition, taskId }) => {
      const room = roomManager.configureRoom(roomCode, { condition, taskId });
      broadcastRoomState(room);
    });

    socket.on('admin:timerStart', ({ roomCode }) => {
      const room = roomManager.startTimer(roomCode);
      broadcastRoomState(room);
    });

    socket.on('admin:timerPause', ({ roomCode }) => {
      const room = roomManager.pauseTimer(roomCode);
      broadcastRoomState(room);
    });

    socket.on('admin:timerReset', ({ roomCode }) => {
      const room = roomManager.resetTimer(roomCode);
      broadcastRoomState(room);
    });

    socket.on('admin:forceSubmit', ({ roomCode }) => {
      const { room } = roomManager.submitTask(roomCode, 'RESEARCHER');
      broadcastRoomState(room);
    });

    // --- Participant Events ---
    socket.on('room:join', ({ roomCode, participantId, color }, ack) => {
      const result = roomManager.addParticipant(roomCode, socket.id, {
        participantId,
        color
      });
      if (result.error) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: result.error });
        }
        return;
      }

      // Leave any other previously joined room
      for (const existingRoom of roomManager.rooms.values()) {
        if (existingRoom.roomCode !== result.room.roomCode && existingRoom.participants.has(socket.id)) {
          existingRoom.participants.delete(socket.id);
          socket.leave(existingRoom.roomCode);
          broadcastRoomState(existingRoom);
        }
      }

      const { room, participant } = result;
      socket.join(room.roomCode);

      const state = roomManager.serializeRoomForClients(room);
      if (typeof ack === 'function') {
        ack({ ok: true, self: participant, state });
      }
      broadcastRoomState(room);
    });

    socket.on('room:leave', () => {
      const removed = roomManager.removeParticipant(socket.id);
      if (removed) {
        socket.leave(removed.room.roomCode);
        broadcastRoomState(removed.room);
      }
    });

    socket.on('avatar:move', ({ x, y }) => {
      const result = roomManager.moveParticipant(socket.id, x, y);
      if (!result) return;
      const { room, participant, blockedByBoundary } = result;
      io.to(room.roomCode).emit('avatar:moved', {
        socketId: participant.socketId,
        participantId: participant.participantId,
        x: participant.x,
        y: participant.y
      });
      if (blockedByBoundary) {
        socket.emit('boundary:blocked', { x: participant.x, y: participant.y });
      }
    });

    socket.on('avatar:gesture', ({ gesture }) => {
      const result = roomManager.setGesture(socket.id, gesture);
      if (!result) return;
      const { room, participant } = result;
      io.to(room.roomCode).emit('avatar:gestureUpdated', {
        socketId: participant.socketId,
        participantId: participant.participantId,
        gesture: participant.gesture,
        gestureUpdatedAt: participant.gestureUpdatedAt
      });
      broadcastAdminState();
    });

    socket.on('avatar:personalSpace', ({ enabled }) => {
      const result = roomManager.togglePersonalSpace(socket.id, enabled);
      if (!result) return;
      const { room, participant } = result;
      io.to(room.roomCode).emit('avatar:personalSpaceUpdated', {
        socketId: participant.socketId,
        participantId: participant.participantId,
        personalSpace: participant.personalSpace
      });
      broadcastAdminState();
    });

    socket.on('chat:send', ({ text }) => {
      const result = roomManager.addChatMessage(socket.id, text);
      if (!result) return;
      const { room, message } = result;
      io.to(room.roomCode).emit('chat:message', message);
      broadcastAdminState();
    });

    socket.on('safety:mute', ({ targetParticipantId, muted }) => {
      roomManager.logMuteAction(socket.id, targetParticipantId, Boolean(muted));
      broadcastAdminState();
    });

    socket.on('task:update', ({ action, itemId }) => {
      const result = roomManager.updateRanking(socket.id, action, itemId);
      if (!result || !result.changed) return;
      const { room, timerAutoStarted } = result;
      io.to(room.roomCode).emit('task:rankingUpdated', {
        rankedIds: room.rankedIds
      });
      if (timerAutoStarted) {
        io.to(room.roomCode).emit('timer:tick', {
          running: true,
          remainingSeconds: roomManager.getRemainingSeconds(room),
          durationSeconds: room.timer.durationSeconds
        });
      }
      broadcastAdminState();
    });

    socket.on('task:submit', () => {
      const found = roomManager.findParticipantRoom(socket.id);
      if (!found) return;
      const { room, participant } = found;
      roomManager.submitTask(room.roomCode, participant.participantId);
      broadcastRoomState(room);
    });

    socket.on('disconnect', () => {
      const removed = roomManager.removeParticipant(socket.id);
      if (removed) {
        broadcastRoomState(removed.room);
      }
    });
  });

  // 1-second timer tick loop for all active rooms
  const timerInterval = setInterval(() => {
    for (const room of roomManager.rooms.values()) {
      if (!room.timer.running) continue;
      const remaining = roomManager.getRemainingSeconds(room);
      if (remaining <= 0) {
        roomManager.submitTask(room.roomCode, 'TIMER_EXPIRED');
        broadcastRoomState(room);
      } else {
        io.to(room.roomCode).emit('timer:tick', {
          running: true,
          remainingSeconds: remaining,
          durationSeconds: room.timer.durationSeconds
        });
        broadcastAdminState();
      }
    }
  }, 1000);

  function close() {
    clearInterval(timerInterval);
    io.close();
    server.close();
  }

  return { app, server, io, roomManager, logger, close };
}

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;
  const { server } = createSocialSpaceServer();
  server.listen(PORT, '0.0.0.0', () => {
    console.log('\n=================================================');
    console.log('  SocialSpace HCI Server is running!');
    console.log('=================================================');
    console.log('  Participant URLs (share on local Wi-Fi):');
    for (const url of getLanUrls(PORT)) {
      console.log(`    -> ${url}`);
    }
    console.log(`  Researcher Admin Panel:`);
    console.log(`    -> http://localhost:${PORT}/admin`);
    console.log('=================================================\n');
  });
}

module.exports = { createSocialSpaceServer };
