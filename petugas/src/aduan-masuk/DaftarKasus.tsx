import type { Kasus } from '@kontrak/tipe';
import { LABEL_TINGKAT, LabelAI } from '../komponen/dasar';
import { Foto } from '../komponen/Foto';
import { Ikon } from '../komponen/Ikon';
import { waktuRingkas } from '../utilitas/waktu';

export type Urutan = 'terbaru' | 'mendesak' | 'berfoto';

export const PILIHAN_URUTAN: Array<{ kunci: Urutan; label: string }> = [
  { kunci: 'terbaru', label: 'Terbaru' },
  { kunci: 'mendesak', label: 'Mendesak' },
  { kunci: 'berfoto', label: 'Berfoto' },
];

interface PropButir {
  kasus: Kasus;
  terpilih: boolean;
  kini: number;
  padaPilih(id: string): void;
}

function ButirKasus({ kasus, terpilih, kini, padaPilih }: PropButir) {
  return (
    <li>
      <button type="button" className="pt-butir" aria-current={terpilih ? 'true' : undefined} onClick={() => padaPilih(kasus.id_kasus)}>
        <Foto alamat={kasus.foto[0]} alt={`Foto kasus ${kasus.id_kasus}`} bentuk="kecil" />
        <span className="pt-butir__isi">
          <span className="pt-butir__atas tl-teks-label">
            <span className="pt-redup">{kasus.id_kasus}</span>
            <span className="pt-redup">{waktuRingkas(kasus.waktu_diubah, kini)}</span>
          </span>
          <span className="tl-teks-isi-sedang-tebal pt-butir__judul">{kasus.judul_usulan || 'Aduan tanpa judul'}</span>
          <span className="tl-teks-label-reguler pt-redup">
            {kasus.nama_jalan}, Kel. {kasus.kelurahan}
          </span>
          <span className="pt-butir__chip">
            <span className="tl-chip tl-chip--diproses">
              <Ikon nama="orang" ukuran={16} />
              {kasus.jumlah_pelapor} pelapor
            </span>
            {kasus.di_luar_makassar ? (
              <span className="tl-chip tl-chip--berikut">
                <Ikon nama="lokasi" ukuran={16} />
                Di luar Makassar
              </span>
            ) : null}
            {kasus.tingkat_mendesak ? (
              <>
                <span className={kasus.tingkat_mendesak === 'tinggi' ? 'tl-chip pt-chip-tingkat pt-chip-tingkat--tinggi' : 'tl-chip pt-chip-tingkat'}>
                  <span className="pt-chip-tingkat__titik" aria-hidden="true" />
                  Mendesak {LABEL_TINGKAT[kasus.tingkat_mendesak].toLowerCase()}
                </span>
                <LabelAI lembut />
              </>
            ) : null}
          </span>
        </span>
      </button>
    </li>
  );
}

interface PropDaftar {
  kasus: Kasus[];
  idTerpilih: string | null;
  kini: number;
  urutan: Urutan;
  padaUrutan(urutan: Urutan): void;
  padaPilih(id: string): void;
}

export function DaftarKasus({ kasus, idTerpilih, kini, urutan, padaUrutan, padaPilih }: PropDaftar) {
  return (
    <>
      <div className="pt-panel__kepala">
        <h2 className="tl-teks-judul-3 pt-rapat">Daftar aduan</h2>
        <div className="pt-pilah" role="group" aria-label="Urutkan daftar">
          {PILIHAN_URUTAN.map((pilihan) => (
            <button
              key={pilihan.kunci}
              type="button"
              className="pt-pilah__butir tl-teks-label"
              aria-pressed={pilihan.kunci === urutan}
              onClick={() => padaUrutan(pilihan.kunci)}
            >
              {pilihan.label}
            </button>
          ))}
        </div>
      </div>
      {urutan === 'mendesak' ? (
        <p className="tl-teks-label-reguler pt-redup pt-daftar__catatan" role="note">
          Diurutkan menurut tingkat mendesak <LabelAI lembut />
        </p>
      ) : null}
      <ul className="pt-daftar">
        {kasus.map((isi) => (
          <ButirKasus key={isi.id_kasus} kasus={isi} terpilih={isi.id_kasus === idTerpilih} kini={kini} padaPilih={padaPilih} />
        ))}
      </ul>
    </>
  );
}
