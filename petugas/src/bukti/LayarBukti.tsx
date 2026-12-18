import { useEffect, useState } from 'react';
import type { Bukti, Kasus } from '@kontrak/tipe';
import type { Pantauan } from '../data/kait';
import { BATAS_BUKTI } from '../data/tipe';
import { Keadaan, Kerangka, LabelAI } from '../komponen/dasar';
import { Foto } from '../komponen/Foto';
import { Ikon } from '../komponen/Ikon';
import { KepalaHalaman } from '../kerangka/KepalaHalaman';
import { pesanGalat } from '../utilitas/galat';
import { useMenitIni } from '../utilitas/kait';
import { waktuRingkas } from '../utilitas/waktu';
import { RincianBukti } from './RincianBukti';
import { ringkasCek } from './ringkas-cek';

type Keputusan = Bukti['keputusan'];

const TAB: Array<{ kunci: Keputusan; label: string }> = [
  { kunci: 'menunggu', label: 'Menunggu dicek' },
  { kunci: 'disetujui', label: 'Disetujui' },
  { kunci: 'ditolak', label: 'Ditolak' },
];

interface PropLayar {
  bukti: Pantauan<Bukti[]>;
  kasus: Pantauan<Kasus[]>;
  daring: boolean;
  padaUlang(): void;
}

function ButirBukti({ bukti, kasus, terpilih, kini, padaPilih }: { bukti: Bukti; kasus: Kasus | undefined; terpilih: boolean; kini: number; padaPilih(): void }) {
  const ringkas = ringkasCek(bukti.cek);
  return (
    <li>
      <button type="button" className="pt-butir" aria-current={terpilih ? 'true' : undefined} onClick={padaPilih}>
        <Foto alamat={bukti.foto} alt={`Foto bukti kasus ${bukti.id_kasus}`} bentuk="kecil" />
        <span className="pt-butir__isi">
          <span className="pt-butir__atas tl-teks-label">
            <span className="pt-redup">{bukti.id_kasus}</span>
            <span className="pt-redup">{waktuRingkas(bukti.waktu, kini)}</span>
          </span>
          <span className="tl-teks-isi-sedang-tebal pt-butir__judul">{kasus?.judul_usulan || `Kasus ${bukti.id_kasus}`}</span>
          {kasus ? (
            <span className="tl-teks-label-reguler pt-redup">
              {kasus.nama_jalan}, Kel. {kasus.kelurahan}
            </span>
          ) : null}
          <span className="pt-butir__chip">
            <span className={ringkas.lulusSemua ? 'tl-chip pt-chip--cocok' : 'tl-chip tl-chip--darurat'}>
              <Ikon nama={ringkas.lulusSemua ? 'centangBulat' : 'peringatan'} ukuran={16} />
              {ringkas.teks}
            </span>
            <LabelAI lembut />
          </span>
        </span>
      </button>
    </li>
  );
}

export function LayarBukti({ bukti, kasus, daring, padaUlang }: PropLayar) {
  const [tab, setTab] = useState<Keputusan>('menunggu');
  const [idPilih, setIdPilih] = useState<string | null>(null);
  const kini = useMenitIni();

  const semua = bukti.keadaan === 'siap' ? bukti.data : [];
  const daftarKasus = kasus.keadaan === 'siap' ? kasus.data : [];
  const cariKasus = (id: string) => daftarKasus.find((k) => k.id_kasus === id);
  const tampil = semua.filter((b) => b.keputusan === tab);
  const idPertama = tampil[0]?.id_bukti ?? null;
  // Pilihan dikunci ke satu bukti, supaya rinciannya tetap tampil (berikut pesan galatnya)
  // walau keputusannya baru saja berubah dan butirnya pindah tab.
  useEffect(() => {
    if (idPilih === null && idPertama !== null) setIdPilih(idPertama);
  }, [idPilih, idPertama]);
  const terpilih = semua.find((b) => b.id_bukti === idPilih) ?? null;

  return (
    <>
      <KepalaHalaman
        judul="Bukti penanganan"
        tab={TAB.map((t) => ({ ...t, jumlah: bukti.keadaan === 'siap' ? semua.filter((b) => b.keputusan === t.kunci).length : undefined }))}
        tabAktif={tab}
        padaTab={(baru) => {
          setTab(baru);
          setIdPilih(null);
        }}
        daring={daring}
        padaCobaLagi={padaUlang}
      />
      <div className="pt-dua-kolom">
        <section className="pt-panel pt-panel--daftar" aria-label="Bukti masuk">
          {bukti.keadaan === 'memuat' ? (
            <div className="pt-daftar pt-daftar--kerangka" role="status" aria-label="Memuat bukti">
              <Kerangka bentuk="kotak" />
              <Kerangka bentuk="kotak" />
              <Kerangka bentuk="kotak" />
            </div>
          ) : null}
          {bukti.keadaan === 'galat' ? (
            <Keadaan ikon="peringatan" judul="Bukti belum bisa dimuat" isi={pesanGalat(bukti.galat, 'Data tidak bisa dibaca. Periksa sambungan, lalu coba lagi.')}>
              <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua" onClick={padaUlang}>
                Coba lagi
              </button>
            </Keadaan>
          ) : null}
          {bukti.keadaan === 'siap' && tampil.length === 0 ? (
            <Keadaan ikon="centangBulat" nada="baik" judul="Tidak ada bukti di sini" isi="Bukti muncul setelah petugas lapangan memotret hasil penanganan." />
          ) : null}
          {tampil.length > 0 ? (
            <>
              <div className="pt-panel__kepala">
                <h2 className="tl-teks-judul-3 pt-rapat">Bukti masuk</h2>
                <span className="tl-teks-label-reguler pt-redup">Terbaru dulu</span>
              </div>
              <ul className="pt-daftar">
                {tampil.map((b) => (
                  <ButirBukti key={b.id_bukti} bukti={b} kasus={cariKasus(b.id_kasus)} terpilih={b.id_bukti === terpilih?.id_bukti} kini={kini} padaPilih={() => setIdPilih(b.id_bukti)} />
                ))}
              </ul>
              {semua.length >= BATAS_BUKTI ? (
                <p className="tl-teks-label-reguler pt-redup pt-daftar__catatan" role="note">
                  Menampilkan {BATAS_BUKTI} bukti terbaru. Bukti yang lebih lama tidak ikut terhitung di sini.
                </p>
              ) : null}
            </>
          ) : null}
        </section>

        <section className="pt-panel pt-panel--rincian" aria-label="Rincian bukti">
          {bukti.keadaan === 'memuat' ? (
            <div className="pt-rincian__kerangka" role="status" aria-label="Memuat rincian bukti">
              <Kerangka bentuk="judul" />
              <Kerangka bentuk="foto" />
            </div>
          ) : null}
          {bukti.keadaan !== 'memuat' && !terpilih ? (
            <Keadaan ikon="gambar" judul="Belum ada bukti yang dipilih" isi="Foto sebelum dan sesudah serta hasil pemeriksaan Tabe' tampil di sini." />
          ) : null}
          {terpilih ? <RincianBukti key={terpilih.id_bukti} bukti={terpilih} kasus={cariKasus(terpilih.id_kasus)} daring={daring} /> : null}
        </section>
      </div>
    </>
  );
}
