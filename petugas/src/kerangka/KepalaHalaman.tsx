import type { ReactNode } from 'react';
import { Ikon } from '../komponen/Ikon';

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
  children?: ReactNode;
}

/** Kepala bergradasi di tiap menu: judul, tab, kolom cari, dan pita sambungan terputus. */
export function KepalaHalaman<K extends string>({ judul, keterangan, tab, tabAktif, padaTab, cari, daring, children }: PropKepala<K>) {
  return (
    <header className="tl-hero tl-hero--dasbor pt-kepala">
      <div className="pt-kepala__atas">
        <div>
          <h1 className="tl-teks-display pt-rapat">{judul}</h1>
          {keterangan ? <p className="tl-teks-isi-sedang pt-kepala__keterangan">{keterangan}</p> : null}
        </div>
        {daring ? null : (
          <p className="pt-kepala__putus tl-teks-label" role="status">
            <Ikon nama="putus" ukuran={16} />
            Sambungan terputus. Tombol dimatikan sampai tersambung lagi.
          </p>
        )}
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
