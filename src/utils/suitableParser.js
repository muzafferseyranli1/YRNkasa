/**
 * Suitable POS "Günlük Satış Raporu" metin ayrıştırıcı (PDF'ten çıkarılan ya da yapıştırılan metin).
 *
 * Beklenen yapı (kâğıt raporla aynı):
 *   Suadiye | Yerinde Pide          <- marka
 *   Günlük Satış Raporu
 *   3/11/2026 - 23:59               <- rapor tarihi
 *   Masa (30 sipariş, 36 kişi)      <- kanal başlığı
 *   Toplam: 29402.00₺
 *   Kredi Kartı: 24557.00₺
 *   Nakit: 3740.00₺
 *   Pluxee (Sodexo): 1105.00₺
 *   Yemeksepeti (11 sipariş)
 *   Online: 7815.66₺
 *   Yemek Çeki - Sodexo: 1063.98₺
 *   ...
 *   Genel Ödeme Yöntemleri Toplamı  <- bundan sonrası genel toplamlar (kanal satırı sayılmaz)
 *   Ara Toplam (Satış): 60014.02₺
 */

export const normTr = (s) =>
  String(s || '')
    .replace(/İ/g, 'I')
    .replace(/ı/g, 'I')
    .toUpperCase()
    .replace(/Ş/g, 'S')
    .replace(/Ğ/g, 'G')
    .replace(/Ü/g, 'U')
    .replace(/Ö/g, 'O')
    .replace(/Ç/g, 'C')
    .replace(/\s+/g, ' ')
    .trim();

// Tutar: "29402.00₺", "1.234,50", "1234,5" ...
export const parseTutar = (text) => {
  const m = String(text || '').replace(/[₺]/g, '').match(/-?\d[\d.,]*/);
  if (!m) return null;
  let t = m[0];
  if (t.includes(',') && t.includes('.')) t = t.replace(/\./g, '').replace(',', '.');
  else if (t.includes(',')) t = t.replace(',', '.');
  else if ((t.match(/\./g) || []).length > 1) t = t.replace(/\./g, '');
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : null;
};

// Kanal adı -> iç anahtar
export const kanalAnahtari = (ad) => {
  const n = normTr(ad);
  if (n.startsWith('MASA')) return 'restoran';
  if (n.includes('SUITABLE YEMEK') || n.includes('PAKET')) return 'restoranPaket';
  if (n.includes('YEMEKSEPETI')) return 'yemeksepeti';
  if (n.includes('TRENDYOL')) return 'trendyol';
  if (n.includes('MIGROS')) return 'migros';
  if (n.includes('GETIR')) return 'getir';
  if (n.includes('FUUDY')) return 'fuudy';
  if (n.includes('TIKLA')) return 'tiklagelsin';
  if (n.startsWith('DIGER')) return 'diger';
  return null;
};

// Ödeme satırı etiketi -> alan
export const odemeAlani = (etiket) => {
  const n = normTr(etiket);
  if (n === 'TOPLAM') return 'toplam';
  if (n.includes('ONLINE')) return 'online';
  if (n.includes('KREDI')) return 'kk';
  if (n.includes('NAKIT')) return 'nakit';
  if (n.includes('CARI')) return 'cari';
  if (n.includes('SODEXO') || n.includes('PLUXEE')) return 'sodexho';
  if (n.includes('MULTINET')) return 'multinet';
  if (n.includes('EDENRED') || n.includes('TICKET')) return 'ticket';
  if (n.includes('SETCARD') || n.includes('SET CARD')) return 'setcard';
  return null;
};

const SABIT_ODEME = ['kk', 'nakit', 'sodexho', 'multinet', 'ticket', 'setcard', 'online', 'cari'];

const bosKanal = (ad, key) => ({ ad, key, siparis: 0, kisi: 0, toplam: 0, kk: 0, nakit: 0, sodexho: 0, multinet: 0, ticket: 0, setcard: 0, online: 0, cari: 0 });

// "(8" ile biten satır sonraki satırla birleşir; ":" ile biten etiket de sonraki satırdaki tutarla
const satirBirlestir = (satirlar) => {
  const out = [];
  for (let i = 0; i < satirlar.length; i++) {
    let s = satirlar[i];
    while (
      i + 1 < satirlar.length &&
      ((/\(\s*\d+\s*$/.test(s) && /sipari/i.test(satirlar[i + 1])) || (/:\s*$/.test(s) && /^[\d₺-]/.test(satirlar[i + 1].trim())))
    ) {
      s = `${s} ${satirlar[++i]}`;
    }
    out.push(s.trim());
  }
  return out;
};

export const parseSuitableText = (rawText) => {
  const uyarilar = [];
  const satirlar = satirBirlestir(
    String(rawText || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
  );

  const sonuc = { markaMetni: '', tarih: null, kanallar: [], genel: {}, aratoplam: null, uyarilar };

  // Marka satırı: "xxx | Yerinde Pide" (ilk anlamlı satır, "|" içeren)
  const markaSatiri = satirlar.find((l) => l.includes('|'));
  if (markaSatiri) sonuc.markaMetni = markaSatiri;

  // Tarih: d/m/yyyy ya da dd.mm.yyyy (rapor tarihi satırı: saat de varsa tercih)
  for (const l of satirlar) {
    const m = l.match(/(\d{1,2})[/.](\d{1,2})[/.](\d{4})\s*[-–]?\s*\d{1,2}:\d{2}/);
    if (m) {
      sonuc.tarih = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
      break;
    }
  }

  let aktif = null;
  let genelModu = false;

  for (const satir of satirlar) {
    const norm = normTr(satir);

    // Kanal başlığı: "Ad (N sipariş[, M kişi])"
    const kb = satir.match(/^(.*?)\s*\(\s*(\d+)\s*sipari[sş](?:\s*,\s*(\d+)\s*ki[sş]i)?\s*\)\s*$/i);
    if (kb && !genelModu) {
      const ad = kb[1].trim();
      aktif = bosKanal(ad, kanalAnahtari(ad));
      aktif.siparis = parseInt(kb[2], 10) || 0;
      aktif.kisi = kb[3] ? parseInt(kb[3], 10) || 0 : 0;
      if (!aktif.key) uyarilar.push(`Kanal tanınmadı: "${ad}" (ayrı satır olarak eklendi)`);
      sonuc.kanallar.push(aktif);
      continue;
    }

    if (norm.includes('GENEL ODEME') || norm.includes('ODEME YONTEMLERI')) {
      genelModu = true;
      aktif = null;
      continue;
    }

    // "Etiket: tutar"
    const kv = satir.match(/^(.*?):\s*(.*)$/);
    if (!kv) continue;
    const etiket = kv[1].trim();
    const tutar = parseTutar(kv[2]);
    if (tutar === null) continue;
    const en = normTr(etiket);

    // Genel bölüm sonu satırları
    if (en.includes('ARA TOPLAM')) {
      sonuc.aratoplam = tutar;
      genelModu = true;
      aktif = null;
      continue;
    }
    if (genelModu) {
      if (en.includes('GENEL TOPLAM') || en.includes('GIDER') || en.includes('IPTAL') || en.includes('IKRAM') || en.includes('INDIRIM')) continue;
      const alan = odemeAlani(etiket);
      if (alan && alan !== 'toplam') sonuc.genel[alan] = (sonuc.genel[alan] || 0) + tutar;
      continue;
    }

    if (!aktif) continue;
    const alan = odemeAlani(etiket);
    if (!alan) {
      if (en.includes('YEMEK CEKI')) uyarilar.push(`${aktif.ad}: markası belirsiz yemek çeki satırı (${etiket}: ${tutar}) okunamadı`);
      else uyarilar.push(`${aktif.ad}: tanınmayan satır "${etiket}" atlandı`);
      continue;
    }
    if (alan === 'toplam') aktif.toplam = tutar;
    else aktif[alan] = Math.round(((aktif[alan] || 0) + tutar) * 100) / 100;
  }

  // Sağlama: kanalın toplamı ödemelerin toplamına eşit mi
  sonuc.kanallar.forEach((k) => {
    const odemeToplam = SABIT_ODEME.reduce((a, f) => a + (k[f] || 0), 0);
    if (k.toplam && Math.abs(k.toplam - odemeToplam) > 0.05) {
      uyarilar.push(`${k.ad}: toplam ${k.toplam} ile ödeme satırları ${Math.round(odemeToplam * 100) / 100} tutmuyor`);
    }
  });

  if (!sonuc.kanallar.length) uyarilar.push('Rapor içinde kanal satırı bulunamadı; metin biçimi beklenenden farklı olabilir.');
  return sonuc;
};
