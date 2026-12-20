"""Model Pydantic yang mencerminkan kontrak/tipe.ts. Nama isian sama persis dengan kontrak.

Model masukan (badan permintaan dari browser) menolak isian yang tidak dikenal dan memberi batas
panjang pada setiap teks dan daftar (docs/KEAMANAN.md). Batas dari kontrak ada di BATAS; teks
yang tidak punya batas di kontrak (nama jalan dan sejenisnya) diberi batas longgar di sini.
Pemeriksaan yang butuh data (47 kategori, data pribadi, foto) ada di periksa.py.

Model dokumen (Aduan, Kasus, Lacak, dan lainnya) dipakai server untuk menyusun dokumen Firestore
dengan bentuk yang sama dengan kontrak. Dokumen ditulis dengan model_dump(exclude_unset=True),
jadi isian pilihan yang tidak disetel tidak ikut tertulis.
"""

from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool


class ModelKontrak(BaseModel):
    """Dasar semua model kontrak: isian yang tidak dikenal ditolak."""

    model_config = ConfigDict(extra="forbid")


# ---------------------------------------------------------------------------
# Nilai tetap
# ---------------------------------------------------------------------------

Status = Literal["diterima", "diperiksa", "diteruskan", "selesai"]
URUTAN_STATUS: tuple[Status, ...] = ("diterima", "diperiksa", "diteruskan", "selesai")
# Status yang boleh disetel lewat POST /api/kasus/{id}/status. `diteruskan` hanya lewat alamat 10.
StatusManual = Literal["diterima", "diperiksa", "selesai"]

# Nilai LINGKUNGAN di server (docs/LINGKUNGAN.md).
Lingkungan = Literal["pengembangan", "staging", "produksi"]

Kanal = Literal["suara", "ketik"]
SumberLokasi = Literal["gps", "disebut_warga", "foto"]
SumberFoto = Literal["kamera", "galeri"]
Tingkat = Literal["rendah", "sedang", "tinggi"]
JenisDataPribadi = Literal["NIK", "nomor KK", "nomor HP", "email", "nomor rekening", "kata sandi atau kode"]
NamaFungsi = Literal["isi_aduan", "ambil_gambar", "cari_lokasi", "setel_lokasi", "cek_kasus_sekitar", "dukung_kasus"]
CaraTeruskan = Literal["adaptor", "salin"]
Keputusan = Literal["menunggu", "disetujui", "ditolak"]

# Waktu ISO 8601 berzona WITA, dibuat server lewat waktu.sekarang_wita().
Waktu = str

# Cermin BATAS di kontrak/tipe.ts. Teks dalam karakter, foto_byte dalam byte.
BATAS: dict[str, int] = {
    "judul": 80,
    "detail": 1000,
    "detail_alamat": 200,
    "sejak": 60,
    "kontak_pelapor": 20,
    "foto_per_aduan": 3,
    "foto_byte": 400_000,
    "ambil_gambar_per_aduan": 3,
    "alamat_cari": 200,
    "riwayat_percakapan": 30,
    "teks_percakapan": 1000,
    "pesan_selesai": 300,
    "nomor_tiket_lontara": 40,
    "catatan_pekerjaan": 200,
}

# Batas di luar kontrak, longgar, supaya tidak ada teks tanpa batas.
PANJANG_KATEGORI = 100
PANJANG_NAMA_TEMPAT = 150
PANJANG_ALASAN = 500
# Data URL foto: panjangnya diperiksa tepat di periksa.py (413 foto_terlalu_besar). Batas di sini
# hanya pengaman; badan permintaan sendiri sudah dibatasi 2 MB di main.py.
PANJANG_DATA_URL = 2_000_000

# Bentuk id yang dibuat server. Diperiksa sebelum membaca Firestore.
POLA_ID_KASUS = r"^K-[0-9]{1,6}$"
POLA_ID_ADUAN = r"^a_[0-9a-f]{12}$"
POLA_KODE_LACAK = r"^TL-[0-9]{4,6}$"

TeksJudul = Annotated[str, Field(min_length=1, max_length=BATAS["judul"])]
TeksDetail = Annotated[str, Field(min_length=1, max_length=BATAS["detail"])]
TeksKategori = Annotated[str, Field(min_length=1, max_length=PANJANG_KATEGORI)]
TeksTempat = Annotated[str, Field(max_length=PANJANG_NAMA_TEMPAT)]
TeksAlasan = Annotated[str, Field(max_length=PANJANG_ALASAN)]
DataUrlFoto = Annotated[str, Field(min_length=1, max_length=PANJANG_DATA_URL)]
IdKasus = Annotated[str, Field(pattern=POLA_ID_KASUS)]
IdAduan = Annotated[str, Field(pattern=POLA_ID_ADUAN)]
Lintang = Annotated[float, Field(ge=-90, le=90, allow_inf_nan=False)]
Bujur = Annotated[float, Field(ge=-180, le=180, allow_inf_nan=False)]


# ---------------------------------------------------------------------------
# Lokasi
# ---------------------------------------------------------------------------


class Titik(ModelKontrak):
    lintang: Lintang
    bujur: Bujur


class Lokasi(Titik):
    sumber: SumberLokasi
    nama_jalan: TeksTempat | None = None
    kelurahan: TeksTempat | None = None
    kecamatan: TeksTempat | None = None


class HasilLokasi(Titik):
    nama_jalan: TeksTempat
    kelurahan: TeksTempat
    kecamatan: TeksTempat
    # false bila titik di luar batas Kota Makassar.
    di_makassar: bool


# ---------------------------------------------------------------------------
# Kartu aduan dan aduan
# ---------------------------------------------------------------------------


class NilaiFoto(ModelKontrak):
    kategori: TeksKategori
    tingkat_kerusakan: Tingkat
    alasan: TeksAlasan


class KartuAduan(ModelKontrak):
    """Keadaan kartu di HP warga. Dikirim di POST /api/percakapan."""

    judul: Annotated[str, Field(max_length=BATAS["judul"])] | None = None
    detail: Annotated[str, Field(max_length=BATAS["detail"])] | None = None
    kategori: Annotated[str, Field(max_length=PANJANG_KATEGORI)] | None = None
    detail_alamat: Annotated[str, Field(max_length=BATAS["detail_alamat"])] | None = None
    sejak: Annotated[str, Field(max_length=BATAS["sejak"])] | None = None
    lokasi: Lokasi | None = None
    foto: Annotated[list[DataUrlFoto], Field(max_length=BATAS["foto_per_aduan"])]
    sumber_foto: Annotated[list[SumberFoto], Field(max_length=BATAS["foto_per_aduan"])] | None = None
    nilai_foto: NilaiFoto | None = None
    darurat: bool | None = None
    dukung_id_kasus: IdKasus | None = None
    kontak_pelapor: Annotated[str, Field(max_length=BATAS["kontak_pelapor"])] | None = None
    # true bila warga setuju nomornya disimpan untuk dihubungi petugas (K-28). Hanya boolean.
    izin_kontak: StrictBool | None = None


class AduanBaru(ModelKontrak):
    """Badan POST /api/aduan."""

    judul: TeksJudul
    detail: TeksDetail
    kategori: TeksKategori
    detail_alamat: Annotated[str, Field(max_length=BATAS["detail_alamat"])] | None = None
    sejak: Annotated[str, Field(max_length=BATAS["sejak"])] | None = None
    lokasi: Lokasi
    foto: Annotated[list[DataUrlFoto], Field(max_length=BATAS["foto_per_aduan"])]
    sumber_foto: Annotated[list[SumberFoto], Field(max_length=BATAS["foto_per_aduan"])] | None = None
    kanal: Kanal
    dukung_id_kasus: IdKasus | None = None
    kontak_pelapor: Annotated[str, Field(max_length=BATAS["kontak_pelapor"])] | None = None
    # true bila warga setuju nomornya disimpan untuk dihubungi petugas (K-28). Hanya boolean.
    izin_kontak: StrictBool | None = None


class AduanDiterima(ModelKontrak):
    id_aduan: str
    kode_lacak: str
    waktu: Waktu


class Aduan(ModelKontrak):
    """Dokumen koleksi `aduan`. Hanya dibaca server dan dashboard."""

    id_aduan: str
    kode_lacak: str
    id_kasus: str | None
    judul: str
    detail: str
    kategori: str
    detail_alamat: str
    sejak: str | None = None
    lokasi: Lokasi
    geohash: str
    di_luar_makassar: bool | None = None
    # Jalur berkas di Cloud Storage (bukan data URL), dibaca dashboard lewat Firebase Storage.
    foto: list[str]
    sumber_foto: list[SumberFoto] | None = None
    kanal: Kanal
    tingkat_kerusakan: Tingkat | None = None
    # Hanya di dokumen ini. Tidak disalin ke kasus, lacak, kasus_publik, jejak, log, atau paket.
    kontak_pelapor: str | None = None
    # true bila kategori sensitif (K-28): dashboard menyamarkan nomornya sampai petugas membukanya.
    kontak_rahasia: bool | None = None
    disamarkan: list[JenisDataPribadi] | None = None
    waktu: Waktu


# ---------------------------------------------------------------------------
# Kasus, jejak, lacak
# ---------------------------------------------------------------------------


class Kasus(ModelKontrak):
    """Dokumen koleksi `kasus`."""

    id_kasus: str
    status: Status
    kategori: str
    judul_usulan: str
    kategori_usulan: str
    titik: Titik
    geohash: str
    nama_jalan: str
    kelurahan: str
    kecamatan: str
    di_luar_makassar: bool | None = None
    jumlah_pelapor: int
    id_aduan: list[str]
    tingkat_mendesak: Tingkat | None = None
    alasan_mendesak: str | None = None
    tingkat_kerusakan: Tingkat | None = None
    foto: list[str]
    nomor_tiket_lontara: str | None = None
    tanpa_saran_agen: bool | None = None
    waktu_dibuat: Waktu
    waktu_diubah: Waktu
    waktu_status: dict[Status, Waktu]


class Jejak(ModelKontrak):
    """Dokumen sub-koleksi `kasus/{id}/jejak`."""

    urutan: int
    alat: str
    langkah: str
    ringkasan_masukan: str
    hasil: str
    alasan: str
    waktu: Waktu
    lama_ms: int | None = None


class HasilCek(ModelKontrak):
    lulus: bool
    keterangan: str


class CekLokasi(HasilCek):
    jarak_m: float


class CekKemiripan(HasilCek):
    skor: float


class CekBukti(ModelKontrak):
    lokasi: CekLokasi
    waktu: HasilCek
    kemiripan: CekKemiripan | None


class KabarSelesai(ModelKontrak):
    pesan: str
    ada_foto_sesudah: bool | None = None
    cek_bukti: CekBukti | None = None
    waktu: Waktu


class Lacak(ModelKontrak):
    """Dokumen `lacak/{kode_lacak}`. Terbaca siapa pun yang tahu kodenya: tanpa data pribadi,
    koordinat, foto, alamat foto, atau tanda di luar Makassar."""

    kode_lacak: str
    status: Status
    kategori: str
    judul: str
    nama_jalan: str
    jumlah_pelapor: int
    waktu_status: dict[Status, Waktu]
    ringkasan_jejak: list[str]
    kabar_selesai: KabarSelesai | None = None


class FotoLacak(ModelKontrak):
    """Jawaban GET /api/lacak/{kode}/foto."""

    foto_sesudah: str | None
    berlaku_sampai: Waktu | None


class KasusPublik(ModelKontrak):
    id_kasus: str
    kategori: str
    petak: str
    nama_jalan: str
    kelurahan: str
    status: Status
    jumlah_pelapor: int


# ---------------------------------------------------------------------------
# API kasus (Petugas)
# ---------------------------------------------------------------------------


class UbahStatus(ModelKontrak):
    status: StatusManual
    pesan: Annotated[str, Field(max_length=BATAS["pesan_selesai"])] | None = None


class HasilStatus(ModelKontrak):
    id_kasus: str
    status: Status
    waktu: Waktu


class PisahAduan(ModelKontrak):
    id_aduan: IdAduan


class HasilPisah(ModelKontrak):
    id_kasus_baru: str


class FotoPaket(ModelKontrak):
    url: str
    nama: str


class PaketLontara(ModelKontrak):
    judul: str
    detail: str
    kategori: str
    detail_alamat: str
    cari_alamat: str
    pilih_saran: str
    titik: Titik
    foto: list[FotoPaket]


class UbahanTeruskan(ModelKontrak):
    judul: Annotated[str, Field(min_length=1, max_length=BATAS["judul"])] | None = None
    kategori: TeksKategori | None = None


class HasilTeruskan(ModelKontrak):
    paket: PaketLontara
    tautan_bukti: str


class TandaiDiteruskan(ModelKontrak):
    cara: CaraTeruskan
    nomor_tiket_lontara: Annotated[str, Field(max_length=BATAS["nomor_tiket_lontara"])] | None = None


# ---------------------------------------------------------------------------
# Bukti penanganan
# ---------------------------------------------------------------------------


class AcuanBukti(ModelKontrak):
    judul: str
    kategori: str
    nama_jalan: str
    foto_acuan: list[str]
    status_tautan: Literal["aktif", "sudah_dipakai", "ditutup"]


class BuktiBaru(ModelKontrak):
    foto: DataUrlFoto
    lintang: Lintang
    bujur: Bujur
    ketepatan_m: Annotated[float, Field(ge=0, le=100_000, allow_inf_nan=False)] | None = None
    waktu_perangkat: Annotated[str, Field(min_length=1, max_length=40)]
    catatan_pekerjaan: Annotated[str, Field(max_length=BATAS["catatan_pekerjaan"])] | None = None


class Bukti(ModelKontrak):
    id_bukti: str
    id_kasus: str
    foto: str
    titik: Titik
    waktu: Waktu
    cek: CekBukti
    catatan_pekerjaan: str | None = None
    keputusan: Keputusan


class PutuskanBukti(ModelKontrak):
    keputusan: Literal["disetujui", "ditolak"]


class HasilKeputusanBukti(ModelKontrak):
    id_bukti: str
    keputusan: Literal["disetujui", "ditolak"]
    waktu: Waktu


# ---------------------------------------------------------------------------
# Ringkasan dari Tabe'
# ---------------------------------------------------------------------------


class ButirRingkasan(ModelKontrak):
    id_kasus: str
    judul: str
    alasan: str


class Ringkasan(ModelKontrak):
    diperbarui: Waktu
    butir: list[ButirRingkasan]


# ---------------------------------------------------------------------------
# Token Live, lokasi, foto, kasus sekitar, percakapan ketik, sehat
# ---------------------------------------------------------------------------


class BadanKosong(ModelKontrak):
    """Badan `{}` (POST /api/token-live, POST /api/ringkasan/perbarui). Isian apa pun ditolak."""


class TokenLive(ModelKontrak):
    token: str
    model: str
    berlaku_sampai: Waktu


class CariLokasi(ModelKontrak):
    alamat: Annotated[str, Field(min_length=1, max_length=BATAS["alamat_cari"])]


class HasilCariLokasi(ModelKontrak):
    hasil: Annotated[list[HasilLokasi], Field(max_length=3)]


class PermintaanNilaiFoto(ModelKontrak):
    foto: DataUrlFoto


class PermintaanKasusSekitar(Titik):
    kategori: TeksKategori


class KasusSekitar(ModelKontrak):
    id_kasus: str
    judul: str
    status: Status
    jumlah_pelapor: int
    jarak_m: float


class HasilKasusSekitar(ModelKontrak):
    hasil: Annotated[list[KasusSekitar], Field(max_length=3)]


class Sehat(ModelKontrak):
    """Jawaban GET /api/sehat."""

    sehat: Literal[True]
    # Tujuh huruf pertama hash commit yang sedang jalan, atau "lokal" di laptop.
    versi: str = Field(max_length=7)
    lingkungan: Lingkungan


class PesanPercakapan(ModelKontrak):
    peran: Literal["warga", "tabe"]
    teks: Annotated[str, Field(max_length=BATAS["teks_percakapan"])]


class PanggilanFungsi(ModelKontrak):
    nama: NamaFungsi
    argumen: dict[str, Any]


class PermintaanPercakapan(ModelKontrak):
    riwayat: Annotated[list[PesanPercakapan], Field(max_length=BATAS["riwayat_percakapan"])]
    kartu: KartuAduan
    lokasi_awal: HasilLokasi | None = None


class JawabanPercakapan(ModelKontrak):
    jawaban: str
    panggilan: list[PanggilanFungsi]


# ---------------------------------------------------------------------------
# Galat API
# ---------------------------------------------------------------------------

KodeGalat = Literal[
    "masukan_tidak_sah",
    "kategori_tidak_dikenal",
    "teks_terlalu_panjang",
    "foto_terlalu_besar",
    "tidak_berhak",
    "tidak_ditemukan",
    "tautan_tidak_aktif",
    "terlalu_sering",
    "model_gagal",
    "galat_server",
]


class Galat(ModelKontrak):
    kode: KodeGalat
    # Kalimat yang boleh ditampilkan ke warga atau petugas.
    pesan: str = Field(max_length=200)


class JawabanGalat(ModelKontrak):
    """Bentuk semua jawaban gagal: { "galat": Galat }."""

    galat: Galat
