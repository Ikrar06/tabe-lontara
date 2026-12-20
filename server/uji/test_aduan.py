"""POST /api/aduan (A1: "Selesai bila", T3, T30, T35) dan bagian murni simpan.py.

Firestore, Storage, dan agen diganti tiruan; transaksi Firestore diuji ke staging secara terpisah.
"""

import asyncio
import base64
import io
import json
import re

import pytest
from fastapi.testclient import TestClient
from PIL import Image

import agen
import penjaga
import simpan
from main import buat_app
from model import POLA_ID_ADUAN, POLA_KODE_LACAK
from penjaga import PencatatLaju
from rute import aduan as rute_aduan
from rute.aduan import PenahanGanda
from setelan import Setelan

ASAL_WEB = "https://contoh.web.app"
TOKEN_APP_CHECK_SAH = "token-app-check-sah"


def jpeg_data_url(exif: bytes | None = None) -> str:
    keluar = io.BytesIO()
    simpan_opsi = {"format": "JPEG", "quality": 90}
    if exif is not None:
        simpan_opsi["exif"] = exif
    Image.new("RGB", (120, 90), (90, 90, 90)).save(keluar, **simpan_opsi)
    return "data:image/jpeg;base64," + base64.b64encode(keluar.getvalue()).decode()


def contoh(**ubah) -> dict:
    """Contoh dari kontrak/api.md bagian 4, dengan foto JPEG sungguhan."""
    dasar = {
        "judul": "Jalan berlubang di depan minimarket",
        "detail": "Ada lubang besar di jalan depan minimarket, tadi ada motor hampir jatuh.",
        "kategori": "Jalan Bolong",
        "detail_alamat": "Depan minimarket, sebelum lampu merah",
        "sejak": "Sepekan lalu",
        "lokasi": {
            "lintang": -5.1611,
            "bujur": 119.4362,
            "sumber": "gps",
            "nama_jalan": "Jl. Sultan Alauddin",
            "kelurahan": "Gunung Sari",
            "kecamatan": "Rappocini",
        },
        "foto": [jpeg_data_url()],
        "sumber_foto": ["kamera"],
        "kanal": "suara",
    }
    return {**dasar, **ubah}


class Gudang:
    """Tiruan simpan.py dan agen: mencatat yang akan ditulis."""

    def __init__(self) -> None:
        self.unggahan: list[tuple[str, list[bytes]]] = []
        self.disimpan: list[tuple[dict, dict, str | None]] = []
        self.dihapus: list[list[str]] = []
        self.agen: list[str] = []
        self.simpan_gagal = False
        self.agen_gagal: BaseException | None = None
        self.nomor = 156

    async def unggah_foto(self, id_aduan: str, isi: list[bytes]) -> list[str]:
        self.unggahan.append((id_aduan, isi))
        return [f"aduan/{id_aduan}/{i:016x}.jpg" for i in range(len(isi))]

    async def hapus_foto(self, jalur: list[str]) -> None:
        self.dihapus.append(jalur)

    async def simpan_aduan_baru(self, aduan: dict, lacak: dict, dukung: str | None) -> str:
        if self.simpan_gagal:
            raise RuntimeError("firestore putus")
        self.nomor += 1
        self.disimpan.append((aduan, lacak, dukung))
        return f"TL-{self.nomor:04d}"

    async def olah_aduan(self, id_aduan: str) -> None:
        self.agen.append(id_aduan)
        if self.agen_gagal is not None:
            raise self.agen_gagal


@pytest.fixture
def gudang(monkeypatch) -> Gudang:
    tiruan = Gudang()
    monkeypatch.setattr(simpan, "unggah_foto", tiruan.unggah_foto)
    monkeypatch.setattr(simpan, "hapus_foto", tiruan.hapus_foto)
    monkeypatch.setattr(simpan, "simpan_aduan_baru", tiruan.simpan_aduan_baru)
    monkeypatch.setattr(agen, "olah_aduan", tiruan.olah_aduan)

    async def app_check(token: str) -> None:
        if token != TOKEN_APP_CHECK_SAH:
            raise ValueError("tidak sah")

    monkeypatch.setattr(penjaga, "_periksa_token_app_check", app_check)
    monkeypatch.setattr(penjaga, "_laju", PencatatLaju())
    monkeypatch.setattr(rute_aduan, "_penahan", PenahanGanda())
    return tiruan


@pytest.fixture
def klien_uji() -> TestClient:
    # Penangan log memegang sys.stdout saat aplikasi dibuat: uji yang memeriksa log meminta
    # capfd lebih dulu dari fixture ini.
    app = buat_app(Setelan(lingkungan="produksi", versi="a1b2c3d", app_check_wajib=True, asal_web_diizinkan=(ASAL_WEB,)))
    return TestClient(app, raise_server_exceptions=False)


def kirim(klien_uji: TestClient, badan: object, kepala: dict | None = None):
    return klien_uji.post(
        "/api/aduan",
        content=json.dumps(badan),
        headers={"content-type": "application/json", **({"X-Firebase-AppCheck": TOKEN_APP_CHECK_SAH} if kepala is None else kepala)},
    )


def cek_galat(jawaban, status: int, kode: str) -> None:
    assert jawaban.status_code == status, jawaban.text
    assert jawaban.json()["galat"]["kode"] == kode


# ---------------------------------------------------------------------------
# Jalur berhasil
# ---------------------------------------------------------------------------


def test_aduan_sah_201(gudang: Gudang, klien_uji: TestClient) -> None:
    jawaban = kirim(klien_uji, contoh())
    assert jawaban.status_code == 201, jawaban.text
    isi = jawaban.json()
    assert set(isi) == {"id_aduan", "kode_lacak", "waktu"}
    assert re.fullmatch(POLA_ID_ADUAN, isi["id_aduan"])
    assert isi["kode_lacak"] == "TL-0157"
    assert isi["waktu"].endswith("+08:00")
    assert jawaban.headers["cache-control"] == "no-store"

    (aduan, lacak, dukung), = gudang.disimpan
    assert dukung is None
    assert aduan["id_aduan"] == isi["id_aduan"]
    assert aduan["id_kasus"] is None
    assert aduan["kategori"] == "Jalan Bolong"
    assert aduan["sejak"] == "Sepekan lalu"
    assert aduan["foto"] == [f"aduan/{isi['id_aduan']}/{0:016x}.jpg"]
    assert aduan["sumber_foto"] == ["kamera"]
    assert aduan["lokasi"]["sumber"] == "gps"
    assert len(aduan["geohash"]) == 9 and aduan["geohash"].startswith("qxhftu")
    assert aduan["waktu"] == isi["waktu"]
    assert "kontak_pelapor" not in aduan and "disamarkan" not in aduan

    assert lacak == {
        "status": "diterima",
        "kategori": "Jalan Bolong",
        "judul": "Jalan berlubang di depan minimarket",
        "nama_jalan": "Jl. Sultan Alauddin",
        "jumlah_pelapor": 1,
        "waktu_status": {"diterima": isi["waktu"]},
        "ringkasan_jejak": [],
    }
    # Agen berjalan sesudah jawaban (TestClient menjalankan tugas latar sebelum kembali).
    assert gudang.agen == [isi["id_aduan"]]


def test_aduan_tanpa_foto_dan_tanpa_isian_pilihan(gudang: Gudang, klien_uji: TestClient) -> None:
    badan = contoh(foto=[], kanal="ketik")
    for kunci in ("sumber_foto", "detail_alamat", "sejak"):
        badan.pop(kunci)
    badan["lokasi"] = {"lintang": -5.1611, "bujur": 119.4362, "sumber": "disebut_warga"}
    jawaban = kirim(klien_uji, badan)
    assert jawaban.status_code == 201, jawaban.text
    (aduan, lacak, _), = gudang.disimpan
    assert aduan["foto"] == [] and aduan["detail_alamat"] == ""
    assert "sejak" not in aduan and "sumber_foto" not in aduan
    assert lacak["nama_jalan"] == ""
    assert gudang.unggahan == [(aduan["id_aduan"], [])] or gudang.unggahan == []


def test_lokasi_luar_makassar_tetap_diterima(gudang: Gudang, klien_uji: TestClient) -> None:
    badan = contoh()
    badan["lokasi"] = {"lintang": -6.2, "bujur": 106.8, "sumber": "gps"}
    assert kirim(klien_uji, badan).status_code == 201


def test_dukung_kasus_diteruskan_ke_penyimpan(gudang: Gudang, klien_uji: TestClient) -> None:
    assert kirim(klien_uji, contoh(dukung_id_kasus="K-0042")).status_code == 201
    assert gudang.disimpan[0][2] == "K-0042"


# ---------------------------------------------------------------------------
# Pemeriksaan ulang
# ---------------------------------------------------------------------------


def test_kategori_di_luar_daftar_400(gudang: Gudang, klien_uji: TestClient) -> None:
    cek_galat(kirim(klien_uji, contoh(kategori="Jalan Rusak Parah")), 400, "kategori_tidak_dikenal")
    assert gudang.disimpan == [] and gudang.unggahan == []


@pytest.mark.parametrize(
    ("isian", "panjang"),
    [("detail", 1001), ("detail_alamat", 201), ("judul", 81), ("sejak", 61), ("kontak_pelapor", 21)],
)
def test_teks_terlalu_panjang_400(gudang: Gudang, klien_uji: TestClient, isian: str, panjang: int) -> None:
    cek_galat(kirim(klien_uji, contoh(**{isian: "a" * panjang})), 400, "teks_terlalu_panjang")
    assert gudang.disimpan == []


@pytest.mark.parametrize(
    "ubah",
    [
        {"judul": "   "},
        {"kanal": "whatsapp"},
        {"isian_asing": 1},
        {"sumber_foto": ["kamera", "galeri"]},
        {"sumber_foto": ["dari_internet"]},
        {"foto": ["https://contoh.com/a.jpg"]},
        {"kontak_pelapor": "rumah pak RT"},
        {"dukung_id_kasus": "../kasus"},
        {"lokasi": {"lintang": 0, "bujur": 0, "sumber": "gps"}},
        {"lokasi": {"lintang": 95, "bujur": 119.4, "sumber": "gps"}},
        {"foto": [jpeg_data_url()] * 4},
    ],
    ids=[
        "judul-kosong",
        "kanal",
        "isian-asing",
        "sumber-foto-beda-panjang",
        "sumber-foto-asing",
        "foto-alamat-web",
        "kontak-bukan-hp",
        "id-kasus",
        "titik-nol",
        "lintang",
        "empat-foto",
    ],
)
def test_masukan_tidak_sah_400(gudang: Gudang, klien_uji: TestClient, ubah: dict) -> None:
    cek_galat(kirim(klien_uji, contoh(**ubah)), 400, "masukan_tidak_sah")
    assert gudang.disimpan == [] and gudang.unggahan == []


def test_foto_terlalu_besar_413(gudang: Gudang, klien_uji: TestClient) -> None:
    besar = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff" + b"\0" * 410_000).decode()
    cek_galat(kirim(klien_uji, contoh(foto=[besar])), 413, "foto_terlalu_besar")


def test_badan_bukan_json_400(gudang: Gudang, klien_uji: TestClient) -> None:
    jawaban = klien_uji.post(
        "/api/aduan",
        content=b"{bukan json",
        headers={"content-type": "application/json", "X-Firebase-AppCheck": TOKEN_APP_CHECK_SAH},
    )
    cek_galat(jawaban, 400, "masukan_tidak_sah")


# ---------------------------------------------------------------------------
# Data pribadi dan log
# ---------------------------------------------------------------------------


def test_data_pribadi_disamarkan_dan_kontak_terpisah(capfd, gudang: Gudang, klien_uji: TestClient) -> None:
    badan = contoh(
        judul="Lubang, hubungi 0812-3456-7890",
        detail="NIK saya 7371012345678901, email budi@contoh.id. Lubangnya dalam.",
        detail_alamat="Rumah 081299998888",
        sejak="Sejak kemarin, pin 4455",
        kategori="Sedot Tinja",
        kontak_pelapor="0812-3456-7890",
        izin_kontak=True,
    )
    jawaban = kirim(klien_uji, badan)
    assert jawaban.status_code == 201, jawaban.text
    (aduan, lacak, _), = gudang.disimpan
    assert aduan["judul"] == "Lubang, hubungi [nomor HP]"
    assert aduan["detail"] == "NIK saya [NIK], email [email]. Lubangnya dalam."
    assert aduan["detail_alamat"] == "Rumah [nomor HP]"
    assert aduan["sejak"] == "Sejak kemarin, pin [kata sandi atau kode]"
    assert set(aduan["disamarkan"]) == {"nomor HP", "NIK", "email", "kata sandi atau kode"}
    assert aduan["kontak_pelapor"] == "081234567890"
    assert lacak["judul"] == "Lubang, hubungi [nomor HP]"
    assert "kontak_pelapor" not in lacak
    assert not {"lokasi", "foto", "di_luar_makassar", "detail"} & set(lacak)

    keluaran = capfd.readouterr()
    log = keluaran.out + keluaran.err
    assert "aduan_diterima" in log
    for rahasia in ("0812", "7371012345678901", "budi@contoh.id", "Lubang", "minimarket", "4455", "Rumah"):
        assert rahasia not in log


def test_teks_yang_sudah_disamarkan_browser_tidak_berubah(gudang: Gudang, klien_uji: TestClient) -> None:
    badan = contoh(judul="Lubang, kata sandi saya [kata sandi atau kode]", detail="HP [nomor HP] ya")
    assert kirim(klien_uji, badan).status_code == 201
    (aduan, _, _), = gudang.disimpan
    assert aduan["judul"] == "Lubang, kata sandi saya [kata sandi atau kode]"
    assert aduan["detail"] == "HP [nomor HP] ya"
    assert "disamarkan" not in aduan


def test_foto_disimpan_tanpa_exif(gudang: Gudang, klien_uji: TestClient) -> None:
    exif = Image.Exif()
    exif[0x010F] = "Pabrik HP"
    assert kirim(klien_uji, contoh(foto=[jpeg_data_url(exif.tobytes())])).status_code == 201
    (_, (isi,)), = gudang.unggahan
    with Image.open(io.BytesIO(isi)) as gambar:
        assert gambar.format == "JPEG"
        assert not gambar.getexif()
    assert b"Pabrik HP" not in isi


# ---------------------------------------------------------------------------
# Agen, kegagalan, dan kiriman ganda
# ---------------------------------------------------------------------------


def test_agen_gagal_tidak_menggagalkan_201(capfd, gudang: Gudang, klien_uji: TestClient) -> None:
    gudang.agen_gagal = RuntimeError("model meledak berisi Jalan berlubang")
    jawaban = kirim(klien_uji, contoh())
    assert jawaban.status_code == 201
    assert gudang.agen == [jawaban.json()["id_aduan"]]
    log = capfd.readouterr().out
    assert "agen_gagal" in log and "RuntimeError" in log
    assert "meledak" not in log


def test_agen_melewati_batas_waktu_dicatat(capfd, gudang: Gudang, klien_uji: TestClient, monkeypatch) -> None:
    async def lambat(id_aduan: str) -> None:
        await asyncio.sleep(5)

    monkeypatch.setattr(agen, "olah_aduan", lambat)
    monkeypatch.setattr(rute_aduan, "BATAS_WAKTU_AGEN_DETIK", 0.05)
    assert kirim(klien_uji, contoh()).status_code == 201
    assert "TimeoutError" in capfd.readouterr().out


def test_simpan_gagal_500_foto_dibersihkan_dan_boleh_diulang(gudang: Gudang, klien_uji: TestClient) -> None:
    gudang.simpan_gagal = True
    cek_galat(kirim(klien_uji, contoh()), 500, "galat_server")
    assert len(gudang.dihapus) == 1 and gudang.dihapus[0][0].startswith("aduan/")
    assert gudang.agen == []
    gudang.simpan_gagal = False
    assert kirim(klien_uji, contoh()).status_code == 201


def test_kiriman_ganda_dijawab_sama_tanpa_menyimpan_lagi(gudang: Gudang, klien_uji: TestClient) -> None:
    badan = contoh()
    pertama = kirim(klien_uji, badan)
    kedua = kirim(klien_uji, badan)
    assert pertama.status_code == kedua.status_code == 201
    assert pertama.json() == kedua.json()
    assert len(gudang.disimpan) == 1 and len(gudang.agen) == 1
    # Isi yang berbeda adalah aduan baru.
    assert kirim(klien_uji, contoh(detail="Lubang kedua")).json()["kode_lacak"] == "TL-0158"


def test_penahan_ganda_menunggu_yang_sedang_berjalan() -> None:
    async def jalan() -> None:
        penahan = PenahanGanda()
        masa = penahan.mulai("k")
        assert penahan.ambil("k") is masa
        tunggu = asyncio.ensure_future(asyncio.shield(penahan.ambil("k")))
        await asyncio.sleep(0)
        masa.set_result("hasil")
        assert await tunggu == "hasil"
        penahan.lepas("x", penahan.mulai("x"), ValueError("gagal"))
        assert penahan.ambil("x") is None

    asyncio.run(jalan())


def test_penahan_ganda_berukuran_tetap_dan_kedaluwarsa(monkeypatch) -> None:
    async def jalan() -> None:
        penahan = PenahanGanda(jendela=600, maks=3)
        for i in range(10):
            penahan.mulai(f"k{i}").set_result(i)
        assert len(penahan) == 3
        assert penahan.ambil("k0") is None and penahan.ambil("k9") is not None
        jam = [1000.0]
        monkeypatch.setattr(rute_aduan.time, "monotonic", lambda: jam[0])
        penahan2 = PenahanGanda(jendela=600, maks=10)
        penahan2.mulai("a").set_result(1)
        jam[0] += 601
        assert penahan2.ambil("a") is None
        assert len(penahan2) == 0

    asyncio.run(jalan())


# ---------------------------------------------------------------------------
# Penjaga
# ---------------------------------------------------------------------------


def test_tanpa_app_check_401_tanpa_menyentuh_penyimpan(gudang: Gudang, klien_uji: TestClient) -> None:
    cek_galat(kirim(klien_uji, contoh(), kepala={}), 401, "tidak_berhak")
    cek_galat(kirim(klien_uji, contoh(), kepala={"X-Firebase-AppCheck": "karangan"}), 401, "tidak_berhak")
    assert gudang.disimpan == [] and gudang.unggahan == []


def test_aduan_keenam_dalam_10_menit_429(gudang: Gudang, klien_uji: TestClient) -> None:
    hasil = [kirim(klien_uji, contoh(detail=f"Lubang nomor {i}")).status_code for i in range(6)]
    assert hasil == [201] * 5 + [429]
    assert len(gudang.disimpan) == 5


# ---------------------------------------------------------------------------
# Bagian murni simpan.py
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(("lama", "baru"), [(0, 1), (156, 157), (8998, 8999), (8999, 10_000), (10_000, 10_001)])
def test_nomor_lacak_melompati_data_contoh(lama: int, baru: int) -> None:
    assert simpan.nomor_lacak_berikut(lama) == baru


def test_kode_lacak_dan_id_aduan_sesuai_pola() -> None:
    assert simpan.kode_lacak(157) == "TL-0157"
    for nomor in (1, 157, 8999, 10_000, 999_999):
        assert re.fullmatch(POLA_KODE_LACAK, simpan.kode_lacak(nomor))
    ids = {simpan.id_aduan_baru() for _ in range(200)}
    assert len(ids) == 200
    assert all(re.fullmatch(POLA_ID_ADUAN, i) for i in ids)


# ---------------------------------------------------------------------------
# Nomor HP menurut kelompok kategori (K-28)
# ---------------------------------------------------------------------------


def test_kontak_kategori_wajib_dengan_izin_disimpan(gudang: Gudang, klien_uji: TestClient) -> None:
    jawaban = kirim(klien_uji, contoh(kategori="Sedot Tinja", kontak_pelapor="+62 812 3456 7890", izin_kontak=True))
    assert jawaban.status_code == 201, jawaban.text
    (aduan, lacak, _), = gudang.disimpan
    assert aduan["kontak_pelapor"] == "+6281234567890"
    assert "kontak_rahasia" not in aduan
    assert "kontak_pelapor" not in lacak and "izin_kontak" not in aduan


def test_kontak_kategori_sensitif_ditandai_rahasia(gudang: Gudang, klien_uji: TestClient) -> None:
    jawaban = kirim(klien_uji, contoh(kategori="Pungli Sekolah", kontak_pelapor="081234567890", izin_kontak=True))
    assert jawaban.status_code == 201, jawaban.text
    (aduan, lacak, _), = gudang.disimpan
    assert aduan["kontak_pelapor"] == "081234567890"
    assert aduan["kontak_rahasia"] is True
    assert "kontak_rahasia" not in lacak


@pytest.mark.parametrize(
    "ubah",
    [
        {"kategori": "Sedot Tinja"},
        {"kategori": "Sedot Tinja", "izin_kontak": False},
        {"kategori": "Jalan Bolong", "izin_kontak": True},
        {"kategori": "Kebakaran", "izin_kontak": True},
    ],
    ids=["wajib-tanpa-izin", "wajib-izin-ditolak", "kategori-tanpa-nomor", "darurat"],
)
def test_kontak_tidak_disimpan_tanpa_izin_atau_bukan_kelompoknya(gudang: Gudang, klien_uji: TestClient, ubah: dict) -> None:
    jawaban = kirim(klien_uji, contoh(kontak_pelapor="081234567890", **ubah))
    assert jawaban.status_code == 201, jawaban.text
    (aduan, _, _), = gudang.disimpan
    assert "kontak_pelapor" not in aduan and "kontak_rahasia" not in aduan


def test_izin_kontak_harus_boolean(gudang: Gudang, klien_uji: TestClient) -> None:
    cek_galat(kirim(klien_uji, contoh(kategori="Sedot Tinja", kontak_pelapor="081234567890", izin_kontak="ya")), 400, "masukan_tidak_sah")
    assert gudang.disimpan == []
