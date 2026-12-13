/**
 * Collaborative Task Board UI for SocialSpace.
 * Synchronizes the 10-item -> Top-5 ranking activity across all participants.
 */

(function () {
  class TaskBoard {
    constructor({ onUpdate, onSubmit }) {
      this.onUpdate = onUpdate;
      this.onSubmit = onSubmit;

      this.titleEl = document.getElementById('taskTitle');
      this.progressEl = document.getElementById('rankProgress');
      this.scenarioEl = document.getElementById('taskScenario');
      this.rankedListEl = document.getElementById('rankedList');
      this.availableListEl = document.getElementById('availableList');
      this.submitBtn = document.getElementById('submitTaskBtn');
      this.bannerEl = document.getElementById('submissionBanner');

      this.task = null;
      this.rankedIds = [];
      this.submitted = false;
      this.submissionResult = null;

      this.submitBtn.addEventListener('click', () => {
        if (this.submitted || !this.task) return;
        if (this.rankedIds.length < this.task.maxRank) return;
        const confirmed = window.confirm(
          'Submit your group’s final Top 5 ranking? This will stop the timer and lock the board.'
        );
        if (confirmed) {
          this.onSubmit();
        }
      });
    }

    setState({ task, rankedIds, submitted, submissionResult, meta }) {
      if (task) this.task = task;
      this.rankedIds = Array.isArray(rankedIds) ? [...rankedIds] : [];
      this.submitted = Boolean(submitted);
      this.submissionResult = submissionResult || null;
      this.meta = meta || this.meta || {};
      this.render();
    }

    updateRanking(rankedIds) {
      this.rankedIds = Array.isArray(rankedIds) ? [...rankedIds] : [];
      this.render();
    }

    render() {
      if (!this.task) return;

      this.titleEl.textContent = this.task.title;
      this.scenarioEl.textContent = this.task.scenario;
      this.progressEl.textContent = `${this.rankedIds.length} / ${this.task.maxRank} ranked`;

      const itemMap = new Map(this.task.items.map((item) => [item.id, item]));

      // Submission banner
      if (this.submitted && this.submissionResult) {
        const qs = new URLSearchParams({
          pid: this.meta?.participantId || '',
          room: this.meta?.roomCode || '',
          cond: this.meta?.condition || 'A',
          task: this.task.id || 'island'
        }).toString();

        this.bannerEl.classList.remove('hidden');
        this.bannerEl.innerHTML = `
          <strong>Group Ranking Submitted!</strong><br/>
          Collaboration Rubric Score: <strong>${this.submissionResult.totalScore} / ${this.submissionResult.maxScore}</strong>
          (Selection: ${this.submissionResult.selectionScore}/60, Order: ${this.submissionResult.orderingScore}/40)<br/>
          Completion Time: <strong>${this.submissionResult.completionTimeSec}s</strong>
          <div style="margin-top:8px;">
            <a href="/survey?${qs}" target="_blank" class="btn btn-primary btn-sm">Fill Post-Task Questionnaire ↗</a>
          </div>
        `;
      } else {
        this.bannerEl.classList.add('hidden');
        this.bannerEl.innerHTML = '';
      }

      // Render Ranked Top 5
      this.rankedListEl.innerHTML = '';
      if (this.rankedIds.length === 0) {
        const empty = document.createElement('li');
        empty.style.fontSize = '0.82rem';
        empty.style.color = 'var(--text-muted)';
        empty.style.padding = '6px 2px';
        empty.textContent = 'No items selected yet. Click "+ Add" on items below to build your Top 5.';
        this.rankedListEl.appendChild(empty);
      } else {
        this.rankedIds.forEach((id, idx) => {
          const item = itemMap.get(id);
          if (!item) return;

          const li = document.createElement('li');
          li.className = 'task-item ranked';

          const rankBadge = document.createElement('span');
          rankBadge.className = 'rank-number';
          rankBadge.textContent = String(idx + 1);

          const info = document.createElement('div');
          info.className = 'task-item-info';
          info.innerHTML = `<div class="task-item-name">${this._escape(item.name)}</div>
                            <div class="task-item-desc">${this._escape(item.description)}</div>`;

          const actions = document.createElement('div');
          actions.className = 'task-actions';

          if (!this.submitted) {
            const upBtn = this._makeActionBtn('↑', `Move ${item.name} up`, idx === 0, () =>
              this.onUpdate('up', item.id)
            );
            const downBtn = this._makeActionBtn(
              '↓',
              `Move ${item.name} down`,
              idx === this.rankedIds.length - 1,
              () => this.onUpdate('down', item.id)
            );
            const removeBtn = this._makeActionBtn('✕', `Remove ${item.name}`, false, () =>
              this.onUpdate('remove', item.id)
            );
            actions.append(upBtn, downBtn, removeBtn);
          }

          li.append(rankBadge, info, actions);
          this.rankedListEl.appendChild(li);
        });
      }

      // Render Available Items
      this.availableListEl.innerHTML = '';
      const rankedSet = new Set(this.rankedIds);
      const isFull = this.rankedIds.length >= this.task.maxRank;

      for (const item of this.task.items) {
        if (rankedSet.has(item.id)) continue;

        const li = document.createElement('li');
        li.className = 'task-item';

        const info = document.createElement('div');
        info.className = 'task-item-info';
        info.innerHTML = `<div class="task-item-name">${this._escape(item.name)}</div>
                          <div class="task-item-desc">${this._escape(item.description)}</div>`;

        const actions = document.createElement('div');
        actions.className = 'task-actions';

        if (!this.submitted) {
          const addBtn = this._makeActionBtn(
            '+ Add',
            `Add ${item.name} to ranking`,
            isFull,
            () => this.onUpdate('add', item.id)
          );
          actions.appendChild(addBtn);
        }

        li.append(info, actions);
        this.availableListEl.appendChild(li);
      }

      // Submit button state
      if (this.submitted) {
        this.submitBtn.disabled = true;
        this.submitBtn.textContent = 'Ranking Submitted (Waiting for Researcher)';
      } else if (this.rankedIds.length < this.task.maxRank) {
        this.submitBtn.disabled = true;
        this.submitBtn.textContent = `Submit Group Ranking (${this.rankedIds.length}/${this.task.maxRank} Selected)`;
      } else {
        this.submitBtn.disabled = false;
        this.submitBtn.textContent = 'Submit Final Group Ranking';
      }
    }

    _makeActionBtn(label, ariaLabel, disabled, onClick) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-sm';
      btn.textContent = label;
      btn.setAttribute('aria-label', ariaLabel);
      btn.disabled = disabled;
      btn.addEventListener('click', onClick);
      return btn;
    }

    _escape(str) {
      const div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    }
  }

  window.TaskBoard = TaskBoard;
})();
