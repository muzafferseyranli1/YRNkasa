import React, { useRef, useState } from 'react';
import { FileUp, ClipboardPaste, Eraser, AlertTriangle, CheckCircle2, Store } from 'lucide-react';
import { formatCurrency, num } from '../utils/calculations';
import { parseSuitableText, normTr } from '../utils/suitableParser';
import { KANAL_TANIM, kanalCirosu, kanalOdemeToplami } from '../utils/suitableDerive';
import NumberInput from './NumberInput';

/**
 * Suitable POS günlük satış raporu girişi (marka başına bir rapor). PDF yüklenir ya da elle girilir;
 * Ödeme Tipleri ve Satış Kanalları dökümleri bu girişten otomatik üretilir (suitableDerive.js).
 */

const KOLONLAR = [
  ['siparis', 'Sipariş', '1'],
  ['kisi', 'Kişi', '1'],
  ['toplam', 'Toplam'],
  ['kk', 'Kredi Kartı'],
  ['nakit', 'Nakit'],
  ['sodexho', 'Sodexo / Pluxee'],
  ['multinet', 'Multinet'],
  ['ticket', 'Ticket / Edenred'],
  ['setcard', 'Setcard'],
  ['online', 'Online'],
  ['cari', 'Cari'],
];

const girdi =
  'w-full bg-slate-50 border border-slate-200 rounded-md px-1.5 py-1 text-xs font-semibold text-slate-800 text-right outline-none focus:bg-white focus:border-blue-500';

const slug = (s) => normTr(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'kanal';

export default function SuitableRaporSection({ markalar = [], suitableRapor = {}, date, onChange }) {
  const [aktifId, setAktifId] = useState(markalar[0]?.id);
  const [metinAcik, setMetinAcik] = useState(false);
  const [metin, setMetin] = useState('');
  const [sonuc, setSonuc] = useState(null); // son içe aktarma özeti
  const [yukleniyor, setYukleniyor] = useState(false);
  const dosyaRef = useRef(null);

  const aktif = markalar.find((m) => m.id === aktifId) || markalar[0];
  const rapor = (aktif && suitableRapor[aktif.id]) || { kanallar: {}, aratoplam: '' };
  const kanallar = rapor.kanallar || {};

  const tanimAnahtarlari = new Set(KANAL_TANIM.map((t) => t.key));
  const ekstra = Object.keys(kanallar).filter((k) => !tanimAnahtarlari.has(k));
  const satirlar = [
    ...KANAL_TANIM.map((t) => ({ key: t.key, etiket: t.etiket, kisi: !!t.kisi })),
    ...ekstra.map((k) => ({ key: k, etiket: kanallar[k]?.ad || k, kisi: false })),
  ];

  const markaGuncelle = (markaId, yeniRapor) => onChange({ ...suitableRapor, [markaId]: yeniRapor });

  const setAlan = (key, alan, deger) => {
    const eski = kanallar[key] || {};
    markaGuncelle(aktif.id, {
      ...rapor,
      kanallar: { ...kanallar, [key]: { ...eski, [alan]: deger === '' ? '' : Number(deger) || 0 } },
    });
  };

  const temizle = () => {
    markaGuncelle(aktif.id, { kanallar: {}, aratoplam: '' });
    setSonuc(null);
  };

  // Ayrıştırılan raporu ilgili markaya yazar
  const uygula = (metinStr, kaynakAd) => {
    const p = parseSuitableText(metinStr);
    const hedef = markalar.find((m) => p.markaMetni && normTr(p.markaMetni).includes(normTr(m.name))) || aktif;
    const yeniKanallar = {};
    const uyarilar = [...p.uyarilar];
    p.kanallar.forEach((k) => {
      const anahtar = k.key || `x_${slug(k.ad)}`;
      if (yeniKanallar[anahtar]) uyarilar.push(`${k.ad}: aynı kanal raporda iki kez geçiyor, değerler toplandı`);
      const mevcut = yeniKanallar[anahtar];
      const { key: _k, ...alanlar } = k;
      yeniKanallar[anahtar] = mevcut
        ? Object.fromEntries(Object.keys(alanlar).map((f) => [f, f === 'ad' ? alanlar.ad : num(mevcut[f]) + num(alanlar[f])]))
        : alanlar;
    });
    markaGuncelle(hedef.id, { kanallar: yeniKanallar, aratoplam: p.aratoplam ?? '', kaynak: kaynakAd });
    setAktifId(hedef.id);

    if (p.tarih && date && p.tarih !== date) {
      const gg = (t) => t.split('-').reverse().join('.');
      uyarilar.unshift(`Rapor tarihi ${gg(p.tarih)}, seçili gün ${gg(date)}: doğru güne girdiğinizden emin olun.`);
    }
    if (!p.markaMetni || !markalar.some((m) => normTr(p.markaMetni).includes(normTr(m.name)))) {
      uyarilar.push(`Rapordaki marka (${p.markaMetni || 'bulunamadı'}) tanınmadı; "${hedef.name}" sekmesine yazıldı.`);
    }
    setSonuc({ marka: hedef.name, kanalSayisi: p.kanallar.length, uyarilar, kaynakAd });
  };

  const dosyaSecildi = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setYukleniyor(true);
    try {
      // pdf.js yalnızca PDF seçilince yüklenir (ana paket küçük kalır)
      const { extractPdfLines } = await import('../utils/pdfText');
      const satirlarPdf = await extractPdfLines(f);
      uygula(satirlarPdf.join('\n'), f.name);
    } catch (err) {
      console.error('PDF okunamadı:', err);
      setSonuc({ marka: '', kanalSayisi: 0, uyarilar: [`PDF okunamadı: ${err.message || err}. Elle girebilir ya da metni yapıştırabilirsiniz.`], kaynakAd: f.name });
    } finally {
      setYukleniyor(false);
    }
  };

  // Toplamlar
  const kolonToplam = (alan) => satirlar.reduce((a, s) => a + num(kanallar[s.key]?.[alan]), 0);
  const ciroToplam = satirlar.reduce((a, s) => a + kanalCirosu(kanallar[s.key]), 0);
  const aratoplam = rapor.aratoplam === '' || rapor.aratoplam === undefined ? null : num(rapor.aratoplam);
  const aratoplamFark = aratoplam === null ? null : ciroToplam - aratoplam;

  const markaCiro = (m) => Object.values(suitableRapor[m.id]?.kanallar || {}).reduce((a, k) => a + kanalCirosu(k), 0);

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between pb-4 border-b border-slate-100 gap-3">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Suitable POS Günlük Satış Raporu</h2>
            <p className="text-xs text-slate-500">
              Marka başına bir rapor: PDF yükleyin ya da elle girin. Ödeme tipleri ve satış kanalları dökümleri buradan otomatik oluşur.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input ref={dosyaRef} type="file" accept="application/pdf,.pdf" onChange={dosyaSecildi} className="hidden" />
          <button
            type="button"
            onClick={() => dosyaRef.current?.click()}
            disabled={yukleniyor}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white rounded-lg text-xs font-bold transition"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>{yukleniyor ? 'Okunuyor...' : 'PDF Yükle'}</span>
          </button>
          <button
            type="button"
            onClick={() => setMetinAcik((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>Metin Yapıştır</span>
          </button>
          <button
            type="button"
            onClick={temizle}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-xs font-bold transition"
            title="Bu markanın rapor girişini temizler"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Temizle</span>
          </button>
        </div>
      </div>

      {/* Marka sekmeleri */}
      <div className="flex flex-wrap gap-2 mt-4">
        {markalar.map((m) => {
          const var_ = !!suitableRapor[m.id];
          const secili = m.id === aktif?.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setAktifId(m.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                secili ? 'bg-orange-500 text-white border-orange-500 shadow-sm' : 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100'
              }`}
            >
              {m.name}
              <span className={`ml-2 font-semibold ${secili ? 'text-orange-100' : 'text-orange-600'}`}>
                {var_ ? formatCurrency(markaCiro(m)) : 'rapor yok'}
              </span>
            </button>
          );
        })}
      </div>

      {metinAcik && (
        <div className="mt-3 space-y-2">
          <textarea
            value={metin}
            onChange={(e) => setMetin(e.target.value)}
            rows={6}
            placeholder="Suitable POS raporunun metnini buraya yapıştırın (Masa (30 sipariş, 36 kişi) ... Toplam: 29402.00₺ ...)"
            className="w-full text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg p-2 outline-none focus:border-blue-500"
          />
          <button
            type="button"
            onClick={() => {
              uygula(metin, 'yapıştırılan metin');
              setMetin('');
              setMetinAcik(false);
            }}
            disabled={!metin.trim()}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white rounded-lg text-xs font-bold transition"
          >
            Metinden Doldur
          </button>
        </div>
      )}

      {/* İçe aktarma özeti */}
      {sonuc && (
        <div className={`mt-3 p-2.5 rounded-lg border text-xs ${sonuc.uyarilar.length ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
          <div className="flex items-center gap-1.5 font-bold">
            {sonuc.uyarilar.length ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>
              {sonuc.marka
                ? `${sonuc.kaynakAd}: "${sonuc.marka}" sekmesine ${sonuc.kanalSayisi} kanal okundu${sonuc.uyarilar.length ? `, ${sonuc.uyarilar.length} uyarı var` : ' — sağlamalar tuttu'}`
                : sonuc.kaynakAd}
            </span>
          </div>
          {sonuc.uyarilar.length > 0 && (
            <ul className="mt-1 ml-5 list-disc space-y-0.5">
              {sonuc.uyarilar.map((u, i) => (
                <li key={i}>{u}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Giriş tablosu */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-xs min-w-[1000px]">
          <thead>
            <tr className="text-[10px] font-bold uppercase text-slate-500">
              <th className="text-left px-1 py-1.5 w-52">Kanal ({aktif?.name})</th>
              {KOLONLAR.map(([alan, ad]) => (
                <th key={alan} className={`text-right px-1 py-1.5 ${alan === 'siparis' || alan === 'kisi' ? 'w-16' : ''}`}>{ad}</th>
              ))}
              <th className="text-center px-1 py-1.5 w-28">Kontrol</th>
            </tr>
          </thead>
          <tbody>
            {satirlar.map((s) => {
              const k = kanallar[s.key] || {};
              const odeme = kanalOdemeToplami(k);
              const toplam = num(k.toplam);
              const fark = toplam !== 0 ? toplam - odeme : 0;
              return (
                <tr key={s.key} className="border-t border-slate-100">
                  <td className="px-1 py-1 font-bold text-slate-800 whitespace-nowrap">{s.etiket}</td>
                  {KOLONLAR.map(([alan, , step]) => (
                    <td key={alan} className="px-1 py-1">
                      {alan === 'kisi' && !s.kisi ? (
                        <div className="text-center text-slate-300">—</div>
                      ) : (
                        <NumberInput
                          type="number"
                          step={step}
                          value={k[alan] ?? ''}
                          onChange={(e) => setAlan(s.key, alan, e.target.value)}
                          className={girdi}
                        />
                      )}
                    </td>
                  ))}
                  <td className="px-1 py-1 text-center text-[11px] font-bold whitespace-nowrap">
                    {toplam === 0 && odeme === 0 ? (
                      <span className="text-slate-300">—</span>
                    ) : toplam === 0 ? (
                      <span className="text-slate-500" title="Toplam boş: ödeme satırlarının toplamı kullanılır">toplam = ödemeler</span>
                    ) : Math.abs(fark) <= 0.05 ? (
                      <span className="text-emerald-600">✓ tutuyor</span>
                    ) : (
                      <span className="text-amber-600" title="Raporda yazan Toplam ile ödeme satırlarının toplamı farklı">fark {formatCurrency(fark)}</span>
                    )}
                  </td>
                </tr>
              );
            })}
            <tr className="border-t-2 border-slate-300 bg-orange-50/60">
              <td className="px-1 py-1.5 font-extrabold text-slate-900">TOPLAM</td>
              {KOLONLAR.map(([alan]) => (
                <td key={alan} className="px-1 py-1.5 text-right font-bold text-orange-900 whitespace-nowrap">
                  {alan === 'siparis' || alan === 'kisi' ? Math.round(kolonToplam(alan)) : formatCurrency(alan === 'toplam' ? ciroToplam : kolonToplam(alan))}
                </td>
              ))}
              <td />
            </tr>
          </tbody>
        </table>
      </div>

      {/* Rapor ara toplamı sağlaması */}
      <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-2 font-semibold text-slate-600">
          Rapordaki "Ara Toplam (Satış)":
          <div className="w-36">
            <NumberInput
              type="number"
              value={rapor.aratoplam ?? ''}
              onChange={(e) => markaGuncelle(aktif.id, { ...rapor, kanallar, aratoplam: e.target.value === '' ? '' : Number(e.target.value) || 0 })}
              className={girdi}
            />
          </div>
        </label>
        {aratoplamFark !== null &&
          (Math.abs(aratoplamFark) <= 0.05 ? (
            <span className="font-bold text-emerald-600">✓ Kanal toplamı ile tutuyor</span>
          ) : (
            <span className="font-bold text-amber-600">
              Kanal toplamı ({formatCurrency(ciroToplam)}) rapor ara toplamından {formatCurrency(Math.abs(aratoplamFark))} {aratoplamFark > 0 ? 'fazla' : 'eksik'}
            </span>
          ))}
        <span className="text-[11px] text-slate-400">
          Masa = Salon, Suitable Yemek (Paket) = Restoran Paket. "Toplam" boş bırakılırsa ödeme satırlarının toplamı kullanılır.
        </span>
      </div>
    </div>
  );
}
