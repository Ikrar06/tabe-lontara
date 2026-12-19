import { useEffect, useMemo, useState } from 'react';
import { LABEL_STATUS, URUTAN_STATUS } from '@kontrak/tipe';
import type { Kasus, Status } from '@kontrak/tipe';
import type { UbahanTeruskan } from '../api';
import type { Pantauan } from '../data/kait';
import { BATAS_KASUS } from '../data/tipe';
import { Keadaan, Kerangka } from '../komponen/dasar';
import { Ikon } from '../komponen/Ikon';
import { useToast } from '../komponen/Toast';
import { KepalaHalaman } from '../kerangka/KepalaHalaman';
import { PanelRincian } from '../rincian-kasus/PanelRincian';
import { namaBerkasCsv, susunCsvKasus, unduhCsv } from '../utilitas/csv';
import { pesanGalat } from '../utilitas/galat';
import { useMenitIni } from '../utilitas/kait';
import { DaftarKasus } from './DaftarKasus';
import type { Urutan } from './DaftarKasus';
import { hitungPerStatus, saringKasus } from './saring';

interface PropLayar {
  kasus: Pantauan<Kasus[]>;
  idTerpilih: string | null;
  daring: boolean;
  padaPilih(id: string | null): void;
  padaUlang(): void;
}

function KerangkaDaftar() {
  return (
    <div className="pt-daftar pt-daftar--kerangka" aria-label="Memuat daftar aduan" role="status">
      {[1, 2, 3, 4, 5].map((n) => (
        <div key={n} className="pt-butir pt-butir--kerangka">
          <Kerangka bentuk="kotak" />
          <span className="pt-butir__isi">
            <Kerangka lebar="pendek" />
            <Kerangka bentuk="judul" />
            <Kerangka lebar="separuh" />
          </span>
        </div>
      ))}
    </div>
  );
}

export function LayarAduanMasuk({ kasus, idTerpilih, daring, padaPilih, padaUlang }: PropLayar) {
  const [tab, setTab] = useState<Status>('diterima');
  const [urutan, setUrutan] = useState<Urutan>('terbaru');
  const [cari, setCari] = useState('');
  const [ubahan, setUbahan] = useState<Record<string, UbahanTeruskan>>({});
  const kini = useMenitIni();
  const toast = useToast();

  const semua = kasus.keadaan === 'siap' ? kasus.data : [];
  const terpilih = semua.find((k) => k.id_kasus === idTerpilih) ?? null;
  const statusTerpilih = terpilih?.status;

  // Tab mengikuti kasus yang dipilih, juga saat statusnya berubah, supaya kasus itu tetap terlihat di daftar.
  useEffect(() => {
    if (statusTerpilih) setTab(statusTerpilih);
  }, [statusTerpilih, idTerpilih]);

  const jumlah = useMemo(() => hitungPerStatus(semua), [semua]);
  const tampil = useMemo(() => saringKasus(semua, tab, cari, urutan), [semua, tab, cari, urutan]);
  const posisi = tampil.findIndex((k) => k.id_kasus === idTerpilih);

  // Ekspor semua kasus yang sedang dimuat (semua status), bukan hanya tab yang terbuka.
  const unduh = () => {
    if (semua.length === 0) return;
    unduhCsv(susunCsvKasus(semua), namaBerkasCsv());
    toast(`${semua.length} kasus diunduh sebagai CSV`);
  };

  const gantiTab = (baru: Status) => {
    setTab(baru);
    padaPilih(null);
  };

  return (
    <>
      <KepalaHalaman
        judul="Aduan masuk"
        tab={URUTAN_STATUS.map((s) => ({ kunci: s, label: LABEL_STATUS[s], jumlah: kasus.keadaan === 'siap' ? jumlah[s] : undefined }))}
        tabAktif={tab}
        padaTab={gantiTab}
        cari={{ nilai: cari, petunjuk: 'Cari nomor kasus atau nama jalan', padaUbah: setCari }}
        daring={daring}
        padaCobaLagi={padaUlang}
        aksi={
          <button type="button" className="pt-kepala__unduh tl-teks-label-tebal" onClick={unduh} disabled={kasus.keadaan !== 'siap' || semua.length === 0}>
            <Ikon nama="unduh" ukuran={20} />
            Unduh CSV
          </button>
        }
      />
      <div className="pt-dua-kolom">
        <section className="pt-panel pt-panel--daftar" aria-label="Daftar aduan">
          {kasus.keadaan === 'memuat' ? <KerangkaDaftar /> : null}
          {kasus.keadaan === 'galat' ? (
            <Keadaan ikon="peringatan" judul="Daftar aduan belum bisa dimuat" isi={pesanGalat(kasus.galat, 'Data tidak bisa dibaca. Periksa sambungan, lalu coba lagi.')}>
              <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua" onClick={padaUlang}>
                Coba lagi
              </button>
            </Keadaan>
          ) : null}
          {kasus.keadaan === 'siap' && tampil.length > 0 ? (
            <DaftarKasus kasus={tampil} idTerpilih={idTerpilih} kini={kini} urutan={urutan} padaUrutan={setUrutan} padaPilih={padaPilih} />
          ) : null}
          {semua.length >= BATAS_KASUS ? (
            <p className="tl-teks-label-reguler pt-redup pt-daftar__catatan" role="note">
              Menampilkan {BATAS_KASUS} kasus yang terakhir berubah. Kasus yang lebih lama tidak ikut terhitung di sini.
            </p>
          ) : null}
          {kasus.keadaan === 'siap' && tampil.length === 0 && tab === 'diterima' && cari.trim() === '' ? (
            <Keadaan ikon="centangBulat" nada="baik" judul="Semua aduan baru sudah diperiksa" isi="Aduan baru muncul di sini begitu warga mengirim.">
              <button type="button" className="tl-tombol tl-tombol--sedang tl-tombol--kedua" onClick={() => gantiTab('diperiksa')}>
                Lihat yang sedang diperiksa
              </button>
            </Keadaan>
          ) : null}
          {kasus.keadaan === 'siap' && tampil.length === 0 && !(tab === 'diterima' && cari.trim() === '') ? (
            <Keadaan
              ikon="centangBulat"
              nada="baik"
              judul={cari.trim() === '' ? `Tidak ada kasus berstatus ${LABEL_STATUS[tab]}` : 'Tidak ada yang cocok'}
              isi={cari.trim() === '' ? 'Kasus pindah ke sini setelah statusnya diubah.' : 'Coba kata lain, atau hapus kata cari.'}
            />
          ) : null}
        </section>

        <section className="pt-panel pt-panel--rincian" aria-label="Rincian kasus">
          {kasus.keadaan === 'memuat' ? (
            <div className="pt-rincian__kerangka" role="status" aria-label="Memuat rincian">
              <Kerangka lebar="pendek" />
              <Kerangka bentuk="judul" />
              <Kerangka bentuk="foto" />
              <Kerangka bentuk="foto" />
            </div>
          ) : null}
          {kasus.keadaan !== 'memuat' && !terpilih ? (
            <Keadaan ikon="aduan" judul="Belum ada aduan yang dipilih" isi="Rincian aduan, bukti warga, dan hasil pemeriksaan Tabe' tampil di sini." />
          ) : null}
          {terpilih ? (
            <PanelRincian
              key={terpilih.id_kasus}
              kasus={terpilih}
              ubahan={ubahan[terpilih.id_kasus] ?? {}}
              padaUbahan={(baru) => setUbahan((lama) => ({ ...lama, [terpilih.id_kasus]: baru }))}
              daring={daring}
              sebelum={posisi > 0 ? () => padaPilih(tampil[posisi - 1]?.id_kasus ?? null) : undefined}
              berikut={posisi >= 0 && posisi < tampil.length - 1 ? () => padaPilih(tampil[posisi + 1]?.id_kasus ?? null) : undefined}
              padaBuka={padaPilih}
            />
          ) : null}
        </section>
      </div>
    </>
  );
}
