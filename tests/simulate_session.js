/**
 * Automated End-to-End Multi-Client Test for SocialSpace.
 * Verifies Version A (Control), Version B (Enhanced), Proxemic Collision Blocking,
 * Collaborative Task Board Rubric Scoring, and Privacy-by-Design CSV/JSON Logging.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { io: ioClient } = require('socket.io-client');
const { createSocialSpaceServer } = require('../server/index');
const { SESSIONS_DIR } = require('../server/logger');

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function waitForEvent(socket, eventName, predicate = () => true, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(eventName, handler);
      reject(new Error(`Timed out waiting for event "${eventName}"`));
    }, timeoutMs);

    function handler(payload) {
      if (predicate(payload)) {
        clearTimeout(timer);
        socket.off(eventName, handler);
        resolve(payload);
      }
    }
    socket.on(eventName, handler);
  });
}

async function runTests() {
  const { server, close } = createSocialSpaceServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const createdRoomCode = 'TESTG01';
  const clients = [];

  try {
    // 1. Check HTTP endpoints
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.strictEqual(healthRes.status, 200, 'Health endpoint should return 200');
    const logsRes = await fetch(`${baseUrl}/api/logs`);
    assert.strictEqual(logsRes.status, 200, '/api/logs endpoint should return 200');
    const surveyHtmlRes = await fetch(`${baseUrl}/survey`);
    assert.strictEqual(surveyHtmlRes.status, 200, '/survey page should return 200');

    // Verify POST /api/survey exact SUS computation (all 5s on odd, all 1s on even -> 100.0)
    const surveyBackupPath = path.join(SESSIONS_DIR, 'survey_responses.csv');
    const hadSurveyFile = fs.existsSync(surveyBackupPath);
    const prevSurveyContent = hadSurveyFile ? fs.readFileSync(surveyBackupPath, 'utf8') : null;

    const surveyRes = await fetch(`${baseUrl}/api/survey`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        participantId: 'TESTP01',
        groupCode: createdRoomCode,
        condition: 'B',
        taskId: 'island',
        age: '21',
        experience: 'Occasionally',
        sp: [4, 4, 4, 4, 4, 4, 4, 4],
        sus: [5, 1, 5, 1, 5, 1, 5, 1, 5, 1],
        seq: 6,
        comfort: [5, 5, 5, 5, 5],
        liked: 'Clean gestures',
        improve: 'None'
      })
    });
    const surveyJson = await surveyRes.json();
    assert.strictEqual(surveyJson.ok, true, 'Survey POST should succeed');
    assert.strictEqual(surveyJson.scores.susScore, 100, 'Perfect SUS answers should score 100');
    assert.strictEqual(surveyJson.scores.socialPresenceMean, 4, 'SP mean should be 4');

    // Restore survey_responses.csv so test data doesn't pollute real study data
    if (hadSurveyFile) {
      fs.writeFileSync(surveyBackupPath, prevSurveyContent, 'utf8');
    } else if (fs.existsSync(surveyBackupPath)) {
      fs.unlinkSync(surveyBackupPath);
    }

    // 2. Connect 3 Participants (no separate admin panel needed)
    const p1 = ioClient(baseUrl);
    const p2 = ioClient(baseUrl);
    const p3 = ioClient(baseUrl);
    clients.push(p1, p2, p3);

    await Promise.all(clients.map((c) => waitForEvent(c, 'connect')));

    // Join 3 participants
    const join = (sock, id, color) =>
      new Promise((resolve) => {
        sock.emit('room:join', { roomCode: createdRoomCode, participantId: id, color }, resolve);
      });

    const j1 = await join(p1, 'P01', '#2563eb');
    const jDup = await join(p2, 'p01', '#059669');
    assert.strictEqual(jDup.ok, false, 'Duplicate Participant ID (case-insensitive) should be rejected');
    assert(jDup.error && jDup.error.includes('already in Room'), 'Duplicate join should return a clear error');

    const j2 = await join(p2, 'P02', '#059669');
    const j3 = await join(p3, 'P03', '#d97706');

    assert.strictEqual(j1.ok, true);
    assert.strictEqual(j3.state.participants.length, 3, 'Room should have 3 participants');
    assert.strictEqual(j3.state.condition, 'A', 'Room should start in Version A');

    // Configure Version A + Island Survival and start timer from built-in Experiment Controls
    p1.emit('room:configure', { condition: 'A', taskId: 'island' });
    await wait(120);
    p1.emit('timer:start');
    await wait(120);

    // Test Avatar Movement Sync
    const movePromise = waitForEvent(p2, 'avatar:moved', (d) => d.participantId === 'P01' && d.x === 310);
    p1.emit('avatar:move', { x: 310, y: 260 });
    const moved = await movePromise;
    assert.strictEqual(moved.y, 260, 'P02 should receive P01 movement update');

    // Test Chat Sync & Privacy-by-Design (secret phrase must NOT be written to CSV)
    const secretChat = 'SECRET_PHRASE_SHOULD_NOT_BE_IN_CSV';
    const chatPromise = waitForEvent(p3, 'chat:message', (m) => m.text === secretChat);
    p1.emit('chat:send', { text: secretChat });
    await chatPromise;

    // Test Version A strict control: gestures should be ignored
    let gestureLeaked = false;
    p2.once('avatar:gestureUpdated', () => {
      gestureLeaked = true;
    });
    p1.emit('avatar:gesture', { gesture: 'wave' });
    await wait(120);
    assert.strictEqual(gestureLeaked, false, 'Gestures must be blocked in Version A');

    // Test Collaborative Task Board Ranking (perfect expert order -> 100/100)
    const perfectIsland = ['water_bottle', 'first_aid', 'mirror', 'tarp', 'rope'];
    for (const itemId of perfectIsland) {
      p1.emit('task:update', { action: 'add', itemId });
      await wait(40);
    }

    const submitPromise = waitForEvent(p2, 'room:state', (s) => s.submitted === true);
    p1.emit('task:submit');
    const submittedStateA = await submitPromise;
    assert.strictEqual(submittedStateA.submissionResult.totalScore, 100, 'Perfect Island ranking should score 100');

    // 3. Switch to Version B + Mountain Emergency via built-in Experiment Controls
    const switchPromise = waitForEvent(
      p1,
      'room:state',
      (s) => s.condition === 'B' && s.task.id === 'mountain' && s.submitted === false
    );
    p1.emit('room:configure', {
      condition: 'B',
      taskId: 'mountain'
    });
    const stateB = await switchPromise;
    assert.strictEqual(stateB.rankedIds.length, 0, 'Ranking should reset on condition switch');

    p1.emit('timer:start');
    await wait(100);

    // Test all 4 Version B gestures
    for (const gesture of ['wave', 'agree', 'hand', 'smile']) {
      const gPromise = waitForEvent(
        p2,
        'avatar:gestureUpdated',
        (g) => g.participantId === 'P01' && g.gesture === gesture
      );
      p1.emit('avatar:gesture', { gesture });
      await gPromise;
    }

    // Test Personal Space Boundary Toggle + Collision Prevention
    const spacePromise = waitForEvent(
      p2,
      'avatar:personalSpaceUpdated',
      (d) => d.participantId === 'P01' && d.personalSpace === true
    );
    p1.emit('avatar:personalSpace', { enabled: true });
    await spacePromise;

    // Move P01 to (400, 250) and try to move P02 directly onto (405, 250)
    p1.emit('avatar:move', { x: 400, y: 250 });
    await wait(80);
    const blockedPromise = waitForEvent(p2, 'boundary:blocked');
    p2.emit('avatar:move', { x: 405, y: 250 });
    const blockedPos = await blockedPromise;
    const dist = Math.hypot(blockedPos.x - 400, blockedPos.y - 250);
    assert(dist >= 96, `Personal space boundary should keep P02 >= 97px away, got ${dist.toFixed(1)}px`);

    // Test Mute Action Logging
    p2.emit('safety:mute', { targetParticipantId: 'P03', muted: true });
    await wait(80);

    // Submit Mountain task with 5 items
    const mountainSelection = ['thermal_blanket', 'water_thermos', 'whistle_flare', 'first_aid_mtn', 'headlamp'];
    for (const itemId of mountainSelection) {
      p3.emit('task:update', { action: 'add', itemId });
      await wait(40);
    }
    const submitPromiseB = waitForEvent(p1, 'room:state', (s) => s.submitted === true);
    p3.emit('task:submit');
    const submittedStateB = await submitPromiseB;
    assert.strictEqual(submittedStateB.submissionResult.totalScore, 100, 'Perfect Mountain ranking should score 100');

    // 4. Verify CSV & JSON logs exist and privacy-by-design holds
    const testFiles = fs.readdirSync(SESSIONS_DIR).filter((f) => f.startsWith(`${createdRoomCode}_`));
    const csvFiles = testFiles.filter((f) => f.endsWith('.csv'));
    const jsonFiles = testFiles.filter((f) => f.endsWith('_summary.json'));

    assert(csvFiles.length >= 2, 'Should have generated CSV logs for both Version A and Version B');
    assert(jsonFiles.length >= 2, 'Should have generated JSON summaries for both Version A and Version B');

    for (const csvFile of csvFiles) {
      const content = fs.readFileSync(path.join(SESSIONS_DIR, csvFile), 'utf8');
      assert(!content.includes(secretChat), 'Privacy violation: raw chat text must NOT be written to CSV!');
    }

    // Clean up temporary TESTG01 files so data/sessions stays clean
    for (const f of testFiles) {
      fs.unlinkSync(path.join(SESSIONS_DIR, f));
    }

    console.log('ALL TESTS PASSED!');
    console.log('  - HTTP, /survey & /api/logs endpoints verified');
    console.log('  - Version A (Control): movement, chat, strict gesture block, Island rubric (100/100)');
    console.log('  - Version B (Enhanced): 4 gestures, personal space collision blocking, Mountain rubric (100/100)');
    console.log('  - Privacy-by-design CSV & JSON logging verified (raw chat text excluded)');
  } finally {
    clients.forEach((c) => c.disconnect());
    close();
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
