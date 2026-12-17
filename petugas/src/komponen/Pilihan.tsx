import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Ikon } from './Ikon';

interface PropPilihan {
  label: string;
  nilai: string;
  pilihan: readonly string[];
  /** Teks saat belum ada yang dipilih. */
  petunjuk?: string;
  /** Kolom cari di atas daftar; dipakai untuk daftar panjang seperti 47 kategori Lontara+. */
  cari?: string;
  nonaktif?: boolean;
  padaUbah(nilai: string): void;
}

/** Tinggi lembar paling besar (sama dengan gaya .pt-pilih__lembar), dipakai untuk memutuskan buka ke atas. */
const TINGGI_LEMBAR = 320;

/**
 * Pengganti <select> bawaan browser supaya tampilannya sama dengan dasbor.
 * Pola ARIA: tombol pembuka + combobox cari + listbox (WAI-ARIA APG "select-only" dan
 * "combobox with listbox popup"). Bisa dipakai penuh dengan papan ketik.
 */
export function Pilihan({ label, nilai, pilihan, petunjuk = 'Pilih', cari, nonaktif = false, padaUbah }: PropPilihan) {
  const id = useId();
  const idLabel = `${id}-label`;
  const idDaftar = `${id}-daftar`;
  const [buka, setBuka] = useState(false);
  const [keAtas, setKeAtas] = useState(false);
  const [kata, setKata] = useState('');
  const [aktif, setAktif] = useState(0);
  const wadah = useRef<HTMLDivElement>(null);
  const tombol = useRef<HTMLButtonElement>(null);
  const kolomCari = useRef<HTMLInputElement>(null);
  const daftar = useRef<HTMLUListElement>(null);

  const tersaring = useMemo(() => {
    const k = kata.trim().toLowerCase();
    return k === '' ? pilihan : pilihan.filter((p) => p.toLowerCase().includes(k));
  }, [pilihan, kata]);

  const bukaLembar = () => {
    if (nonaktif) return;
    const kotak = tombol.current?.getBoundingClientRect();
    setKeAtas(Boolean(kotak && kotak.bottom + TINGGI_LEMBAR > window.innerHeight && kotak.top > TINGGI_LEMBAR));
    setKata('');
    setAktif(Math.max(0, pilihan.indexOf(nilai)));
    setBuka(true);
  };
  const tutup = (kembalikanFokus: boolean) => {
    setBuka(false);
    if (kembalikanFokus) tombol.current?.focus();
  };
  const pilih = (isi: string) => {
    padaUbah(isi);
    tutup(true);
  };

  // Fokus pindah ke kolom cari (atau daftar) saat lembar terbuka.
  useEffect(() => {
    if (!buka) return;
    (kolomCari.current ?? daftar.current)?.focus();
  }, [buka]);

  // Butir aktif selalu terlihat saat digulir dengan papan ketik.
  useEffect(() => {
    if (!buka) return;
    document.getElementById(`${idDaftar}-${aktif}`)?.scrollIntoView({ block: 'nearest' });
  }, [buka, aktif, idDaftar]);

  useEffect(() => {
    if (!buka) return undefined;
    const klikLuar = (kejadian: MouseEvent) => {
      if (kejadian.target instanceof Node && !wadah.current?.contains(kejadian.target)) tutup(false);
    };
    window.addEventListener('mousedown', klikLuar);
    return () => window.removeEventListener('mousedown', klikLuar);
  }, [buka]);

  const tekanTombol = (kejadian: KeyboardEvent<HTMLButtonElement>) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(kejadian.key)) {
      kejadian.preventDefault();
      bukaLembar();
    }
  };

  const tekanDaftar = (kejadian: KeyboardEvent<HTMLElement>) => {
    const akhir = tersaring.length - 1;
    const gerak: Record<string, () => number> = {
      ArrowDown: () => Math.min(akhir, aktif + 1),
      ArrowUp: () => Math.max(0, aktif - 1),
      Home: () => 0,
      End: () => akhir,
      PageDown: () => Math.min(akhir, aktif + 8),
      PageUp: () => Math.max(0, aktif - 8),
    };
    const ke = gerak[kejadian.key];
    if (ke) {
      kejadian.preventDefault();
      setAktif(ke());
    } else if (kejadian.key === 'Enter') {
      kejadian.preventDefault();
      const isi = tersaring[aktif];
      if (isi !== undefined) pilih(isi);
    } else if (kejadian.key === 'Escape') {
      kejadian.preventDefault();
      tutup(true);
    } else if (kejadian.key === 'Tab') {
      tutup(false);
    }
  };

  const idAktif = tersaring.length > 0 ? `${idDaftar}-${aktif}` : undefined;

  return (
    <div className="pt-pilih" ref={wadah}>
      <span id={idLabel} className="tl-teks-label">
        {label}
      </span>
      <div className="pt-pilih__jangkar">
      <button
        ref={tombol}
        type="button"
        className="pt-isian__kotak pt-pilih__tombol tl-teks-isi-sedang"
        aria-haspopup="listbox"
        aria-expanded={buka}
        aria-labelledby={`${idLabel} ${id}-nilai`}
        disabled={nonaktif}
        onClick={() => (buka ? tutup(false) : bukaLembar())}
        onKeyDown={tekanTombol}
      >
        <span id={`${id}-nilai`} className={nilai ? 'pt-pilih__nilai' : 'pt-pilih__nilai pt-redup'}>
          {nilai || petunjuk}
        </span>
        <span className="pt-pilih__panah" aria-hidden="true">
          <Ikon nama="bawah" ukuran={20} />
        </span>
      </button>

      {buka ? (
        <div className={keAtas ? 'pt-pilih__lembar pt-pilih__lembar--atas' : 'pt-pilih__lembar'}>
          {cari ? (
            <div className="pt-pilih__cari">
              <Ikon nama="cari" ukuran={16} />
              <input
                ref={kolomCari}
                className="tl-teks-isi"
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls={idDaftar}
                aria-autocomplete="list"
                aria-activedescendant={idAktif}
                aria-label={cari}
                placeholder={cari}
                value={kata}
                onChange={(kejadian) => {
                  setKata(kejadian.target.value);
                  setAktif(0);
                }}
                onKeyDown={tekanDaftar}
              />
            </div>
          ) : null}
          <ul
            ref={daftar}
            id={idDaftar}
            role="listbox"
            aria-labelledby={idLabel}
            aria-activedescendant={cari ? undefined : idAktif}
            tabIndex={cari ? -1 : 0}
            className="pt-pilih__daftar"
            onKeyDown={cari ? undefined : tekanDaftar}
          >
            {tersaring.map((isi, i) => (
              <li
                key={isi}
                id={`${idDaftar}-${i}`}
                role="option"
                aria-selected={isi === nilai}
                className={i === aktif ? 'pt-pilih__butir pt-pilih__butir--aktif' : 'pt-pilih__butir'}
                onMouseMove={() => setAktif(i)}
                onMouseDown={(kejadian) => kejadian.preventDefault()}
                onClick={() => pilih(isi)}
              >
                <span>{isi}</span>
                {isi === nilai ? <Ikon nama="centang" ukuran={16} /> : null}
              </li>
            ))}
          </ul>
          {tersaring.length === 0 ? <p className="pt-pilih__kosong tl-teks-label-reguler pt-redup">Tidak ada yang cocok dengan "{kata}"</p> : null}
        </div>
      ) : null}
      </div>
    </div>
  );
}
