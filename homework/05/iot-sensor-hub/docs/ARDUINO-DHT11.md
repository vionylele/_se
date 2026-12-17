# Panduan Arduino Uno + DHT11 (Docker)

Semua komponen berjalan di Docker: PostgreSQL, backend, Nginx + dashboard, dan `arduino-bridge`.

```
DHT11 -> Arduino Uno --USB--> [arduino-bridge] --HTTP--> [backend] --> [PostgreSQL]
                                                            ^
                                      Browser <-- [nginx: dashboard + /api]
```

## 1. Rangkaian (Arduino belum tersambung USB)

Modul DHT11 3 pin (cek label di PCB, urutan bisa berbeda):

| DHT11 | Arduino Uno |
|-------|-------------|
| `VCC` / `+` | `5V` |
| `DATA` / `S` / `OUT` | `D2` |
| `GND` / `-` | `GND` |

Sensor 4 pin tanpa PCB: pin 1 = VCC (5V), pin 2 = DATA (D2, plus resistor 10 kOhm ke 5V), pin 3 kosong, pin 4 = GND.

## 2. Upload sketch (sekali saja)

1. Arduino IDE: **Sketch > Include Library > Manage Libraries**, install **DHT sensor library** (Adafruit), pilih **Install all** untuk dependensinya.
2. Buka `arduino/dht11_sensor/dht11_sensor.ino`, pilih **Board: Arduino Uno** dan port yang benar, klik **Upload**.
3. Buka Serial Monitor (9600 baud): harus muncul `{"temperature":27.0,"humidity":65.0}` tiap 2 detik. **Tutup Serial Monitor setelahnya.**

## 3. Jalankan dengan Docker

### A. Linux / Raspberry Pi (semua di Docker)

```bash
cp .env.example .env        # sesuaikan ARDUINO_DEVICE bila perlu
ls /dev/ttyACM* /dev/ttyUSB* 2>/dev/null     # cari port Arduino
docker compose --profile arduino up --build -d
docker compose logs -f arduino-bridge        # harus ada "terhubung ke Arduino" lalu "data terkirim"
```

Buka http://localhost. Kartu `arduino-dht11` muncul dengan suhu dan kelembapan.

- Arduino sebagai `/dev/ttyUSB0` (klon CH340): set `ARDUINO_DEVICE=/dev/ttyUSB0` di `.env`.
- Arduino dicabut lalu dipasang lagi: `docker compose restart arduino-bridge`.
- `Permission denied`: grup `dialout` di host harus ber-gid sama dengan pemilik device (`ls -l /dev/ttyACM0`). Jika grupnya bukan `dialout` (mis. `uucp` di Arch), ganti nilai `group_add` di `docker-compose.yml` dengan gid-nya.

### B. Windows / macOS (Docker Desktop)

Docker Desktop tidak dapat meneruskan perangkat USB ke container, jadi hanya pembacaan serial yang berjalan di luar Docker. Database, backend, dan dashboard tetap di Docker:

```bash
docker compose up --build -d            # tanpa --profile arduino
cd bridge && npm install
SERIAL_PORT=COM3 npm start              # Windows PowerShell: $env:SERIAL_PORT="COM3"; npm start
```

macOS: `SERIAL_PORT=/dev/cu.usbmodemXXXX npm start`. Jika `HTTP_PORT` bukan 80, tambahkan `API_URL=http://localhost:8080`. Daftar port: `npm run ports`.

## Troubleshooting

| Masalah | Solusi |
|---------|--------|
| `error gathering device information ... no such file` | Arduino belum tercolok atau `ARDUINO_DEVICE` salah |
| `Access denied` / `Resource busy` | Serial Monitor Arduino IDE masih terbuka |
| Log `tidak ada data dari Arduino` | Baud rate harus 9600, cek sketch sudah ter-upload |
| Serial Monitor: `# ERROR: gagal membaca DHT11` | Cek kabel, pin DATA = D2, urutan VCC/GND |
| Kartu `sensor-*` lama berstatus Stale | Data simulator lama; `docker compose down -v` (menghapus semua data) |
| Akurasi | DHT11: suhu +-2 C (0-50 C), kelembapan +-5 % (20-90 %) |
