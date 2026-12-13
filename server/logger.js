/**
 * Privacy-by-Design Research Event Logger for SocialSpace.
 *
 * Records anonymized behavioral events to CSV and structured task outcomes to JSON
 * inside data/sessions/. Raw chat text is NOT logged by default (only word count)
 * to protect participant privacy unless explicitly enabled with ethics approval.
 */

const fs = require('fs');
const path = require('path');

const SESSIONS_DIR = path.join(__dirname, '..', 'data', 'sessions');

function ensureDir() {
  if (!fs.existsSync(SESSIONS_DIR)) {
    fs.mkdirSync(SESSIONS_DIR, { recursive: true });
  }
}

function escapeCsv(value) {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

class ResearchLogger {
  constructor() {
    ensureDir();
    this.activeFiles = new Map(); // roomCode -> { csvPath, jsonPath, sessionId, startedAtMs }
  }

  /**
   * Starts or rotates a log file for a room's experimental run.
   */
  startSessionLog(roomCode, condition, taskId) {
    ensureDir();
    const safeRoom = String(roomCode).replace(/[^a-zA-Z0-9_-]/g, '');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const sessionId = `${safeRoom}_cond${condition}_${taskId}_${stamp}`;
    const csvPath = path.join(SESSIONS_DIR, `${sessionId}.csv`);
    const jsonPath = path.join(SESSIONS_DIR, `${sessionId}_summary.json`);

    const header =
      'timestamp_iso,elapsed_sec,room_code,condition,task_id,participant_id,event_type,event_detail\n';
    fs.writeFileSync(csvPath, header, 'utf8');

    const record = {
      sessionId,
      csvPath,
      jsonPath,
      roomCode: safeRoom,
      condition,
      taskId,
      startedAtMs: Date.now(),
      eventCount: 0
    };
    this.activeFiles.set(safeRoom, record);
    return record;
  }

  /**
   * Ensures a log file exists for the room and appends a single event row.
   */
  logEvent({ roomCode, condition, taskId, participantId, eventType, eventDetail = '' }) {
    const safeRoom = String(roomCode).replace(/[^a-zA-Z0-9_-]/g, '');
    let record = this.activeFiles.get(safeRoom);
    if (!record || record.condition !== condition || record.taskId !== taskId) {
      record = this.startSessionLog(safeRoom, condition, taskId);
    }

    const now = Date.now();
    const elapsedSec = ((now - record.startedAtMs) / 1000).toFixed(2);
    const row = [
      new Date(now).toISOString(),
      elapsedSec,
      safeRoom,
      condition,
      taskId,
      participantId || 'SYSTEM',
      eventType,
      eventDetail
    ]
      .map(escapeCsv)
      .join(',');

    fs.appendFileSync(record.csvPath, row + '\n', 'utf8');
    record.eventCount += 1;
    return record;
  }

  /**
   * Resets the elapsed timer anchor when the researcher officially starts the 7-min task.
   */
  anchorTaskStart(roomCode, condition, taskId) {
    const record = this.startSessionLog(roomCode, condition, taskId);
    this.logEvent({
      roomCode,
      condition,
      taskId,
      participantId: 'SYSTEM',
      eventType: 'task_started',
      eventDetail: `session_id=${record.sessionId}`
    });
    return record;
  }

  /**
   * Writes a structured JSON summary of a completed task run.
   */
  writeSummary(roomCode, summaryData) {
    const safeRoom = String(roomCode).replace(/[^a-zA-Z0-9_-]/g, '');
    let record = this.activeFiles.get(safeRoom);
    if (!record) {
      record = this.startSessionLog(
        safeRoom,
        summaryData.condition || 'A',
        summaryData.taskId || 'island'
      );
    }

    const payload = {
      sessionId: record.sessionId,
      exportedAt: new Date().toISOString(),
      ...summaryData
    };
    fs.writeFileSync(record.jsonPath, JSON.stringify(payload, null, 2), 'utf8');
    return {
      sessionId: record.sessionId,
      csvFile: path.basename(record.csvPath),
      jsonFile: path.basename(record.jsonPath)
    };
  }

  /**
   * Lists all saved session files for the /admin download panel.
   */
  listSessionFiles() {
    ensureDir();
    return fs
      .readdirSync(SESSIONS_DIR)
      .filter((f) => f.endsWith('.csv') || f.endsWith('.json'))
      .map((filename) => {
        const fullPath = path.join(SESSIONS_DIR, filename);
        const stat = fs.statSync(fullPath);
        return {
          filename,
          sizeBytes: stat.size,
          modifiedAt: stat.mtime.toISOString()
        };
      })
      .sort((a, b) => (a.modifiedAt < b.modifiedAt ? 1 : -1));
  }

  getSafeFilePath(filename) {
    const clean = path.basename(filename);
    const fullPath = path.join(SESSIONS_DIR, clean);
    if (!fullPath.startsWith(SESSIONS_DIR) || !fs.existsSync(fullPath)) {
      return null;
    }
    return fullPath;
  }
}

module.exports = {
  ResearchLogger,
  SESSIONS_DIR
};
