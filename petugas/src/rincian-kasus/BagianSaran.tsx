import type { ReactNode } from 'react';
import daftarKategori from '@data/kategori-lontara.json';
import { BATAS } from '@kontrak/tipe';
import type { Kasus } from '@kontrak/tipe';
import type { UbahanTeruskan } from '../api';
import { BatangTingkat, LABEL_TINGKAT, LabelAI } from '../komponen/dasar';
import { Ikon } from '../komponen/Ikon';

const KATEGORI: string[] = daftarKategori.kategori;

function BarisSaran({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="pt-saran__baris">
      <span className="tl-teks-label-reguler pt-redup">{label}</span>
      {children}
    </div>
  );
}

/** Taksiran Tabe' untuk kasus ini. Tidak dirender untuk kasus `tanpa_saran_agen`. */
export function HasilPemeriksaan({ kasus }: { kasus: Kasus }) {
  return (
    <section aria-label="Hasil pemeriksaan Tabe'">
      <div className="pt-bagian__kepala">
        <h3 className="tl-teks-isi-sedang-tebal pt-rapat">Hasil pemeriksaan Tabe'</h3>
        <LabelAI />
      </div>
      <div className="pt-saran">
        <BarisSaran label="Kategori">
          <span className="tl-teks-isi-sedang-tebal">{kasus.kategori_usulan}</span>
        </BarisSaran>
        <BarisSaran label="Wilayah">
          <span className="tl-teks-isi-sedang-tebal">
            {kasus.kelurahan}, {kasus.kecamatan}
          </span>
        </BarisSaran>
        <BarisSaran label="Tingkat mendesak">
          {kasus.tingkat_mendesak ? (
            <span className="pt-saran__tingkat tl-teks-isi-sedang-tebal">
              <BatangTingkat tingkat={kasus.tingkat_mendesak} />
              {LABEL_TINGKAT[kasus.tingkat_mendesak]}
            </span>
          ) : (
            <span className="tl-teks-isi pt-redup">Belum dinilai</span>
          )}
          {kasus.alasan_mendesak ? <span className="tl-teks-label-reguler pt-redup">{kasus.alasan_mendesak}</span> : null}
        </BarisSaran>
        {kasus.tingkat_kerusakan ? (
          <BarisSaran label="Tingkat kerusakan dari foto">
            <span className="pt-saran__tingkat tl-teks-isi-sedang-tebal">
              <BatangTingkat tingkat={kasus.tingkat_kerusakan} />
              {LABEL_TINGKAT[kasus.tingkat_kerusakan]}
            </span>
          </BarisSaran>
        ) : null}
        <BarisSaran label="Gabungan">
          <span className="tl-teks-isi-sedang-tebal">
            {kasus.jumlah_pelapor > 1 ? `${kasus.jumlah_pelapor} aduan digabung menjadi satu kasus` : 'Satu aduan, tidak digabung'}
          </span>
        </BarisSaran>
      </div>
    </section>
  );
}

export function TanpaSaran() {
  return (
    <section className="pt-catatan" aria-label="Tanpa saran Tabe'">
      <Ikon nama="info" />
      <p className="tl-teks-isi pt-rapat">
        Tabe' belum memberi saran untuk kasus ini. Periksa cerita pelapor, lalu isi sendiri judul dan kategorinya di bawah.
      </p>
    </section>
  );
}

interface PropIsian {
  kasus: Kasus;
  ubahan: UbahanTeruskan;
  terkunci: boolean;
  padaUbahan(ubahan: UbahanTeruskan): void;
}

/** Judul dan kategori yang ikut ke paket Lontara+. Awalnya usulan Tabe', petugas boleh membetulkan. */
export function IsianLontara({ kasus, ubahan, terkunci, padaUbahan }: PropIsian) {
  const judul = ubahan.judul ?? kasus.judul_usulan;
  const kategori = ubahan.kategori ?? kasus.kategori_usulan;
  const dikenal = KATEGORI.includes(kategori);
  const diubah = judul !== kasus.judul_usulan || kategori !== kasus.kategori_usulan;

  return (
    <section className="pt-lontara" aria-label="Isian untuk Lontara+">
      <div className="pt-bagian__kepala">
        <h3 className="tl-teks-label-tebal pt-rapat">Untuk form Lontara+</h3>
        {kasus.tanpa_saran_agen ? (
          <span className="tl-teks-label-reguler pt-redup">Diisi petugas</span>
        ) : (
          <span className="pt-lontara__asal tl-teks-label-reguler pt-redup">
            {diubah ? 'Sudah Anda betulkan' : "Usulan Tabe', bisa diubah"}
            {diubah ? null : <LabelAI />}
          </span>
        )}
      </div>
      <label className="pt-isian">
        <span className="tl-teks-label">Judul aduan</span>
        <input
          className="pt-isian__kotak tl-teks-isi-sedang"
          type="text"
          value={judul}
          maxLength={BATAS.judul}
          disabled={terkunci}
          onChange={(kejadian) => padaUbahan({ ...ubahan, judul: kejadian.target.value })}
        />
        <span className="tl-teks-keterangan pt-redup">
          {judul.length} dari {BATAS.judul} karakter
        </span>
      </label>
      <label className="pt-isian">
        <span className="tl-teks-label">Kategori Lontara+</span>
        <select
          className="pt-isian__kotak tl-teks-isi-sedang"
          value={dikenal ? kategori : ''}
          disabled={terkunci}
          onChange={(kejadian) => padaUbahan({ ...ubahan, kategori: kejadian.target.value })}
        >
          {dikenal ? null : <option value="">Pilih kategori</option>}
          {KATEGORI.map((nama) => (
            <option key={nama} value={nama}>
              {nama}
            </option>
          ))}
        </select>
      </label>
      {diubah && !terkunci ? (
        <button type="button" className="pt-tautan tl-teks-label" onClick={() => padaUbahan({})}>
          Kembalikan ke usulan awal
        </button>
      ) : null}
      <p className="pt-keterangan tl-teks-label-reguler pt-rapat">
        <Ikon nama="kamera" ukuran={16} />
        Tautan kirim bukti ikut di akhir detail aduan.
      </p>
    </section>
  );
}

/** true bila judul dan kategori sah untuk dikirim ke server. */
export function ubahanSah(kasus: Kasus, ubahan: UbahanTeruskan): boolean {
  const judul = (ubahan.judul ?? kasus.judul_usulan).trim();
  return judul !== '' && judul.length <= BATAS.judul && KATEGORI.includes(ubahan.kategori ?? kasus.kategori_usulan);
}
