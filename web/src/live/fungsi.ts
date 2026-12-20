import type { HasilLokasi, KartuAduan } from '@kontrak/tipe';
import { gabungIsian } from '../keadaan/bersihkan';
import { cocokkanKategori } from '../keadaan/kategori';
import { samarkan } from '../keadaan/samarkan';

/**
 * Penangan fungsi sesi Live (deklarasi di docs/INSTRUKSI-SISTEM-TABE.md). Argumen dari model adalah
 * data yang belum dipercaya: setiap isian diperiksa ulang dengan pemeriksa yang sama dengan jalur
 * ketik (keadaan/bersihkan.ts), sehingga kategori di luar 47 nama ditolak, teks dipotong sesuai
 * batas kontrak, dan data pribadi disamarkan sebelum masuk kartu.
 *
 * Fungsi ini tidak memanggil jaringan dan tidak mengubah kartu yang diberikan. Ia async supaya
 * ambil_gambar bisa menunggu bingkai kamera lewat konteks.ambilGambar.
 */

/** Isian yang boleh diisi model lewat isi_aduan. Foto, lokasi, dukungan, dan taksiran foto tidak. */
const ISIAN_MODEL = ['judul', 'detail', 'kategori', 'detail_alamat', 'kontak_pelapor'] as const;
const ISIAN_TEKS = ['judul', 'detail', 'detail_alamat'] as const;

const BELUM_TERSEDIA = 'Belum tersedia di aplikasi.';

export type JawabanFungsi = { output: Record<string, unknown> } | { error: string };

export interface HasilFungsi {
  /** Kartu baru bila ada isian yang berubah. */
  kartu?: KartuAduan;
  /** Data URL bingkai dari ambil_gambar. Layar yang menaruhnya di kartu, bukan model. */
  gambar?: string;
  jawaban: JawabanFungsi;
}

export interface KonteksFungsi {
  kartu: KartuAduan;
  /** Lokasi dari GPS perangkat yang diberikan layar saat sesi dimulai. */
  lokasi_awal?: HasilLokasi;
  /** Mengambil satu bingkai kamera sebagai data URL JPEG; undefined bila kamera tidak menyala. Ada setelah B1. */
  ambilGambar?: () => Promise<string | undefined>;
}

const objek = (masukan: unknown): Record<string, unknown> | undefined =>
  typeof masukan === 'object' && masukan !== null && !Array.isArray(masukan) ? (masukan as Record<string, unknown>) : undefined;

function isiAduan(argumen: Record<string, unknown>, kartu: KartuAduan): HasilFungsi {
  const masuk = Object.fromEntries(ISIAN_MODEL.filter((nama) => nama in argumen).map((nama) => [nama, argumen[nama]]));
  if (Object.keys(masuk).length === 0) return { jawaban: { error: 'Tidak ada isian yang dikenali.' } };

  const catatan: string[] = [];
  if ('kategori' in masuk && !cocokkanKategori(masuk.kategori)) {
    catatan.push('Kategori tidak ada di daftar resmi dan tidak dicatat. Pilih salah satu nama dari daftar.');
  }
  const adaDataPribadi = ISIAN_TEKS.some((nama) => typeof masuk[nama] === 'string' && samarkan(masuk[nama]).jenis.length > 0);
  if (adaDataPribadi) catatan.push('Data pribadi tidak dicatat di kartu.');

  const baru = gabungIsian(kartu, masuk);
  const tercatat = ISIAN_MODEL.filter((nama) => baru[nama] !== kartu[nama]);
  return {
    ...(tercatat.length > 0 ? { kartu: baru } : {}),
    jawaban: { output: { tercatat, ...(catatan.length > 0 ? { catatan } : {}) } },
  };
}

function setelLokasi(argumen: Record<string, unknown>, konteks: KonteksFungsi): HasilFungsi {
  // Titik dari model tidak dipakai. Untuk "gps", titik diambil dari lokasi awal perangkat yang diberikan layar.
  if (argumen.sumber === 'gps' && konteks.lokasi_awal) {
    const { lintang, bujur, nama_jalan, kelurahan, kecamatan } = konteks.lokasi_awal;
    const baru = gabungIsian(konteks.kartu, { lokasi: { lintang, bujur, sumber: 'gps', nama_jalan, kelurahan, kecamatan } });
    if (!baru.lokasi) return { jawaban: { error: 'Lokasi perangkat tidak sah.' } };
    return { kartu: baru, jawaban: { output: { tercatat: ['lokasi'] } } };
  }
  return { jawaban: { error: `${BELUM_TERSEDIA} Catat patokan yang disebut warga di detail_alamat lewat isi_aduan.` } };
}

async function ambilGambar(konteks: KonteksFungsi): Promise<HasilFungsi> {
  if (!konteks.ambilGambar) return { jawaban: { error: BELUM_TERSEDIA } };
  const gambar = await konteks.ambilGambar();
  if (typeof gambar !== 'string' || !gambar.startsWith('data:image/jpeg;base64,')) {
    return { jawaban: { error: 'Kamera tidak menyala. Minta warga menyalakan kamera dulu.' } };
  }
  return { gambar, jawaban: { output: { diambil: true } } };
}

/** Menjalankan satu panggilan fungsi. Nama atau argumen yang tidak dikenal dijawab galat, kartu tidak berubah. */
export async function jalankanFungsi(nama: string | undefined, argumen: unknown, konteks: KonteksFungsi): Promise<HasilFungsi> {
  const isian = objek(argumen ?? {});
  if (!isian) return { jawaban: { error: 'Argumen tidak sah.' } };
  switch (nama) {
    case 'isi_aduan':
      return isiAduan(isian, konteks.kartu);
    case 'setel_lokasi':
      return setelLokasi(isian, konteks);
    case 'cari_lokasi':
      return { jawaban: { error: `${BELUM_TERSEDIA} Catat patokan yang disebut warga di detail_alamat lewat isi_aduan.` } };
    case 'ambil_gambar':
      return ambilGambar(konteks);
    case 'cek_kasus_sekitar':
    case 'dukung_kasus':
      return { jawaban: { error: BELUM_TERSEDIA } };
    default:
      return { jawaban: { error: 'Fungsi tidak dikenal.' } };
  }
}
