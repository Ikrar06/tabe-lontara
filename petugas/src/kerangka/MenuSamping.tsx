import ikonTabe from '../aset/ikon-tabe.png';
import wordmark from '../aset/wordmark-gelap.svg';
import { Ikon } from '../komponen/Ikon';
import type { NamaIkon } from '../komponen/Ikon';
import { hashRute } from '../navigasi';
import type { Menu } from '../navigasi';
import type { Pengguna } from '../sesi/tipe';
import { MenuAkun } from './MenuAkun';

const DAFTAR_MENU: Array<{ menu: Menu; label: string; ikon: NamaIkon }> = [
  { menu: 'beranda', label: 'Beranda', ikon: 'beranda' },
  { menu: 'aduan', label: 'Aduan masuk', ikon: 'aduan' },
  { menu: 'peta', label: 'Peta kasus', ikon: 'peta' },
  { menu: 'bukti', label: 'Bukti penanganan', ikon: 'centangBulat' },
];

interface PropMenuSamping {
  aktif: Menu;
  ciut: boolean;
  padaCiut(): void;
  /** Angka kecil di samping menu; 0 atau tidak ada berarti tidak ditampilkan. */
  lencana: Partial<Record<Menu, number>>;
  pengguna: Pengguna;
  padaKeluar(): void;
}

export function MenuSamping({ aktif, ciut, padaCiut, lencana, pengguna, padaKeluar }: PropMenuSamping) {
  return (
    <aside className={ciut ? 'pt-menu pt-menu--ciut' : 'pt-menu'}>
      <div className="pt-menu__kepala">
        <img className="pt-menu__logo" src={ikonTabe} alt="" />
        <div className="pt-menu__nama pt-menu__sembunyi">
          <img className="pt-menu__wordmark" src={wordmark} alt="Tabe'" width="296" height="79" />
          <span className="tl-teks-keterangan pt-menu__redup">Dasbor petugas</span>
        </div>
        <button type="button" className="pt-menu__ciut" onClick={padaCiut} aria-label={ciut ? 'Lebarkan menu' : 'Ciutkan menu'} aria-expanded={!ciut}>
          <Ikon nama={ciut ? 'kanan' : 'kiri'} ukuran={16} />
        </button>
      </div>

      <p className="tl-teks-label-kapital pt-menu__redup pt-menu__judul pt-menu__sembunyi" aria-hidden={ciut}>
        Menu
      </p>

      <nav className="pt-menu__daftar" aria-label="Menu utama">
        {DAFTAR_MENU.map(({ menu, label, ikon }) => {
          const angka = lencana[menu] ?? 0;
          return (
            <a
              key={menu}
              className="pt-menu__butir tl-teks-isi-medium"
              href={hashRute({ menu, id: null })}
              aria-current={menu === aktif ? 'page' : undefined}
              aria-label={ciut ? label : undefined}
              title={ciut ? label : undefined}
            >
              <Ikon nama={ikon} />
              <span className="pt-menu__label pt-menu__sembunyi">{label}</span>
              {angka > 0 ? (
                <span className="pt-menu__lencana tl-teks-keterangan-tebal" aria-label={`${angka} menunggu`}>
                  {angka}
                </span>
              ) : null}
            </a>
          );
        })}
      </nav>

      <MenuAkun pengguna={pengguna} ciut={ciut} padaKeluar={padaKeluar} />
    </aside>
  );
}
