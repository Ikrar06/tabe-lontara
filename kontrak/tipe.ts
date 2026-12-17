/**
 * kontrak/tipe.ts
 *
 * Sumber bentuk data Tabe' Lontara. Dipakai web/, petugas/, dan dicerminkan
 * server/ dalam model Pydantic (server/model.py). Hanya jalur J0 (Deryl) yang
 * mengubah berkas ini, dengan commit berlingkup "kontrak", misalnya "feat(kontrak): ...".
 *
 * Versi awal ini usulan pra-sprint. Dokumen formal (TL-DOK-02, TL-DOK-03)
 * menetapkan isi data, bukan nama persis tiap isian; nama di sini disepakati
 * tim pada blok 0.
 *
 * Aturan: nama isian memakai bahasa Indonesia dengan garis bawah, sama persis
 * dengan nama di Firestore dan di JSON API. Waktu selalu ISO 8601 dengan zona
 * WITA (+08:00).
 */

// ---------------------------------------------------------------------------
// Nilai tetap
// ---------------------------------------------------------------------------

/** Empat tahap status. Label layar: Diterima, Diperiksa, Diteruskan, Selesai. */
export type Status = 'diterima' | 'diperiksa' | 'diteruskan' | 'selesai';

export const LABEL_STATUS: Record<Status, string> = {
  diterima: 'Diterima',
  diperiksa: 'Diperiksa',
  diteruskan: 'Diteruskan',
  selesai: 'Selesai',
};

export const URUTAN_STATUS: Status[] = ['diterima', 'diperiksa', 'diteruskan', 'selesai'];

export type Kanal = 'suara' | 'ketik';
export type SumberLokasi = 'gps' | 'disebut_warga' | 'foto';
export type Tingkat = 'rendah' | 'sedang' | 'tinggi';

/** Salah satu dari 47 nama di data/kategori-lontara.json. Diperiksa saat jalan, bukan oleh tipe. */
export type Kategori = string;

export const BATAS = {
  judul: 80,
  detail: 1000,
  detail_alamat: 200,
  foto_per_aduan: 3,
  /** Ukuran satu foto setelah dikompres di HP, dalam byte (sekitar 400 KB). */
  foto_byte: 400_000,
  ambil_gambar_per_aduan: 3,
} as const;

/**
 * Jenis data pribadi yang disamarkan di judul, detail, dan detail_alamat.
 * Penanda di teks berbentuk "[<jenis>]", misalnya "[nomor HP]".
 */
export type JenisDataPribadi = 'NIK' | 'nomor KK' | 'nomor HP' | 'email' | 'nomor rekening' | 'kata sandi atau kode';

/** Waktu dalam ISO 8601, misalnya "2026-12-20T14:05:00+08:00". */
export type Waktu = string;

// ---------------------------------------------------------------------------
// Lokasi
// ---------------------------------------------------------------------------

export interface Titik {
  lintang: number;
  bujur: number;
}

export interface Lokasi extends Titik {
  sumber: SumberLokasi;
  nama_jalan?: string;
  kelurahan?: string;
  kecamatan?: string;
}

export interface HasilLokasi extends Titik {
  nama_jalan: string;
  kelurahan: string;
  kecamatan: string;
  /** false bila titik di luar batas Kota Makassar. */
  di_makassar: boolean;
}

// ---------------------------------------------------------------------------
// Kartu aduan (keadaan di HP warga sebelum dikirim)
// ---------------------------------------------------------------------------

export interface KartuAduan {
  judul?: string;
  detail?: string;
  kategori?: Kategori;
  detail_alamat?: string;
  lokasi?: Lokasi;
  /** Data URL JPEG hasil kompres di HP. Paling banyak BATAS.foto_per_aduan. */
  foto: string[];
  /** Hasil POST /api/foto/nilai, bila ada. */
  nilai_foto?: NilaiFoto;
  /** true bila kategori termasuk darurat_arahkan_ke_112. */
  darurat?: boolean;
  /** Diisi bila warga memilih ikut mendukung kasus yang sudah ada. */
  dukung_id_kasus?: string;
  /** Nomor HP, hanya bila warga sendiri meminta dihubungi. Tidak pernah ditaruh di judul atau detail. */
  kontak_pelapor?: string;
}

export interface NilaiFoto {
  kategori: Kategori;
  tingkat_kerusakan: Tingkat;
  alasan: string;
}

// ---------------------------------------------------------------------------
// API: aduan
// ---------------------------------------------------------------------------

/** Badan POST /api/aduan. */
export interface AduanBaru {
  judul: string;
  detail: string;
  kategori: Kategori;
  detail_alamat?: string;
  lokasi: Lokasi;
  foto: string[];
  kanal: Kanal;
  dukung_id_kasus?: string;
  /** Lihat KartuAduan.kontak_pelapor. Server menyimpannya terpisah dari teks aduan. */
  kontak_pelapor?: string;
}

export interface AduanDiterima {
  id_aduan: string;
  kode_lacak: string;
  waktu: Waktu;
}

/** Dokumen koleksi `aduan`. Hanya dibaca server dan dashboard. */
export interface Aduan {
  id_aduan: string;
  kode_lacak: string;
  id_kasus: string | null;
  judul: string;
  detail: string;
  kategori: Kategori;
  detail_alamat: string;
  lokasi: Lokasi;
  geohash: string;
  /** Alamat berkas di Cloud Storage, bukan data URL. */
  foto: string[];
  kanal: Kanal;
  tingkat_kerusakan?: Tingkat;
  /**
   * Hanya di dokumen `aduan` (terbaca petugas). Tidak disalin ke kasus, lacak,
   * kasus_publik, jejak, vektor kemiripan, log, atau paket Lontara+.
   */
  kontak_pelapor?: string;
  /** Jenis data pribadi yang disamarkan dari teks, misalnya ["nomor HP"]. Untuk petugas dan uji. */
  disamarkan?: JenisDataPribadi[];
  waktu: Waktu;
}

// ---------------------------------------------------------------------------
// Kasus (satu atau lebih aduan yang digabung)
// ---------------------------------------------------------------------------

/** Dokumen koleksi `kasus`. */
export interface Kasus {
  id_kasus: string;
  status: Status;
  kategori: Kategori;
  /** Usulan agen, bisa diubah petugas. */
  judul_usulan: string;
  kategori_usulan: Kategori;
  titik: Titik;
  geohash: string;
  nama_jalan: string;
  kelurahan: string;
  kecamatan: string;
  jumlah_pelapor: number;
  id_aduan: string[];
  /** Perkiraan AI. Kosong bila agen gagal atau belum selesai. */
  tingkat_mendesak?: Tingkat;
  alasan_mendesak?: string;
  tingkat_kerusakan?: Tingkat;
  foto: string[];
  nomor_tiket_lontara?: string;
  /** true bila agen pengolah gagal atau melewati batas waktu; kasus tetap tampil tanpa saran. */
  tanpa_saran_agen?: boolean;
  waktu_dibuat: Waktu;
  waktu_diubah: Waktu;
  waktu_status: Partial<Record<Status, Waktu>>;
}

/** Dokumen sub-koleksi `kasus/{id}/jejak`. */
export interface Jejak {
  urutan: number;
  /** Nama alat agen, misalnya "cari_kasus_serupa". */
  alat: string;
  /** Nama langkah untuk layar, misalnya "Mencari aduan serupa". */
  langkah: string;
  ringkasan_masukan: string;
  hasil: string;
  alasan: string;
  waktu: Waktu;
  lama_ms?: number;
}

// ---------------------------------------------------------------------------
// Lacak (yang dibaca HP warga, tanpa login)
// ---------------------------------------------------------------------------

/** Dokumen koleksi `lacak`, id dokumen = kode_lacak. Tanpa data pribadi. */
export interface Lacak {
  kode_lacak: string;
  status: Status;
  kategori: Kategori;
  judul: string;
  nama_jalan: string;
  jumlah_pelapor: number;
  waktu_status: Partial<Record<Status, Waktu>>;
  /** Ringkasan jejak dalam bahasa biasa, paling banyak lima baris. */
  ringkasan_jejak: string[];
  /** Diisi saat Selesai. */
  kabar_selesai?: {
    pesan: string;
    foto_sesudah?: string;
    waktu: Waktu;
  };
  foto_sebelum?: string;
}

/** Yang disimpan di localStorage HP warga, kunci "tabe.aduan_saya". Tanpa data pribadi. */
export interface AduanSaya {
  kode_lacak: string;
  waktu: Waktu;
}

/** Dokumen koleksi `kasus_publik` (Lapis C). Tanpa foto, cerita, nama, koordinat presisi. */
export interface KasusPublik {
  id_kasus: string;
  kategori: Kategori;
  /** Geohash presisi 7, petak sekitar 150 m. */
  petak: string;
  nama_jalan: string;
  kelurahan: string;
  status: Status;
  jumlah_pelapor: number;
}

// ---------------------------------------------------------------------------
// Penerusan ke Lontara+
// ---------------------------------------------------------------------------

/**
 * Isian form Buat Aduan Lontara+, persis. Tidak ada isian dinas.
 * Form Lontara+ menentukan titik lewat pencarian alamat, bukan lewat koordinat,
 * jadi paket membawa teks pencarian dan teks saran yang dipilih.
 * adaptor/ memetakan nama isian ini ke bentuk yang diterima isiAduanLontara().
 */
export interface PaketLontara {
  judul: string;
  /** Paling banyak 1000 karakter, tautan bukti di akhir. */
  detail: string;
  kategori: Kategori;
  /** Paling banyak 200 karakter. */
  detail_alamat: string;
  /** Teks yang diketik di kolom "Cari alamat", misalnya "Jalan Sultan Alauddin Gunung Sari Makassar". */
  cari_alamat: string;
  /** Awal teks saran yang dipilih, misalnya "Jalan Sultan Alauddin". */
  pilih_saran: string;
  /** Titik kasus, untuk dicocokkan petugas dengan pin di form. */
  titik: Titik;
  /** Foto yang bisa diunduh browser petugas (asal harus mengizinkan CORS). */
  foto: Array<{ url: string; nama: string }>;
}

export interface HasilTeruskan {
  paket: PaketLontara;
  tautan_bukti: string;
}

// ---------------------------------------------------------------------------
// Bukti penanganan
// ---------------------------------------------------------------------------

/** Jawaban GET /api/bukti/{kode}. */
export interface AcuanBukti {
  judul: string;
  kategori: Kategori;
  nama_jalan: string;
  foto_acuan: string[];
  status_tautan: 'aktif' | 'sudah_dipakai' | 'ditutup';
}

/** Badan POST /api/bukti/{kode}. Foto harus dari kamera langsung. */
export interface BuktiBaru {
  foto: string;
  lintang: number;
  bujur: number;
  ketepatan_m?: number;
  waktu_perangkat: Waktu;
}

export interface HasilCek {
  lulus: boolean;
  keterangan: string;
}

/** Dokumen koleksi `bukti`. Hasil cek adalah perkiraan AI, diputuskan petugas. */
export interface Bukti {
  id_bukti: string;
  id_kasus: string;
  foto: string;
  titik: Titik;
  waktu: Waktu;
  cek: {
    lokasi: HasilCek & { jarak_m: number };
    waktu: HasilCek;
    /** null bila cek kemiripan belum dibangun atau gagal. */
    kemiripan: (HasilCek & { skor: number }) | null;
  };
  keputusan: 'menunggu' | 'disetujui' | 'ditolak';
}

// ---------------------------------------------------------------------------
// Ringkasan dari Tabe'
// ---------------------------------------------------------------------------

/** Dokumen koleksi `ringkasan_pagi`. */
export interface Ringkasan {
  diperbarui: Waktu;
  butir: Array<{
    id_kasus: string;
    judul: string;
    alasan: string;
  }>;
}

// ---------------------------------------------------------------------------
// API: token Live, lokasi, percakapan ketik
// ---------------------------------------------------------------------------

export interface TokenLive {
  token: string;
  model: string;
  berlaku_sampai: Waktu;
}

export interface KasusSekitar {
  id_kasus: string;
  judul: string;
  status: Status;
  jumlah_pelapor: number;
  jarak_m: number;
}

export interface PesanPercakapan {
  peran: 'warga' | 'tabe';
  teks: string;
}

/** Sama dengan fungsi sesi Live, supaya jalur ketik memakai penangan yang sama. */
export type NamaFungsi =
  | 'isi_aduan'
  | 'ambil_gambar'
  | 'cari_lokasi'
  | 'setel_lokasi'
  | 'cek_kasus_sekitar'
  | 'dukung_kasus';

export interface PanggilanFungsi {
  nama: NamaFungsi;
  argumen: Record<string, unknown>;
}

/** Badan POST /api/percakapan. */
export interface PermintaanPercakapan {
  riwayat: PesanPercakapan[];
  kartu: KartuAduan;
  lokasi_awal?: HasilLokasi;
}

export interface JawabanPercakapan {
  jawaban: string;
  panggilan: PanggilanFungsi[];
}

// ---------------------------------------------------------------------------
// Galat API
// ---------------------------------------------------------------------------

export type KodeGalat =
  | 'masukan_tidak_sah'
  | 'kategori_tidak_dikenal'
  | 'teks_terlalu_panjang'
  | 'lokasi_di_luar_makassar'
  | 'foto_terlalu_besar'
  | 'tidak_berhak'
  | 'tidak_ditemukan'
  | 'tautan_tidak_aktif'
  | 'terlalu_sering'
  | 'model_gagal'
  | 'galat_server';

/** Semua jawaban gagal berbentuk { galat: Galat } dengan status HTTP yang sesuai. */
export interface Galat {
  kode: KodeGalat;
  /** Kalimat yang boleh ditampilkan ke warga atau petugas. */
  pesan: string;
}

// ---------------------------------------------------------------------------
// Titik temu layar dan sesi Live (web/src/live/sesi.ts, pemilik J3, pemakai J4)
// ---------------------------------------------------------------------------

export type KeadaanSesi = 'menyambung' | 'mendengar' | 'bicara' | 'terputus';

export interface KejadianSesi {
  /** Teks ucapan Tabe' atau warga; `akhir` true bila kalimat sudah lengkap. */
  teks: { peran: 'warga' | 'tabe'; teks: string; akhir: boolean };
  /** 0 sampai 4, untuk bentuk mulut maskot. */
  tingkatSuara: number;
  kartuBerubah: KartuAduan;
  /** Data URL bingkai yang diambil lewat ambil_gambar. */
  gambarDiambil: string;
  keadaan: KeadaanSesi;
  /** Warga diam lebih dari 10 detik setelah giliran Tabe'. */
  diam: void;
  galat: Galat;
}

export interface SesiTabe {
  mulai(opsi?: { lokasi_awal?: HasilLokasi; kartu?: KartuAduan }): Promise<void>;
  berhenti(): void;
  nyalakanKamera(elemenVideo: HTMLVideoElement): Promise<void>;
  matikanKamera(): void;
  /** Mengembalikan fungsi untuk berhenti mendengarkan. */
  pada<K extends keyof KejadianSesi>(kejadian: K, penangan: (data: KejadianSesi[K]) => void): () => void;
  kartu(): KartuAduan;
}
