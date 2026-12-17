import { useEffect, useRef, useState } from 'react';
import { Ikon } from '../komponen/Ikon';
import type { Pengguna } from '../sesi/tipe';

function inisial(nama: string): string {
  const kata = nama.split(/[\s@._-]+/).filter((k) => k !== '');
  return ((kata[0]?.charAt(0) ?? '') + (kata[1]?.charAt(0) ?? '')).toUpperCase() || 'P';
}

interface PropMenuAkun {
  pengguna: Pengguna;
  ciut: boolean;
  padaKeluar(): void;
}

/** Tombol akun di kaki menu samping dan lembar kecil berisi Keluar (acuan komponen-menu-akun.png). */
export function MenuAkun({ pengguna, ciut, padaKeluar }: PropMenuAkun) {
  const [buka, setBuka] = useState(false);
  const wadah = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!buka) return undefined;
    const klikLuar = (kejadian: MouseEvent) => {
      if (kejadian.target instanceof Node && !wadah.current?.contains(kejadian.target)) setBuka(false);
    };
    const tekan = (kejadian: KeyboardEvent) => {
      if (kejadian.key === 'Escape') setBuka(false);
    };
    window.addEventListener('mousedown', klikLuar);
    window.addEventListener('keydown', tekan);
    return () => {
      window.removeEventListener('mousedown', klikLuar);
      window.removeEventListener('keydown', tekan);
    };
  }, [buka]);

  return (
    <div className="pt-akun" ref={wadah}>
      <div className={buka ? 'pt-akun__lembar pt-akun__lembar--buka' : 'pt-akun__lembar'} role="menu" inert={!buka} aria-hidden={!buka}>
        <div className="pt-akun__siapa">
          <span className="tl-teks-isi-tebal pt-akun__baris">{pengguna.nama}</span>
          <span className="tl-teks-label-reguler pt-redup pt-akun__baris" title={pengguna.email}>{pengguna.email}</span>
        </div>
        <button type="button" className="pt-akun__keluar tl-teks-isi-medium" role="menuitem" onClick={padaKeluar}>
          <Ikon nama="keluar" />
          Keluar
        </button>
      </div>
      <button
        type="button"
        className="pt-akun__tombol"
        onClick={() => setBuka((lama) => !lama)}
        aria-haspopup="menu"
        aria-expanded={buka}
        aria-label={`Menu akun ${pengguna.nama}`}
      >
        <span className="pt-akun__inisial tl-teks-label-tebal">{inisial(pengguna.nama)}</span>
        {ciut ? null : (
          <>
            <span className="pt-akun__nama">
              <span className="tl-teks-label-tebal">{pengguna.nama}</span>
              <span className="tl-teks-keterangan pt-menu__redup">Petugas Lontara+</span>
            </span>
            <span className="pt-akun__panah" aria-hidden="true">
              <Ikon nama="atas" ukuran={16} />
            </span>
          </>
        )}
      </button>
    </div>
  );
}
