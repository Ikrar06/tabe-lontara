"""Alamat 6: POST /api/foto/nilai (B2, T30, T35). Agen diganti tiruan; tanpa jaringan."""

import asyncio
import base64
import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

import agen
import penjaga
from main import buat_app
from penjaga import PencatatLaju
from rute import foto as rute_foto
from setelan import Setelan

ASAL_WEB = "https://contoh.web.app"
TOKEN_APP_CHECK_SAH = "token-app-check-sah"
KEPALA = {"X-Firebase-AppCheck": TOKEN_APP_CHECK_SAH, "content-type": "application/json"}
JALUR = "/api/foto/nilai"
NILAI = {"kategori": "Jalan Bolong", "tingkat_kerusakan": "sedang", "alasan": "Lubang selebar roda motor di tengah lajur."}


def data_url_jpeg(lebar: int = 64, tinggi: int = 48) -> str:
    keluar = io.BytesIO()
    Image.new("RGB", (lebar, tinggi), (120, 110, 100)).save(keluar, "JPEG")
    return "data:image/jpeg;base64," + base64.b64encode(keluar.getvalue()).decode()


class AgenTiruan:
    def __init__(self) -> None:
        self.hasil: object = dict(NILAI)
        self.gagal: Exception | None = None
        self.foto: list[bytes] = []
        self.tunda = 0.0

    async def nilai_foto(self, foto: bytes) -> object:
        self.foto.append(foto)
        if self.tunda:
            await asyncio.sleep(self.tunda)
        if self.gagal is not None:
            raise self.gagal
        return self.hasil


@pytest.fixture
def tiruan(monkeypatch) -> AgenTiruan:
    agen_tiruan = AgenTiruan()
    monkeypatch.setattr(agen, "nilai_foto", agen_tiruan.nilai_foto)

    async def app_check(token: str) -> None:
        if token != TOKEN_APP_CHECK_SAH:
            raise ValueError("tidak sah")

    monkeypatch.setattr(penjaga, "_periksa_token_app_check", app_check)
    monkeypatch.setattr(penjaga, "_laju", PencatatLaju())
    return agen_tiruan


@pytest.fixture
def klien_uji() -> TestClient:
    app = buat_app(Setelan(lingkungan="produksi", versi="a1b2c3d", app_check_wajib=True, asal_web_diizinkan=(ASAL_WEB,)))
    return TestClient(app, raise_server_exceptions=False)


def test_foto_sah_dijawab_nilai_foto(tiruan, klien_uji):
    jawab = klien_uji.post(JALUR, json={"foto": data_url_jpeg()}, headers=KEPALA)
    assert jawab.status_code == 200
    assert jawab.json() == NILAI


def test_foto_dikirim_ke_agen_setelah_disandi_ulang(tiruan, klien_uji):
    asli = data_url_jpeg(3000, 2000)
    klien_uji.post(JALUR, json={"foto": asli}, headers=KEPALA)
    with Image.open(io.BytesIO(tiruan.foto[0])) as gambar:
        assert gambar.format == "JPEG"
        assert max(gambar.size) <= 1600
        assert not gambar.info.get("exif")


def test_tanpa_app_check_401_tanpa_memanggil_agen(tiruan, klien_uji):
    jawab = klien_uji.post(JALUR, json={"foto": data_url_jpeg()}, headers={"content-type": "application/json"})
    assert jawab.status_code == 401
    assert tiruan.foto == []


@pytest.mark.parametrize(
    "badan",
    [
        {},
        {"foto": "data:image/png;base64,iVBORw0KGgo="},
        {"foto": "data:image/jpeg;base64,bukan-base64!!"},
        {"foto": data_url_jpeg(), "lain": 1},
    ],
)
def test_masukan_tidak_sah_400_tanpa_memanggil_agen(tiruan, klien_uji, badan):
    jawab = klien_uji.post(JALUR, json=badan, headers=KEPALA)
    assert jawab.status_code == 400
    assert tiruan.foto == []


def test_bukan_jpeg_bertanda_jpeg_ditolak(tiruan, klien_uji):
    palsu = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff" + b"bukan gambar" * 10).decode()
    jawab = klien_uji.post(JALUR, json={"foto": palsu}, headers=KEPALA)
    assert jawab.status_code == 400
    assert tiruan.foto == []


@pytest.mark.parametrize(
    "hasil",
    [
        {**NILAI, "kategori": "Kategori Karangan"},
        {**NILAI, "tingkat_kerusakan": "parah"},
        {**NILAI, "lebih": "x"},
        {"kategori": "Jalan Bolong"},
        "bukan kamus",
    ],
)
def test_keluaran_agen_tidak_sah_502(tiruan, klien_uji, hasil):
    tiruan.hasil = hasil
    jawab = klien_uji.post(JALUR, json={"foto": data_url_jpeg()}, headers=KEPALA)
    assert jawab.status_code == 502
    assert jawab.json() == {"galat": {"kode": "model_gagal", "pesan": jawab.json()["galat"]["pesan"]}}


def test_agen_gagal_502_tanpa_membocorkan_pesan(tiruan, klien_uji):
    tiruan.gagal = RuntimeError("rahasia pustaka")
    jawab = klien_uji.post(JALUR, json={"foto": data_url_jpeg()}, headers=KEPALA)
    assert jawab.status_code == 502
    assert jawab.json()["galat"]["kode"] == "model_gagal"
    assert "rahasia" not in jawab.text


def test_lewat_batas_waktu_502(tiruan, klien_uji, monkeypatch):
    monkeypatch.setattr(rute_foto, "BATAS_WAKTU_DETIK", 0.01)
    tiruan.tunda = 0.2
    jawab = klien_uji.post(JALUR, json={"foto": data_url_jpeg()}, headers=KEPALA)
    assert jawab.status_code == 502


def test_permintaan_ke_11_dalam_10_menit_429(tiruan, klien_uji):
    foto = data_url_jpeg()
    kode = [klien_uji.post(JALUR, json={"foto": foto}, headers=KEPALA).status_code for _ in range(11)]
    assert kode[:10] == [200] * 10
    assert kode[10] == 429


def test_sebab_rinci_foto_tidak_terbaca_masuk_log(tiruan, klien_uji, monkeypatch):
    from agen.foto import FotoTidakTerbaca

    catatan: list[dict] = []
    monkeypatch.setattr(rute_foto, "peristiwa", lambda nama, *a, **isi: catatan.append({"nama": nama, **isi}))
    tiruan.gagal = FotoTidakTerbaca("tidak terbaca")
    assert klien_uji.post(JALUR, json={"foto": data_url_jpeg()}, headers=KEPALA).status_code == 502
    assert catatan[-1] == {"nama": "nilai_foto_gagal", "sebab": "FotoTidakTerbaca", "rincian": "tidak terbaca"}


def test_pesan_pustaka_tidak_masuk_log(tiruan, klien_uji, monkeypatch):
    catatan: list[dict] = []
    monkeypatch.setattr(rute_foto, "peristiwa", lambda nama, *a, **isi: catatan.append({"nama": nama, **isi}))
    tiruan.gagal = RuntimeError("rahasia pustaka")
    klien_uji.post(JALUR, json={"foto": data_url_jpeg()}, headers=KEPALA)
    assert catatan[-1]["rincian"] == "-"
    assert "rahasia" not in str(catatan)
