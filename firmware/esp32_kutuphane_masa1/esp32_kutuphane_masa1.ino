/*
 * Akıllı Kütüphane Masa Doluluk ve Gürültü Takip Sistemi — ESP32-S3 (Masa 1)
 * Donanım: ESP32-S3 + RCWL-0516 (GPIO 4) + MAX4466 (GPIO 5)
 * MQTT Broker: broker.emqx.io (Port 1883 — Web Paneli: wss://broker.emqx.io:8084/mqtt)
 * Topic: mehmet_duzce_kutuphane/masa1/durum
 */

#include <WiFi.h>
#include <PubSubClient.h>

// SADECE BU İKİ SATIRI DEĞİŞTİR (2.4 GHz olmalı!)
const char* WIFI_SSID = "WIFI_ADINIZ";
const char* WIFI_PASS = "WIFI_SIFRENIZ";

// MQTT Ayarları (EMQX — HiveMQ WSS reset sorununa karşı çok daha kararlı)
const char* MQTT_BROKER = "broker.emqx.io";
const int   MQTT_PORT   = 1883;
const char* MQTT_TOPIC  = "mehmet_duzce_kutuphane/masa1/durum";

// Pinler
const int RADAR_PIN = 4; // RCWL-0516 OUT
const int MIC_PIN   = 5; // MAX4466 OUT

WiFiClient espClient;
PubSubClient client(espClient);

unsigned long sonGonderim = 0;

void wifiBaglan() {
  WiFi.mode(WIFI_STA);
  WiFi.disconnect();
  delay(100);

  // Çevredeki 2.4 GHz ağları tarayıp yazdır
  Serial.println("2.4 GHz aglar taraniyor...");
  int n = WiFi.scanNetworks();
  if (n == 0) {
    Serial.println("HICBIR 2.4 GHz AG BULUNAMADI!");
  } else {
    for (int i = 0; i < n; i++) {
      Serial.print(i + 1);
      Serial.print(": ");
      Serial.print(WiFi.SSID(i));
      Serial.print(" (Sinyal: ");
      Serial.print(WiFi.RSSI(i));
      Serial.println(" dBm)");
    }
  }

  Serial.print("Baglanmaya calisilan ag: ");
  Serial.println(WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  int sayac = 0;
  while (WiFi.status() != WL_CONNECTED && sayac < 20) {
    delay(500);
    Serial.print("Durum kodu: ");
    Serial.println(WiFi.status());
    sayac++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("Wi-Fi BAGLANDI! IP: " + WiFi.localIP().toString());
  } else {
    Serial.println("BAGLANAMADI! Son durum kodu: " + String(WiFi.status()));
  }
}

void mqttBaglan() {
  while (!client.connected()) {
    Serial.print("MQTT broker'a baglaniyor...");
    String clientId = "ESP32S3-Masa1-" + String(random(0xffff), HEX);
    if (client.connect(clientId.c_str())) {
      Serial.println(" BAGLANDI!");
    } else {
      Serial.print(" Hata kodu: ");
      Serial.print(client.state());
      Serial.println(" -> 2 saniye sonra tekrar deneniyor");
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(RADAR_PIN, INPUT_PULLDOWN);

  wifiBaglan();
  client.setServer(MQTT_BROKER, MQTT_PORT);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    wifiBaglan();
  }
  if (!client.connected()) {
    mqttBaglan();
  }
  client.loop();

  if (millis() - sonGonderim >= 1000) {
    sonGonderim = millis();

    int radar = digitalRead(RADAR_PIN);

    unsigned long baslangic = millis();
    int signalMax = 0;
    int signalMin = 4095;
    while (millis() - baslangic < 50) {
      int sample = analogRead(MIC_PIN);
      if (sample > signalMax) signalMax = sample;
      if (sample < signalMin) signalMin = sample;
    }
    int ses = signalMax - signalMin;

    String payload = "{\"masa\":1,\"radar\":" + String(radar) + ",\"ses\":" + String(ses) + "}";
    client.publish(MQTT_TOPIC, payload.c_str());

    Serial.println("Gonderildi -> " + payload);
  }
}
