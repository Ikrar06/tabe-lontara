import { useState } from 'react';
import type { HasilTeruskan } from '@kontrak/tipe';
import { Ikon } from '../komponen/Ikon';
import { salinTeks } from '../utilitas/salin';
import { isianPaket, teksPaket } from './isian-paket';

const PESAN_GAGAL_SALIN = 'Browser menolak menyalin. Blok teksnya, lalu salin dengan tangan.';

/** Tiap isian paket dengan tombol Salin sendiri. Jalan cadangan saat adaptor tidak dipakai. */
export function SalinPaket({ hasil }: { hasil: HasilTeruskan }) {
  const [tersalin, setTersalin] = useState<string | null>(null);
  const [gagal, setGagal] = useState(false);

  const salin = async (kunci: string, teks: string) => {
    const berhasil = await salinTeks(teks);
    setGagal(!berhasil);
    setTersalin(berhasil ? kunci : null);
  };

  return (
    <div className="pt-paket">
      <ul className="pt-paket__daftar">
        {isianPaket(hasil).map((isi) => (
          <li key={isi.kunci} className="pt-paket__butir">
            <div className="pt-paket__teks">
              <span className="tl-teks-label-tebal">{isi.label}</span>
              <span className="tl-teks-isi pt-paket__nilai">{isi.nilai}</span>
              {isi.keterangan ? <span className="tl-teks-keterangan pt-redup">{isi.keterangan}</span> : null}
            </div>
            <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua pt-paket__salin" onClick={() => void salin(isi.kunci, isi.nilai)}>
              <Ikon nama={tersalin === isi.kunci ? 'centang' : 'salin'} />
              {tersalin === isi.kunci ? 'Tersalin' : 'Salin'}
              <span className="pt-hanya-pembaca"> {isi.label}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="pt-tautan tl-teks-label" onClick={() => void salin('semua', teksPaket(hasil))}>
        {tersalin === 'semua' ? 'Semua isian tersalin' : 'Salin semua isian sekaligus'}
      </button>
      <p className="tl-teks-label pt-redup pt-rapat" role="status">
        {gagal ? PESAN_GAGAL_SALIN : ''}
      </p>
    </div>
  );
}
