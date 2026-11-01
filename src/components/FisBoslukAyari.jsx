import React, { useState } from 'react';
import { getPrintMargins, setPrintMargins, VARSAYILAN_BOSLUK } from '../utils/printMargins';

/** Önizleme çubuğundaki "Yazıcı boşluğu (mm)" Sol/Sağ ayarı (özet adisyon, A5 adisyon ve tam adisyonda ortak). */
export default function FisBoslukAyari() {
  const [bosluk, setBosluk] = useState(getPrintMargins);
  const degis = (alan, deger) => setBosluk(setPrintMargins({ ...bosluk, [alan]: deger }));

  return (
    <div className="sum-toolbar" style={{ width: '90mm', margin: '0 auto 10px', display: 'flex', alignItems: 'center', gap: 10, color: '#fff', fontSize: 12, flexWrap: 'wrap' }}>
      <span style={{ fontWeight: 700 }}>Yazıcı boşluğu (mm):</span>
      {[['sol', 'Sol'], ['sag', 'Sağ']].map(([alan, ad]) => (
        <label key={alan} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {ad}
          <input
            type="number"
            min="0"
            max="15"
            step="0.5"
            value={bosluk[alan]}
            onChange={(e) => degis(alan, e.target.value)}
            style={{ width: 54, borderRadius: 6, border: 0, padding: '3px 5px', fontSize: 12, color: '#0f172a' }}
          />
        </label>
      ))}
      <button
        type="button"
        onClick={() => setBosluk(setPrintMargins(VARSAYILAN_BOSLUK))}
        style={{ background: 'transparent', color: '#cbd5e1', border: '1px solid #64748b', borderRadius: 6, padding: '2px 8px', fontSize: 11, cursor: 'pointer' }}
      >
        Sıfırla
      </button>
      <span style={{ color: '#cbd5e1', fontSize: 11 }}>Sağdan kesiliyorsa Sağ'ı artır. Tüm adisyon raporlarında geçerli.</span>
    </div>
  );
}
