# GitHub Pages + Docker + Firebase (data Arduino langsung)

```
Arduino --USB--> arduino-bridge --> backend --> PostgreSQL        (semua di Docker, http://localhost)
                                       |
                                       +--> Firebase Realtime Database (salinan, tiap >= 5 detik)
                                                    ^
                         github.io (dashboard statis yang sama) -- baca saja, polling REST
```

PostgreSQL tetap menjadi penyimpanan utama. Firebase hanya salinan agar halaman statis GitHub Pages bisa menampilkan data nyata.

## 1. Siapkan Firebase (sekali)

1. [console.firebase.google.com](https://console.firebase.google.com) -> buat project -> **Build > Realtime Database > Create Database** (mode terkunci). Salin URL-nya (`https://xxx-default-rtdb.firebaseio.com` atau `...firebasedatabase.app`).
2. Tab **Rules**: tempel isi `firebase/database.rules.json`, **Publish**. Publik hanya boleh membaca `latest` dan `history`; menulis ditolak.
3. **Project settings > Service accounts > Generate new private key**. Simpan sebagai `secrets/firebase-key.json` (sudah di-.gitignore).
   Di Linux pastikan file bisa dibaca container (uid 1000): `chmod 644 secrets/firebase-key.json`.

## 2. Aktifkan mirror di Docker

Di `.env`:

```
FIREBASE_DB_URL=https://xxx-default-rtdb.firebaseio.com
```

```bash
docker compose --profile arduino up --build -d      # Windows/macOS: tanpa --profile, bridge dijalankan di host
docker compose logs backend | grep firebase          # harus: "firebase mirror enabled"
```

Setelah Arduino mengirim data, node `latest/arduino-dht11` dan `history/arduino-dht11/...` muncul di tab **Data** console Firebase.

Opsi `.env`: `FIREBASE_DEVICES` (daftar device yang disalin, default `arduino-dht11`; jangan masukkan device simulator agar kuota hemat), `FIREBASE_MIN_INTERVAL_S` (default 5). Riwayat lama dihapus otomatis mengikuti `RETENTION_HOURS`.

## 3. Hubungkan dashboard GitHub Pages

Isi `frontend/config.js`:

```js
window.IOT_CONFIG = { firebaseUrl: "https://xxx-default-rtdb.firebaseio.com" };
```

Commit dan push. Setelah workflow Pages selesai, buka `https://vionylele.github.io/_se/homework/05/iot-sensor-hub/frontend/`. Banner biru "Live via Firebase" menandakan data nyata. `?demo=1` memaksa data simulasi; `?source=firebase` memakai Firebase dari localhost.

## Catatan

- Komputer yang menjalankan Docker dan Arduino harus menyala. Jika mati, kartu menjadi *stale*.
- Umur data di mode Firebase dihitung dengan jam browser. Jam yang meleset >15 detik membuat kartu tampak *stale*.
- `firebase-key.json` adalah kunci admin: jangan di-commit. Jika bocor, hapus di Service accounts lalu buat baru.
- URL database dan datanya publik (dapat dibaca siapa pun yang tahu URL-nya). Jangan simpan data pribadi.
- Cek batas paket gratis Firebase saat ini sebelum dipakai lama.
