# Geliştirme Notları (devam edilecek makine için)

Son oturum: 2026-12-17. Bu dosya, başka makinede kaldığın yerden devam etmek için yapılanları ve dikkat edilecekleri özetler.

## Kurulum / çalıştırma
```bash
git pull
npm install
npm run dev:all   # arayüz :5173, API :3000   (ya da: npm run build && npm start -> :3000)
```
- `data/` (SQLite) ve `.env` repoda yok; yeni makinede boş veritabanı oluşur. Gerçek kayıtlar gerekiyorsa `data/kasa.sqlite` ayrıca taşınmalı.
- `AUTH_PASSWORD` tanımlı değilse giriş kapalı çalışır.

## Sunucu / Erişim / Dağıtım (son güncelleme 2026-12-17)
Sunucu iki kez taşındı: eski VPS (`188.132.198.144`) → AWS (`18.202.42.112`, 9 Aralık) → **Testify (`91.241.49.229`, 17 Aralık 2026; Ubuntu 24.04, 8 CPU/16 GB)**. Eski iki sunucu da durduruldu: oralara bağlanma, dağıtım yapma. Ayrıntılar proje sahibindeki `SUNUCU_DEGISIKLIGI_AGENT_NOTU.md` dosyasında.
- **Canlı adres:** https://kasa.derinsoft.com.tr (Coolify uygulaması `YRNkasa`, uuid `lrjnolest8bxv6ohgspkjgxt`). Alan adı yeni IP'ye çevrildi; bu proje alan adı kullandığı için kodda değişiklik gerekmedi. Uzun süren 502 sorunu AWS taşımasında çözülmüştü (proxy etiketi 3002→3000) ve yeni sunucuda da çalışıyor.
- **SSH:** `ssh -i ~/.ssh/testify.pem ubuntu@91.241.49.229` (anahtar proje sahibinden; eski `TestAutomation.pem` geçersiz; anahtarı repoya/dokümana/sohbete koyma). `root` ile giriş yok, `sudo` kullan.
- **Açık portlar:** yalnızca 22, 80, 443. Uygulama portları dışarıdan kapalı; gerekirse SSH tüneli (`-L 3000:localhost:3000`).
- **Dağıtım:** `main` dalına push → GitHub webhook → Coolify **otomatik** dağıtır (panelden elle Deploy de olur). Coolify paneli: https://panel.derinsoft.com.tr.
- **Veri:** SQLite, Coolify volume `yrnkasa-data` → `/app/data`. Gece otomatik yedek (AWS'de 03:30 UTC, Google Drive, şifreli); yeni sunucuda da aynı düzenin kurulduğunu varsayma, proje sahibine sor. Deploy öncesi elle yedek gerekmiyordu.
- **Docker geçidi** yeni sunucuda `10.0.1.1` (coolify ağı 10.0.1.0/24). Bu projede dış veritabanı / iç adres / WAHA kullanılmıyor; sırlar (`AUTH_PASSWORD`, `AUTH_SECRET`) yalnızca Coolify ortam değişkenlerinde.
- Kurallar: parola/PIN/token yazma; Coolify/Docker/yedek betiklerine ve üretim veritabanına izinsiz dokunma.

## Bu oturumda yapılanlar

### 1. POS tablosu birleştirildi (DengePOS + Suitable)
- `src/components/PosSalesSection.jsx` tamamen yeniden yazıldı: tek "Ödeme Tipleri Dökümü" tablosu.
- Satırlar: Nakit, Kredi Kartı, Online Kredi Kartı, Cari, Sodexho, Multinet, Ticket, Setcard. Her satır hem Denge hem Suitable için girilebilir.
- Sütunlar: Pide / Tandır / Kıymalı (her biri Denge + Suitable) + Toplam bloğu (Denge | Suitable | Toplam).
- Veri modeli: marka kırılımı `data.posMarka = { [markaId]: { denge:{...}, suitable:{...} } }`. Hesaplarda kullanılan `dengePos` / `suitablePos` toplamları her değişiklikte `posMarka`'dan yeniden üretilir, bu yüzden `calculations.js`, fiş vb. değişmeden çalışır.
- Eski kayıtlarda `posMarka` yoksa mevcut toplamlar ilk markaya (Pide) taşınarak gösterilir.
- Denge online KK ve Suitable cari hesaplara eklendi (`calculations.js`): toplam satışa dahil; Denge online KK nakit fişi gerekene ve kanal online sağlamasına dahil.
- "Paket Sipariş Sayısı" alanı kaldırıldı.

### 2. Satış Kanalları Dökümü (eski "Marka / Kanal Kırılımlı Ciro")
- Aynı çerçevede POS tablosunun altında; iki tablonun sütunları aynı `colgroup` ile hizalı (etiket + her marka + toplam eşit genişlik). Yatay kaydırma tek kapsayıcıda (`App.jsx`, min 1100px).
- "Restoran Ciro" -> "Salon" (eski kayıtlar da otomatik, `migrateKanalCiro`).
- Sütun başlığı "Online Alacak ₺" -> "Online ₺". Silme ikonu ayrı sütun değil, satır üstüne gelince görünür.

### 3. Sayı giriş alanları (`src/components/NumberInput.jsx`)
- Tüm tutar alanları sola dayalı, odakta değilken `1.000,00` (tr-TR). `step="1"` olanlar (adet) ondalıksız `1.000`. Kayıtlı veri değişmedi, sadece gösterim.
- Kanal tablosundaki Adet sütunları da sola dayalı.

### 4. Üst özet kartları (`SummaryCards.jsx`)
- "Hesaplanan Kasa" kartı kaldırıldı. "Toplam Satış" kartı 2 kart genişliğinde; içinde Toplam / Salon / Paket için Satış, Fiş Sayısı, Ortalama tablosu (kanal tablosundan; Salon fiş = kişi sayısı).

### 5. Kamera / OCR özellikleri kaldırıldı
- Silindi: `ScanReceiptModal.jsx`, `src/utils/ocrParser.js`, `imagePreprocess.js`, `scripts/testOcr.js`, `tesseract.js` bağımlılığı. POS, Harcamalar ve Z raporu bölümlerindeki "Fiş Tara" butonları gitti.
- Bilerek kalan: Harcamalardaki "Fiş Ekle" (fotoğraf yükleme, `/api/upload`). Mobil (Capacitor) daha önce kaldırılmıştı.

### 6. A4 tek sayfa gün sonu raporu (YENİDEN DÜZENLENDİ, 2026-10-09)
- `src/components/A4Report.jsx` + Header'da "A4 Rapor" butonu. Önizleme penceresinde "Yazdır / PDF". Grafik yok, tablo/kutu düzeni.
- Sıra: özet kartları (Toplam / Salon / Paket / Fiş / Ortalama, her birinde geçen hafta aynı güne göre % notu) → devir + extra nakit → Ödeme Tipleri Dökümü (Denge+Suitable birleşik, marka kırılımlı, `resolvePosMarka`) → Satış Kanalları Dökümü (ciro/online/adet, Salon kişi bilgi) → Ara Toplam (devir + extra + satıştan gelen nakit) → Online satış için kesilen nakit fişi → Kredi kartı (sistem / Z / banka gün sonu) → Yemek çeki (sistem / Z-gün sonu) → Masraflar | Kurye | Bahşiş → Ara toplam − çıkışlar = Kasa sonucu / Sayım / Fark → alt bilgi (yarına devir, not, imza).
- Kaldırılanlar: haftalık satış karşılaştırma grafikleri, 14 günlük seyir, pasta/çubuk grafikler (istek: "şimdilik çıkar"). Sadece geçen hafta aynı günün kaydı `/api/reports/:date-7` ile okunur (kart notları için).
- Sayfa yüksekliği sabit (297mm, taşan kesilir). Yeni bölüm eklerken `.a4-sheet` scrollHeight ≤ clientHeight kontrol et.
- Masraf / kurye / bahşiş listeleri artık kısaltılmaz ("+N kalem daha" kaldırıldı, 2026-10-10). Masraf 6'dan fazlaysa Masraflar kutusu tam genişlik + 3 sütun olur, Kurye ve Bahşiş alt satırda yan yana. 12 masraf + 3 kurye + 3 bahşiş + 4 POS ile test edildi: sığıyor, altta ~80px pay. ~21 masrafı geçerse taşabilir (denenmedi).
- Yazdırma: `body.printing-a4` sınıfı + `@media print` kuralları `src/index.css` içinde; `@page A4` yazdırma anında enjekte edilir. Gerçek yazıcı/PDF çıktısı henüz denenmedi ("Arka plan grafikleri" açık olmalı).

### 7. Banka gün sonu artık POS kartının içinde
- `ZReportsSection.jsx`: her POS cihazında 3 banka alanı (`device.banka = [b1,b2,b3]`). Banka toplamı o cihazın kredi kartı tutarına eşitse Kredi Kartı yanında yeşil check; değilse "Eksik/Fazla" uyarısı. Banka dropdown'u (`bankId`) kaldırıldı.
- `calculations.js`: `bankaDetay` / `bankaToplam` / `bankaFarki` cihaz bazlı hesaplanır (yalnızca banka girilen cihazlar). `data.bankaGunSonu` artık boş dizi; eski genel banka tutarları kayıt yüklenirken cihazlara taşınır (`migrateBankalar`) — gerçek eski kayıtla denenmedi.
- `BankaGunSonuSection.jsx`: sadece "Yemek Kartı Gün Sonu" (4 kart tek yatay satır, sistemle tutuyorsa yeşil).

### 8. Bankalar adlandırıldı ve toplamlar (2026-10-10)
- `calculations.js`: `BANKA_ADLARI = ['YKB', 'Ziraat', 'Banka 3']` (`BANKA_SAYISI` buradan türetilir). Ad değiştirmek için sadece bu liste.
- Z Bilgileri başlığında her bankanın tüm POS'lardaki toplamı (YKB / Ziraat / Banka 3 Toplamı). POS kartı etiketleri ve 80mm fiş satırları yeni adlarla. Veri sırayla saklandığı için eski girişler otomatik eşleşir.

### 9. Kanal tablosunda Ciro ↔ Adet zorunluluğu (2026-10-10)
- `calculations.js` `getKanalEksikler(kanalCiro)`: bir marka hücresinde Ciro girilip Adet boşsa (veya tersi) eksik sayılır. Online zorunlu değil.
- `KanalCiroSection.jsx`: eksik kutular sarı (amber), tablonun altında "N alan boş … raporlar hatalı çıkabilir" uyarısı.
- `App.jsx` `handleSave`: eksik varsa onay penceresi (ilk 6 eksik listelenir, "Yine de kaydedilsin mi?"); engellemez.

### 10. Özet Adisyon (80mm, YENİ - 2026-10-11, taslağa göre düzenlendi)
- `src/components/SummaryReceipt.jsx` + Header'da "Özet Adisyon" butonu (teal). Önizleme penceresi + "Yazdır"; baskıda yalnızca fiş çıkar (`body.printing-summary`, `src/index.css`).
- Sıra (kullanıcının taslağı): Özet (satış/salon/paket/fiş/ortalama; geçen hafta kıyası bu raporda YOK, 2026-10-13'te kaldırıldı) → Satış Kanalları Dökümü (kanal → marka satırları "ciro / fiş sayısı", sonda marka bazlı Toplam) → Ödeme Tipleri (Nakit: toplam/denge/suitable + Z nakit; Kredi Kartı: toplam/denge/suitable + bahşiş + Z KK + YKB/Ziraat gün sonu + fark; online KK ve cari varsa; yemek çekleri: sistem/gün sonu/fark; platform online bilgisi artık Satış Kanalları Dökümü'nde: her kanalın marka satırının altında "Online", Toplam bloğunda marka bazlı online + online alacak toplamı) → Ara Toplam (devir + elden nakit + satıştan gelen nakit) → Harcamalar → Adisyon (kurye) ödemeleri → Tip ödemeleri → Kasa Sonucu (sayım, fark, yarına devir).
- Fark işareti: gün sonu − sistem (pozitif ARTI, negatif EKSİ). Kredi kartı sistemi = satış KK + kartla çekilen bahşiş (banka gün sonu bahşişi de içerir).
- Taslakta "Harcamalar" iki kez geçiyordu; ikincisi yazım hatası sayıldı (Harcamalar listesi + toplamları tek bölüm).
- Özet bölümünde Salon altında "N kişi · ort." satırı (salon cirosu ÷ kanal tablosundaki Salon kişi sayısı); kişi girilmemişse satır çıkmaz. Aynı satır 80mm tam adisyonda, A4 Salon kartında ve ekrandaki Toplam Satış kartında ("↳ Kişi") da var (`buildSummary` → `cur.kisi`, `ort.kisiBasi`).
- Paket kişi sayısı otomatik: paket sipariş sayısı × `PAKET_KISI_CARPANI` (1,5), küsurat yukarı yuvarlanır (`paketKisiHesapla`, toplam siparişten tek seferde; 63 sipariş → 95). Paket kişi başı ort. = paket cirosu ÷ paket kişi. Konsolide kişi = salon kişi + paket kişi; konsolide "Ortalama Kişi" = toplam satış ÷ konsolide kişi (salon kişi girilmemişse gösterilmez). Çarpanı değiştirmek için sadece `calculations.js` içindeki sabit. Özet adisyon, tam fiş, A4 (Paket + Ortalama Fiş kartları) ve ekran kartında görünür.
- Baskı boşlukları ayarlanabilir: Özet Adisyon önizlemesinde "Yazıcı boşluğu (mm)" Sol/Sağ alanları (varsayılan sol 3, sağ 8 → içerik 69mm). Değer bu tarayıcıda `localStorage`'da saklanır (`src/utils/printMargins.js`, CSS değişkenleri `--fis-sol`/`--fis-sag`), 80mm tam adisyonda da geçerlidir. Yazıcı sağdan keserse Sağ'ı artır. Gerçek yazıcıda ilk denemede ayarlanmalı.
- Tam adisyon (`ThermalReceipt`) ve A4 ayrı kalır. Dolu bir günde fiş uzun çıkar (~60 cm); gerçek yazıcıda denenmedi.

### 11. Bahşiş "Satışa dahil" işareti (2026-10-19)
- `TipSection`: her bahşiş satırında "Satışa dahil" onay kutusu (`satisaDahil`). İşaretliyse bahşiş POS'ta "Tip" ürünüyle satışa girilmiştir ve kredi kartı satışının içindedir; işaretsizse (kasaya ürün girilmeden kartla çekilen) sistem kredi kartına eklenir.
- `calculations.js`: `hesaplananKrediKarti = Denge KK + Suitable KK + tipKartEklenen` (yalnızca işaretsiz satırlar). Yeni metrikler `tipKartEklenen`, `tipKartSatisaDahil`; `tipCekilenKartToplami` toplam çekilen olarak kalır (komisyon / net nakit hesapları değişmez). Eski kayıtlarda alan yok → işaretsiz sayılır (önceki davranış).
- Özet adisyon, 80mm tam adisyon ve A4'te "+ Kartla çekilen bahşiş" artık yalnızca eklenen kısmı gösterir; satışa dahil kısım ayrı satır olarak yazılır.

### 12. A5 Rapor (2026-10-19, Excel taslağına göre)
- `src/components/A5Report.jsx` + Header'da "A5 Rapor" butonu (mor). 148x210mm, `body.printing-a5` + `@page A5` yazdırma anında enjekte (A4 ile aynı yöntem).
- Üst tablo: kanal × (Pide ciro/sayı, Tandır ciro/sayı, Toplam ciro/sayı). Salon'da "sayı" = KİŞİ sayısı (fiş sayısı değil), diğer kanallarda paket adedi. Satır sırası Excel'deki gibi (Salon, Restoran Paket, YemekSepeti, Trendyol, Migros, Fuudy, Tıkla Gelsin, Suitable Yemek); Excel'de olmayan dolu kanallar (örn. Getir) altına eklenir. "Toplam" sütunu TÜM markaları (Kıymalı dahil) kapsar; Kıymalı ayrı sütun değildir.
- A5 en altında Excel tarzı iki kasa tablosu: Devir + Extra konan nakit + Satıştan gelen nakit = Ara toplam; Ara toplam − Çıkışlar (nakit masraf + kurye + net bahşiş) = Kasa sonucu | Sayım | Kasa farkı. "Masraflar" etiketi yalnızca sağdaki masraf sütununun üstünde (sol tablo başlıksız).
- "Masraflar" bölümü: solda Nakit (= fiziki kasa sayımı), YKB / Ziraat (Z bilgileri banka toplamları), Multinet/Ticket/Sodexho/Setcard gün sonu, platform "Cari" satırları (= kanal tablosundaki Online toplamları), Restoran Cari (boş). Sağda gruplu liste: Kurye (ad + hakediş), Masraf (nakit), Bahşiş (net nakit), Masraf (KK harici).

### 13. A5 Adisyon (80mm, hücre çizgili — 2026-11-01)
- `src/components/A5Adisyon.jsx` + Header'da "A5 Adisyon" butonu (pembe). A5 raporunun bilgilerinin aynısı (`src/utils/a5View.js` ortak veri hesabı; A5Report da artık onu kullanır), 80mm'ye hücre çizgili tablolar olarak: kanallar iki blok (Pide+Tandır sayılı / Toplam), gün sonu değerleri (sayım, YKB/Ziraat, yemek kartı, cari), Masraflar (kurye, nakit masraf, bahşiş, KK harici), Kasa akışı tabloları (devir+extra+satış nakdi = ara toplam; − çıkışlar = kasa sonucu; sayım, fark).
- Yazdırma ve sol/sağ boşluk ayarı Özet Adisyon ile ortak (`sum-overlay`/`sum-sheet`, `FisBoslukAyari` bileşeni).

### 14. Suitable POS rapor girişi (2026-11-03) - ESKİ GİRİŞ TABLOLARININ YERİNE
- Artık yalnızca Suitable POS kullanılıyor (DengePOS girişi kalktı). `SuitableRaporSection.jsx`: marka başına (Pide/Tandır/Kıymalı sekmeleri) bir "Günlük Satış Raporu" girişi. PDF yüklenir ya da elle girilir ("Metin Yapıştır" ile de olur). Eski `PosSalesSection` (Ödeme Tipleri) ve `KanalCiroSection` (Satış Kanalları) giriş tabloları silindi; iki döküm artık bu girişten TÜRETİLİR, bu yüzden A4/A5/adisyon/özet çıktıları hiç değişmedi.
- Veri: `data.suitableRapor[markaId] = { kanallar: { restoran|restoranPaket|yemeksepeti|getir|trendyol|migros|fuudy|tiklagelsin|diger|<tanınmayan>: { siparis, kisi, toplam, kk, nakit, sodexho, multinet, ticket, setcard, online, cari } }, aratoplam }`. `src/utils/suitableDerive.js` `applySuitableRapor(data)` her değişiklikte `posMarka[marka].suitable` (ödeme tipleri), `dengePos`/`suitablePos` toplamları ve `kanalCiro.satirlar` (ciro, online, adet=sipariş/fiş, salon kişi) alanlarını yeniden üretir. Rapor girilen markanın DengePOS tarafı sıfırlanır; raporu olmayan markalara ve eski günlere dokunulmaz (eski günler eski verisiyle açılır, düzenleme yeni girişten yapılır).
- Eşleştirme: Masa = Salon (sipariş = fiş sayısı, "N kişi" = salon kişi), Suitable Yemek (Paket) = Restoran Paket, Yemeksepeti/Trendyol/Migros/Getir/Fuudy/Tıkla Gelsin kendi satırları (Online satırı = platform online alacağı), Diğer atlanır (ödemeleri toplanır). Pluxee (Sodexo) + Yemek Çeki - Sodexo → sodexho; Edenred/Ticket → ticket. Kanal "Toplam" boşsa ödeme satırlarının toplamı kullanılır.
- Sağlamalar: kanal toplamı = ödeme satırları, kanal toplamları = raporun "Ara Toplam (Satış)" değeri (girilen alan), PDF'te marka adı sekmeyi seçer, rapor tarihi ≠ seçili gün uyarısı.
- Ayrıştırıcı `src/utils/suitableParser.js` (saf JS), PDF metni `src/utils/pdfText.js` (pdfjs-dist **4.10.38 sabit**: 6.x Node 22+ ister, Dockerfile Node 20; yalnızca PDF seçilince dinamik yüklenir). Ayrıştırıcı kâğıt raporun fotoğrafındaki metin biçimine göre yazıldı, gerçek PDF'in metin düzeni denenmedi: farklıysa örnek bir PDF ile uyarlanmalı.
- Rapordaki iptal/ikram/indirim/kampanya indirimi kaydedilmiyor.

## Veri kalıcılığı (geçmiş sorun, çözüldü)
- 2026-10-09'da bir deploy sonrası canlı veriler kaybolmuştu; nedeni `/app/data` için Persistent Storage tanımlı olmamasıydı. Sonrasında Coolify'da `yrnkasa-data` volume'ü `/app/data`'ya bağlandı; sonraki sunucu taşımalarında (AWS, Testify) bu volume taşındı (17 Aralık'ta site açılıyor ve son sürümü sunuyor; kayıtların yerinde olduğunu giriş yapıp eski bir güne bakarak doğrula). Volume ayarını silme.

## Açık / sonraki olası işler
- A4 raporu gerçek yazıcıda/PDF'te doğrula; çok uzun masraf listesinde (≈21+) taşma olursa çözüm gerekir.
- Eski kayıtlardaki banka taşıma (`migrateBankalar`) ve `posMarka` taşıması için eski bir günü açıp kontrol et.
- Harcamalardaki "Fiş Ekle" (fotoğraf yükleme) kaldırılacaksa `/api/upload` da temizlenmeli.
