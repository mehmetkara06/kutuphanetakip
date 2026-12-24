# Akıllı Kütüphane Masa Doluluk ve Gürültü Takip Sistemi (IoT)

Üniversite kütüphaneleri ve ortak çalışma alanları için geliştirilmiş, **ESP32-S3**, **RCWL-0516 Radar**, **MAX4466 Mikrofon**, **MQTT**, **NFC** ve **Supabase** tabanlı gerçek zamanlı masa doluluk, ortam gürültüsü ve mola takip sistemidir.

- **Canlı Yönetim Paneli:** https://mehmetkara06.github.io/kutuphanetakip/
- **Örnek Öğrenci NFC Ekranı (Masa 1):** https://mehmetkara06.github.io/kutuphanetakip/?nfc=1

---

## Projenin Amacı

Üniversite kütüphanelerinde özellikle sınav dönemlerinde sık karşılaşılan üç temel soruna çözüm üretir:

1. **Boş Masa Bulma Sorunu:** RCWL-0516 mikrodalga radar sensörü ile masada gerçek hareket/varlık tespit edilerek doluluk durumu anlık izlenir.
2. **Eşya Bırakıp Masa Tutma (Mola Takibi):** Öğrenciler masadaki NFC etiketine telefonlarını okutarak **15 dakikalık mola** başlatabilir ve döndüklerinde bildirebilir. Süre dolduğu hâlde masaya dönülmezse kütüphaneci ekranına otomatik mola ihlali uyarısı düşer.
3. **Ortam Gürültüsü ve İhbar Yönetimi:** MAX4466 mikrofon modülü ile masadaki anlık ses genliği ölçülür; kütüphanecinin belirlediği gürültü eşiği aşıldığında veya öğrenci NFC üzerinden gürültü/arıza ihbarı gönderdiğinde olay paneline zaman damgalı bildirim düşer.

---

## Sistem Mimarisi

```text
[ Telefon Hotspot ] (2.4 GHz / WPA2-Personal)
           │
           ▼
    [ ESP32-S3 ]  (GPIO 4: Radar + GPIO 5: Mikrofon)
           │
           │  MQTT Publish (Port: 1883, saniyede 1 kez)
           │  Topic: mehmet_duzce_kutuphane/masa1/durum
           │  JSON : {"masa": 1, "radar": 0/1, "ses": 0..4095}
           ▼
  [ broker.emqx.io ] (Ücretsiz Kararlı MQTT Broker)
           │
           │  MQTT WebSocket (wss://broker.emqx.io:8084/mqtt)
           ▼
  [ Kütüphaneci Web Paneli (React / TypeScript / GitHub Pages) ]
           │
           ├──► Canlı Görselleştirme: Boş (Yeşil) / Dolu (Kırmızı) / Molada (Mavi) / Gürültülü (Sarı)
           │
           └──► Olay Bazlı Kayıt ──► [ Supabase PostgreSQL ]
                                           ├── library_events (Gürültü, mola ve NFC ihbar kayıtları)
                                           ├── table_breaks   (Aktif mola durumları ve geri sayım)
                                           └── library_settings (Gürültü eşiği ve sistem ayarları)
                                                  ▲
                                                  │  HTTPS / MQTT WSS
                                     [ Öğrenci Telefonu + Masa NFC Etiketi ]
                                     (15 dk Mola Başlat / Döndüm / İhbar Et)
```

---

## Donanım Bağlantı Şeması

### Devre Bağlantı Diyagramı

```text
                      [ Wilkinson 9V Pil (6F22) ]
                          (+) Kırmızı      (-) Siyah
                               │               │
                               ▼               ▼
                      [ RCWL-0516 VIN ]   [ Ortak GND Hattı ] ◄── Breadboard (-) Rayı
                      [ RCWL-0516 GND ] ───────┘         ▲
                      [ RCWL-0516 OUT ] ──► GPIO 4       │
                      [ 3V3 & CDS     ]     (Boş)        │
                                                         │
                      [ MAX4466 VCC   ] ──► 3V3          │
                      [ MAX4466 GND   ] ─────────────────┤
                      [ MAX4466 OUT   ] ──► GPIO 5       │
                                                         │
                      [ ESP32-S3 GND  ] ─────────────────┘
                      [ ESP32-S3 USB  ] ──► Bilgisayar / Güç Adaptörü (5V)
```

### Sözel Bağlantı Anlatımı

1. **Ortak Toprak (GND) Hattı:** Breadboard üzerindeki `(-)` rayı ortak GND hattı olarak kullanılır. Wilkinson 9V pilin siyah `(-)` ucu, `RCWL-0516 GND`, `MAX4466 GND` ve `ESP32-S3 GND` pinlerinin tamamı bu ortak hatta bağlanır.
2. **RCWL-0516 Mikrodalga Radar Sensörü:**
   - Sensörün yanlış tetiklenmesini önlemek ve kararlı besleme sağlamak için `VIN` pini harici **Wilkinson 9V Pil (6F22)** kırmızı `(+)` ucuna bağlanır.
   - `GND` pini breadboard üzerindeki ortak GND hattına bağlanır.
   - `OUT` sinyal çıkışı ESP32-S3 üzerindeki **GPIO 4** pinine bağlanır.
   - `3V3` ve `CDS` pinleri boş bırakılır.
3. **MAX4466 Mikrofon Modülü:**
   - Düşük gürültülü analog ölçüm için `VCC` pini ESP32-S3 üzerindeki **3V3** çıkışına bağlanır.
   - `GND` pini ortak GND hattına bağlanır.
   - `OUT` analog ses çıkışı ESP32-S3 üzerindeki **GPIO 5** (ADC) pinine bağlanır.
4. **ESP32-S3 Beslemesi:**
   - ESP32-S3 kartı USB portu üzerinden bilgisayar veya 5V güç adaptörü ile beslenir.

### Bağlantı Özet Tablosu

| Bileşen | Pin | Bağlandığı Yer | Açıklama |
| :--- | :--- | :--- | :--- |
| **Wilkinson 9V Pil (6F22)** | `(+)` Kırmızı | `RCWL-0516 VIN` | Radar sensörü harici güç beslemesi |
| **Wilkinson 9V Pil (6F22)** | `(-)` Siyah | Breadboard `(-)` Rayı | Ortak toprak hattı |
| **RCWL-0516** | `GND` | Breadboard `(-)` Rayı | Ortak GND |
| **RCWL-0516** | `OUT` | `ESP32-S3 GPIO 4` | Hareket algılama dijital çıkışı (`0` / `1`) |
| **RCWL-0516** | `3V3` / `CDS` | Boş | Kullanılmıyor |
| **MAX4466** | `VCC` | `ESP32-S3 3V3` | 3.3V mikrofon beslemesi |
| **MAX4466** | `GND` | Breadboard `(-)` Rayı | Ortak GND |
| **MAX4466** | `OUT` | `ESP32-S3 GPIO 5` | Analog ses genliği çıkışı (`0..4095`) |
| **ESP32-S3** | `GND` | Breadboard `(-)` Rayı | Ortak GND |
| **ESP32-S3** | `USB` | Bilgisayar / 5V Adaptör | Mikrodenetleyici beslemesi |

---

## Özet Bağlantı Parametreleri

| Parametre | Değer |
| :--- | :--- |
| **Wi-Fi Gereksinimi** | `2.4 GHz` + `WPA2-Personal` (Telefon Hotspot) |
| **MQTT Broker (ESP32)** | `broker.emqx.io` · Port `1883` · Kütüphane: `PubSubClient` *(Yedek: `broker.hivemq.com`)* |
| **MQTT Broker (Web)** | `wss://broker.emqx.io:8084/mqtt` (SSL/TLS aktif) |
| **Sensör Topic'i** | `mehmet_duzce_kutuphane/masa1/durum` |
| **NFC Topic'i** | `mehmet_duzce_kutuphane/masa1/nfc` |
| **JSON Formatı** | `{"masa": 1, "radar": 1, "ses": 420}` |
| **Veritabanı (Supabase)** | `library_events`, `table_breaks`, `library_settings` ([supabase_schema.sql](supabase_schema.sql)) |

---

## Web Paneli Özellikleri

- **Canlı Masa Takibi:** Masalar anlık olarak **Boş (Yeşil)**, **Dolu (Kırmızı)**, **Molada (Mavi)** ve **Gürültülü (Sarı/Turuncu)** olarak görüntülenir.
- **Gürültü Eşiği ve 60 Saniye Grafiği:** Kütüphaneci ortam kalabalığına göre gürültü eşiğini (`100 – 2500`, varsayılan `800`) kaydırıcıyla anlık ayarlayabilir ve seçili masanın son 60 saniyelik ses akışını izleyebilir.
- **İhbar ve Mola Yönetimi:** NFC üzerinden gelen gürültü/arıza ihbarları, eşiği aşan ses kayıtları ve süresi dolan molalar sağ panelde listelenir; her kayıt **"Çözüldü / Kontrol Edildi"** butonuyla kapatılabilir.
- **Genişletilebilir Ham MQTT Monitörü:** Sayfanın altındaki **Son Veri** çubuğu büyütülerek son 60 ham JSON paketi saat ve topic bilgisiyle incelenebilir; donanım bağlı değilken sunum/test için **Sentetik Veri Üret** seçeneği kullanılabilir.

---

## Kurulum

### 1. Web Panelini Yerelde Çalıştırma
```bash
npm install
npm run dev
```

### 2. Supabase Veritabanı Kurulumu
1. Supabase projenizde **SQL Editor** bölümünü açın ve [supabase_schema.sql](supabase_schema.sql) dosyasını çalıştırın.
2. Web panelinde sağ üstteki **Ayarlar** simgesinden **Supabase URL** ve **Publishable / Anon Key** bilgilerinizi girin (veya GitHub Actions Secrets üzerinden tanımlayın).

### 3. ESP32-S3 Kodunu Yükleme
1. Arduino IDE'de **PubSubClient** kütüphanesini kurun.
2. [firmware/esp32_kutuphane_masa1/esp32_kutuphane_masa1.ino](firmware/esp32_kutuphane_masa1/esp32_kutuphane_masa1.ino) dosyasını açıp 2.4 GHz Hotspot Wi-Fi bilgilerinizi girerek ESP32-S3 kartına yükleyin.

### 4. NFC Etiketlerini Programlama
**NFC Tools** uygulamasıyla her masanın etiketine URL kaydı olarak kendi masa adresini yazın:
- Masa 1: `https://mehmetkara06.github.io/kutuphanetakip/?nfc=1`
- Masa 2: `https://mehmetkara06.github.io/kutuphanetakip/?nfc=2`

---

## Proje Yapısı

```text
kutuphanetakip/
├── firmware/
│   └── esp32_kutuphane_masa1/
│       └── esp32_kutuphane_masa1.ino   # ESP32-S3 Arduino IDE kaynak kodu
├── src/
│   ├── components/                     # Yönetim paneli ve öğrenci NFC ekranı bileşenleri
│   ├── lib/                            # MQTT ve Supabase istemcileri
│   ├── types/                          # Veri modelleri ve yardımcı fonksiyonlar
│   └── App.tsx                         # Ana uygulama mantığı
├── supabase_schema.sql                 # Supabase tablo ve Realtime SQL şeması
├── .github/workflows/deploy.yml        # Otomatik GitHub Pages yayın akışı
└── README.md
```
