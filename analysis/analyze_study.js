/**
 * SocialSpace Research Data Aggregator & Jamovi Exporter (Node.js).
 *
 * Reads anonymized *_summary.json files from data/sessions/ (excluding practice runs),
 * pairs each group's Version A and Version B outcomes, computes descriptive statistics
 * and paired effect sizes (Cohen's d_z), and writes Jamovi-ready CSV files to analysis/output/.
 *
 * Usage: npm run analyze
 */

const fs = require('fs');
const path = require('path');

const SESSIONS_DIR = path.join(__dirname, '..', 'data', 'sessions');
const OUTPUT_DIR = path.join(__dirname, 'output');

function mean(arr) {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function sd(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const variance = arr.reduce((acc, v) => acc + (v - m) ** 2, 0) / (arr.length - 1);
  return Math.sqrt(variance);
}

function median(arr) {
  if (!arr.length) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function sumValues(obj) {
  return Object.values(obj || {}).reduce((a, b) => a + Number(b || 0), 0);
}

function formatSummary(label, valsA, valsB) {
  const diffs = valsB.map((b, i) => b - valsA[i]);
  const diffMean = mean(diffs);
  const diffSd = sd(diffs);
  const cohensDz = diffSd > 0 ? diffMean / diffSd : 0;

  return {
    metric: label,
    nGroups: valsA.length,
    meanA: mean(valsA).toFixed(2),
    sdA: sd(valsA).toFixed(2),
    medianA: median(valsA).toFixed(2),
    meanB: mean(valsB).toFixed(2),
    sdB: sd(valsB).toFixed(2),
    medianB: median(valsB).toFixed(2),
    diffBminusA: diffMean.toFixed(2),
    cohensDz: cohensDz.toFixed(3)
  };
}

function run() {
  if (!fs.existsSync(SESSIONS_DIR)) {
    console.log('No data/sessions directory found yet. Run participant sessions first.');
    return;
  }

  const summaryFiles = fs
    .readdirSync(SESSIONS_DIR)
    .filter((f) => f.endsWith('_summary.json'))
    .sort();

  if (!summaryFiles.length) {
    console.log('No *_summary.json files found in data/sessions/. Complete at least one group session first.');
    return;
  }

  // Keep latest non-practice run per (roomCode, condition)
  const byGroup = new Map();

  for (const file of summaryFiles) {
    const raw = JSON.parse(fs.readFileSync(path.join(SESSIONS_DIR, file), 'utf8'));
    if (raw.taskId === 'practice') continue;

    const group = raw.roomCode;
    if (!byGroup.has(group)) {
      byGroup.set(group, { A: null, B: null });
    }
    byGroup.get(group)[raw.condition] = raw;
  }

  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  const pairedRows = [];
  const gestureRows = [];

  for (const [groupCode, runs] of byGroup.entries()) {
    if (runs.B) {
      const g = runs.B.metrics?.gestureCounts || {};
      gestureRows.push({
        group_code: groupCode,
        task_b: runs.B.taskId,
        wave: g.wave || 0,
        agree: g.agree || 0,
        hand: g.hand || 0,
        smile: g.smile || 0,
        total_gestures: (g.wave || 0) + (g.agree || 0) + (g.hand || 0) + (g.smile || 0),
        personal_space_toggles: sumValues(runs.B.metrics?.boundaryToggles),
        boundary_overlaps_blocked: runs.B.metrics?.boundaryCollisionsBlocked || 0
      });
    }

    if (!runs.A || !runs.B) {
      console.log(`Skipping group ${groupCode} from paired table (missing Version ${!runs.A ? 'A' : 'B'}).`);
      continue;
    }

    pairedRows.push({
      group_code: groupCode,
      task_a: runs.A.taskId,
      task_b: runs.B.taskId,
      score_a: runs.A.taskOutcome?.totalScore ?? 0,
      score_b: runs.B.taskOutcome?.totalScore ?? 0,
      time_sec_a: runs.A.taskOutcome?.completionTimeSec ?? 0,
      time_sec_b: runs.B.taskOutcome?.completionTimeSec ?? 0,
      chats_a: sumValues(runs.A.metrics?.chatCounts),
      chats_b: sumValues(runs.B.metrics?.chatCounts),
      task_edits_a: runs.A.metrics?.taskEdits ?? 0,
      task_edits_b: runs.B.metrics?.taskEdits ?? 0,
      gestures_b: sumValues(runs.B.metrics?.gestureCounts),
      space_toggles_b: sumValues(runs.B.metrics?.boundaryToggles),
      mutes_a: runs.A.metrics?.muteActions ?? 0,
      mutes_b: runs.B.metrics?.muteActions ?? 0
    });
  }

  // Write Jamovi-ready Group Paired CSV
  const pairedHeader =
    'group_code,task_a,task_b,score_a,score_b,time_sec_a,time_sec_b,chats_a,chats_b,task_edits_a,task_edits_b,gestures_b,space_toggles_b,mutes_a,mutes_b\n';
  const pairedCsv =
    pairedHeader +
    pairedRows
      .map((r) =>
        [
          r.group_code,
          r.task_a,
          r.task_b,
          r.score_a,
          r.score_b,
          r.time_sec_a,
          r.time_sec_b,
          r.chats_a,
          r.chats_b,
          r.task_edits_a,
          r.task_edits_b,
          r.gestures_b,
          r.space_toggles_b,
          r.mutes_a,
          r.mutes_b
        ].join(',')
      )
      .join('\n');

  const pairedPath = path.join(OUTPUT_DIR, 'jamovi_group_paired.csv');
  fs.writeFileSync(pairedPath, pairedCsv + (pairedRows.length ? '\n' : ''), 'utf8');

  // Write Gesture Summary CSV
  const gestureHeader =
    'group_code,task_b,wave,agree,hand,smile,total_gestures,personal_space_toggles,boundary_overlaps_blocked\n';
  const gestureCsv =
    gestureHeader +
    gestureRows
      .map((r) =>
        [
          r.group_code,
          r.task_b,
          r.wave,
          r.agree,
          r.hand,
          r.smile,
          r.total_gestures,
          r.personal_space_toggles,
          r.boundary_overlaps_blocked
        ].join(',')
      )
      .join('\n');

  const gesturePath = path.join(OUTPUT_DIR, 'jamovi_gesture_summary.csv');
  fs.writeFileSync(gesturePath, gestureCsv + (gestureRows.length ? '\n' : ''), 'utf8');

  console.log(`\nExported Jamovi-ready datasets:`);
  console.log(`  -> ${pairedPath} (${pairedRows.length} paired groups)`);
  console.log(`  -> ${gesturePath} (${gestureRows.length} Version B runs)\n`);

  if (pairedRows.length > 0) {
    const summaryTable = [
      formatSummary('Collaboration Score (0-100)', pairedRows.map((r) => r.score_a), pairedRows.map((r) => r.score_b)),
      formatSummary('Completion Time (sec)', pairedRows.map((r) => r.time_sec_a), pairedRows.map((r) => r.time_sec_b)),
      formatSummary('Group Chat Messages', pairedRows.map((r) => r.chats_a), pairedRows.map((r) => r.chats_b)),
      formatSummary('Task Board Edits', pairedRows.map((r) => r.task_edits_a), pairedRows.map((r) => r.task_edits_b))
    ];
    console.table(summaryTable);
  }
}

run();
