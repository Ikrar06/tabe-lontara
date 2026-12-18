import type { Jejak } from '@kontrak/tipe';
import type { Pantauan } from '../data/kait';
import { Kerangka } from '../komponen/dasar';
import { Ikon } from '../komponen/Ikon';
import { jamWita } from '../utilitas/waktu';

/** Langkah agen dalam bahasa biasa: nama langkah, hasil, alasan satu kalimat, waktu. */
export function JejakAgen({ jejak }: { jejak: Pantauan<Jejak[]> }) {
  return (
    <section className="pt-bagian" aria-label="Jejak pemeriksaan Tabe'">
      <div className="pt-bagian__kepala">
        <h3 className="tl-teks-isi-sedang-tebal pt-rapat">Yang dikerjakan Tabe' pada kasus ini</h3>
        <span className="tl-teks-label-reguler pt-redup">Urut dari yang pertama</span>
      </div>
      {jejak.keadaan === 'memuat' ? (
        <div className="pt-jejak" role="status" aria-label="Memuat jejak">
          <Kerangka />
          <Kerangka lebar="separuh" />
          <Kerangka />
        </div>
      ) : null}
      {jejak.keadaan === 'galat' ? <p className="tl-teks-isi pt-redup pt-rapat">Jejak belum bisa dimuat. Rincian lain tetap bisa dipakai.</p> : null}
      {jejak.keadaan === 'siap' && jejak.data.length === 0 ? (
        <p className="tl-teks-isi pt-redup pt-rapat">Belum ada langkah yang tercatat untuk kasus ini.</p>
      ) : null}
      {jejak.keadaan === 'siap' && jejak.data.length > 0 ? (
        <ol className="pt-jejak">
          {jejak.data.map((langkah) => (
            <li key={langkah.urutan} className="pt-jejak__butir">
              <span className="pt-jejak__tanda">
                <Ikon nama="centang" ukuran={16} />
              </span>
              <div className="pt-jejak__isi">
                <div className="pt-jejak__atas">
                  <span className="tl-teks-isi-tebal">{langkah.langkah}</span>
                  <span className="tl-teks-label-reguler pt-redup">{jamWita(langkah.waktu)}</span>
                </div>
                {langkah.hasil ? <span className="tl-teks-isi">{langkah.hasil}</span> : null}
                {langkah.alasan ? <span className="tl-teks-label-reguler pt-redup">{langkah.alasan}</span> : null}
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
