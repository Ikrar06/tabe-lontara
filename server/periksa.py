"""Pemeriksaan ulang masukan dari browser sebelum disimpan (aturan server, docs/KEAMANAN.md).

Fungsi melempar GalatApi berkode kontrak bila masukan ditolak:
- kategori di luar 47 nama: 400 kategori_tidak_dikenal
- titik tidak masuk akal, nomor HP tidak sah, foto bukan JPEG atau rusak: 400 masukan_tidak_sah
- foto melewati batas ukuran: 413 foto_terlalu_besar

Penyamaran data pribadi mengikuti pola di kontrak/api.md bagian "Penyamaran data pribadi" dan
web/src/keadaan/samarkan.ts. Bedanya, di sini penanda yang sudah ada ("[nomor HP]" dan lainnya)
tidak pernah disentuh, karena teks yang datang dari browser sudah disamarkan sekali: hasilnya
sama bila dijalankan berulang.
"""

import base64
import binascii
import io
import re
import warnings

from PIL import Image, ImageOps

from galat import GalatApi
from model import BATAS
from sumber import Sumber

# ---------------------------------------------------------------------------
# Kategori dan titik
# ---------------------------------------------------------------------------


def kategori_sah(nama: str, sumber: Sumber) -> str:
    """Nama kategori persis salah satu dari 47 nama. Selain itu 400 kategori_tidak_dikenal."""
    if nama not in sumber.kategori_sah:
        raise GalatApi(400, "kategori_tidak_dikenal")
    return nama


def titik_masuk_akal(lintang: float, bujur: float) -> None:
    """Rentang sudah diperiksa model Pydantic. Di sini menolak titik 0,0 (GPS belum dapat)."""
    if abs(lintang) < 1e-6 and abs(bujur) < 1e-6:
        raise GalatApi(400, "masukan_tidak_sah", "Lokasi belum terbaca. Coba setel lokasi lagi.")


# ---------------------------------------------------------------------------
# Data pribadi
# ---------------------------------------------------------------------------

_PENANDA = re.compile(r"\[(?:NIK|nomor KK|nomor HP|email|nomor rekening|kata sandi atau kode)\]")
_PENGISI = r"(?:saya|aku|nya|adalah|itu)"

# Urutan penting: rekening dan kata sandi lebih dulu dari NIK dan nomor HP, supaya angkanya tidak
# terbaca sebagai NIK atau nomor HP. Semua pola ASCII, sama seperti di browser.
_ATURAN: tuple[tuple[str, re.Pattern[str], str], ...] = (
    ("email", re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+", re.ASCII), "[email]"),
    (
        "kata sandi atau kode",
        re.compile(
            rf"\b(password|kata sandi|sandi|pin|otp|kode verifikasi)\b((?:\s*(?:{_PENGISI}|:|=))*)\s*"
            rf"(?!{_PENGISI}\b)(?![:=])[^\s,.;\[\]]+",
            re.IGNORECASE | re.ASCII,
        ),
        r"\1\2 [kata sandi atau kode]",
    ),
    (
        "nomor rekening",
        re.compile(
            r"\b(rekening|rek\.?|bca|bri|bni|bsi|btn|mandiri)\b(\D{0,24}?)\d(?:[ -]?\d){9,15}(?!\d)",
            re.IGNORECASE | re.ASCII,
        ),
        r"\1\2[nomor rekening]",
    ),
    ("NIK", re.compile(r"(?<!\d)\d(?:[ .-]?\d){15}(?!\d)", re.ASCII), "[NIK]"),
    (
        "nomor HP",
        re.compile(r"(?<!\d)(?:\+?62[ .-]?8(?:[ .-]?\d){7,11}|08(?:[ .-]?\d){8,12})(?!\d)", re.ASCII),
        "[nomor HP]",
    ),
)


def _samarkan_potongan(teks: str, jenis: list[str]) -> str:
    for nama, pola, ganti in _ATURAN:
        baru = pola.sub(ganti, teks)
        if baru != teks:
            teks = baru
            if nama not in jenis:
                jenis.append(nama)
    return teks


def samarkan(teks: str) -> tuple[str, list[str]]:
    """Mengganti pola data pribadi dengan penanda seperti "[nomor HP]". Mengembalikan teks baru dan
    jenis yang disamarkan. Penanda yang sudah ada tidak diubah, jadi aman dijalankan berulang."""
    jenis: list[str] = []
    potongan: list[str] = []
    awal = 0
    for cocok in _PENANDA.finditer(teks):
        potongan.append(_samarkan_potongan(teks[awal : cocok.start()], jenis))
        potongan.append(cocok.group(0))
        awal = cocok.end()
    potongan.append(_samarkan_potongan(teks[awal:], jenis))
    return "".join(potongan), jenis


def rapikan_nomor_hp(masukan: str) -> str | None:
    """Nomor HP yang layak disimpan di kontak_pelapor: 10 sampai 14 angka, diawali 08, 628,
    atau +628. Sama dengan rapikanNomorHp di browser. None bila bukan nomor HP."""
    angka = re.sub(r"[^0-9+]", "", masukan)
    return angka if re.fullmatch(r"\+?628[0-9]{7,11}|08[0-9]{8,12}", angka) else None


def kontak_sah(masukan: str) -> str:
    nomor = rapikan_nomor_hp(masukan)
    if nomor is None:
        raise GalatApi(400, "masukan_tidak_sah", "Nomor HP untuk dihubungi tidak dikenali.")
    return nomor


# ---------------------------------------------------------------------------
# Foto (KM6)
# ---------------------------------------------------------------------------

AWALAN_JPEG = "data:image/jpeg;base64,"
_PANJANG_BASE64_MAKS = 4 * ((BATAS["foto_byte"] + 2) // 3)
# Batas piksel Pillow menahan bom dekompresi: berkas kecil yang mengembang menjadi gambar raksasa.
BATAS_PIKSEL = 24_000_000
SISI_TERPANJANG = 1600
MUTU_JPEG = 85

Image.MAX_IMAGE_PIXELS = BATAS_PIKSEL


def baca_data_url_jpeg(data_url: str) -> bytes:
    """Data URL JPEG menjadi byte. Panjang diperiksa sebelum didekode, ukuran dan tanda awal JPEG
    sesudahnya."""
    if not data_url.startswith(AWALAN_JPEG):
        raise GalatApi(400, "masukan_tidak_sah", "Foto harus berupa JPEG.")
    isi = data_url[len(AWALAN_JPEG) :]
    if len(isi) > _PANJANG_BASE64_MAKS:
        raise GalatApi(413, "foto_terlalu_besar")
    try:
        mentah = base64.b64decode(isi, validate=True)
    except (binascii.Error, ValueError):
        raise GalatApi(400, "masukan_tidak_sah", "Foto tidak bisa dibaca. Ambil ulang fotonya.") from None
    if len(mentah) > BATAS["foto_byte"]:
        raise GalatApi(413, "foto_terlalu_besar")
    if not mentah.startswith(b"\xff\xd8\xff"):
        raise GalatApi(400, "masukan_tidak_sah", "Foto harus berupa JPEG.")
    return mentah


def sandi_ulang_jpeg(mentah: bytes) -> bytes:
    """Membuka foto dan menyandinya ulang menjadi JPEG baru: arah diluruskan, sisi terpanjang paling
    banyak 1.600 piksel, tanpa EXIF (lokasi, jenis perangkat) dan tanpa muatan selipan. Berat untuk
    CPU, jadi dipanggil lewat asyncio.to_thread. Gagal dibuka berarti ditolak."""
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(mentah), formats=["JPEG"]) as asli:
                if asli.width * asli.height > BATAS_PIKSEL:
                    raise ValueError("terlalu banyak piksel")
                gambar = ImageOps.exif_transpose(asli).convert("RGB")
                gambar.thumbnail((SISI_TERPANJANG, SISI_TERPANJANG), Image.Resampling.LANCZOS)
                # Hanya piksel yang dibawa: Pillow menyalin komentar (COM) dan profil ICC dari info
                # saat menyimpan, dan keduanya bisa memuat teks selipan atau sidik perangkat.
                bersih = Image.frombytes("RGB", gambar.size, gambar.tobytes())
                keluar = io.BytesIO()
                bersih.save(keluar, format="JPEG", quality=MUTU_JPEG, optimize=True)
                return keluar.getvalue()
    except Exception:
        raise GalatApi(400, "masukan_tidak_sah", "Foto tidak bisa dibaca. Ambil ulang fotonya.") from None
