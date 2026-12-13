/**
 * SocialSpace Built-In Post-Task Research Questionnaire (/survey).
 */

(function () {
  const SP_ITEMS = [
    'I noticed the other participants in the virtual room.',
    'The other participants noticed me in the virtual room.',
    "The other participants' presence was obvious to me.",
    'My presence was obvious to the other participants.',
    'My thoughts were clear to the other participants.',
    "The other participants' thoughts were clear to me.",
    'It was easy to understand what the other participants meant.',
    "My actions were dependent on the other participants' actions."
  ];

  const SUS_ITEMS = [
    'I think that I would like to use this system frequently.',
    'I found the system unnecessarily complex.',
    'I thought the system was easy to use.',
    'I think that I would need the support of a technical person to be able to use this system.',
    'I found the various functions in this system were well integrated.',
    'I thought there was too much inconsistency in this system.',
    'I would imagine that most people would learn to use this system very quickly.',
    'I found the system very cumbersome to use.',
    'I felt very confident using the system.',
    'I needed to learn a lot of things before I could get going with this system.'
  ];

  const COMFORT_ITEMS = [
    'I felt comfortable interacting with other participants.',
    'I could easily express my intentions to the group.',
    'I felt in control of my personal space.',
    'I felt safe while using the virtual environment.',
    'The interface supported effective group communication.'
  ];

  function renderLikertGroup(containerId, prefix, items, maxScale, leftLabel, rightLabel) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';

    items.forEach((text, idx) => {
      const qNum = idx + 1;
      const name = `${prefix}${qNum}`;

      const row = document.createElement('div');
      row.className = 'likert-item';

      const qEl = document.createElement('div');
      qEl.className = 'likert-question';
      qEl.textContent = `${qNum}. ${text}`;

      const scale = document.createElement('div');
      scale.className = 'likert-scale';

      const left = document.createElement('span');
      left.className = 'scale-anchor';
      left.textContent = leftLabel;
      scale.appendChild(left);

      for (let v = 1; v <= maxScale; v++) {
        const label = document.createElement('label');
        label.className = 'likert-pill';
        label.innerHTML = `<input type="radio" name="${name}" value="${v}" required /><span>${v}</span>`;
        scale.appendChild(label);
      }

      const right = document.createElement('span');
      right.className = 'scale-anchor right';
      right.textContent = rightLabel;
      scale.appendChild(right);

      row.append(qEl, scale);
      container.appendChild(row);
    });
  }

  renderLikertGroup('spQuestions', 'sp_', SP_ITEMS, 5, 'Strongly Disagree', 'Strongly Agree');
  renderLikertGroup('susQuestions', 'sus_', SUS_ITEMS, 5, 'Strongly Disagree', 'Strongly Agree');
  renderLikertGroup(
    'seqQuestion',
    'seq_',
    ['Overall, how difficult or easy was it to complete the collaborative ranking task using this interface?'],
    7,
    'Very Difficult',
    'Very Easy'
  );
  renderLikertGroup('comfortQuestions', 'comfort_', COMFORT_ITEMS, 5, 'Strongly Disagree', 'Strongly Agree');

  // Auto-fill from query string (?pid=P01&room=G01&cond=A&task=island)
  const params = new URLSearchParams(window.location.search);
  if (params.get('pid')) document.getElementById('sParticipantId').value = params.get('pid');
  if (params.get('room')) document.getElementById('sGroupCode').value = params.get('room');
  if (params.get('cond')) document.getElementById('sCondition').value = params.get('cond');
  if (params.get('task')) document.getElementById('sTask').value = params.get('task');

  const surveyForm = document.getElementById('surveyForm');
  const surveyError = document.getElementById('surveyError');
  const thankYouCard = document.getElementById('thankYouCard');
  const thankYouSummary = document.getElementById('thankYouSummary');
  const fillAnotherBtn = document.getElementById('fillAnotherBtn');

  function collectArray(prefix, count) {
    const vals = [];
    for (let i = 1; i <= count; i++) {
      const checked = surveyForm.querySelector(`input[name="${prefix}${i}"]:checked`);
      if (!checked) return null;
      vals.push(Number(checked.value));
    }
    return vals;
  }

  surveyForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    surveyError.classList.add('hidden');

    const sp = collectArray('sp_', 8);
    const sus = collectArray('sus_', 10);
    const seqArr = collectArray('seq_', 1);
    const comfort = collectArray('comfort_', 5);

    if (!sp || !sus || !seqArr || !comfort) {
      surveyError.textContent = 'Please answer all rating questions before submitting.';
      surveyError.classList.remove('hidden');
      return;
    }

    const payload = {
      participantId: document.getElementById('sParticipantId').value.trim(),
      groupCode: document.getElementById('sGroupCode').value.trim().toUpperCase(),
      condition: document.getElementById('sCondition').value,
      taskId: document.getElementById('sTask').value,
      age: document.getElementById('sAge').value.trim(),
      experience: document.getElementById('sExperience').value,
      sp,
      sus,
      seq: seqArr[0],
      comfort,
      liked: document.getElementById('sLiked').value.trim(),
      improve: document.getElementById('sImprove').value.trim()
    };

    try {
      const res = await fetch('/api/survey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to save questionnaire');
      }

      surveyForm.classList.add('hidden');
      thankYouCard.classList.remove('hidden');
      thankYouSummary.textContent = `Saved for ${data.participantId} (Room ${data.groupCode}, Version ${data.condition}). Computed SUS: ${data.scores.susScore}/100 · Social Presence: ${data.scores.socialPresenceMean}/5 · Comfort: ${data.scores.comfortMean}/5.`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      surveyError.textContent = err.message;
      surveyError.classList.remove('hidden');
    }
  });

  fillAnotherBtn.addEventListener('click', () => {
    const prevCond = document.getElementById('sCondition').value;
    surveyForm.reset();
    document.getElementById('sCondition').value = prevCond === 'A' ? 'B' : 'A';
    thankYouCard.classList.add('hidden');
    surveyForm.classList.remove('hidden');
  });
})();
