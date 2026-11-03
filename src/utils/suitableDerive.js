import { num, resolvePosMarka } from './calculations';

/**
 * Suitable POS raporu girişinden (data.suitableRapor) iki dökümü üretir:
 *  - Ödeme Tipleri Dökümü  -> data.posMarka[marka].suitable (+ dengePos / suitablePos toplamları)
 *  - Satış Kanalları Dökümü -> data.kanalCiro.satirlar (ciro, online, adet/fiş, salon kişi)
 * Böylece A4/A5/adisyon çıktıları ve özet kartları (bu verileri okuyanlar) değişmeden çalışır.
 *
 * data.suitableRapor = { [markaId]: { kanallar: { [kanalAnahtari]: { ad, siparis, kisi, toplam, kk, nakit, sodexho,
 *                                                                      multinet, ticket, setcard, online, cari } }, aratoplam } }
 */

// Raporda görünen kanal -> kanal tablosundaki satır (Masa = Salon, Suitable Yemek = Restoran Paket)
export const KANAL_TANIM = [
  { key: 'restoran', etiket: 'Salon (Masa)', rowId: 'restoran', kisi: true },
  { key: 'restoranPaket', etiket: 'Restoran Paket (Suitable Yemek)', rowId: 'restoranPaket' },
  { key: 'yemeksepeti', etiket: 'Yemeksepeti', rowId: 'yemeksepeti' },
  { key: 'getir', etiket: 'Getir', rowId: 'getir' },
  { key: 'trendyol', etiket: 'Trendyol', rowId: 'trendyol' },
  { key: 'migros', etiket: 'Migros', rowId: 'migros' },
  { key: 'fuudy', etiket: 'Fuudy', rowId: 'fuudy' },
  { key: 'tiklagelsin', etiket: 'Tıkla Gelsin', rowId: 'tiklagelsin' },
  { key: 'diger', etiket: 'Diğer', rowId: null },
];

export const ODEME_ALANLARI = ['kk', 'nakit', 'sodexho', 'multinet', 'ticket', 'setcard', 'online', 'cari'];

// Bir kanalın cirosu: raporda yazan "Toplam"; yoksa ödeme satırlarının toplamı
export const kanalOdemeToplami = (k) => ODEME_ALANLARI.reduce((a, f) => a + num(k?.[f]), 0);
export const kanalCirosu = (k) => (num(k?.toplam) !== 0 ? num(k.toplam) : kanalOdemeToplami(k));
const dolu = (k) => !!k && (kanalCirosu(k) !== 0 || num(k.siparis) !== 0 || num(k.kisi) !== 0);

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const POS_ANAHTAR = { kk: 'krediKarti', nakit: 'nakit', sodexho: 'sodexho', multinet: 'multinet', ticket: 'ticket', setcard: 'setcard', online: 'onlineKrediKarti', cari: 'cari' };
const D_KEYS = ['nakit', 'krediKarti', 'onlineKrediKarti', 'cari', 'sodexho', 'multinet', 'ticket', 'setcard'];
const sifirPos = () => Object.fromEntries(D_KEYS.map((k) => [k, 0]));

export const applySuitableRapor = (data) => {
  const rapor = data?.suitableRapor || {};
  const markalar = data?.kanalCiro?.markalar || [];
  const aktif = markalar.filter((m) => rapor[m.id]);
  if (!aktif.length) return data;

  const pm = { ...resolvePosMarka(data.posMarka, markalar, data.dengePos, data.suitablePos) };
  const satirlar = (data.kanalCiro.satirlar || []).map((r) => ({
    ...r,
    ciro: { ...(r.ciro || {}) },
    online: { ...(r.online || {}) },
    adet: { ...(r.adet || {}) },
    kisi: { ...(r.kisi || {}) },
  }));

  const temizle = (r, mid) => {
    delete r.ciro[mid];
    delete r.online[mid];
    delete r.adet[mid];
    delete r.kisi[mid];
  };

  for (const mk of aktif) {
    const kanallar = rapor[mk.id].kanallar || {};

    // --- Ödeme tipleri (Suitable tarafı); bu marka için DengePOS artık kullanılmaz ---
    const suitable = sifirPos();
    Object.values(kanallar).forEach((k) => {
      ODEME_ALANLARI.forEach((f) => {
        suitable[POS_ANAHTAR[f]] = round2(suitable[POS_ANAHTAR[f]] + num(k[f]));
      });
    });
    pm[mk.id] = { denge: sifirPos(), suitable };

    // --- Kanal satırları ---
    const taniliAnahtarlar = new Set(KANAL_TANIM.map((t) => t.key));
    KANAL_TANIM.forEach((t) => {
      if (!t.rowId) return;
      const row = satirlar.find((r) => r.id === t.rowId);
      if (!row) return;
      const k = kanallar[t.key];
      temizle(row, mk.id);
      if (!dolu(k)) return;
      row.ciro[mk.id] = round2(kanalCirosu(k));
      if (num(k.online) !== 0) row.online[mk.id] = round2(num(k.online));
      if (num(k.siparis) !== 0) row.adet[mk.id] = num(k.siparis);
      if (t.kisi && num(k.kisi) !== 0) row.kisi[mk.id] = num(k.kisi);
    });

    // Tanınmayan kanallar: kendi satırı (paket, platform) olarak eklenir
    Object.entries(kanallar).forEach(([key, k]) => {
      if (taniliAnahtarlar.has(key) || !dolu(k)) return;
      const id = `c_${key}`;
      let row = satirlar.find((r) => r.id === id);
      if (!row) {
        row = { id, name: k.ad || key, sayiTuru: 'paket', panel: true, ciro: {}, online: {}, adet: {}, kisi: {} };
        satirlar.push(row);
      }
      temizle(row, mk.id);
      row.ciro[mk.id] = round2(kanalCirosu(k));
      if (num(k.online) !== 0) row.online[mk.id] = round2(num(k.online));
      if (num(k.siparis) !== 0) row.adet[mk.id] = num(k.siparis);
    });
  }

  // dengePos / suitablePos toplamları tüm markalardan yeniden üretilir
  const toplam = (tur) => Object.fromEntries(D_KEYS.map((k) => [k, round2(markalar.reduce((a, m) => a + num(pm[m.id]?.[tur]?.[k]), 0))]));

  return {
    ...data,
    posMarka: pm,
    dengePos: { ...(data.dengePos || {}), ...toplam('denge') },
    suitablePos: { ...(data.suitablePos || {}), ...toplam('suitable') },
    kanalCiro: { ...data.kanalCiro, satirlar },
  };
};
