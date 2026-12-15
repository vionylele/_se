'use strict';

/**
 * Serial -> HTTP bridge untuk Arduino Uno + DHT11.
 *
 * Arduino Uno tidak punya WiFi, jadi data dikirim lewat kabel USB (serial).
 * Script ini berjalan di komputer yang tersambung ke Arduino:
 *   1. membaca baris JSON dari port serial,
 *   2. memvalidasi,
 *   3. mengirimkannya ke POST /api/sensors/data milik backend.
 *
 * Dijalankan langsung di komputer (BUKAN di Docker) karena Docker Desktop di
 * Windows/macOS tidak bisa mengakses port USB dengan mudah.
 *
 * Konfigurasi lewat environment variable (semua opsional):
 *   SERIAL_PORT  contoh COM3, /dev/ttyACM0, /dev/cu.usbmodem1101 (default: deteksi otomatis)
 *   BAUD_RATE    default 9600 (harus sama dengan sketch Arduino)
 *   API_URL      default http://localhost  (Nginx pada HTTP_PORT; tambahkan :8080 bila perlu)
 *   DEVICE_ID    default arduino-dht11
 */

const { SerialPort, ReadlineParser } = require('serialport');

const API_URL = (process.env.API_URL || 'http://localhost').replace(/\/$/, '');
const BAUD_RATE = Number(process.env.BAUD_RATE || 9600);
const DEVICE_ID = process.env.DEVICE_ID || 'arduino-dht11';
const REQUEST_TIMEOUT_MS = 4000;
const RECONNECT_DELAY_MS = 3000;
const SILENCE_WARN_MS = 10_000;

// Vendor ID umum board Arduino & chip USB-serial klon (CH340, FTDI, CP210x).
const KNOWN_VENDOR_IDS = ['2341', '2a03', '1a86', '0403', '10c4'];

const log = (level, msg, extra = {}) =>
  console.log(JSON.stringify({ ts: new Date().toISOString(), level, msg, ...extra }));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ------------------------------------------------------------------ parsing

/**
 * Ubah satu baris serial menjadi payload untuk backend.
 * Mengembalikan null untuk baris kosong / komentar ('#') / data tidak valid.
 */
function parseLine(line, deviceId = DEVICE_ID) {
  const text = String(line).trim();
  if (text === '' || text.startsWith('#')) return null;

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null; // mis. sisa karakter acak saat Arduino baru reset
  }
  if (data === null || typeof data !== 'object') return null;

  const { temperature, humidity } = data;
  const ok = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
  if (!ok(temperature, -50, 150) || !ok(humidity, 0, 100)) return null;

  // DHT11 tidak punya data baterai (Arduino dialiri USB), jadi field battery tidak dikirim.
  return { device_id: deviceId, temperature, humidity };
}

// --------------------------------------------------------------- networking

async function postReading(reading) {
  const res = await fetch(`${API_URL}/api/sensors/data`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(reading),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status} ${text.slice(0, 200)}`);
  }
}

// ------------------------------------------------------------ serial handling

async function detectPort() {
  if (process.env.SERIAL_PORT) return process.env.SERIAL_PORT;

  const ports = await SerialPort.list();
  const candidate = ports.find(
    (p) =>
      KNOWN_VENDOR_IDS.includes(String(p.vendorId || '').toLowerCase()) ||
      /arduino|wch|ftdi|silicon labs|ch340/i.test(p.manufacturer || '')
  );
  if (candidate) return candidate.path;

  log('warn', 'Arduino tidak ditemukan', { portTersedia: ports.map((p) => p.path) });
  return null;
}

let stopping = false;
let failures = 0;

function openPort(path) {
  return new Promise((resolve) => {
    const port = new SerialPort({ path, baudRate: BAUD_RATE }, (err) => {
      if (err) {
        log('warn', 'gagal membuka port', { path, err: err.message });
        resolve();
      }
    });
    const parser = port.pipe(new ReadlineParser({ delimiter: '\n' }));
    let lastData = Date.now();

    const watchdog = setInterval(() => {
      if (Date.now() - lastData > SILENCE_WARN_MS) {
        log('warn', 'tidak ada data dari Arduino', { path, detik: Math.round((Date.now() - lastData) / 1000) });
        lastData = Date.now();
      }
    }, 2000);

    port.on('open', () => log('info', 'terhubung ke Arduino', { path, baudRate: BAUD_RATE, api: API_URL, deviceId: DEVICE_ID }));
    port.on('error', (err) => log('error', 'serial error', { err: err.message }));
    port.on('close', () => {
      clearInterval(watchdog);
      log('warn', 'port serial tertutup', { path });
      resolve();
    });

    parser.on('data', async (line) => {
      lastData = Date.now();
      const text = String(line).trim();
      if (text.startsWith('#')) {
        log('info', 'pesan dari Arduino', { text });
        return;
      }
      const reading = parseLine(text);
      if (!reading) return;

      try {
        await postReading(reading);
        if (failures > 0) log('info', 'backend terhubung kembali');
        failures = 0;
        log('info', 'data terkirim', reading);
      } catch (err) {
        failures += 1;
        log('warn', 'gagal mengirim ke backend', { failures, err: err.message });
      }
    });

    for (const signal of ['SIGINT', 'SIGTERM']) {
      process.once(signal, () => {
        stopping = true;
        log('info', 'berhenti', { signal });
        if (port.isOpen) port.close(() => process.exit(0));
        else process.exit(0);
        setTimeout(() => process.exit(0), 500).unref();
      });
    }
  });
}

async function main() {
  if (process.argv.includes('--list')) {
    const ports = await SerialPort.list();
    console.table(ports.map((p) => ({ path: p.path, manufacturer: p.manufacturer, vendorId: p.vendorId })));
    return;
  }

  log('info', 'bridge dimulai', { api: API_URL, deviceId: DEVICE_ID });
  while (!stopping) {
    const path = await detectPort().catch((err) => {
      log('warn', 'gagal mendaftar port', { err: err.message });
      return null;
    });
    if (path) await openPort(path); // selesai saat port tertutup (mis. kabel dicabut)
    await sleep(RECONNECT_DELAY_MS);
  }
}

if (require.main === module) {
  main().catch((err) => {
    log('fatal', 'bridge crash', { err: err.message });
    process.exit(1);
  });
}

module.exports = { parseLine };
