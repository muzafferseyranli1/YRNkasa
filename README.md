# YRN Kasa - Günlük Kasa Kapanış & Mutabakat Web Uygulaması

`kasa.xlsx` Excel dosyasındaki tüm iş kurallarını, formülleri ve mutabakat mantığını web tabanlı modern bir sisteme dönüştüren tam kapsamlı kasa yönetim uygulaması.

---

## ✨ Özellikler

1. **Otomatik Kasa Devri:**
   - Her günün kapanışında girilen **Fiziki Kasa Sayımı**, bir sonraki günün raporu açıldığında otomatik olarak **Açılış Devri** olarak atanır.
2. **Gelişmiş Form Yapısı (`kasa.xlsx` Birebir Uyumlu):**
   - **Kasa Başlangıç & Giriş:** Devir ve gün içi kasaya konan nakit.
   - **DengePOS Satışları:** Nakit, Kredi Kartı, Sodexho, Multinet, Ticket, Setcard, Cari.
   - **Suitable POS (Paket/Online):** Nakit, Kredi Kartı, Online Kredi Kartı, Sodexho, Multinet, Ticket, Setcard ve Paket Sipariş Sayısı.
   - **Panel Bilgileri:** Yemeksepeti, Trendyol, Getir, Migros, Fuudy, Suitable, Tıklagelsin ciro ve sipariş adetleri (+ Dinamik platform ekleme).
   - **Z Raporu / Fiziki Çekimler:** POS cihazları (Nakit & KK fişleri, dinamik cihaz ekleme) ve Yemek Kartları fiziki Z toplamları.
   - **Harcamalar / Kasa Çıkışları:** Bankaya yatırılan, yakıt, market, hammadde alımları ve dinamik gider satırları.
   - **Gün Sonu Fiziki Kasa Sayımı:** Kasada gerçek sayılan nakit mevcudu.
3. **Anlık Mutabakat & Raporlama:**
   - Toplam Ciro / Satış Tutarı
   - Hesaplanan Kasa Nakit Tutarı
   - Kasa Farkı (Açık / Fazla rozeti ve TL farkı)
   - Nakit Fişi Mutabakatı (Gereken vs Kesilen Z)
   - Kredi Kartı Mutabakatı (Hesaplanan vs Fiziki POS Z)
   - Panel vs POS Ciro ve Sipariş Adet Karşılaştırması
   - Yemek Kartları Mutabakatı (Sodexho, Multinet, Ticket, Setcard)
4. **80mm (8cm) Termal Adisyon Yazıcı Çıktısı:**
   - Tek tıkla adisyon yazıcısına özel monospaced, yüksek kontrastlı, düzenli ve imzalı gün sonu mutabakat fişi basımı.
5. **Tarih Navigasyonu & Geçmiş:**
   - Takvimden geçmiş günleri seçebilme, önceki/sonraki gün butonları, geçmiş raporlar arşivi ve arama.

---

## 🚀 Yayın (Coolify)

Uygulama Coolify üzerinde çalışır (https://panel.derinsoft.com.tr, uygulama `YRNkasa`), canlı adres https://kasa.derinsoft.com.tr.

- **Dağıtım otomatiktir:** `main` dalına push edilince GitHub webhook'u Coolify'ı tetikler. Elle dağıtım için panelde **Deploy**.
- **Build Pack:** `Dockerfile`, port `3000`.
- **Kalıcı depolama:** volume `yrnkasa-data` → `/app/data` (SQLite veritabanı ve yüklenen fişler). Bu bağlantı kaldırılırsa her deploy veriyi sıfırlar. Veri her gece otomatik yedeklenir.
- **Ortam değişkenleri:** `AUTH_PASSWORD` (giriş parolası; tanımlı değilse doğrulama KAPALI çalışır), isteğe bağlı `AUTH_SECRET` (token imza anahtarı). Sırlar yalnızca Coolify'da tutulur.
- Sunucu erişimi (SSH, portlar) için proje sahibine başvurun; eski sunucu IP'leri kullanılmıyor, yalnızca alan adını kullanın.

---

## 💻 Yerel Geliştirme

```bash
# Bağımlılıkları yükle
npm install

# Geliştirme sunucusunu başlat (Frontend + API)
npm run dev:all

# Yalnızca Frontend (Port 5173)
npm run dev

# Yalnızca Backend (Port 3000)
npm run server

# Prodüksiyon derlemesi
npm run build
npm start
```
