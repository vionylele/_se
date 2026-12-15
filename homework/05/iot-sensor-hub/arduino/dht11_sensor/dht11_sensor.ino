/*
 * IoT Sensor Hub - Arduino Uno + DHT11
 *
 * Membaca suhu & kelembapan dari DHT11 lalu mengirimkannya lewat USB (Serial)
 * dalam format JSON satu baris, contoh:
 *
 *   {"temperature":27.0,"humidity":65.0}
 *
 * Baris yang diawali '#' hanya komentar/log dan diabaikan oleh bridge.
 *
 * Library yang dibutuhkan (Arduino IDE -> Tools -> Manage Libraries):
 *   - "DHT sensor library"  oleh Adafruit
 *   - "Adafruit Unified Sensor" oleh Adafruit (diminta otomatis, pilih Install all)
 *
 * Wiring:  DHT11 VCC -> 5V |n DHT11 DATA -> pin D2 | DHT11 GND -> GND
 */

#include <DHT.h>

#define DHT_PIN   2        // pin data DHT11 terhubung ke D2
#define DHT_TYPE  DHT11
#define BAUD_RATE 9600     // harus sama dengan BAUD_RATE di bridge
#define INTERVAL_MS 2000UL // DHT11 maksimal ~1 pembacaan/detik; 2 detik aman

DHT dht(DHT_PIN, DHT_TYPE);
unsigned long lastRead = 0;

void setup() {
  Serial.begin(BAUD_RATE);
  dht.begin();
  Serial.println(F("# DHT11 siap. Mengirim data tiap 2 detik."));
}

void loop() {
  unsigned long now = millis();
  if (now - lastRead < INTERVAL_MS) return;
  lastRead = now;

  float humidity = dht.readHumidity();
  float temperature = dht.readTemperature(); // Celsius

  if (isnan(humidity) || isnan(temperature)) {
    // Biasanya kabel longgar / salah pin / sensor belum siap.
    Serial.println(F("# ERROR: gagal membaca DHT11, cek kabel dan pin data"));
    return;
  }

  Serial.print(F("{\"temperature\":"));
  Serial.print(temperature, 1);
  Serial.print(F(",\"humidity\":"));
  Serial.print(humidity, 1);
  Serial.println(F("}"));
}
