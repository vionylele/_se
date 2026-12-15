# Panduan Arduino Uno + DHT11

Alur data:

```
DHT11 --kabel--> Arduino Uno --USB (serial)--> bridge (Node.js, di komputer)
      --HTTP--> Nginx :80 --> Backend --> PostgreSQL --> Dashboard
```

Arduino Uno tidak punya WiFi, jadi data dikirim lewat kabel USB ke komputer. Script
`bridge/bridge.js` membaca data serial lalu mengirimkannya ke backend.

## Kebutuhan

- Arduino Uno + kabel USB, sensor DHT11 (modul 3 pin atau sensor 4 pin), 3 kabel jumper
- Arduino IDE 2.x
- Docker Desktop + Node.js 20 atau lebih baru di komputer

## 1. Rangkaian

**Modul DHT11 (3 pin, sudah ada resistor)** - cek tulisan kecil di PCB, urutan pin bisa berbeda:

| DHT11 | Arduino Uno |
|-------|-------------|
| `VCC` / `+` | `5V` |
| `DATA` / `S` / `OUT` | `D2` |
| `GND` / `-` | `GND` |

**Sensor DHT11 telanjang (4 pin)**, lihat dari depan (sisi berlubang), pin 1 di kiri:

| Pin | Fungsi | Arduino Uno |
|-----|--------|-------------|
| 1 | VCC | `5V` |
| 2 | DATA | `D2` + resistor 10 kOhm ke `5V` |
| 3 | tidak dipakai | - |
| 4 | GND | `GND` |

Rangkai saat Arduino belum tersambung ke USB.

## 2. Upload sketch ke Arduino

1. Buka Arduino IDE, menu **Sketch > Include Library > Manage Libraries**.
2. Cari dan install **DHT sensor library** (Adafruit). Jika muncul dialog dependensi, pilih **Install all** (Adafruit Unified Sensor).
3. Buka `arduino/dht11_sensor/dht11_sensor.ino`.
4. **Tools > Board > Arduino AVR Boards > Arduino Uno**.
5. **Tools > Port**, pilih port Arduino (Windows `COM3`, Linux `/dev/ttyACM0`, macOS `/dev/cu.usbmodem...`).
6. Klik **Upload**.
7. Buka **Serial Monitor** (baud **9600**). Harus muncul baris seperti `{"temperature":27.0,"humidity":65.0}` tiap 2 detik.
8. **Tutup Serial Monitor** sebelum lanjut. Satu port serial hanya bisa dipakai satu program.

## 3. Jalankan backend dan dashboard

```bash
cp .env.example .env          # sekali saja, opsional
docker compose up --build -d
```

Simulator tidak lagi ikut berjalan. Untuk menjalankannya kembali: `docker compose --profile simulator up -d`.
Database lama otomatis dimigrasi (kolom `battery` menjadi opsional), data tidak hilang.

## 4. Jalankan bridge

```bash
cd bridge
npm install
npm start
```

Jika Arduino tidak terdeteksi otomatis:

```bash
npm run ports                                   # lihat daftar port
SERIAL_PORT=/dev/ttyACM0 npm start              # Linux / macOS
$env:SERIAL_PORT="COM3"; npm start              # Windows PowerShell
```

Variabel lain: `API_URL` (default `http://localhost`, ubah jika `HTTP_PORT` bukan 80, mis. `http://localhost:8080`),
`DEVICE_ID` (default `arduino-dht11`), `BAUD_RATE` (default `9600`).

Log yang benar: `terhubung ke Arduino`, lalu `data terkirim` tiap 2 detik.

## 5. Lihat dashboard

Buka <http://localhost>. Kartu `arduino-dht11` menampilkan suhu dan kelembapan, kolom baterai
menjadi "USB powered". Jika masih ada kartu `sensor-*` lama berstatus *Stale* dari simulator,
hapus dengan `docker compose down -v` (menghapus semua data lama).

## Troubleshooting

| Masalah | Penyebab / solusi |
|---------|-------------------|
| `Arduino tidak ditemukan` | Cek kabel USB (harus kabel data), jalankan `npm run ports`, set `SERIAL_PORT` |
| `Access denied` / `Resource busy` | Serial Monitor Arduino IDE masih terbuka, tutup dulu |
| `Permission denied` (Linux) | `sudo usermod -aG dialout $USER`, lalu logout dan login lagi |
| Serial Monitor menampilkan `# ERROR: gagal membaca DHT11` | Cek kabel, pin data harus D2, cek urutan pin VCC/GND modul |
| Karakter acak di Serial Monitor | Baud rate harus 9600 |
| `gagal mengirim ke backend` | `docker compose ps`, pastikan `API_URL` sesuai port Nginx |
| Nilai tampak kasar | Normal: DHT11 akurasi suhu +-2 C (0-50 C), kelembapan +-5 % (20-90 %), resolusi 1 satuan |
