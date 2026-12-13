/**
 * SocialSpace Participant Client Controller.
 */

(function () {
  const socket = io();

  const GESTURE_ICONS = {
    wave: '👋 Wave',
    agree: '👍 Agree',
    hand: '✋ Hand',
    smile: '😊 Smile'
  };

  // DOM References
  const joinScreen = document.getElementById('joinScreen');
  const workspaceScreen = document.getElementById('workspaceScreen');
  const joinForm = document.getElementById('joinForm');
  const joinError = document.getElementById('joinError');
  const participantIdInput = document.getElementById('participantIdInput');
  const roomCodeInput = document.getElementById('roomCodeInput');
  const colorPicker = document.getElementById('colorPicker');

  const roomBadge = document.getElementById('roomBadge');
  const conditionBadge = document.getElementById('conditionBadge');
  const selfIdBadge = document.getElementById('selfIdBadge');
  const timerDisplay = document.getElementById('timerDisplay');
  const toggleExpControlsBtn = document.getElementById('toggleExpControlsBtn');
  const expControlsBar = document.getElementById('expControlsBar');
  const switchCondABtn = document.getElementById('switchCondABtn');
  const switchCondBBtn = document.getElementById('switchCondBBtn');
  const expTaskSelect = document.getElementById('expTaskSelect');
  const expTimerStartBtn = document.getElementById('expTimerStartBtn');
  const expTimerPauseBtn = document.getElementById('expTimerPauseBtn');
  const expTimerResetBtn = document.getElementById('expTimerResetBtn');
  const toggleLogsBtn = document.getElementById('toggleLogsBtn');
  const logsDrawer = document.getElementById('logsDrawer');
  const refreshLogsBtn = document.getElementById('refreshLogsBtn');
  const logsList = document.getElementById('logsList');
  const leaveRoomBtn = document.getElementById('leaveRoomBtn');
  const onlineCount = document.getElementById('onlineCount');
  const versionHint = document.getElementById('versionHint');
  const socialToolbar = document.getElementById('socialToolbar');
  const personalSpaceBtn = document.getElementById('personalSpaceBtn');
  const boundaryToast = document.getElementById('boundaryToast');
  const participantListEl = document.getElementById('participantList');

  const chatMessagesEl = document.getElementById('chatMessages');
  const chatForm = document.getElementById('chatForm');
  const chatInput = document.getElementById('chatInput');
  const muteStatusHint = document.getElementById('muteStatusHint');

  // Client State
  let selectedColor = '#2563eb';
  let currentRoomState = null;
  let selfParticipantId = null;
  let mutedParticipantIds = new Set();
  let boundaryToastTimer = null;

  // Sub-components
  const roomCanvas = new window.RoomCanvas(
    document.getElementById('roomCanvas'),
    (x, y) => {
      socket.emit('avatar:move', { x, y });
    }
  );

  const taskBoard = new window.TaskBoard({
    onUpdate: (action, itemId) => {
      socket.emit('task:update', { action, itemId });
    },
    onSubmit: () => {
      socket.emit('task:submit');
    }
  });

  // Color Picker
  colorPicker.addEventListener('click', (e) => {
    const swatch = e.target.closest('.color-swatch');
    if (!swatch) return;
    colorPicker.querySelectorAll('.color-swatch').forEach((el) => el.classList.remove('selected'));
    swatch.classList.add('selected');
    selectedColor = swatch.dataset.color;
  });

  // Join Room
  joinForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const participantId = participantIdInput.value.trim();
    const roomCode = roomCodeInput.value.trim();
    if (!participantId || !roomCode) return;

    joinError.classList.add('hidden');
    joinError.textContent = '';

    socket.emit(
      'room:join',
      { participantId, roomCode, color: selectedColor },
      (res) => {
        if (!res || !res.ok) {
          joinError.textContent = (res && res.error) || 'Unable to join room.';
          joinError.classList.remove('hidden');
          participantIdInput.focus();
          return;
        }
        selfParticipantId = res.self.participantId;
        joinScreen.classList.add('hidden');
        workspaceScreen.classList.remove('hidden');
        applyRoomState(res.state);
      }
    );
  });

  // Leave Room (Safety Control — available in both Version A and B)
  leaveRoomBtn.addEventListener('click', () => {
    socket.emit('room:leave');
    currentRoomState = null;
    mutedParticipantIds.clear();
    expControlsBar.classList.add('hidden');
    logsDrawer.classList.add('hidden');
    workspaceScreen.classList.add('hidden');
    joinScreen.classList.remove('hidden');
  });

  // Built-in Experiment Controls (Version A/B switcher, Task selector, Timer, Logs)
  toggleExpControlsBtn.addEventListener('click', () => {
    const isHidden = expControlsBar.classList.toggle('hidden');
    toggleExpControlsBtn.setAttribute('aria-expanded', String(!isHidden));
  });

  switchCondABtn.addEventListener('click', () => {
    if (!currentRoomState) return;
    socket.emit('room:configure', { condition: 'A', taskId: expTaskSelect.value });
  });

  switchCondBBtn.addEventListener('click', () => {
    if (!currentRoomState) return;
    socket.emit('room:configure', { condition: 'B', taskId: expTaskSelect.value });
  });

  expTaskSelect.addEventListener('change', () => {
    if (!currentRoomState) return;
    socket.emit('room:configure', {
      condition: currentRoomState.condition,
      taskId: expTaskSelect.value
    });
  });

  expTimerStartBtn.addEventListener('click', () => socket.emit('timer:start'));
  expTimerPauseBtn.addEventListener('click', () => socket.emit('timer:pause'));
  expTimerResetBtn.addEventListener('click', () => socket.emit('timer:reset'));

  async function loadLogFiles() {
    try {
      const res = await fetch('/api/logs');
      const data = await res.json();
      const files = data.files || [];
      if (!files.length) {
        logsList.innerHTML = '<span style="color:var(--text-muted);">No log files recorded yet.</span>';
        return;
      }
      logsList.innerHTML = files
        .map(
          (f) =>
            `<a class="btn btn-sm" href="/api/logs/${encodeURIComponent(f.filename)}" download>↓ ${escapeHtml(f.filename)}</a>`
        )
        .join('');
    } catch {
      logsList.textContent = 'Could not load log files.';
    }
  }

  toggleLogsBtn.addEventListener('click', () => {
    const hidden = logsDrawer.classList.toggle('hidden');
    if (!hidden) loadLogFiles();
  });

  refreshLogsBtn.addEventListener('click', loadLogFiles);

  // Version B Gesture Toolbar
  socialToolbar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-gesture]');
    if (!btn || !currentRoomState || currentRoomState.condition !== 'B') return;
    const gesture = btn.dataset.gesture;
    socket.emit('avatar:gesture', { gesture });
  });

  personalSpaceBtn.addEventListener('click', () => {
    if (!currentRoomState || currentRoomState.condition !== 'B') return;
    const self = getSelfParticipant();
    const nextState = !(self && self.personalSpace);
    socket.emit('avatar:personalSpace', { enabled: nextState });
  });

  // Keyboard shortcuts for Version B (1-4 gestures, Esc clear, B personal space)
  window.addEventListener('keydown', (e) => {
    if (!currentRoomState || currentRoomState.condition !== 'B') return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const shortcutMap = {
      '1': 'wave',
      '2': 'agree',
      '3': 'hand',
      '4': 'smile',
      Escape: 'clear'
    };

    if (shortcutMap[e.key]) {
      socket.emit('avatar:gesture', { gesture: shortcutMap[e.key] });
    } else if (e.key.toLowerCase() === 'b') {
      const self = getSelfParticipant();
      socket.emit('avatar:personalSpace', { enabled: !(self && self.personalSpace) });
    }
  });

  // Chat Send
  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = chatInput.value.trim();
    if (!text) return;
    socket.emit('chat:send', { text });
    chatInput.value = '';
  });

  // --- Socket Listeners ---
  socket.on('room:state', (state) => {
    if (!currentRoomState && joinScreen.classList.contains('hidden') === false) return;
    applyRoomState(state);
  });

  socket.on('avatar:moved', ({ socketId, x, y }) => {
    if (!currentRoomState) return;
    const p = currentRoomState.participants.find((u) => u.socketId === socketId);
    if (p) {
      p.x = x;
      p.y = y;
    }
    if (socketId !== socket.id) {
      roomCanvas.updateParticipantPosition(socketId, x, y);
    }
  });

  socket.on('boundary:blocked', ({ x, y }) => {
    roomCanvas.updateParticipantPosition(socket.id, x, y);
    showBoundaryToast('Personal space boundary prevented overlap');
  });

  socket.on('avatar:gestureUpdated', ({ socketId, gesture }) => {
    if (!currentRoomState) return;
    const p = currentRoomState.participants.find((u) => u.socketId === socketId);
    if (p) p.gesture = gesture;
    roomCanvas.updateParticipantGesture(socketId, gesture);
    renderParticipants();
    syncToolbarButtons();
  });

  socket.on('avatar:personalSpaceUpdated', ({ socketId, personalSpace }) => {
    if (!currentRoomState) return;
    const p = currentRoomState.participants.find((u) => u.socketId === socketId);
    if (p) p.personalSpace = personalSpace;
    roomCanvas.updateParticipantPersonalSpace(socketId, personalSpace);
    renderParticipants();
    syncToolbarButtons();
  });

  socket.on('chat:message', (msg) => {
    if (!currentRoomState) return;
    currentRoomState.chatHistory.push(msg);
    renderChat();
  });

  socket.on('task:rankingUpdated', ({ rankedIds }) => {
    if (!currentRoomState) return;
    currentRoomState.rankedIds = rankedIds;
    taskBoard.updateRanking(rankedIds);
  });

  socket.on('timer:tick', (timer) => {
    if (!currentRoomState) return;
    currentRoomState.timer = timer;
    renderTimer(timer);
  });

  // --- UI Rendering Helpers ---
  function getSelfParticipant() {
    if (!currentRoomState) return null;
    return currentRoomState.participants.find((p) => p.socketId === socket.id) || null;
  }

  function applyRoomState(state) {
    currentRoomState = state;

    roomBadge.textContent = `Room: ${state.roomCode}`;
    selfIdBadge.textContent = `You: ${selfParticipantId || ''}`;

    const isEnhanced = state.condition === 'B';
    conditionBadge.textContent = isEnhanced
      ? 'Version B — Socially Enhanced'
      : 'Version A — Basic';
    conditionBadge.className = `badge ${isEnhanced ? 'badge-cond-b' : 'badge-cond-a'}`;
    versionHint.textContent = isEnhanced
      ? 'Experimental Condition (Version B)'
      : 'Control Condition (Version A)';

    if (isEnhanced) {
      socialToolbar.classList.remove('hidden');
    } else {
      socialToolbar.classList.add('hidden');
    }

    // Sync built-in Experiment Controls bar
    switchCondABtn.classList.toggle('btn-primary', !isEnhanced);
    switchCondBBtn.classList.toggle('btn-primary', isEnhanced);
    if (state.task && state.task.id) {
      expTaskSelect.value = state.task.id;
    }

    roomCanvas.setState({
      condition: state.condition,
      selfSocketId: socket.id,
      participants: state.participants,
      roomBounds: state.roomBounds,
      mutedIds: mutedParticipantIds
    });

    taskBoard.setState({
      task: state.task,
      rankedIds: state.rankedIds,
      submitted: state.submitted,
      submissionResult: state.submissionResult,
      meta: {
        participantId: selfParticipantId || '',
        roomCode: state.roomCode,
        condition: state.condition
      }
    });

    renderTimer(state.timer);
    renderParticipants();
    renderChat();
    syncToolbarButtons();
  }

  function renderTimer(timer) {
    if (!timer) return;
    const secs = Math.max(0, Number(timer.remainingSeconds) || 0);
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    timerDisplay.textContent = `⏱ ${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;

    timerDisplay.classList.remove('running', 'urgent');
    if (timer.running) {
      if (secs <= 60) {
        timerDisplay.classList.add('urgent');
      } else {
        timerDisplay.classList.add('running');
      }
    }
  }

  function syncToolbarButtons() {
    const self = getSelfParticipant();
    const activeGesture = self ? self.gesture : null;

    socialToolbar.querySelectorAll('[data-gesture]').forEach((btn) => {
      const g = btn.dataset.gesture;
      btn.classList.toggle('active', Boolean(activeGesture && g === activeGesture));
    });

    const spaceOn = Boolean(self && self.personalSpace);
    personalSpaceBtn.classList.toggle('active', spaceOn);
    personalSpaceBtn.setAttribute('aria-pressed', String(spaceOn));
    personalSpaceBtn.innerHTML = spaceOn
      ? '🛡️ Space: ON <span class="kbd">B</span>'
      : '🛡️ Personal Space <span class="kbd">B</span>';
  }

  function renderParticipants() {
    if (!currentRoomState) return;
    const list = currentRoomState.participants || [];
    onlineCount.textContent = `${list.length} online`;
    participantListEl.innerHTML = '';

    for (const p of list) {
      const isSelf = p.socketId === socket.id;
      const isMuted = mutedParticipantIds.has(p.participantId);

      const li = document.createElement('li');
      li.className = 'participant-item';

      const meta = document.createElement('div');
      meta.className = 'participant-meta';

      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = p.color;

      const label = document.createElement('span');
      label.textContent = isSelf ? `${p.participantId} (You)` : p.participantId;

      meta.append(dot, label);

      // Social translucence badges in Version B
      if (currentRoomState.condition === 'B' && !isMuted) {
        if (p.gesture && GESTURE_ICONS[p.gesture]) {
          const gSpan = document.createElement('span');
          gSpan.className = 'badge badge-cond-b';
          gSpan.textContent = GESTURE_ICONS[p.gesture];
          meta.appendChild(gSpan);
        }
        if (p.personalSpace) {
          const sSpan = document.createElement('span');
          sSpan.className = 'badge badge-cond-a';
          sSpan.textContent = '🛡️ Space';
          meta.appendChild(sSpan);
        }
      }

      li.appendChild(meta);

      // Safety Control: Local Mute/Unmute (available in both Version A and B)
      if (!isSelf) {
        const muteBtn = document.createElement('button');
        muteBtn.type = 'button';
        muteBtn.className = `btn btn-sm ${isMuted ? 'btn-danger' : ''}`;
        muteBtn.textContent = isMuted ? 'Unmute' : 'Mute';
        muteBtn.addEventListener('click', () => {
          if (mutedParticipantIds.has(p.participantId)) {
            mutedParticipantIds.delete(p.participantId);
            socket.emit('safety:mute', { targetParticipantId: p.participantId, muted: false });
          } else {
            mutedParticipantIds.add(p.participantId);
            socket.emit('safety:mute', { targetParticipantId: p.participantId, muted: true });
          }
          roomCanvas.updateMuted(mutedParticipantIds);
          renderParticipants();
          renderChat();
        });
        li.appendChild(muteBtn);
      }

      participantListEl.appendChild(li);
    }

    muteStatusHint.textContent =
      mutedParticipantIds.size > 0 ? `${mutedParticipantIds.size} muted` : '';
  }

  function renderChat() {
    if (!currentRoomState) return;
    chatMessagesEl.innerHTML = '';

    for (const msg of currentRoomState.chatHistory || []) {
      if (mutedParticipantIds.has(msg.participantId)) continue;

      const div = document.createElement('div');
      div.className = `chat-msg ${msg.senderSocketId === socket.id ? 'self' : ''}`;

      const time = new Date(msg.timestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });

      const header = document.createElement('div');
      header.className = 'chat-msg-header';
      header.innerHTML = `<span style="color:${msg.color}">${escapeHtml(msg.participantId)}</span><span>${time}</span>`;

      const body = document.createElement('div');
      body.textContent = msg.text;

      div.append(header, body);
      chatMessagesEl.appendChild(div);
    }

    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
  }

  function showBoundaryToast(message) {
    boundaryToast.textContent = message;
    boundaryToast.classList.add('visible');
    clearTimeout(boundaryToastTimer);
    boundaryToastTimer = setTimeout(() => {
      boundaryToast.classList.remove('visible');
    }, 1600);
  }

  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }
})();
