import maskot from '@maskot/maskot.svg';
import type { Kasus, Ringkasan } from '@kontrak/tipe';
import { perbaruiRingkasan } from '../api';
import type { Pantauan } from '../data/kait';
import { Keadaan, Kerangka, LABEL_TINGKAT, LabelAI, LabelSibuk, PitaGalat } from '../komponen/dasar';
import { Foto } from '../komponen/Foto';
import { Ikon } from '../komponen/Ikon';
import { hashRute } from '../navigasi';
import { useAksi } from '../utilitas/kait';
import { tanggalJamWita } from '../utilitas/waktu';
import { useToast } from '../komponen/Toast';

/** Kontrak: paling banyak lima kasus. Dipotong di sini juga supaya layar tidak bergantung pada server. */
const BATAS_BUTIR = 5;

interface PropButir {
  nomor: number;
  butir: Ringkasan['butir'][number];
  kasus: Kasus | undefined;
  padaBuka(id: string): void;
}

function ButirRingkasan({ nomor, butir, kasus, padaBuka }: PropButir) {
  return (
    <li className="pt-ringkas__butir">
      <span className={nomor === 1 ? 'pt-ringkas__nomor pt-ringkas__nomor--utama tl-teks-label-tebal' : 'pt-ringkas__nomor tl-teks-label-tebal'}>{nomor}</span>
      <Foto alamat={kasus?.foto[0]} alt={`Foto kasus ${butir.id_kasus}`} bentuk="kecil" />
      <div className="pt-ringkas__teks">
        <span className="tl-teks-isi-sedang-tebal">{butir.judul}</span>
        {kasus ? (
          <span className="tl-teks-label-reguler pt-redup">
            {kasus.nama_jalan}, Kel. {kasus.kelurahan}
          </span>
        ) : null}
        <span className="tl-teks-label pt-ringkas__alasan">{butir.alasan}</span>
      </div>
      {kasus?.tingkat_mendesak ? (
        <span className={kasus.tingkat_mendesak === 'tinggi' ? 'tl-chip pt-chip-tingkat pt-chip-tingkat--tinggi' : 'tl-chip pt-chip-tingkat'}>
          <span className="pt-chip-tingkat__titik" aria-hidden="true" />
          {LABEL_TINGKAT[kasus.tingkat_mendesak]}
        </span>
      ) : null}
      <button type="button" className="tl-tombol-ikon" aria-label={`Buka kasus ${butir.id_kasus}`} onClick={() => padaBuka(butir.id_kasus)}>
        <Ikon nama="kanan" />
      </button>
    </li>
  );
}

interface PropPanel {
  ringkasan: Pantauan<Ringkasan | null>;
  kasus: Kasus[];
  daring: boolean;
  padaBuka(id: string): void;
}

export function PanelRingkasan({ ringkasan, kasus, daring, padaBuka }: PropPanel) {
  const aksi = useAksi();
  const data = ringkasan.keadaan === 'siap' ? ringkasan.data : null;
  const butir = (data?.butir ?? []).slice(0, BATAS_BUTIR);

  const toast = useToast();
  const perbarui = async () => {
    const berhasil = await aksi.jalankan(async () => {
      await perbaruiRingkasan();
    });
    if (berhasil) toast("Ringkasan Tabe' sudah diperbarui");
  };

  return (
    <section className="pt-panel pt-panel--isi" aria-label="Ringkasan dari Tabe'">
      <div className="pt-ringkas__kepala">
        <img className="pt-dialog__lambang pt-maskot" src={maskot} alt="" />
        <div className="pt-ringkas__judul">
          <div className="pt-bagian__kepala pt-bagian__kepala--rapat">
            <h2 className="tl-teks-judul-3 pt-rapat">Ringkasan dari Tabe'</h2>
            <LabelAI />
          </div>
          <span className="tl-teks-label-reguler pt-redup">
            {data ? `${butir.length} kasus yang paling perlu perhatian, diperbarui ${tanggalJamWita(data.diperbarui)}` : 'Kasus yang paling perlu perhatian menurut Tabe\''}
          </span>
        </div>
        <div className="pt-ringkas__aksi">
          <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua" disabled={aksi.sibuk || !daring} onClick={() => void perbarui()}>
            <span className={aksi.sibuk ? 'pt-putar' : undefined} aria-hidden="true">
              <Ikon nama="muatUlang" />
            </span>
            <LabelSibuk sibuk={aksi.sibuk} biasa="Perbarui" proses="Memuat..." />
          </button>
          <a className="tl-tombol tl-tombol--sedang tl-tombol--kedua" href={hashRute({ menu: 'peta', id: null })}>
            <Ikon nama="lokasi" />
            Lihat di peta
          </a>
        </div>
      </div>

      {aksi.galat ? <PitaGalat judul="Ringkasan belum diperbarui" isi={aksi.galat} /> : null}

      {ringkasan.keadaan === 'memuat' ? (
        <div className="pt-ringkas__daftar" role="status" aria-label="Memuat ringkasan">
          <Kerangka bentuk="kotak" />
          <Kerangka bentuk="kotak" />
          <Kerangka bentuk="kotak" />
        </div>
      ) : null}
      {ringkasan.keadaan === 'galat' ? (
        <Keadaan ikon="peringatan" judul="Ringkasan belum bisa dimuat" isi="Periksa sambungan, lalu tekan Perbarui." />
      ) : null}
      {ringkasan.keadaan === 'siap' && butir.length === 0 ? (
        <Keadaan ikon="info" judul="Belum ada ringkasan" isi="Tekan Perbarui supaya Tabe' menyusun kasus yang paling perlu perhatian." />
      ) : null}
      {butir.length > 0 ? (
        <ol className="pt-ringkas__daftar">
          {butir.map((isi, i) => (
            <ButirRingkasan key={isi.id_kasus} nomor={i + 1} butir={isi} kasus={kasus.find((k) => k.id_kasus === isi.id_kasus)} padaBuka={padaBuka} />
          ))}
        </ol>
      ) : null}

      <p className="pt-catatan tl-teks-label-reguler pt-rapat">
        <Ikon nama="info" />
        Diurutkan Tabe' dari jumlah pelapor, lama aduan belum ditangani, risiko keselamatan, dan kedekatan dengan sekolah, pasar, atau rumah sakit. Petugas tetap yang memeriksa dan memutuskan.
      </p>
    </section>
  );
}
