'use strict';

/**
 * Optional one-way mirror: PostgreSQL stays the source of truth, and readings of selected
 * devices are copied to Firebase Realtime Database so the static GitHub Pages dashboard
 * can show them live. Disabled unless FIREBASE_DB_URL and a service-account key exist.
 *
 * Layout:  latest/<device>          newest reading (same fields as GET /api/sensors/latest)
 *          history/<device>/<ms>    time series; key = reading time in ms (sorts chronologically)
 */

const fs = require('fs');

const DB_URL = process.env.FIREBASE_DB_URL || '';
const KEY_FILE = process.env.FIREBASE_KEY_FILE || '/run/secrets/firebase-key.json';
const DEVICES = new Set((process.env.FIREBASE_DEVICES || 'arduino-dht11').split(',').map((s) => s.trim()).filter(Boolean));
const MIN_INTERVAL_MS = Number(process.env.FIREBASE_MIN_INTERVAL_S || 5) * 1000;
const RETENTION_MS = Number(process.env.RETENTION_HOURS || 24) * 3600 * 1000;
const PRUNE_EVERY = 200; // writes per device between clean-ups

let db = null;
const lastWrite = new Map();
const writeCount = new Map();

function init(log) {
  if (!DB_URL) return log('info', 'firebase mirror disabled (FIREBASE_DB_URL not set)');
  let key;
  try {
    key = JSON.parse(fs.readFileSync(KEY_FILE, 'utf8'));
  } catch (err) {
    return log('warn', 'firebase mirror disabled: cannot read service account key', { file: KEY_FILE, err: err.message });
  }
  const admin = require('firebase-admin');
  admin.initializeApp({ credential: admin.credential.cert(key), databaseURL: DB_URL });
  db = admin.database();
  log('info', 'firebase mirror enabled', { devices: [...DEVICES], minIntervalS: MIN_INTERVAL_MS / 1000 });
}

async function prune(id, log) {
  try {
    const cutoff = String(Date.now() - RETENTION_MS);
    const snap = await db.ref(`history/${id}`).orderByKey().endAt(cutoff).limitToFirst(1000).once('value');
    const updates = {};
    snap.forEach((child) => { updates[child.key] = null; });
    if (Object.keys(updates).length > 0) await db.ref(`history/${id}`).update(updates);
  } catch (err) {
    log('warn', 'firebase prune failed', { err: err.message });
  }
}

/** Fire-and-forget: never throws and never delays the HTTP response. */
function mirror(reading, log) {
  if (!db || !DEVICES.has(reading.device_id)) return;
  const id = reading.device_id;
  const now = Date.now();
  if (now - (lastWrite.get(id) || 0) < MIN_INTERVAL_MS) return;
  lastWrite.set(id, now);

  const t = new Date(reading.recorded_at).getTime();
  const row = {
    device_id: id,
    temperature: reading.temperature,
    humidity: reading.humidity,
    battery: reading.battery ?? null, // null = not stored (USB-powered sensor)
    recorded_at: new Date(t).toISOString(),
  };
  db.ref().update({ [`latest/${id}`]: row, [`history/${id}/${t}`]: row })
    .catch((err) => log('warn', 'firebase write failed', { err: err.message }));

  const n = (writeCount.get(id) || 0) + 1;
  writeCount.set(id, n);
  if (n % PRUNE_EVERY === 0) prune(id, log);
}

module.exports = { init, mirror };
