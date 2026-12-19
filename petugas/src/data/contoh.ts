/** Menyusun keadaan awal simpanan tiruan dari bahan di contoh-bahan.ts. */
import type { Aduan, Bukti, Jejak, Kasus, Ringkasan, Status } from '@kontrak/tipe';
import { URUTAN_STATUS } from '@kontrak/tipe';
import { isoWita } from '../utilitas/waktu';
import { BAHAN_BUKTI, BAHAN_KASUS } from './contoh-bahan';
import type { BahanAduan, BahanBukti, BahanKasus } from './contoh-bahan';
import { AWALAN_TIRUAN } from './gambar-contoh';

export interface KeadaanTiruan {
  kasus: Kasus[];
  aduan: Aduan[];
  jejak: Record<string, Jejak[]>;
  bukti: Bukti[];
  ringkasan: Ringkasan | null;
}

const MENIT = 60_000;

const idAduan = (kode: string): string => `a_${kode.slice(3)}`;
const fotoAduan = (b: BahanAduan): string[] => Array.from({ length: b.foto }, (_, i) => `${AWALAN_TIRUAN}${b.kode}-${i + 1}`);

function susunAduan(k: BahanKasus, b: BahanAduan, kini: number): Aduan {
  return {
    id_aduan: idAduan(b.kode),
    kode_lacak: b.kode,
    id_kasus: k.id,
    judul: b.judul,
    detail: b.detail,
    kategori: k.kategori,
    detail_alamat: b.detailAlamat,
    // Aduan ketik di data contoh memakai lokasi yang disebut warga, supaya tanda "Lokasi dari warga" ikut teruji.
    lokasi: { lintang: k.lintang, bujur: k.bujur, sumber: b.kanal === 'ketik' ? 'disebut_warga' : 'gps', nama_jalan: k.jalan, kelurahan: k.kelurahan, kecamatan: k.kecamatan },
    geohash: '',
    foto: fotoAduan(b),
    kanal: b.kanal,
    ...(k.kerusakan && b.foto > 0 ? { tingkat_kerusakan: k.kerusakan } : {}),
    ...(b.kontak ? { kontak_pelapor: b.kontak } : {}),
    ...(b.disamarkan ? { disamarkan: b.disamarkan } : {}),
    waktu: isoWita(new Date(kini - b.menitLalu * MENIT)),
  };
}

/** Waktu tiap tahap yang sudah dilewati, mundur dari aduan terbaru. */
function waktuTahap(status: Status, awal: number, akhir: number): Kasus['waktu_status'] {
  const lewat = URUTAN_STATUS.slice(0, URUTAN_STATUS.indexOf(status) + 1);
  const langkah = lewat.length > 1 ? (akhir - awal) / (lewat.length - 1) : 0;
  return lewat.reduce<Kasus['waktu_status']>(
    (hasil, tahap, i) => ({ ...hasil, [tahap]: isoWita(new Date(awal + langkah * i)) }),
    {},
  );
}

function susunKasus(k: BahanKasus, kini: number): Kasus {
  const menit = k.aduan.map((a) => a.menitLalu);
  const awal = kini - Math.max(...menit) * MENIT;
  const akhir = kini - Math.min(...menit) * MENIT * (k.status === 'diterima' ? 1 : 0.5);
  return {
    id_kasus: k.id,
    status: k.status,
    kategori: k.kategori,
    judul_usulan: k.judul,
    kategori_usulan: k.kategori,
    titik: { lintang: k.lintang, bujur: k.bujur },
    geohash: '',
    nama_jalan: k.jalan,
    kelurahan: k.kelurahan,
    kecamatan: k.kecamatan,
    jumlah_pelapor: k.aduan.length,
    id_aduan: k.aduan.map((a) => idAduan(a.kode)),
    ...(k.mendesak ? { tingkat_mendesak: k.mendesak } : {}),
    ...(k.alasan ? { alasan_mendesak: k.alasan } : {}),
    ...(k.kerusakan ? { tingkat_kerusakan: k.kerusakan } : {}),
    foto: k.aduan.flatMap(fotoAduan),
    ...(k.tanpaSaran ? { tanpa_saran_agen: true } : {}),
    waktu_dibuat: isoWita(new Date(awal)),
    waktu_diubah: isoWita(new Date(akhir)),
    waktu_status: waktuTahap(k.status, awal, akhir),
  };
}

function susunJejak(k: BahanKasus, kini: number): Jejak[] {
  if (k.tanpaSaran) return [];
  const mulai = kini - Math.min(...k.aduan.map((a) => a.menitLalu)) * MENIT + 4_000;
  const gabung = k.aduan.length > 1;
  const langkah: Array<Omit<Jejak, 'urutan' | 'waktu'>> = [
    { alat: 'baca_aduan', langkah: 'Membaca isi aduan', ringkasan_masukan: `Aduan ${k.aduan[0]?.kode ?? ''}`, hasil: `Masalah: ${k.kategori}`, alasan: 'Cerita pelapor cocok dengan kategori ini.', lama_ms: 900 },
    { alat: 'cari_kasus_serupa', langkah: 'Mencari aduan serupa', ringkasan_masukan: `${k.kategori} di sekitar ${k.jalan}`, hasil: gabung ? `${k.aduan.length - 1} aduan serupa dalam 100 m` : 'Tidak ada aduan serupa di dekatnya', alasan: gabung ? 'Kategori sama, jarak dekat, dan ceritanya mirip.' : 'Belum ada kasus aktif berkategori sama dalam 100 m.', lama_ms: 1400 },
    { alat: gabung ? 'gabung_ke_kasus' : 'buat_kasus', langkah: gabung ? 'Menggabungkan ke satu kasus' : 'Membuat kasus baru', ringkasan_masukan: k.id, hasil: gabung ? `Kasus ${k.id} berisi ${k.aduan.length} pelapor` : `Kasus ${k.id} dibuat`, alasan: gabung ? 'Supaya petugas menangani satu kasus, bukan beberapa aduan terpisah.' : 'Aduan ini berdiri sendiri.', lama_ms: 600 },
    { alat: 'nilai_urgensi', langkah: 'Menilai tingkat mendesak', ringkasan_masukan: `${k.aduan.length} pelapor`, hasil: `Mendesak: ${k.mendesak ?? 'belum dinilai'}`, alasan: k.alasan ?? '', lama_ms: 1100 },
    { alat: 'susun_usulan', langkah: 'Menyusun usulan judul dan kategori', ringkasan_masukan: k.kategori, hasil: k.judul, alasan: 'Judul memuat jumlah pelapor, masalah, dan nama jalan.', lama_ms: 800 },
  ];
  return langkah.map((l, i) => ({ ...l, urutan: i + 1, waktu: isoWita(new Date(mulai + i * 1_500)) }));
}

function susunBukti(b: BahanBukti, kini: number): Bukti {
  const kasus = BAHAN_KASUS.find((k) => k.id === b.idKasus);
  return {
    id_bukti: b.id,
    id_kasus: b.idKasus,
    foto: `${AWALAN_TIRUAN}${kasus?.aduan[0]?.kode ?? b.id}-1:sesudah`,
    titik: { lintang: kasus?.lintang ?? 0, bujur: kasus?.bujur ?? 0 },
    waktu: isoWita(new Date(kini - b.menitLalu * MENIT)),
    cek: {
      lokasi: { lulus: b.lokasiLulus, jarak_m: b.jarak, keterangan: `${b.jarak} m dari titik aduan` },
      waktu: { lulus: true, keterangan: 'Diambil setelah aduan diteruskan' },
      kemiripan: b.kemiripan,
    },
    keputusan: b.keputusan,
  };
}

const BOBOT = { tinggi: 3, sedang: 2, rendah: 1 } as const;

/** Paling banyak lima kasus aktif, yang paling mendesak dan paling banyak pelapor dulu. */
export function susunRingkasan(kasus: Kasus[], kini: number): Ringkasan {
  const nilai = (k: Kasus): number => (k.tingkat_mendesak ? BOBOT[k.tingkat_mendesak] : 0) * 10 + k.jumlah_pelapor;
  const butir = kasus
    .filter((k) => k.status !== 'selesai')
    .slice()
    .sort((a, b) => nilai(b) - nilai(a))
    .slice(0, 5)
    .map((k) => ({
      id_kasus: k.id_kasus,
      judul: k.judul_usulan,
      alasan: k.alasan_mendesak ?? 'Belum dinilai Tabe\', perlu dilihat petugas.',
    }));
  return { diperbarui: isoWita(new Date(kini)), butir };
}

export function keadaanAwal(kini: number = Date.now()): KeadaanTiruan {
  const kasus = BAHAN_KASUS.map((k) => susunKasus(k, kini));
  return {
    kasus,
    aduan: BAHAN_KASUS.flatMap((k) => k.aduan.map((a) => susunAduan(k, a, kini))),
    jejak: Object.fromEntries(BAHAN_KASUS.map((k) => [k.id, susunJejak(k, kini)])),
    bukti: BAHAN_BUKTI.map((b) => susunBukti(b, kini)),
    ringkasan: susunRingkasan(kasus, kini - 45 * MENIT),
  };
}
