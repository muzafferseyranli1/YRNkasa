import React, { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { formatCurrency, formatNumber } from '../utils/calculations';
import { buildA5View } from '../utils/a5View';
import FisBoslukAyari from './FisBoslukAyari';

/**
 * A5 ADİSYON (80mm): A5 raporundaki bilgilerin hücre çizgili (tablolu) adisyon çıktısı.
 * Dar kâğıda sığsın diye A5'teki geniş kanal tablosu iki bloğa bölünür: (Pide + Tandır) ve (Toplam).
 * Yazdırma/önizleme düzeni Özet Adisyon ile ortaktır (sum-overlay / sum-sheet, sol-sağ boşluk ayarı).
 */

const INK = '#000';
const tl = (v) => formatCurrency(v).replace(' ₺', '');
const n0 = (v) => formatNumber(v);

// Dar sütun için kısa kanal adları
const KISA = { 'Restoran Paket': 'Rest.Paket', YemekSepeti: 'YemekSpt', 'Tıkla Gelsin': 'TıklaGls', 'Suitable Yemek': 'Suitable' };
const kisa = (ad) => KISA[ad] || ad;

const FS = 10;
const border = `1px solid ${INK}`;
const tbl = { width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize: FS, fontWeight: 700 };
const th = (extra = {}) => ({ border, padding: '1px 2px', fontSize: FS - 1, fontWeight: 900, textAlign: 'center', textTransform: 'uppercase', lineHeight: 1.15, ...extra });
const td = (extra = {}) => ({ border, padding: '1px 2px', textAlign: 'right', whiteSpace: 'nowrap', overflow: 'hidden', lineHeight: 1.25, ...extra });
const tdL = (extra = {}) => td({ textAlign: 'left', textOverflow: 'ellipsis', ...extra });
const toplamSatir = { borderTop: `2px solid ${INK}` };

const Baslik = ({ children }) => (
  <div style={{ textAlign: 'center', fontWeight: 900, fontSize: 12, textTransform: 'uppercase', margin: '6px 0 2px' }}>--- {children} ---</div>
);

export default function A5Adisyon({ open, onClose, date, data, metrics }) {
  const view = useMemo(() => (open && data && metrics ? buildA5View(data, metrics) : null), [open, data, metrics]);
  if (!open || !view || typeof document === 'undefined') return null;

  const { b0, b1, kanalSatirlari, genel, sol, kurye, nakitMasraf, kkMasraf, tips, kasa } = view;
  const sum = (arr) => arr.reduce((a, x) => a + x.v, 0);
  const farkOk = Math.abs(kasa.fark) <= 0.05;

  const handlePrint = () => {
    document.body.classList.add('printing-summary');
    const cleanup = () => {
      document.body.classList.remove('printing-summary');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  };

  const tarih = new Date(date + 'T12:00:00').toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', weekday: 'short' });

  // Masraf grupları: başlık satırı (ad + ara toplam) + kalemler
  const gruplar = [
    { baslik: 'Kurye', liste: kurye },
    { baslik: 'Masraf (nakit)', liste: nakitMasraf },
    { baslik: 'Bahşiş (net nakit)', liste: tips },
    { baslik: 'Masraf (KK · harici)', liste: kkMasraf },
  ];

  return createPortal(
    <div className="sum-overlay" style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(15,23,42,0.65)', overflow: 'auto', padding: '16px 0' }}>
      <div className="sum-toolbar" style={{ width: '90mm', margin: '0 auto 6px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fff' }}>
        <span style={{ fontSize: 13, fontWeight: 700 }}>A5 Adisyon — önizleme</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={handlePrint} style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#d97706', color: '#fff', border: 0, borderRadius: 10, padding: '7px 12px', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}>
            <Printer size={15} /> Yazdır
          </button>
          <button onClick={onClose} style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#fff', color: '#0f172a', border: 0, borderRadius: 10, padding: '7px 10px', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
            <X size={15} /> Kapat
          </button>
        </div>
      </div>

      <FisBoslukAyari />

      <div
        className="sum-sheet"
        style={{ width: 'calc(80mm - var(--fis-sol, 3mm) - var(--fis-sag, 8mm))', margin: '0 auto', background: '#fff', color: INK, padding: '2mm 1mm 3mm', boxSizing: 'border-box', boxShadow: '0 10px 40px rgba(0,0,0,0.35)', fontFamily: '"Segoe UI", Arial, sans-serif' }}
      >
        {/* Başlık */}
        <div style={{ textAlign: 'center', paddingBottom: 4, borderBottom: `2px solid ${INK}` }}>
          <div style={{ fontSize: 19, fontWeight: 900, lineHeight: 1.1 }}>YRN RESTORAN</div>
          <div style={{ fontSize: 12, fontWeight: 900, textTransform: 'uppercase' }}>GÜN SONU · A5 ÖZET</div>
          <div style={{ fontSize: 11, fontWeight: 700 }}>
            {tarih} • {new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>

        {/* Kanal tablosu 1: Pide + Tandır */}
        <Baslik>KANALLAR · {b0?.name || 'Pide'} / {b1?.name || 'Tandır'}</Baslik>
        <table style={tbl}>
          <colgroup>
            <col style={{ width: '22%' }} />
            <col style={{ width: '25%' }} />
            <col style={{ width: '14%' }} />
            <col style={{ width: '25%' }} />
            <col style={{ width: '14%' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={th()} rowSpan={2}>Kanal</th>
              <th style={th()} colSpan={2}>{b0?.name || 'Pide'}</th>
              <th style={th()} colSpan={2}>{b1?.name || 'Tandır'}</th>
            </tr>
            <tr>
              <th style={th()}>Ciro</th>
              <th style={th()}>Sayı</th>
              <th style={th()}>Ciro</th>
              <th style={th()}>Sayı</th>
            </tr>
          </thead>
          <tbody>
            {kanalSatirlari.map((k) => (
              <tr key={k.id}>
                <td style={tdL()}>{kisa(k.ad)}</td>
                <td style={td()}>{k.pide.ciro ? tl(k.pide.ciro) : ''}</td>
                <td style={td()}>{k.pide.sayi ? n0(k.pide.sayi) : ''}</td>
                <td style={td()}>{k.tandir.ciro ? tl(k.tandir.ciro) : ''}</td>
                <td style={td()}>{k.tandir.sayi ? n0(k.tandir.sayi) : ''}</td>
              </tr>
            ))}
            <tr style={toplamSatir}>
              <td style={tdL({ fontWeight: 900 })}>Toplam</td>
              <td style={td({ fontWeight: 900 })}>{tl(genel.pideC)}</td>
              <td style={td({ fontWeight: 900 })}>{n0(genel.pideS)}</td>
              <td style={td({ fontWeight: 900 })}>{tl(genel.tanC)}</td>
              <td style={td({ fontWeight: 900 })}>{n0(genel.tanS)}</td>
            </tr>
          </tbody>
        </table>

        {/* Kanal tablosu 2: Toplam (tüm markalar) */}
        <Baslik>KANALLAR · TOPLAM</Baslik>
        <table style={tbl}>
          <colgroup>
            <col style={{ width: '34%' }} />
            <col style={{ width: '44%' }} />
            <col style={{ width: '22%' }} />
          </colgroup>
          <thead>
            <tr>
              <th style={th()}>Kanal</th>
              <th style={th()}>Toplam ciro</th>
              <th style={th()}>Sayı</th>
            </tr>
          </thead>
          <tbody>
            {kanalSatirlari.map((k) => (
              <tr key={k.id}>
                <td style={tdL()}>{kisa(k.ad)}</td>
                <td style={td({ fontWeight: 900 })}>{k.toplam.ciro ? tl(k.toplam.ciro) : ''}</td>
                <td style={td({ fontWeight: 900 })}>{k.toplam.sayi ? n0(k.toplam.sayi) : ''}</td>
              </tr>
            ))}
            <tr style={toplamSatir}>
              <td style={tdL({ fontWeight: 900 })}>Toplam</td>
              <td style={td({ fontWeight: 900 })}>{tl(genel.topC)}</td>
              <td style={td({ fontWeight: 900 })}>{n0(genel.topS)}</td>
            </tr>
          </tbody>
        </table>
        <div style={{ fontSize: 9, fontWeight: 700, marginTop: 2 }}>
          Sayı: Salon'da kişi, diğerlerinde paket adedi. Toplam tüm markaları (Kıymalı dahil) içerir.
        </div>

        {/* Sayım, banka, yemek kartı, cari */}
        <Baslik>GÜN SONU DEĞERLERİ</Baslik>
        <table style={tbl}>
          <colgroup>
            <col style={{ width: '50%' }} />
            <col style={{ width: '50%' }} />
          </colgroup>
          <tbody>
            {sol.map((x) => (
              <tr key={x.ad}>
                <td style={tdL()}>{x.ad}</td>
                <td style={td({ fontWeight: 900 })}>{x.v === null ? '' : tl(x.v)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Masraflar */}
        <Baslik>MASRAFLAR</Baslik>
        <table style={tbl}>
          <colgroup>
            <col style={{ width: '58%' }} />
            <col style={{ width: '42%' }} />
          </colgroup>
          <tbody>
            {gruplar.map((g) => (
              <React.Fragment key={g.baslik}>
                <tr style={{ borderTop: `2px solid ${INK}` }}>
                  <td style={tdL({ fontWeight: 900, textTransform: 'uppercase', fontSize: FS - 1 })}>{g.baslik}</td>
                  <td style={td({ fontWeight: 900 })}>{g.liste.length ? tl(sum(g.liste)) : '—'}</td>
                </tr>
                {g.liste.map((m, i) => (
                  <tr key={i}>
                    <td style={tdL({ paddingLeft: 6 })}>{m.ad}</td>
                    <td style={td()}>{tl(m.v)}</td>
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>

        {/* Kasa akışı */}
        <Baslik>KASA</Baslik>
        <table style={tbl}>
          <thead>
            <tr>
              <th style={th()}>Devir</th>
              <th style={th()}>+ Extra</th>
              <th style={th()}>+ Satış nakdi</th>
              <th style={th({ fontWeight: 900 })}>= Ara toplam</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={td()}>{tl(kasa.devir)}</td>
              <td style={td()}>{tl(kasa.extra)}</td>
              <td style={td()}>{tl(kasa.satisNakit)}</td>
              <td style={td({ fontWeight: 900 })}>{tl(kasa.araToplam)}</td>
            </tr>
          </tbody>
        </table>
        <table style={{ ...tbl, marginTop: 3 }}>
          <thead>
            <tr>
              <th style={th()}>Ara toplam</th>
              <th style={th()}>− Çıkışlar</th>
              <th style={th({ fontWeight: 900 })}>= Kasa sonucu</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={td()}>{tl(kasa.araToplam)}</td>
              <td style={td()}>{tl(kasa.cikislar)}</td>
              <td style={td({ fontWeight: 900 })}>{tl(kasa.sonuc)}</td>
            </tr>
          </tbody>
        </table>
        <div style={{ fontSize: 9, fontWeight: 700, marginTop: 1 }}>Çıkışlar = nakit masraf + kurye + net bahşiş</div>
        <table style={{ ...tbl, marginTop: 3 }}>
          <thead>
            <tr>
              <th style={th()}>Sayım (fiziki)</th>
              <th style={th()}>Kasa farkı</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={td({ fontWeight: 900 })}>{tl(kasa.sayim)}</td>
              <td style={td({ fontWeight: 900 })}>
                {farkOk ? '✓ TAM' : `${tl(Math.abs(kasa.fark))} ${kasa.fark < 0 ? 'AÇIK' : 'FAZLA'}`}
              </td>
            </tr>
          </tbody>
        </table>

        <div style={{ textAlign: 'center', fontSize: 10, fontWeight: 900, paddingTop: 6, textTransform: 'uppercase', letterSpacing: 1 }}>
          *** GÜN SONU · A5 ÖZET ***
        </div>
      </div>
    </div>,
    document.body
  );
}
