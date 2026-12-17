import type { Kasus } from '@kontrak/tipe';
import { ChipStatus } from '../komponen/dasar';
import { Ikon } from '../komponen/Ikon';

interface Kelompok {
  kecamatan: string;
  kasus: Kasus[];
  pelapor: number;
}

function kelompokkan(semua: Kasus[]): Kelompok[] {
  const peta = semua.reduce<Record<string, Kasus[]>>((hasil, k) => {
    const nama = k.kecamatan || 'Kecamatan belum diketahui';
    return { ...hasil, [nama]: [...(hasil[nama] ?? []), k] };
  }, {});
  return Object.entries(peta)
    .map(([kecamatan, kasus]) => ({ kecamatan, kasus, pelapor: kasus.reduce((n, k) => n + k.jumlah_pelapor, 0) }))
    .sort((a, b) => b.pelapor - a.pelapor || a.kecamatan.localeCompare(b.kecamatan, 'id'));
}

interface PropDaftar {
  kasus: Kasus[];
  idTerpilih: string | null;
  padaPilih(id: string): void;
}

/** Jalan cadangan B4: tanpa kunci Maps, kasus ditampilkan per kecamatan. */
export function DaftarKecamatan({ kasus, idTerpilih, padaPilih }: PropDaftar) {
  return (
    <div className="pt-kecamatan">
      <p className="pt-catatan tl-teks-label-reguler pt-rapat">
        <Ikon nama="info" />
        Peta belum tersambung, jadi kasus ditampilkan per kecamatan. Kecamatan dengan pelapor terbanyak ada di atas.
      </p>
      {kelompokkan(kasus).map((kelompok) => (
        <section key={kelompok.kecamatan} className="pt-kecamatan__kelompok" aria-label={`Kecamatan ${kelompok.kecamatan}`}>
          <div className="pt-bagian__kepala">
            <h2 className="tl-teks-judul-4 pt-rapat">Kec. {kelompok.kecamatan}</h2>
            <span className="tl-teks-label-reguler pt-redup">
              {kelompok.kasus.length} kasus, {kelompok.pelapor} pelapor
            </span>
          </div>
          <ul className="pt-kecamatan__daftar">
            {kelompok.kasus.map((k) => (
              <li key={k.id_kasus}>
                <button type="button" className="pt-kecamatan__butir" aria-current={k.id_kasus === idTerpilih ? 'true' : undefined} onClick={() => padaPilih(k.id_kasus)}>
                  <span className="pt-titik pt-titik--diam tl-teks-label-tebal" aria-hidden="true">
                    {k.jumlah_pelapor}
                  </span>
                  <span className="pt-kecamatan__teks">
                    <span className="tl-teks-isi-tebal">{k.judul_usulan || 'Aduan tanpa judul'}</span>
                    <span className="tl-teks-label-reguler pt-redup">
                      {k.id_kasus}, {k.nama_jalan}, Kel. {k.kelurahan}, {k.jumlah_pelapor} pelapor
                    </span>
                  </span>
                  <ChipStatus status={k.status} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
