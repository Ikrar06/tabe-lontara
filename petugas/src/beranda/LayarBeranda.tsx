import { LABEL_STATUS, URUTAN_STATUS } from '@kontrak/tipe';
import type { Bukti, Kasus } from '@kontrak/tipe';
import { hitungPerStatus } from '../aduan-masuk/saring';
import { useRingkasan } from '../data/kait';
import type { Pantauan } from '../data/kait';
import { Ikon } from '../komponen/Ikon';
import type { NamaIkon } from '../komponen/Ikon';
import { KepalaHalaman } from '../kerangka/KepalaHalaman';
import { hashRute } from '../navigasi';
import type { Menu } from '../navigasi';
import type { Pengguna } from '../sesi/tipe';
import { sapaan, tanggalPanjangWita } from '../utilitas/waktu';
import { PanelRingkasan } from './PanelRingkasan';

interface PropLayar {
  kasus: Pantauan<Kasus[]>;
  bukti: Pantauan<Bukti[]>;
  pengguna: Pengguna;
  daring: boolean;
  padaBukaKasus(id: string): void;
}

interface PropUbin {
  ikon: NamaIkon;
  label: string;
  angka: number | null;
  menu: Menu;
}

function Ubin({ ikon, label, angka, menu }: PropUbin) {
  return (
    <a className="tl-kartu tl-kartu--kaca pt-ubin" href={hashRute({ menu, id: null })}>
      <span className="pt-ubin__label tl-teks-isi-medium">
        <Ikon nama={ikon} />
        <span className="pt-ubin__nama">{label}</span>
        <span className="pt-ubin__panah" aria-hidden="true">
          <Ikon nama="kanan" ukuran={16} />
        </span>
      </span>
      <span className="tl-teks-angka-besar">{angka ?? '...'}</span>
    </a>
  );
}

export function LayarBeranda({ kasus, bukti, pengguna, daring, padaBukaKasus }: PropLayar) {
  const ringkasan = useRingkasan();
  const semua = kasus.keadaan === 'siap' ? kasus.data : [];
  const jumlah = kasus.keadaan === 'siap' ? hitungPerStatus(semua) : null;
  const buktiMenunggu = bukti.keadaan === 'siap' ? bukti.data.filter((b) => b.keputusan === 'menunggu').length : null;
  const namaDepan = pengguna.nama.split(/[\s@]/)[0] ?? pengguna.nama;

  const kabar =
    jumlah && buktiMenunggu !== null
      ? `Ada ${jumlah.diterima} aduan baru dan ${buktiMenunggu} bukti penanganan menunggu Anda.`
      : 'Sedang memuat aduan terbaru.';

  return (
    <>
      <KepalaHalaman judul={`${sapaan()}, ${namaDepan}`} keterangan={`${tanggalPanjangWita()}. ${kabar}`} daring={daring}>
        <div className="pt-ubin-baris">
          <Ubin ikon="aduan" label="Aduan baru" angka={jumlah?.diterima ?? null} menu="aduan" />
          <Ubin ikon="mata" label="Sedang diperiksa" angka={jumlah?.diperiksa ?? null} menu="aduan" />
          <Ubin ikon="kirim" label="Diteruskan" angka={jumlah?.diteruskan ?? null} menu="aduan" />
          <Ubin ikon="gambar" label="Bukti menunggu dicek" angka={buktiMenunggu} menu="bukti" />
        </div>
      </KepalaHalaman>

      <div className="pt-dua-kolom pt-dua-kolom--beranda">
        <PanelRingkasan ringkasan={ringkasan} kasus={semua} daring={daring} padaBuka={padaBukaKasus} />

        <section className="pt-panel pt-panel--isi pt-panel--samping" aria-label="Kasus per tahap">
          <h2 className="tl-teks-judul-3 pt-rapat">Kasus per tahap</h2>
          {kasus.keadaan === 'galat' ? <p className="tl-teks-isi pt-redup pt-rapat">Jumlah kasus belum bisa dimuat.</p> : null}
          <ul className="pt-tahap">
            {URUTAN_STATUS.map((status) => (
              <li key={status} className="pt-tahap__butir">
                <span className="tl-teks-isi-medium">{LABEL_STATUS[status]}</span>
                <span className="tl-teks-angka-sedang">{jumlah ? jumlah[status] : '...'}</span>
              </li>
            ))}
          </ul>
          <a className="tl-tombol tl-tombol--sedang tl-tombol--kedua" href={hashRute({ menu: 'peta', id: null })}>
            Buka peta kasus
            <Ikon nama="kanan" />
          </a>
        </section>
      </div>
    </>
  );
}
