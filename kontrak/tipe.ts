/**
 * kontrak/tipe.ts
 *
 * Sumber bentuk data Tabe' Lontara. Dipakai web/, petugas/, dan dicerminkan
 * server/ dalam model Pydantic (server/model.py). Hanya jalur J0 (Deryl) yang
 * mengubah berkas ini, dengan commit berlingkup "kontrak", misalnya "feat(kontrak): ...".
 *
 * Versi awal disepakati 18 Des 2026 (butir K0). Dokumen formal (TL-DOK-02,
 * TL-DOK-03) menetapkan isi data, bukan nama persis tiap isian. Perubahan
 * berikutnya bersifat menambah bila mungkin dan dicatat di "Riwayat kontrak"
 * di akhir kontrak/api.md.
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

/** Status yang boleh disetel lewat POST /api/kasus/{id}/status. `diteruskan` hanya lewat alamat 10. */
export type StatusManual = Exclude<Status, 'diteruskan'>;

/** Nilai LINGKUNGAN di server dan VITE_LINGKUNGAN di web (docs/LINGKUNGAN.md). */
export type Lingkungan = 'pengembangan' | 'staging' | 'produksi';

export type Kanal = 'suara' | 'ketik';
export type SumberLokasi = 'gps' | 'disebut_warga' | 'foto';
/** Asal foto di kartu aduan: 'kamera' bila diambil langsung dari kamera, 'galeri' bila dipilih dari berkas di HP. */
export type SumberFoto = 'kamera' | 'galeri';
export type Tingkat = 'rendah' | 'sedang' | 'tinggi';

/** Salah satu dari 47 nama di data/kategori-lontara.json. Diperiksa saat jalan, bukan oleh tipe. */
export type Kategori = string;

/**
 * Batas yang diperiksa browser dan diulang server. Teks dalam karakter.
 * Server menolak masukan yang melewati batas (400 teks_terlalu_panjang atau
 * masukan_tidak_sah), browser memotong atau menahan sebelum mengirim.
 */
export const BATAS = {
  judul: 80,
  detail: 1000,
  detail_alamat: 200,
  /** Sejak kapan masalahnya ada, dengan kata warga, misalnya "Sepekan lalu". */
  sejak: 60,
  /** Nomor HP di kontak_pelapor, termasuk spasi, tanda hubung, dan awalan +. */
  kontak_pelapor: 20,
  foto_per_aduan: 3,
  /** Ukuran satu foto setelah dikompres di HP, dalam byte (sekitar 400 KB). */
  foto_byte: 400_000,
  ambil_gambar_per_aduan: 3,
  /** Teks pencarian di POST /api/lokasi/cari. */
  alamat_cari: 200,
  /** Jumlah pesan di riwayat POST /api/percakapan. */
  riwayat_percakapan: 30,
  /** Panjang satu pesan di riwayat POST /api/percakapan. */
  teks_percakapan: 1000,
  /** Kabar ke pelapor saat status menjadi Selesai. */
  pesan_selesai: 300,
  /** Nomor tiket dari Lontara+, bila petugas mengisinya. */
  nomor_tiket_lontara: 40,
  /** Catatan pekerjaan dari petugas lapangan di halaman Kirim bukti. */
  catatan_pekerjaan: 200,
} as const;

/**
 * Jenis data pribadi yang disamarkan di judul, detail, dan detail_alamat.
 * Penanda di teks berbentuk "[<jenis>]", misalnya "[nomor HP]".
 */
/**
 * Kebutuhan nomor HP menurut kelompok kategori (K-28), dari `kebutuhan_kontak` di
 * data/kategori-lontara.json. Kategori yang tidak disebut di sana berarti 'tidak'.
 */
export type KebutuhanKontak = 'tidak' | 'wajib' | 'opsional' | 'darurat';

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
  /** Sejak kapan masalahnya ada, dengan kata warga ("Sepekan lalu"). Paling banyak BATAS.sejak. */
  sejak?: string;
  lokasi?: Lokasi;
  /** Data URL JPEG hasil kompres di HP. Paling banyak BATAS.foto_per_aduan. */
  foto: string[];
  /** Asal tiap foto, sejajar dengan `foto` (indeks yang sama). Diisi layar, bukan model. */
  sumber_foto?: SumberFoto[];
  /** Hasil POST /api/foto/nilai, bila ada. */
  nilai_foto?: NilaiFoto;
  /** true bila kategori termasuk darurat_arahkan_ke_112. */
  darurat?: boolean;
  /** Diisi bila warga memilih ikut mendukung kasus yang sudah ada. */
  dukung_id_kasus?: string;
  /** Nomor HP untuk kategori wajib atau opsional (K-28). Tidak pernah ditaruh di judul atau detail. */
  kontak_pelapor?: string;
  /** true bila warga setuju nomornya disimpan, false bila menolak. Diisi Tabe' lewat isi_aduan. */
  izin_kontak?: boolean;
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
  /** Lihat KartuAduan.sejak. Disamarkan seperti judul dan detail. */
  sejak?: string;
  lokasi: Lokasi;
  foto: string[];
  /** Lihat KartuAduan.sumber_foto. Bila ada, panjangnya harus sama dengan `foto`. */
  sumber_foto?: SumberFoto[];
  kanal: Kanal;
  dukung_id_kasus?: string;
  /**
   * Lihat KartuAduan.kontak_pelapor. Server menyimpannya terpisah dari teks aduan, hanya bila
   * kategori wajib atau opsional dan izin_kontak true (K-28).
   */
  kontak_pelapor?: string;
  /** Lihat KartuAduan.izin_kontak. */
  izin_kontak?: boolean;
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
  sejak?: string;
  lokasi: Lokasi;
  geohash: string;
  /**
   * Diisi server: true bila titik di luar batas Kota Makassar. Aduan tetap diterima.
   * Hanya untuk petugas: tidak disalin ke lacak atau kasus_publik dan tidak disebutkan kepada warga.
   */
  di_luar_makassar?: boolean;
  /** Alamat berkas di Cloud Storage, bukan data URL. */
  foto: string[];
  /**
   * Salinan AduanBaru.sumber_foto, sejajar dengan `foto`. Tidak ada pada aduan lama
   * atau bila layar tidak mengirimnya; jangan dibaca sebagai 'kamera'.
   */
  sumber_foto?: SumberFoto[];
  kanal: Kanal;
  tingkat_kerusakan?: Tingkat;
  /**
   * Hanya di dokumen `aduan` (terbaca petugas). Tidak disalin ke kasus, lacak,
   * kasus_publik, jejak, vektor kemiripan, log, atau paket Lontara+.
   */
  kontak_pelapor?: string;
  /** true untuk kategori sensitif (K-28): dashboard menyamarkan nomor sampai petugas membukanya. */
  kontak_rahasia?: boolean;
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
  /** Diisi server: true bila titik kasus di luar batas Kota Makassar. Hanya untuk petugas. */
  di_luar_makassar?: boolean;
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

/**
 * Dokumen koleksi `lacak`, id dokumen = kode_lacak. Bisa dibaca siapa pun yang tahu
 * atau menebak kodenya, jadi tanpa data pribadi, tanpa koordinat, dan tanpa foto
 * atau alamat foto. Foto sesudah diambil lewat GET /api/lacak/{kode}/foto (FotoLacak).
 */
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
    /**
     * true bila kasus punya foto bukti yang sudah disetujui petugas. Layar lalu
     * meminta alamatnya lewat GET /api/lacak/{kode}/foto.
     */
    ada_foto_sesudah?: boolean;
    /**
     * @deprecated Tidak diisi server. Alamat foto tidak disimpan di `lacak`;
     * pakai `ada_foto_sesudah` dan GET /api/lacak/{kode}/foto. Dihapus setelah web/ pindah.
     */
    foto_sesudah?: string;
    /**
     * Hasil cek bukti yang sudah disetujui petugas, untuk kartu "Diperiksa Tabe'"
     * di Detail aduan. Perkiraan AI. Kosong bila kasus selesai tanpa bukti.
     * Tidak memuat koordinat; jarak hanya relatif terhadap titik aduan.
     */
    cek_bukti?: CekBukti;
    waktu: Waktu;
  };
  /**
   * @deprecated Tidak diisi server. Foto warga tidak dibagikan lewat kode lacak
   * (docs/KEAMANAN.md bagian "Kode lacak dan tautan bukti"). Dihapus setelah web/ pindah.
   */
  foto_sebelum?: string;
}

/**
 * Jawaban GET /api/lacak/{kode}/foto. Hanya foto pekerjaan petugas, tidak pernah foto warga.
 * Alamat bertanda tangan yang berlaku singkat; minta lagi bila sudah lewat `berlaku_sampai`.
 */
export interface FotoLacak {
  /** null bila kasus belum selesai atau tidak punya bukti yang disetujui. */
  foto_sesudah: string | null;
  /** Kapan alamat foto berhenti berlaku. null bila foto_sesudah null. */
  berlaku_sampai: Waktu | null;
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
// API: kasus (Petugas)
// ---------------------------------------------------------------------------

/** Badan POST /api/kasus/{id}/status. `pesan` hanya untuk `selesai`, paling banyak BATAS.pesan_selesai. */
export interface UbahStatus {
  status: StatusManual;
  pesan?: string;
}

/** Jawaban POST /api/kasus/{id}/status dan POST /api/kasus/{id}/diteruskan. */
export interface HasilStatus {
  id_kasus: string;
  status: Status;
  waktu: Waktu;
}

/** Badan POST /api/kasus/{id}/pisah. */
export interface PisahAduan {
  id_aduan: string;
}

/** Jawaban POST /api/kasus/{id}/pisah. */
export interface HasilPisah {
  id_kasus_baru: string;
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

/** Badan POST /api/kasus/{id}/teruskan (Petugas). Judul dan kategori yang sudah dibetulkan petugas, bila ada. */
export interface UbahanTeruskan {
  judul?: string;
  kategori?: Kategori;
}

export interface HasilTeruskan {
  paket: PaketLontara;
  tautan_bukti: string;
}

export type CaraTeruskan = 'adaptor' | 'salin';

/** Badan POST /api/kasus/{id}/diteruskan (Petugas). Jawabannya HasilStatus. */
export interface TandaiDiteruskan {
  cara: CaraTeruskan;
  /** Paling banyak BATAS.nomor_tiket_lontara. null atau tidak ada bila belum diketahui. */
  nomor_tiket_lontara?: string | null;
}

// ---------------------------------------------------------------------------
// Bukti penanganan
// ---------------------------------------------------------------------------

/** Jawaban GET /api/bukti (kode di kepala X-Kode-Bukti). */
export interface AcuanBukti {
  judul: string;
  kategori: Kategori;
  nama_jalan: string;
  foto_acuan: string[];
  status_tautan: 'aktif' | 'sudah_dipakai' | 'ditutup';
}

/** Badan POST /api/bukti (kode di kepala X-Kode-Bukti). Foto harus dari kamera langsung. */
export interface BuktiBaru {
  foto: string;
  lintang: number;
  bujur: number;
  ketepatan_m?: number;
  waktu_perangkat: Waktu;
  /** Isian "Catatan pekerjaan" (opsional), misalnya "Lampu diganti baru". Paling banyak BATAS.catatan_pekerjaan. */
  catatan_pekerjaan?: string;
}

export interface HasilCek {
  lulus: boolean;
  keterangan: string;
}

/** Tiga cek atas foto bukti. Perkiraan AI, diputuskan petugas. */
export interface CekBukti {
  lokasi: HasilCek & { jarak_m: number };
  waktu: HasilCek;
  /** null bila cek kemiripan belum dibangun atau gagal. */
  kemiripan: (HasilCek & { skor: number }) | null;
}

/** Dokumen koleksi `bukti`. Hasil cek adalah perkiraan AI, diputuskan petugas. */
export interface Bukti {
  id_bukti: string;
  id_kasus: string;
  foto: string;
  titik: Titik;
  waktu: Waktu;
  cek: CekBukti;
  /** Salinan BuktiBaru.catatan_pekerjaan setelah disamarkan server. */
  catatan_pekerjaan?: string;
  keputusan: 'menunggu' | 'disetujui' | 'ditolak';
}

/** Badan POST /api/bukti/{id_bukti}/keputusan (Petugas). */
export interface PutuskanBukti {
  keputusan: Exclude<Bukti['keputusan'], 'menunggu'>;
}

/** Jawaban POST /api/bukti/{id_bukti}/keputusan. */
export interface HasilKeputusanBukti {
  id_bukti: string;
  keputusan: Exclude<Bukti['keputusan'], 'menunggu'>;
  waktu: Waktu;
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
// API: token Live, lokasi, foto, kasus sekitar, percakapan ketik, sehat
// ---------------------------------------------------------------------------

/** Jawaban POST /api/token-live. Badannya `{}`. */
export interface TokenLive {
  token: string;
  model: string;
  berlaku_sampai: Waktu;
}

/** Badan POST /api/lokasi/cari. Paling banyak BATAS.alamat_cari. Badan /api/lokasi/balik adalah Titik. */
export interface CariLokasi {
  alamat: string;
}

/** Jawaban POST /api/lokasi/cari. Paling banyak tiga hasil; kosong bila tidak ada. */
export interface HasilCariLokasi {
  hasil: HasilLokasi[];
}

/** Badan POST /api/foto/nilai. Jawabannya NilaiFoto. */
export interface PermintaanNilaiFoto {
  foto: string;
}

/** Badan POST /api/kasus-sekitar. Titik dan kategori diambil browser dari kartu, bukan dari model. */
export interface PermintaanKasusSekitar extends Titik {
  kategori: Kategori;
}

export interface KasusSekitar {
  id_kasus: string;
  judul: string;
  status: Status;
  jumlah_pelapor: number;
  jarak_m: number;
}

/** Jawaban POST /api/kasus-sekitar. Paling banyak tiga hasil. */
export interface HasilKasusSekitar {
  hasil: KasusSekitar[];
}

/** Jawaban GET /api/sehat. */
export interface Sehat {
  sehat: true;
  /** Tujuh huruf pertama hash commit yang sedang jalan. */
  versi: string;
  lingkungan: Lingkungan;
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

/**
 * Badan POST /api/percakapan. Riwayat paling banyak BATAS.riwayat_percakapan pesan,
 * tiap pesan paling banyak BATAS.teks_percakapan karakter, sudah disamarkan browser.
 */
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
  /** Menyalakan atau mematikan kiriman suara mikrofon tanpa menutup sambungan. Mikrofon menyala saat mulai().
   * Saat dimatikan, model diberi tahu aliran suara berhenti supaya giliran warga dianggap selesai. */
  setelMikrofon(nyala: boolean): void;
  /** Mengembalikan fungsi untuk berhenti mendengarkan. */
  pada<K extends keyof KejadianSesi>(kejadian: K, penangan: (data: KejadianSesi[K]) => void): () => void;
  kartu(): KartuAduan;
}
