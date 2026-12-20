import type { HasilLokasi, KartuAduan, Kategori, KasusSekitar, Titik } from '@kontrak/tipe';
import { gabungIsian } from '../keadaan/bersihkan';
import { cocokkanKategori } from '../keadaan/kategori';
import { samarkan } from '../keadaan/samarkan';

/**
 * Penangan fungsi sesi Live (deklarasi di docs/INSTRUKSI-SISTEM-TABE.md). Argumen dari model adalah
 * data yang belum dipercaya: setiap isian diperiksa ulang dengan pemeriksa yang sama dengan jalur
 * ketik (keadaan/bersihkan.ts), sehingga kategori di luar 47 nama ditolak, teks dipotong sesuai
 * batas kontrak, dan data pribadi disamarkan sebelum masuk kartu.
 *
 * Fungsi ini tidak mengubah kartu atau ingatan yang diberikan; perubahan dikembalikan sebagai
 * kartu dan ingatan baru. Jaringan hanya lewat konteks.alat (cari_lokasi, cek_kasus_sekitar), dan
 * bingkai kamera hanya lewat konteks.ambilGambar, supaya modul ini bisa diuji tanpa browser.
 */

/** Isian yang boleh diisi model lewat isi_aduan. Foto, lokasi, dukungan, dan taksiran foto tidak. */
const ISIAN_MODEL = ['judul', 'detail', 'kategori', 'detail_alamat', 'kontak_pelapor', 'izin_kontak'] as const;
const ISIAN_TEKS = ['judul', 'detail', 'detail_alamat'] as const;

const BELUM_TERSEDIA = 'Belum tersedia di aplikasi.';
const ALAMAT_PALING_PANJANG = 200;
const HASIL_PALING_BANYAK = 3;
const GAMBAR_PALING_BANYAK = 3;
const POLA_ID_KASUS = /^K-\d{1,6}$/;
const SAMA = 1e-6;

/** Yang diingat sesi di antara panggilan, supaya model hanya memakai hasil yang benar-benar dikembalikan. */
export interface IngatanFungsi {
  /** Hasil cari_lokasi terakhir; setel_lokasi disebut_warga hanya menerima salah satu titiknya. */
  lokasi_terakhir: readonly HasilLokasi[];
  /** id_kasus dari cek_kasus_sekitar terakhir; dukung_kasus hanya menerima salah satunya. */
  kasus_terakhir: readonly string[];
  /** Jumlah ambil_gambar yang berhasil di sesi ini. */
  gambar_diambil: number;
}

export const INGATAN_AWAL: IngatanFungsi = Object.freeze({ lokasi_terakhir: [], kasus_terakhir: [], gambar_diambil: 0 });

/** Panggilan server yang dipakai fungsi. sesi.ts memberi api.ts; uji memberi tiruan. */
export interface AlatFungsi {
  cariLokasi(alamat: string): Promise<HasilLokasi[]>;
  kasusSekitar(titik: Titik, kategori: Kategori): Promise<KasusSekitar[]>;
}

export type JawabanFungsi = { output: Record<string, unknown> } | { error: string };

export interface HasilFungsi {
  /** Kartu baru bila ada isian yang berubah. */
  kartu?: KartuAduan;
  /** Data URL bingkai dari ambil_gambar. Layar yang menaruhnya di kartu, bukan model. */
  gambar?: string;
  /** Ingatan baru bila berubah. */
  ingatan?: IngatanFungsi;
  jawaban: JawabanFungsi;
}

export interface KonteksFungsi {
  kartu: KartuAduan;
  /** Lokasi dari GPS perangkat yang diberikan layar saat sesi dimulai. */
  lokasi_awal?: HasilLokasi;
  /** Mengambil satu bingkai kamera sebagai data URL JPEG; undefined bila kamera tidak menyala. */
  ambilGambar?: () => Promise<string | undefined>;
  /** Panggilan server untuk cari_lokasi dan cek_kasus_sekitar. Tanpa alat, keduanya dijawab belum tersedia. */
  alat?: AlatFungsi;
  /** Ingatan sesi. Tanpa ingatan dianggap INGATAN_AWAL. */
  ingatan?: IngatanFungsi;
}

const galat = (pesan: string): HasilFungsi => ({ jawaban: { error: pesan } });

const ringkasTempat = (t: HasilLokasi) => ({
  lintang: t.lintang,
  bujur: t.bujur,
  nama_jalan: t.nama_jalan,
  kelurahan: t.kelurahan,
  kecamatan: t.kecamatan,
});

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

function setelLokasi(argumen: Record<string, unknown>, konteks: KonteksFungsi, ingatan: IngatanFungsi): HasilFungsi {
  // Untuk "gps", titik diambil dari lokasi awal perangkat yang diberikan layar, bukan dari model.
  if (argumen.sumber === 'gps') {
    if (!konteks.lokasi_awal) return galat('Lokasi perangkat tidak ada. Tanyakan nama jalan atau patokan lalu panggil cari_lokasi.');
    const { lintang, bujur, nama_jalan, kelurahan, kecamatan } = konteks.lokasi_awal;
    const baru = gabungIsian(konteks.kartu, { lokasi: { lintang, bujur, sumber: 'gps', nama_jalan, kelurahan, kecamatan } });
    if (!baru.lokasi) return galat('Lokasi perangkat tidak sah.');
    return { kartu: baru, jawaban: { output: { tercatat: ['lokasi'] } } };
  }
  // Untuk "disebut_warga", titik harus salah satu hasil cari_lokasi terakhir; nama tempat dari server.
  const { lintang, bujur } = argumen;
  const cocok = ingatan.lokasi_terakhir.find(
    (t) => typeof lintang === 'number' && typeof bujur === 'number' && Math.abs(t.lintang - lintang) < SAMA && Math.abs(t.bujur - bujur) < SAMA,
  );
  if (argumen.sumber !== 'disebut_warga' || !cocok) {
    return galat('Titik harus salah satu hasil cari_lokasi terakhir. Panggil cari_lokasi dulu, atau catat patokan di detail_alamat.');
  }
  const { nama_jalan, kelurahan, kecamatan } = cocok;
  const baru = gabungIsian(konteks.kartu, { lokasi: { lintang: cocok.lintang, bujur: cocok.bujur, sumber: 'disebut_warga', nama_jalan, kelurahan, kecamatan } });
  if (!baru.lokasi) return galat('Titik lokasi tidak sah.');
  return { kartu: baru, jawaban: { output: { tercatat: ['lokasi'] } } };
}

async function cariLokasi(argumen: Record<string, unknown>, konteks: KonteksFungsi, ingatan: IngatanFungsi): Promise<HasilFungsi> {
  const alamat = typeof argumen.alamat === 'string' ? argumen.alamat.replace(/\s+/g, ' ').trim().slice(0, ALAMAT_PALING_PANJANG) : '';
  if (!alamat) return galat('Alamat kosong. Tanyakan nama jalan atau patokannya.');
  if (!konteks.alat) return galat(`${BELUM_TERSEDIA} Catat patokan yang disebut warga di detail_alamat lewat isi_aduan.`);
  try {
    const hasil = (await konteks.alat.cariLokasi(alamat)).slice(0, HASIL_PALING_BANYAK);
    const baru: IngatanFungsi = { ...ingatan, lokasi_terakhir: hasil };
    if (hasil.length === 0) return { ingatan: baru, jawaban: { output: { hasil: [], catatan: 'Tidak ditemukan. Minta patokan lain.' } } };
    const catatan = hasil.length > 1 ? 'Lebih dari satu tempat. Tanyakan yang mana, jangan menebak.' : 'Sebutkan tempatnya dan minta warga mengonfirmasi, lalu panggil setel_lokasi.';
    return { ingatan: baru, jawaban: { output: { hasil: hasil.map(ringkasTempat), catatan } } };
  } catch {
    return galat('Lokasi belum bisa dicari. Catat patokan di detail_alamat, atau minta warga memakai tombol lokasi HP di layar.');
  }
}

async function cekKasusSekitar(konteks: KonteksFungsi, ingatan: IngatanFungsi): Promise<HasilFungsi> {
  // Titik dan kategori dari kartu, bukan dari model.
  const { lokasi, kategori } = konteks.kartu;
  if (!lokasi || !kategori) return galat('Lokasi dan kategori belum ada di kartu.');
  if (!konteks.alat) return galat(BELUM_TERSEDIA);
  try {
    const hasil = (await konteks.alat.kasusSekitar({ lintang: lokasi.lintang, bujur: lokasi.bujur }, kategori)).slice(0, HASIL_PALING_BANYAK);
    const ringkas = hasil.map(({ id_kasus, judul, status, jumlah_pelapor, jarak_m }) => ({ id_kasus, judul, status, jumlah_pelapor, jarak_m }));
    return { ingatan: { ...ingatan, kasus_terakhir: hasil.map((k) => k.id_kasus) }, jawaban: { output: { hasil: ringkas } } };
  } catch {
    return galat('Kasus sekitar belum bisa dicek. Lanjutkan aduan seperti biasa.');
  }
}

function dukungKasus(argumen: Record<string, unknown>, konteks: KonteksFungsi, ingatan: IngatanFungsi): HasilFungsi {
  const id = argumen.id_kasus;
  if (typeof id !== 'string' || !POLA_ID_KASUS.test(id) || !ingatan.kasus_terakhir.includes(id)) {
    return galat('Hanya untuk id_kasus yang baru dikembalikan cek_kasus_sekitar.');
  }
  return { kartu: gabungIsian(konteks.kartu, { dukung_id_kasus: id }), jawaban: { output: { tercatat: ['dukung_id_kasus'] } } };
}

async function ambilGambar(konteks: KonteksFungsi, ingatan: IngatanFungsi): Promise<HasilFungsi> {
  if (!konteks.ambilGambar) return galat(BELUM_TERSEDIA);
  if (ingatan.gambar_diambil >= GAMBAR_PALING_BANYAK || konteks.kartu.foto.length >= GAMBAR_PALING_BANYAK) {
    return galat('Sudah tiga foto. Jangan mengambil gambar lagi.');
  }
  const gambar = await konteks.ambilGambar();
  if (typeof gambar !== 'string' || !gambar.startsWith('data:image/jpeg;base64,')) {
    return galat('Kamera tidak menyala. Minta warga menyalakan kamera dulu.');
  }
  const sisa = GAMBAR_PALING_BANYAK - ingatan.gambar_diambil - 1;
  return { gambar, ingatan: { ...ingatan, gambar_diambil: ingatan.gambar_diambil + 1 }, jawaban: { output: { diambil: true, sisa } } };
}

/** Menjalankan satu panggilan fungsi. Nama atau argumen yang tidak dikenal dijawab galat, kartu tidak berubah. */
export async function jalankanFungsi(nama: string | undefined, argumen: unknown, konteks: KonteksFungsi): Promise<HasilFungsi> {
  const isian = objek(argumen ?? {});
  if (!isian) return { jawaban: { error: 'Argumen tidak sah.' } };
  const ingatan = konteks.ingatan ?? INGATAN_AWAL;
  switch (nama) {
    case 'isi_aduan':
      return isiAduan(isian, konteks.kartu);
    case 'setel_lokasi':
      return setelLokasi(isian, konteks, ingatan);
    case 'cari_lokasi':
      return cariLokasi(isian, konteks, ingatan);
    case 'ambil_gambar':
      return ambilGambar(konteks, ingatan);
    case 'cek_kasus_sekitar':
      return cekKasusSekitar(konteks, ingatan);
    case 'dukung_kasus':
      return dukungKasus(isian, konteks, ingatan);
    default:
      return { jawaban: { error: 'Fungsi tidak dikenal.' } };
  }
}
