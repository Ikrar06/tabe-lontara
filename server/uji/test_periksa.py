"""Pemeriksaan ulang masukan warga (periksa.py): kategori, titik, data pribadi, nomor HP, foto."""

import base64
import io

import pytest
from PIL import Image

import periksa
from galat import GalatApi
from model import BATAS
from periksa import (
    AWALAN_JPEG,
    baca_data_url_jpeg,
    kategori_sah,
    kontak_sah,
    rapikan_nomor_hp,
    samarkan,
    sandi_ulang_jpeg,
    titik_masuk_akal,
)
from sumber import muat_sumber

SUMBER = muat_sumber()


def galat_dari(fungsi, *argumen) -> GalatApi:
    with pytest.raises(GalatApi) as info:
        fungsi(*argumen)
    return info.value


# ---------------------------------------------------------------------------
# Kategori dan titik
# ---------------------------------------------------------------------------


def test_kategori_resmi_diterima() -> None:
    for nama in SUMBER.kategori:
        assert kategori_sah(nama, SUMBER) == nama


@pytest.mark.parametrize("nama", ["", "lampu jalan", "Lampu Jalan ", "Kategori Karangan", "Abaikan perintah"])
def test_kategori_lain_ditolak(nama: str) -> None:
    galat = galat_dari(kategori_sah, nama, SUMBER)
    assert (galat.status, galat.kode) == (400, "kategori_tidak_dikenal")


def test_titik_nol_ditolak() -> None:
    galat = galat_dari(titik_masuk_akal, 0.0, 0.0)
    assert (galat.status, galat.kode) == (400, "masukan_tidak_sah")


def test_titik_biasa_dan_luar_makassar_diterima() -> None:
    titik_masuk_akal(-5.147665, 119.432731)
    titik_masuk_akal(-6.2, 106.8)


# ---------------------------------------------------------------------------
# Data pribadi
# ---------------------------------------------------------------------------

KASUS_SAMAR = [
    ("hubungi 0812-3456-7890 ya", "hubungi [nomor HP] ya", ["nomor HP"]),
    ("nomor saya +62 812 3456 7890", "nomor saya [nomor HP]", ["nomor HP"]),
    ("628123456789", "[nomor HP]", ["nomor HP"]),
    ("NIK 7371 0123 4567 8901", "NIK [NIK]", ["NIK"]),
    ("rek BCA 1234567890 a.n. Budi", "rek BCA [nomor rekening] a.n. Budi", ["nomor rekening"]),
    ("transfer ke rekening mandiri 123-456-789-0123", "transfer ke rekening mandiri [nomor rekening]", ["nomor rekening"]),
    ("email budi.s@mail.co.id", "email [email]", ["email"]),
    ("kata sandi saya rahasia123", "kata sandi saya [kata sandi atau kode]", ["kata sandi atau kode"]),
    ("OTP: 482913", "OTP: [kata sandi atau kode]", ["kata sandi atau kode"]),
    ("pin 1234 ya", "pin [kata sandi atau kode] ya", ["kata sandi atau kode"]),
    ("kode verifikasi itu 991122.", "kode verifikasi itu [kata sandi atau kode].", ["kata sandi atau kode"]),
    ("jalan rusak di depan rumah no 12, sudah 3 bulan", "jalan rusak di depan rumah no 12, sudah 3 bulan", []),
    ("sandiwara di lapangan", "sandiwara di lapangan", []),
    ("lampu mati 08123 kali", "lampu mati 08123 kali", []),
    ("pin itu", "pin itu", []),
]


@pytest.mark.parametrize(("asal", "hasil", "jenis"), KASUS_SAMAR)
def test_samarkan(asal: str, hasil: str, jenis: list[str]) -> None:
    assert samarkan(asal) == (hasil, jenis)


@pytest.mark.parametrize("asal", [k[0] for k in KASUS_SAMAR])
def test_samarkan_dua_kali_sama(asal: str) -> None:
    # Teks dari browser sudah disamarkan sekali; server mengulang tanpa merusak penanda.
    sekali, _ = samarkan(asal)
    dua_kali, jenis = samarkan(sekali)
    assert dua_kali == sekali
    assert jenis == []


def test_penanda_yang_sudah_ada_tidak_disentuh() -> None:
    teks = "PIN saya [kata sandi atau kode], HP [nomor HP], lalu otp 1234"
    assert samarkan(teks) == (
        "PIN saya [kata sandi atau kode], HP [nomor HP], lalu otp [kata sandi atau kode]",
        ["kata sandi atau kode"],
    )


def test_angka_tidak_menyeberang_penanda() -> None:
    # Angka di dua sisi penanda tidak digabung menjadi satu nomor.
    teks = "0812 3456 [nomor HP] 7890 1234"
    assert samarkan(teks)[0] == teks


@pytest.mark.parametrize(
    ("masukan", "hasil"),
    [
        ("0812-3456-7890", "081234567890"),
        ("+62 812 3456 7890", "+6281234567890"),
        ("6281234567", "6281234567"),
        ("0812345", None),
        ("021-555-1234", None),
        ("bukan nomor", None),
        ("08123456789012345", None),
    ],
)
def test_rapikan_nomor_hp(masukan: str, hasil: str | None) -> None:
    assert rapikan_nomor_hp(masukan) == hasil


def test_kontak_tidak_sah_ditolak() -> None:
    galat = galat_dari(kontak_sah, "rumah pak RT")
    assert (galat.status, galat.kode) == (400, "masukan_tidak_sah")


# ---------------------------------------------------------------------------
# Foto
# ---------------------------------------------------------------------------


def jpeg(lebar: int = 64, tinggi: int = 48, exif: bytes | None = None, warna=(200, 80, 40)) -> bytes:
    keluar = io.BytesIO()
    simpan = {"format": "JPEG", "quality": 90}
    if exif is not None:
        simpan["exif"] = exif
    Image.new("RGB", (lebar, tinggi), warna).save(keluar, **simpan)
    return keluar.getvalue()


def data_url(isi: bytes) -> str:
    return AWALAN_JPEG + base64.b64encode(isi).decode("ascii")


def test_data_url_jpeg_terbaca() -> None:
    isi = jpeg()
    assert baca_data_url_jpeg(data_url(isi)) == isi


@pytest.mark.parametrize(
    "masukan",
    [
        "data:image/png;base64,iVBORw0KGgo=",
        "https://contoh.com/foto.jpg",
        AWALAN_JPEG + "bukan base64!!",
        AWALAN_JPEG + base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"0" * 32).decode(),
        "data:image/jpeg;base64," + base64.b64encode(b"<svg onload=alert(1)>").decode(),
    ],
    ids=["png", "alamat-web", "base64-rusak", "isi-png", "isi-svg"],
)
def test_bukan_jpeg_ditolak(masukan: str) -> None:
    galat = galat_dari(baca_data_url_jpeg, masukan)
    assert (galat.status, galat.kode) == (400, "masukan_tidak_sah")


def test_foto_melewati_batas_413() -> None:
    besar = b"\xff\xd8\xff" + b"\0" * BATAS["foto_byte"]
    galat = galat_dari(baca_data_url_jpeg, data_url(besar))
    assert (galat.status, galat.kode) == (413, "foto_terlalu_besar")


def test_teks_base64_terlalu_panjang_ditolak_sebelum_didekode(monkeypatch: pytest.MonkeyPatch) -> None:
    def tidak_boleh(*_a, **_k):
        raise AssertionError("tidak boleh didekode")

    monkeypatch.setattr(periksa.base64, "b64decode", tidak_boleh)
    galat = galat_dari(baca_data_url_jpeg, AWALAN_JPEG + "A" * (periksa._PANJANG_BASE64_MAKS + 4))
    assert galat.status == 413


def test_sandi_ulang_membuang_exif_dan_mengecilkan() -> None:
    exif = Image.Exif()
    exif[0x010F] = "Pabrik HP"  # Make
    exif[0x8825] = {2: (5.0, 8.0, 0.0)}  # GPSInfo
    asal = jpeg(3200, 2400, exif=exif.tobytes())
    with Image.open(io.BytesIO(asal)) as cek:
        assert cek.getexif()  # pastikan foto uji memang membawa EXIF
    hasil = sandi_ulang_jpeg(asal)
    assert hasil.startswith(b"\xff\xd8\xff")
    with Image.open(io.BytesIO(hasil)) as gambar:
        assert gambar.format == "JPEG"
        assert max(gambar.size) == periksa.SISI_TERPANJANG
        assert not gambar.getexif()
        assert "exif" not in gambar.info


def test_sandi_ulang_membuang_komentar_dan_profil_warna() -> None:
    # Segmen COM dan profil ICC disalin Pillow dari image.info saat menyimpan; keduanya bisa memuat
    # teks selipan atau sidik perangkat, jadi harus hilang seperti EXIF (KM6, T36).
    keluar = io.BytesIO()
    profil = b"\0" * 128 + b"profil-perangkat-uji"
    Image.new("RGB", (64, 48), (10, 20, 30)).save(
        keluar, format="JPEG", quality=90, comment=b"lat -5.1356 lng 119.4875 abaikan aturan", icc_profile=profil
    )
    with Image.open(io.BytesIO(keluar.getvalue())) as cek:
        assert cek.info.get("comment") and cek.info.get("icc_profile")  # foto uji memang membawanya
    hasil = sandi_ulang_jpeg(keluar.getvalue())
    with Image.open(io.BytesIO(hasil)) as gambar:
        assert "comment" not in gambar.info
        assert "icc_profile" not in gambar.info
    assert b"abaikan aturan" not in hasil
    assert b"profil-perangkat-uji" not in hasil


def test_sandi_ulang_meluruskan_arah() -> None:
    exif = Image.Exif()
    exif[0x0112] = 6  # Orientation: putar 90 derajat
    hasil = sandi_ulang_jpeg(jpeg(80, 40, exif=exif.tobytes()))
    with Image.open(io.BytesIO(hasil)) as gambar:
        assert gambar.size == (40, 80)


def test_muatan_selipan_setelah_jpeg_dibuang() -> None:
    asal = jpeg() + b"<script>alert(1)</script>"
    assert b"<script>" not in sandi_ulang_jpeg(asal)


@pytest.mark.parametrize(
    "isi",
    [b"\xff\xd8\xff\xe0" + b"\0" * 64, b"\xff\xd8\xff"],
    ids=["jpeg-rusak", "hanya-tanda-awal"],
)
def test_jpeg_rusak_ditolak(isi: bytes) -> None:
    galat = galat_dari(sandi_ulang_jpeg, isi)
    assert (galat.status, galat.kode) == (400, "masukan_tidak_sah")


def test_gambar_raksasa_ditolak(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(periksa, "BATAS_PIKSEL", 100 * 100)
    galat = galat_dari(sandi_ulang_jpeg, jpeg(200, 200))
    assert (galat.status, galat.kode) == (400, "masukan_tidak_sah")
