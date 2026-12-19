import { Suspense, lazy, useState } from 'react';
import type { Kasus } from '@kontrak/tipe';
import type { Pantauan } from '../data/kait';
import { Keadaan, Kerangka, LabelAI } from '../komponen/dasar';
import { KepalaHalaman } from '../kerangka/KepalaHalaman';
import { cocokKata } from '../aduan-masuk/saring';
import { PETA_TERSEDIA } from '../lingkungan';
import { pesanGalat } from '../utilitas/galat';
import { DaftarKecamatan } from './DaftarKecamatan';
import { RingkasKasus } from './RingkasKasus';

const PetaGoogle = lazy(() => import('./PetaGoogle'));

type Saringan = 'aktif' | 'mendesak' | 'selesai';

const SARING: Record<Saringan, (k: Kasus) => boolean> = {
  aktif: (k) => k.status !== 'selesai',
  mendesak: (k) => k.status !== 'selesai' && k.tingkat_mendesak === 'tinggi',
  selesai: (k) => k.status === 'selesai',
};

const TAB: Array<{ kunci: Saringan; label: string }> = [
  { kunci: 'aktif', label: 'Kasus aktif' },
  { kunci: 'mendesak', label: 'Mendesak tinggi' },
  { kunci: 'selesai', label: 'Selesai' },
];

interface PropLayar {
  kasus: Pantauan<Kasus[]>;
  daring: boolean;
  padaPeriksa(id: string): void;
  padaUlang(): void;
}

export function LayarPeta({ kasus, daring, padaPeriksa, padaUlang }: PropLayar) {
  const [saringan, setSaringan] = useState<Saringan>('aktif');
  const [idPilih, setIdPilih] = useState<string | null>(null);
  const [petaGagal, setPetaGagal] = useState(false);
  const [cari, setCari] = useState('');

  const semua = kasus.keadaan === 'siap' ? kasus.data : [];
  const kata = cari.trim().toLowerCase();
  const tampil = semua.filter((k) => SARING[saringan](k) && cocokKata(k, kata));
  const terpilih = tampil.find((k) => k.id_kasus === idPilih) ?? null;
  const pakaiPeta = PETA_TERSEDIA && !petaGagal;

  return (
    <>
      <KepalaHalaman
        judul="Peta kasus"
        tab={TAB.map((t) => ({ ...t, jumlah: kasus.keadaan === 'siap' ? semua.filter(SARING[t.kunci]).length : undefined }))}
        tabAktif={saringan}
        padaTab={(baru) => {
          setSaringan(baru);
          setIdPilih(null);
        }}
        cari={{ nilai: cari, petunjuk: 'Cari kasus, jalan, atau kelurahan', padaUbah: setCari }}
        daring={daring}
        padaCobaLagi={padaUlang}
      />
      <div className="pt-dua-kolom pt-dua-kolom--peta">
        <section className="pt-panel pt-panel--peta" aria-label="Peta kasus">
          {kasus.keadaan === 'memuat' ? (
            <div className="pt-kecamatan" role="status" aria-label="Memuat kasus">
              <Kerangka bentuk="kotak" />
              <Kerangka bentuk="kotak" />
              <Kerangka bentuk="kotak" />
            </div>
          ) : null}
          {kasus.keadaan === 'galat' ? (
            <Keadaan ikon="peringatan" judul="Kasus belum bisa dimuat" isi={pesanGalat(kasus.galat, 'Data tidak bisa dibaca. Periksa sambungan, lalu coba lagi.')}>
              <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua" onClick={padaUlang}>
                Coba lagi
              </button>
            </Keadaan>
          ) : null}
          {kasus.keadaan === 'siap' && tampil.length === 0 ? (
            kata === '' ? (
              <Keadaan ikon="peta" judul="Tidak ada kasus di saringan ini" isi="Pilih saringan lain di atas untuk melihat kasus lainnya." />
            ) : (
              <Keadaan ikon="cari" judul="Tidak ada yang cocok" isi="Coba kata lain, atau hapus kata cari." />
            )
          ) : null}
          {kasus.keadaan === 'siap' && tampil.length > 0 && saringan === 'mendesak' ? (
            <p className="tl-teks-label-reguler pt-redup pt-daftar__catatan" role="note">
              Tingkat mendesak dinilai Tabe' <LabelAI lembut />
            </p>
          ) : null}
          {kasus.keadaan === 'siap' && tampil.length > 0 && pakaiPeta ? (
            <Suspense fallback={<div className="tl-kerangka pt-peta__kerangka" role="status" aria-label="Memuat peta" />}>
              <div className="pt-peta">
                <ul className="pt-peta__legenda tl-teks-label" aria-label="Keterangan peta">
                  <li className="pt-peta__tanda pt-peta__tanda--dipilih">Dipilih</li>
                  <li className="pt-peta__tanda">Aktif</li>
                  <li className="pt-peta__tanda pt-peta__tanda--selesai">Selesai</li>
                  <li className="pt-peta__angka pt-redup">Angka: jumlah pelapor</li>
                </ul>
                <PetaGoogle kasus={tampil} idTerpilih={idPilih} padaPilih={setIdPilih} padaGagal={() => setPetaGagal(true)} />
              </div>
            </Suspense>
          ) : null}
          {kasus.keadaan === 'siap' && tampil.length > 0 && !pakaiPeta ? <DaftarKecamatan kasus={tampil} idTerpilih={idPilih} padaPilih={setIdPilih} /> : null}
        </section>

        <section className="pt-panel pt-panel--ringkas" aria-label="Ringkasan kasus">
          {terpilih ? (
            <RingkasKasus key={terpilih.id_kasus} kasus={terpilih} padaTutup={() => setIdPilih(null)} padaPeriksa={padaPeriksa} />
          ) : (
            <Keadaan ikon="lokasi" judul="Pilih satu kasus" isi="Tekan titik atau baris kasus untuk melihat ringkasannya." />
          )}
        </section>
      </div>
    </>
  );
}
