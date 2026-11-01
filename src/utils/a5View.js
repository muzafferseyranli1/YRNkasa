import { num, BANKA_ADLARI } from './calculations';

/**
 * A5 raporu ve A5 adisyonunun ortak veri hesabı (Excel taslağına göre).
 * Üst tablo: kanal x (Pide, Tandır, Toplam) ciro/sayı; Salon'da sayı = kişi sayısı, diğerlerinde paket adedi.
 * Sol blok: sayım, YKB/Ziraat toplamları, yemek kartı gün sonu, platform cari (online). Sağ blok: kurye, masraf, bahşiş, KK masraf.
 */

// Excel'deki kanal sırası ve adları
export const EXCEL_SIRA = [
  ['restoran', 'Salon'],
  ['restoranPaket', 'Restoran Paket'],
  ['yemeksepeti', 'YemekSepeti'],
  ['trendyol', 'Trendyol'],
  ['migros', 'Migros'],
  ['fuudy', 'Fuudy'],
  ['tiklagelsin', 'Tıkla Gelsin'],
  ['suitable', 'Suitable Yemek'],
];
// "Cari" (platform online) satırları: Excel adı
export const CARI_AD = {
  yemeksepeti: 'YemekSpt Cari',
  trendyol: 'Trendyol Cari',
  migros: 'Migros Cari',
  fuudy: 'Fuudy Cari',
  tiklagelsin: 'TıklaGls Cari',
  suitable: 'Suitable Cari',
};


export const buildA5View = (data, metrics) => {
    const kanal = metrics.kanal || {};
    const markalar = data.kanalCiro?.markalar || [];
    const satirlar = data.kanalCiro?.satirlar || [];
    const b0 = markalar[0];
    const b1 = markalar[1];
    const z = data.zBilgileri || {};
    const cihazlar = z.posCihazlari || [];

    const byId = Object.fromEntries(satirlar.map((r) => [r.id, r]));
    const tot = (r) => kanal.satirToplamlari?.[r.id] || {};
    const dolu = (r) => {
      const t = tot(r);
      return (t.ciro || 0) !== 0 || (t.online || 0) !== 0 || (t.adet || 0) !== 0 || (t.kisi || 0) !== 0;
    };

    // Excel sırası (boş olsa da gösterilir) + Excel'de olmayan dolu kanallar (örn. Getir)
    const sirali = EXCEL_SIRA.map(([id, ad]) => ({ r: byId[id], ad })).filter((x) => x.r);
    const exIds = new Set(EXCEL_SIRA.map(([id]) => id));
    const ekstra = satirlar.filter((r) => !exIds.has(r.id) && dolu(r)).map((r) => ({ r, ad: r.name }));
    const kanalSatirlari = [...sirali, ...ekstra].map(({ r, ad }) => {
      const salon = r.sayiTuru === 'kisi';
      const sayi = (mk) => (mk ? num(salon ? r.kisi?.[mk.id] : r.adet?.[mk.id]) : 0);
      const t = tot(r);
      return {
        id: r.id,
        ad,
        pide: { ciro: b0 ? num(r.ciro?.[b0.id]) : 0, sayi: sayi(b0) },
        tandir: { ciro: b1 ? num(r.ciro?.[b1.id]) : 0, sayi: sayi(b1) },
        toplam: { ciro: t.ciro || 0, sayi: salon ? t.kisi || 0 : t.adet || 0 },
      };
    });
    const genel = kanalSatirlari.reduce(
      (a, k) => ({
        pideC: a.pideC + k.pide.ciro, pideS: a.pideS + k.pide.sayi,
        tanC: a.tanC + k.tandir.ciro, tanS: a.tanS + k.tandir.sayi,
        topC: a.topC + k.toplam.ciro, topS: a.topS + k.toplam.sayi,
      }),
      { pideC: 0, pideS: 0, tanC: 0, tanS: 0, topC: 0, topS: 0 }
    );

    // Sol blok: Z (sayım), V/Y (banka toplamları), U (yemek kartı gün sonu), N/O (platform online "cari")
    const bankaToplam = BANKA_ADLARI.map((_, slot) => cihazlar.reduce((a, d) => a + num(d.banka?.[slot]), 0));
    const sol = [
      { ad: 'Nakit (sayım)', v: metrics.fizikiSayim },
      { ad: BANKA_ADLARI[0], v: bankaToplam[0] },
      { ad: BANKA_ADLARI[1], v: bankaToplam[1] },
      ...(bankaToplam[2] ? [{ ad: BANKA_ADLARI[2], v: bankaToplam[2] }] : []),
      { ad: 'Multinet', v: z.multinet },
      { ad: 'Ticket', v: z.ticket },
      { ad: 'Sodexho', v: z.sodexho },
      { ad: 'Setcard', v: z.setcard },
      ...EXCEL_SIRA.filter(([id]) => CARI_AD[id] && byId[id]).map(([id]) => ({ ad: CARI_AD[id], v: tot(byId[id]).online || 0 })),
      ...ekstra.filter((x) => (tot(x.r).online || 0) !== 0).map((x) => ({ ad: `${x.ad} Cari`, v: tot(x.r).online })),
      { ad: 'Restoran Cari', v: null }, // Excel'de boş satır
    ];

    // Sağ blok: kurye (P), nakit masraf (R), bahşiş (T), KK ile ödenen masraf (S)
    const kurye = (data.kuryeOdemeleri || [])
      .map((k) => {
        const count = num(k.siparisSayisi);
        const unit = k.birimFiyat !== undefined && k.birimFiyat !== '' ? num(k.birimFiyat) : 20;
        const total = k.toplamTutar !== undefined && k.toplamTutar !== '' ? num(k.toplamTutar) : count * unit;
        return { ad: k.kuryeAdi || k.courierName || 'Kurye', v: total, count };
      })
      .filter((k) => k.count > 0 || k.v > 0);
    const harcamalar = (data.harcamalar || []).filter((h) => num(h.tutar) > 0);
    const nakitMasraf = harcamalar.filter((h) => !h.isKK).map((h) => ({ ad: h.title || 'Gider', v: num(h.tutar) }));
    const kkMasraf = harcamalar.filter((h) => !!h.isKK).map((h) => ({ ad: h.title || 'Gider', v: num(h.tutar) }));
    const tips = (data.tipOdemeleri || [])
      .map((t) => {
        const kart = num(t.cekilenTip);
        const rate = t.kesintiOrani !== undefined && t.kesintiOrani !== '' ? num(t.kesintiOrani) : 20;
        const net = t.netNakitTip !== undefined && t.netNakitTip !== '' ? num(t.netNakitTip) : kart - kart * (rate / 100);
        return { ad: t.personelAdi || t.staffName || 'Personel', v: net, kart };
      })
      .filter((t) => t.kart > 0 || t.v > 0);

    const kasa = {
      devir: num(data.kasaGiris?.devir),
      extra: num(data.kasaGiris?.kasayaParaKondu),
      satisNakit: num(data.dengePos?.nakit) + num(data.suitablePos?.nakit),
      araToplam: metrics.toplamNakitGiris,
      cikislar: metrics.toplamNakitCikis,
      sonuc: metrics.hesaplananNakit,
      sayim: metrics.fizikiSayim,
      fark: metrics.kasaFarki || 0,
    };

    return { markalar, b0, b1, kanalSatirlari, genel, sol, kurye, nakitMasraf, kkMasraf, tips, kasa };
};
