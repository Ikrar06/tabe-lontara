import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Ikon } from './Ikon';
import type { NamaIkon } from './Ikon';

export type JenisToast = 'berhasil' | 'info' | 'galat';

interface IsiToast {
  id: number;
  pesan: string;
  jenis: JenisToast;
}

type Tampilkan = (pesan: string, jenis?: JenisToast) => void;

/** Lama toast tampil; dijeda selama ditunjuk kursor atau difokus, supaya sempat dibaca. */
const LAMA_TAMPIL_MS = 4000;
/** Sama dengan durasi animasi keluar di gerak.css. */
const LAMA_KELUAR_MS = 160;
/** Paling banyak tiga toast bertumpuk; yang terlama dibuang lebih dulu. */
const BATAS_TOAST = 3;

const IKON: Record<JenisToast, NamaIkon> = { berhasil: 'centang', info: 'info', galat: 'peringatan' };

const KonteksToast = createContext<Tampilkan>(() => undefined);

/** Tampilkan kabar singkat di bawah layar: `const toast = useToast(); toast('Paket tersalin')`. */
export function useToast(): Tampilkan {
  return useContext(KonteksToast);
}

function ButirToast({ isi, padaHapus }: { isi: IsiToast; padaHapus(id: number): void }) {
  const [keluar, setKeluar] = useState(false);
  const [jeda, setJeda] = useState(false);
  const sisa = useRef(LAMA_TAMPIL_MS);
  const mulai = useRef(0);

  useEffect(() => {
    if (keluar) {
      const pengatur = window.setTimeout(() => padaHapus(isi.id), LAMA_KELUAR_MS);
      return () => window.clearTimeout(pengatur);
    }
    if (jeda) return undefined;
    mulai.current = Date.now();
    const pengatur = window.setTimeout(() => setKeluar(true), sisa.current);
    return () => {
      window.clearTimeout(pengatur);
      sisa.current = Math.max(0, sisa.current - (Date.now() - mulai.current));
    };
  }, [keluar, jeda, isi.id, padaHapus]);

  return (
    <div
      className={`pt-toast pt-toast--${isi.jenis}${keluar ? ' pt-toast--keluar' : ''}`}
      role={isi.jenis === 'galat' ? 'alert' : undefined}
      onMouseEnter={() => setJeda(true)}
      onMouseLeave={() => setJeda(false)}
      onFocus={() => setJeda(true)}
      onBlur={() => setJeda(false)}
    >
      <span className="pt-toast__ikon" aria-hidden="true">
        <Ikon nama={IKON[isi.jenis]} ukuran={16} />
      </span>
      <span className="pt-toast__pesan tl-teks-isi-medium">{isi.pesan}</span>
      <button type="button" className="pt-toast__tutup" aria-label="Tutup pemberitahuan" onClick={() => setKeluar(true)}>
        <Ikon nama="tutup" ukuran={16} />
      </button>
    </div>
  );
}

export function PenyediaToast({ children }: { children: ReactNode }) {
  const [daftar, setDaftar] = useState<IsiToast[]>([]);
  const nomor = useRef(0);

  const tampilkan = useCallback<Tampilkan>((pesan, jenis = 'berhasil') => {
    nomor.current += 1;
    const baru: IsiToast = { id: nomor.current, pesan, jenis };
    setDaftar((lama) => [...lama, baru].slice(-BATAS_TOAST));
  }, []);
  const hapus = useCallback((id: number) => setDaftar((lama) => lama.filter((t) => t.id !== id)), []);

  return (
    <KonteksToast.Provider value={tampilkan}>
      {children}
      {/* Wadah selalu ada supaya pembaca layar sudah memantaunya sebelum toast pertama muncul. */}
      <div className="pt-toast-wadah" aria-live="polite" aria-label="Pemberitahuan">
        {daftar.map((isi) => (
          <ButirToast key={isi.id} isi={isi} padaHapus={hapus} />
        ))}
      </div>
    </KonteksToast.Provider>
  );
}
