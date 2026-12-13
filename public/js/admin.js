/**
 * SocialSpace Researcher Control Panel (/admin) Client.
 */

(function () {
  const socket = io();

  const GESTURE_ICONS = {
    wave: '👋',
    agree: '👍',
    hand: '✋',
    smile: '😊'
  };

  const TASK_LABELS = {
    practice: 'Practice (3m)',
    island: 'Task 1: Island Survival',
    mountain: 'Task 2: Mountain Emergency'
  };

  const kpiRooms = document.getElementById('kpiRooms');
  const kpiParticipants = document.getElementById('kpiParticipants');
  const kpiTimers = document.getElementById('kpiTimers');
  const kpiFiles = document.getElementById('kpiFiles');

  const lanUrlsBox = document.getElementById('lanUrlsBox');
  const configForm = document.getElementById('configForm');
  const adminRoomCode = document.getElementById('adminRoomCode');
  const adminTask = document.getElementById('adminTask');
  const roomCountBadge = document.getElementById('roomCountBadge');
  const roomsContainer = document.getElementById('roomsContainer');
  const filesTableBody = document.getElementById('filesTableBody');
  const refreshFilesBtn = document.getElementById('refreshFilesBtn');
  const adminToast = document.getElementById('adminToast');

  let toastTimer = null;

  socket.emit('admin:subscribe');

  function showToast(msg) {
    adminToast.textContent = msg;
    adminToast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => adminToast.classList.remove('visible'), 2200);
  }

  async function loadInitialState() {
    try {
      const res = await fetch('/api/admin/state');
      const data = await res.json();
      renderLanUrls(data.lanUrls || []);
      updateDashboard(data.rooms || [], data.files || []);
    } catch (err) {
      lanUrlsBox.innerHTML = '<span class="lan-chip">Unable to load server state</span>';
    }
  }

  loadInitialState();

  refreshFilesBtn.addEventListener('click', () => {
    loadInitialState();
    showToast('Log files refreshed');
  });

  configForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const roomCode = adminRoomCode.value.trim().toUpperCase();
    const checkedCond = document.querySelector('input[name="adminCondition"]:checked');
    const condition = checkedCond ? checkedCond.value : 'A';
    if (!roomCode) return;

    socket.emit('admin:configureRoom', {
      roomCode,
      condition,
      taskId: adminTask.value
    });
    showToast(`Room ${roomCode} set to Version ${condition} (${adminTask.value})`);
  });

  socket.on('admin:state', ({ rooms, files }) => {
    updateDashboard(rooms || [], files || []);
  });

  function updateDashboard(rooms, files) {
    const totalParticipants = rooms.reduce((sum, r) => sum + (r.participantCount || 0), 0);
    const runningTimers = rooms.filter((r) => r.timer && r.timer.running).length;

    kpiRooms.textContent = String(rooms.length);
    kpiParticipants.textContent = String(totalParticipants);
    kpiTimers.textContent = String(runningTimers);
    kpiFiles.textContent = String(files.length);

    renderRooms(rooms);
    renderFiles(files);
  }

  function renderLanUrls(urls) {
    const list = urls.length ? urls : [window.location.origin];
    lanUrlsBox.innerHTML = '';

    for (const url of list) {
      const chip = document.createElement('span');
      chip.className = 'lan-chip';

      const text = document.createElement('span');
      text.textContent = url;

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'copy-chip-btn';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(url);
          showToast(`Copied ${url}`);
        } catch {
          showToast(`URL: ${url}`);
        }
      });

      chip.append(text, copyBtn);
      lanUrlsBox.appendChild(chip);
    }
  }

  function formatTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function renderRooms(rooms) {
    roomCountBadge.textContent = `${rooms.length} room${rooms.length === 1 ? '' : 's'}`;

    if (!rooms.length) {
      roomsContainer.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🧪</div>
          <p><strong>No active rooms yet</strong></p>
          <p>Configure a room on the left or wait for participants to join from their laptops.</p>
        </div>
      `;
      return;
    }

    roomsContainer.innerHTML = '';

    for (const room of rooms) {
      const card = document.createElement('div');
      card.className = `live-room-card ${room.condition === 'B' ? 'cond-b' : 'cond-a'}`;

      const totalChats = Object.values(room.metrics?.chatCounts || {}).reduce((a, b) => a + b, 0);
      const totalGestures = Object.values(room.metrics?.gestureCounts || {}).reduce((a, b) => a + b, 0);
      const totalSpaceToggles = Object.values(room.metrics?.boundaryToggles || {}).reduce((a, b) => a + b, 0);
      const blockedOverlaps = room.metrics?.boundaryCollisionsBlocked || 0;

      const condBadgeClass = room.condition === 'B' ? 'badge-cond-b' : 'badge-cond-a';
      const condLabel = room.condition === 'B' ? 'Version B — Enhanced' : 'Version A — Basic';
      const taskLabel = TASK_LABELS[room.taskId] || room.taskId;

      const participantChips = room.participants.length
        ? room.participants
            .map((p) => {
              const gIcon = room.condition === 'B' && p.gesture ? ` ${GESTURE_ICONS[p.gesture] || ''}` : '';
              const sIcon = room.condition === 'B' && p.personalSpace ? ' 🛡️' : '';
              return `<span class="p-chip"><span class="p-chip-dot" style="background:${p.color}"></span>${p.participantId}${gIcon}${sIcon}</span>`;
            })
            .join('')
        : '<span style="color:#64748b;font-size:0.83rem;">Waiting for participants to join...</span>';

      const timerClass = room.timer.running
        ? room.timer.remainingSeconds <= 60
          ? 'urgent'
          : 'running'
        : '';

      const resultHtml =
        room.submitted && room.submissionResult
          ? `<div class="submission-banner">
               <strong>Task Submitted</strong> · Score: <strong>${room.submissionResult.totalScore}/100</strong>
               (Selection ${room.submissionResult.selectionScore}/60, Order ${room.submissionResult.orderingScore}/40)
               · Completion Time: <strong>${room.submissionResult.completionTimeSec}s</strong>
             </div>`
          : '';

      card.innerHTML = `
        <div class="live-room-top">
          <div class="room-title-group">
            <span class="room-code-tag">Room ${room.roomCode}</span>
            <span class="badge ${condBadgeClass}">${condLabel}</span>
            <span class="badge badge-room">${taskLabel}</span>
          </div>
          <div class="timer-pill ${timerClass}">
            ⏱ ${formatTime(room.timer.remainingSeconds)}
          </div>
        </div>

        <div class="live-room-body">
          <div class="participant-chips">${participantChips}</div>

          <div class="mini-metrics-grid">
            <div class="mini-metric">
              <div class="mini-metric-val">${room.rankedCount}/5</div>
              <div class="mini-metric-lbl">Ranked</div>
            </div>
            <div class="mini-metric">
              <div class="mini-metric-val">${totalChats}</div>
              <div class="mini-metric-lbl">Chats</div>
            </div>
            <div class="mini-metric">
              <div class="mini-metric-val">${totalGestures}</div>
              <div class="mini-metric-lbl">Gestures</div>
            </div>
            <div class="mini-metric">
              <div class="mini-metric-val">${totalSpaceToggles}</div>
              <div class="mini-metric-lbl">Space On/Off</div>
            </div>
            <div class="mini-metric">
              <div class="mini-metric-val">${blockedOverlaps}</div>
              <div class="mini-metric-lbl">Blocked</div>
            </div>
          </div>

          ${resultHtml}

          <div class="room-actions-bar">
            <button type="button" class="btn btn-success btn-sm" data-act="start" data-room="${room.roomCode}" ${room.timer.running || room.submitted ? 'disabled' : ''}>▶ Start Timer</button>
            <button type="button" class="btn btn-sm" data-act="pause" data-room="${room.roomCode}" ${!room.timer.running ? 'disabled' : ''}>⏸ Pause</button>
            <button type="button" class="btn btn-sm" data-act="reset" data-room="${room.roomCode}">↺ Reset</button>
            <button type="button" class="btn btn-sm btn-spacer" data-act="toggleCond" data-room="${room.roomCode}" data-next="${room.condition === 'A' ? 'B' : 'A'}" data-task="${room.taskId}">
              ⇄ Switch to Version ${room.condition === 'A' ? 'B' : 'A'}
            </button>
            <button type="button" class="btn btn-danger btn-sm" data-act="submit" data-room="${room.roomCode}" ${room.submitted ? 'disabled' : ''}>✓ Force Submit</button>
          </div>
        </div>
      `;

      roomsContainer.appendChild(card);
    }
  }

  roomsContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const { act, room, next, task } = btn.dataset;
    if (act === 'start') {
      socket.emit('admin:timerStart', { roomCode: room });
      showToast(`Started timer for Room ${room}`);
    }
    if (act === 'pause') {
      socket.emit('admin:timerPause', { roomCode: room });
      showToast(`Paused timer for Room ${room}`);
    }
    if (act === 'reset') {
      socket.emit('admin:timerReset', { roomCode: room });
      showToast(`Reset timer for Room ${room}`);
    }
    if (act === 'submit') {
      socket.emit('admin:forceSubmit', { roomCode: room });
      showToast(`Submitted task for Room ${room}`);
    }
    if (act === 'toggleCond') {
      socket.emit('admin:configureRoom', { roomCode: room, condition: next, taskId: task });
      showToast(`Switched Room ${room} to Version ${next}`);
    }
  });

  function renderFiles(files) {
    if (!files.length) {
      filesTableBody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center;color:#64748b;padding:22px;">
            No log files recorded yet.
          </td>
        </tr>
      `;
      return;
    }

    filesTableBody.innerHTML = files
      .map((f) => {
        const isJson = f.filename.endsWith('.json');
        const typeBadge = isJson
          ? '<span class="file-type-pill file-type-json">JSON Summary</span>'
          : '<span class="file-type-pill file-type-csv">CSV Events</span>';
        const kb = Math.max(0.1, f.sizeBytes / 1024).toFixed(1);
        return `
          <tr>
            <td>${typeBadge}</td>
            <td><code>${f.filename}</code></td>
            <td>${kb} KB</td>
            <td>${new Date(f.modifiedAt).toLocaleString()}</td>
            <td style="text-align:right;">
              <a class="btn btn-sm" href="/api/admin/files/${encodeURIComponent(f.filename)}" download>↓ Download</a>
            </td>
          </tr>
        `;
      })
      .join('');
  }
})();
