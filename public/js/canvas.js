/**
 * 2D Virtual Meeting Room Renderer & Movement Controller for SocialSpace.
 */

(function () {
  const GESTURE_LABELS = {
    wave: '👋 Wave',
    agree: '👍 Agree',
    hand: '✋ Hand',
    smile: '😊 Smile'
  };

  class RoomCanvas {
    constructor(canvasEl, onMoveEmit) {
      this.canvas = canvasEl;
      this.ctx = canvasEl.getContext('2d');
      this.onMoveEmit = onMoveEmit;

      this.width = 800;
      this.height = 500;
      this.avatarRadius = 22;
      this.personalSpaceRadius = 75;

      this.condition = 'A';
      this.selfSocketId = null;
      this.participants = new Map(); // socketId -> participant
      this.mutedIds = new Set();

      this.keys = new Set();
      this.clickTarget = null;
      this.lastEmitAt = 0;
      this.speed = 3.6;

      this._bindInputs();
      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    setState({ condition, selfSocketId, participants, roomBounds, mutedIds }) {
      this.condition = condition || 'A';
      if (selfSocketId) this.selfSocketId = selfSocketId;
      if (roomBounds) {
        this.width = roomBounds.width;
        this.height = roomBounds.height;
        this.avatarRadius = roomBounds.avatarRadius;
        this.personalSpaceRadius = roomBounds.personalSpaceRadius;
      }
      if (mutedIds) this.mutedIds = mutedIds;

      this.participants.clear();
      for (const p of participants || []) {
        this.participants.set(p.socketId, { ...p });
      }
    }

    updateMuted(mutedIds) {
      this.mutedIds = mutedIds;
    }

    updateParticipantPosition(socketId, x, y) {
      const p = this.participants.get(socketId);
      if (p) {
        p.x = x;
        p.y = y;
      }
    }

    updateParticipantGesture(socketId, gesture) {
      const p = this.participants.get(socketId);
      if (p) {
        p.gesture = gesture;
      }
    }

    updateParticipantPersonalSpace(socketId, enabled) {
      const p = this.participants.get(socketId);
      if (p) {
        p.personalSpace = enabled;
      }
    }

    _bindInputs() {
      window.addEventListener('keydown', (e) => {
        if (this._isTypingTarget(e.target)) return;
        const key = e.key.toLowerCase();
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
          e.preventDefault();
          this.keys.add(key);
          this.clickTarget = null;
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.key.toLowerCase());
      });

      window.addEventListener('blur', () => {
        this.keys.clear();
      });

      this.canvas.addEventListener('click', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.width / rect.width;
        const scaleY = this.height / rect.height;
        this.clickTarget = {
          x: (e.clientX - rect.left) * scaleX,
          y: (e.clientY - rect.top) * scaleY
        };
      });
    }

    _isTypingTarget(el) {
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    }

    _stepMovement() {
      const self = this.participants.get(this.selfSocketId);
      if (!self) return;

      let dx = 0;
      let dy = 0;

      if (this.keys.has('w') || this.keys.has('arrowup')) dy -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) dy += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1;

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        dx = (dx / len) * this.speed;
        dy = (dy / len) * this.speed;
      } else if (this.clickTarget) {
        const tx = this.clickTarget.x - self.x;
        const ty = this.clickTarget.y - self.y;
        const dist = Math.hypot(tx, ty);
        if (dist <= this.speed + 1) {
          this.clickTarget = null;
        } else {
          dx = (tx / dist) * this.speed;
          dy = (ty / dist) * this.speed;
        }
      } else {
        return;
      }

      let nextX = Math.max(this.avatarRadius + 4, Math.min(this.width - this.avatarRadius - 4, self.x + dx));
      let nextY = Math.max(this.avatarRadius + 4, Math.min(this.height - this.avatarRadius - 4, self.y + dy));

      // Client-side predictive personal space collision prevention in Version B
      if (this.condition === 'B') {
        const minDist = this.personalSpaceRadius + this.avatarRadius;
        for (const other of this.participants.values()) {
          if (other.socketId === this.selfSocketId) continue;
          if (!self.personalSpace && !other.personalSpace) continue;

          const ox = nextX - other.x;
          const oy = nextY - other.y;
          const dist = Math.hypot(ox, oy);
          if (dist < minDist) {
            const safeDist = dist < 0.001 ? 1 : dist;
            nextX = other.x + (ox / safeDist) * minDist;
            nextY = other.y + (oy / safeDist) * minDist;
            this.clickTarget = null;
          }
        }
      }

      self.x = nextX;
      self.y = nextY;

      const now = performance.now();
      if (now - this.lastEmitAt >= 35) {
        this.lastEmitAt = now;
        this.onMoveEmit(Math.round(self.x), Math.round(self.y));
      }
    }

    _drawRoomBackground() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // Floor fill
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, this.width, this.height);

      // Subtle architectural grid
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      for (let x = 40; x < this.width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, this.height);
        ctx.stroke();
      }
      for (let y = 40; y < this.height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
        ctx.stroke();
      }

      // Central collaborative meeting table (Mental Model)
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(275, 185, 250, 130, 24);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 13px Inter, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('COLLABORATIVE TABLE', this.width / 2, this.height / 2 + 4);
      ctx.restore();

      // Whiteboard indicator at top wall
      ctx.save();
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(260, 10, 280, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0369a1';
      ctx.font = '600 11px Inter, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SHARED TASK BOARD', this.width / 2, 26);
      ctx.restore();
    }

    _drawParticipants() {
      const ctx = this.ctx;

      // Pass 1: Personal Space Boundaries (Version B only)
      if (this.condition === 'B') {
        for (const p of this.participants.values()) {
          if (!p.personalSpace) continue;
          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x, p.y, this.personalSpaceRadius, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(37, 99, 235, 0.08)';
          ctx.fill();
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = 'rgba(37, 99, 235, 0.55)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Pass 2: Avatars, Labels, and Gestures
      for (const p of this.participants.values()) {
        const isSelf = p.socketId === this.selfSocketId;
        const isMuted = this.mutedIds.has(p.participantId);

        // Soft drop shadow
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y + 3, this.avatarRadius, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
        ctx.fill();

        // Avatar circle
        ctx.beginPath();
        ctx.arc(p.x, p.y, this.avatarRadius, 0, Math.PI * 2);
        ctx.fillStyle = p.color || '#2563eb';
        ctx.fill();
        ctx.lineWidth = isSelf ? 3.5 : 2;
        ctx.strokeStyle = isSelf ? '#0f172a' : '#ffffff';
        ctx.stroke();

        // Initials inside avatar
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 12px Inter, Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.participantId.slice(0, 4), p.x, p.y);

        // Readable name pill beneath avatar
        const label = isSelf ? `${p.participantId} (You)` : p.participantId;
        ctx.font = '600 12px Inter, Segoe UI, sans-serif';
        const textWidth = ctx.measureText(label).width;
        const pillW = textWidth + 12;
        const pillX = p.x - pillW / 2;
        const pillY = p.y + this.avatarRadius + 6;

        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, 20, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, p.x, pillY + 10);

        // Version B Floating Gesture Bubble (hidden if user is locally muted)
        if (this.condition === 'B' && p.gesture && !isMuted && GESTURE_LABELS[p.gesture]) {
          const gText = GESTURE_LABELS[p.gesture];
          ctx.font = '700 12px Inter, Segoe UI, sans-serif';
          const gWidth = ctx.measureText(gText).width + 16;
          const gx = p.x - gWidth / 2;
          const gy = p.y - this.avatarRadius - 34;

          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#7c3aed';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect(gx, gy, gWidth, 25, 12);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#4c1d95';
          ctx.textBaseline = 'middle';
          ctx.fillText(gText, p.x, gy + 12.5);
        }

        ctx.restore();
      }
    }

    _loop() {
      this._stepMovement();
      this._drawRoomBackground();
      this._drawParticipants();
      requestAnimationFrame(this._loop);
    }
  }

  window.RoomCanvas = RoomCanvas;
})();
