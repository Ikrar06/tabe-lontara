import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Ikon } from '../komponen/Ikon';
import { isoWita, jamWita } from '../utilitas/waktu';

export interface TabKepala<K extends string> {
  kunci: K;
  label: string;
  jumlah?: number;
}

interface PropKepala<K extends string> {
  judul: string;
  keterangan?: string;
  tab?: Array<TabKepala<K>>;
  tabAktif?: K;
  padaTab?(kunci: K): void;
  cari?: { nilai: string; petunjuk: string; padaUbah(nilai: string): void };
  daring: boolean;
  /** Memuat ulang langganan data; tombol Coba lagi hanya tampil bila diisi. */
  padaCobaLagi?(): void;
  /** Tombol tambahan di samping kolom cari, misalnya Unduh CSV. */
  aksi?: ReactNode;
  children?: ReactNode;
}

/** Jam terakhir data masih tersambung, dicatat saat sambungan putus (acuan petugas-keadaan-sulit.png). */
function useJamPutus(daring: boolean): string {
  const [jam, setJam] = useState('');
  useEffect(() => {
    setJam(daring ? '' : jamWita(isoWita(new Date())));
  }, [daring]);
  return jam;
}

/** Kepala bergradasi di tiap menu: judul, tab, kolom cari, dan pita sambungan terputus. */
export function KepalaHalaman<K extends string>({ judul, keterangan, tab, tabAktif, padaTab, cari, daring, padaCobaLagi, aksi, children }: PropKepala<K>) {
  const jamPutus = useJamPutus(daring);
  return (
    <header className="tl-hero tl-hero--dasbor pt-kepala">
      <div className="pt-kepala__atas">
        <div>
          <h1 className="tl-teks-display pt-rapat">{judul}</h1>
          {keterangan ? <p className="tl-teks-isi-sedang pt-kepala__keterangan">{keterangan}</p> : null}
        </div>
        {daring ? null : (
          <div className="pt-kepala__putus tl-teks-label" role="status">
            <Ikon nama="putus" ukuran={16} />
            <span>Sambungan terputus.{jamPutus ? ` Data terakhir ${jamPutus} WITA.` : ''}</span>
            {padaCobaLagi ? (
              <button type="button" className="pt-kepala__coba" onClick={padaCobaLagi}>
                <Ikon nama="muatUlang" ukuran={16} />
                Coba lagi
              </button>
            ) : null}
          </div>
        )}
        {cari || aksi ? (
          <div className="pt-kepala__alat">
            {cari ? (
              <label className="pt-cari">
                <Ikon nama="cari" />
                <span className="pt-hanya-pembaca">{cari.petunjuk}</span>
                <input
                  className="pt-cari__isian tl-teks-isi"
                  type="search"
                  value={cari.nilai}
                  placeholder={cari.petunjuk}
                  maxLength={80}
                  onChange={(kejadian) => cari.padaUbah(kejadian.target.value)}
                />
              </label>
            ) : null}
            {aksi}
          </div>
        ) : null}
      </div>
      {tab && tab.length > 0 ? (
        <div className="pt-tab" role="tablist" aria-label={`Saring ${judul}`}>
          {tab.map((isi) => (
            <button
              key={isi.kunci}
              type="button"
              role="tab"
              className="pt-tab__butir tl-teks-label-tebal"
              aria-selected={isi.kunci === tabAktif}
              onClick={() => padaTab?.(isi.kunci)}
            >
              {isi.label}
              {isi.jumlah === undefined ? null : <span className="pt-tab__jumlah tl-teks-keterangan-tebal">{isi.jumlah}</span>}
            </button>
          ))}
        </div>
      ) : null}
      {children}
    </header>
  );
}
