"""Pagar server KM1: dokumentasi otomatis, CORS, kepala keamanan, batas badan, galat seragam.

Rute /uji/* dibuat di berkas ini saja untuk mencoba penangan galat. Rute itu tidak ada di main.py.
"""

from typing import get_args

import pytest
from fastapi.testclient import TestClient
from pydantic import Field

from main import BATAS_BADAN, KEPALA_KEAMANAN, PESAN, GalatApi, buat_app
from model import Galat, KodeGalat, ModelKontrak
from setelan import Setelan

ASAL_WEB = "https://contoh.web.app"
ASAL_LAIN = "https://contoh-lain.test"
JSON = {"content-type": "application/json"}


class Contoh(ModelKontrak):
    judul: str = Field(max_length=10)
    jumlah: int


def _klien(lingkungan: str = "produksi") -> TestClient:
    setelan = Setelan(
        lingkungan=lingkungan,  # type: ignore[arg-type]
        versi="lokal" if lingkungan == "pengembangan" else "a1b2c3d",
        app_check_wajib=True,
        asal_web_diizinkan=(ASAL_WEB,),
    )
    app = buat_app(setelan)

    @app.post("/uji/contoh")
    async def contoh(badan: Contoh) -> dict:
        return {"ok": True}

    @app.get("/uji/meledak")
    async def meledak() -> dict:
        raise RuntimeError("isi-rahasia-jangan-bocor")

    @app.get("/uji/galat-api")
    async def galat_api() -> dict:
        raise GalatApi(400, "kategori_tidak_dikenal", "Kategori aduan tidak dikenali.")

    return TestClient(app, raise_server_exceptions=False)


@pytest.fixture
def klien() -> TestClient:
    return _klien("produksi")


def _cek_galat(jawaban, status: int, kode: str) -> None:
    assert jawaban.status_code == status, jawaban.text
    isi = jawaban.json()
    assert set(isi) == {"galat"}
    assert set(isi["galat"]) == {"kode", "pesan"}
    assert isi["galat"]["kode"] == kode
    assert isi["galat"]["pesan"]


def _cek_kepala_keamanan(jawaban) -> None:
    for nama, nilai in KEPALA_KEAMANAN:
        assert jawaban.headers.get(nama.decode()) == nilai.decode(), nama


# --- /api/sehat ---------------------------------------------------------------


@pytest.mark.parametrize(
    ("lingkungan", "versi"),
    [("pengembangan", "lokal"), ("staging", "a1b2c3d"), ("produksi", "a1b2c3d")],
)
def test_sehat(lingkungan, versi):
    jawaban = _klien(lingkungan).get("/api/sehat")
    assert jawaban.status_code == 200
    assert jawaban.json() == {"sehat": True, "versi": versi, "lingkungan": lingkungan}
    _cek_kepala_keamanan(jawaban)


# --- Dokumentasi otomatis (T22) ----------------------------------------------


@pytest.mark.parametrize("lingkungan", ["staging", "produksi"])
@pytest.mark.parametrize("alamat", ["/docs", "/redoc", "/openapi.json", "/api/docs", "/docs/oauth2-redirect"])
def test_dokumentasi_mati_di_staging_dan_produksi(lingkungan, alamat):
    jawaban = _klien(lingkungan).get(alamat)
    _cek_galat(jawaban, 404, "tidak_ditemukan")
    _cek_kepala_keamanan(jawaban)


def test_dokumentasi_hidup_di_pengembangan():
    klien = _klien("pengembangan")
    halaman = klien.get("/docs")
    assert halaman.status_code == 200
    assert "content-security-policy" not in halaman.headers
    assert halaman.headers["x-frame-options"] == "DENY"
    skema = klien.get("/openapi.json")
    assert skema.status_code == 200
    _cek_kepala_keamanan(skema)


# --- Galat seragam (T28) ------------------------------------------------------


def test_alamat_tidak_ada(klien):
    jawaban = klien.get("/api/tidak-ada")
    _cek_galat(jawaban, 404, "tidak_ditemukan")
    _cek_kepala_keamanan(jawaban)


@pytest.mark.parametrize("metode", ["POST", "PUT", "DELETE", "PATCH"])
def test_metode_tidak_didaftarkan(klien, metode):
    jawaban = klien.request(metode, "/api/sehat", content=b"{}", headers=JSON)
    _cek_galat(jawaban, 405, "masukan_tidak_sah")
    _cek_kepala_keamanan(jawaban)


@pytest.mark.parametrize(
    ("badan", "kepala", "kode"),
    [
        (b'{"judul": ', JSON, "masukan_tidak_sah"),
        (b'{"judul": "Lubang", "jumlah": 1, "status": "selesai"}', JSON, "masukan_tidak_sah"),
        (b'{"judul": "Lubang", "jumlah": "lima"}', JSON, "masukan_tidak_sah"),
        (b'{"judul": "Lubang"}', JSON, "masukan_tidak_sah"),
        (b'[1, 2]', JSON, "masukan_tidak_sah"),
        (b'{"judul": "Lubang", "jumlah": 1}', {"content-type": "text/plain"}, "masukan_tidak_sah"),
        (b'{"judul": "Lubang besar sekali", "jumlah": 1}', JSON, "teks_terlalu_panjang"),
    ],
)
def test_masukan_ditolak_400(klien, badan, kepala, kode):
    jawaban = klien.post("/uji/contoh", content=badan, headers=kepala)
    _cek_galat(jawaban, 400, kode)
    _cek_kepala_keamanan(jawaban)


def test_masukan_tidak_dipantulkan(klien):
    badan = b'{"judul": "<script>RAHASIA</script>", "jumlah": 1, "kontak_pelapor": "081234567890"}'
    jawaban = klien.post("/uji/contoh", content=badan, headers=JSON)
    _cek_galat(jawaban, 400, "teks_terlalu_panjang")
    assert "RAHASIA" not in jawaban.text
    assert "081234567890" not in jawaban.text
    assert "kontak_pelapor" not in jawaban.text


def test_masukan_sah(klien):
    jawaban = klien.post("/uji/contoh", json={"judul": "Lubang", "jumlah": 1})
    assert jawaban.status_code == 200
    assert jawaban.json() == {"ok": True}
    _cek_kepala_keamanan(jawaban)


def test_setiap_kode_galat_punya_pesan_sah():
    assert set(PESAN) == set(get_args(KodeGalat))
    for kode, pesan in PESAN.items():
        Galat(kode=kode, pesan=pesan)


def test_galat_api(klien):
    jawaban = klien.get("/uji/galat-api")
    _cek_galat(jawaban, 400, "kategori_tidak_dikenal")
    assert jawaban.json()["galat"]["pesan"] == "Kategori aduan tidak dikenali."


def test_galat_server_tanpa_jejak(klien):
    jawaban = klien.get("/uji/meledak")
    _cek_galat(jawaban, 500, "galat_server")
    _cek_kepala_keamanan(jawaban)
    for terlarang in ("isi-rahasia", "Traceback", "RuntimeError", "main.py", "File "):
        assert terlarang not in jawaban.text


# --- Batas badan 2 MB (T28) ---------------------------------------------------


def test_badan_di_atas_batas_dengan_panjang(klien):
    jawaban = klien.post("/uji/contoh", content=b"a" * (BATAS_BADAN + 1), headers=JSON)
    _cek_galat(jawaban, 413, "foto_terlalu_besar")
    _cek_kepala_keamanan(jawaban)


def test_badan_3mb_ke_rute_get_ditolak_413_lebih_dulu(klien):
    jawaban = klien.post("/api/sehat", content=b"a" * 3_000_000, headers=JSON)
    _cek_galat(jawaban, 413, "foto_terlalu_besar")


def test_badan_di_atas_batas_tanpa_panjang(klien):
    def potongan():
        for _ in range(3):
            yield b"a" * 1_000_000

    jawaban = klien.post("/uji/contoh", content=potongan(), headers=JSON)
    _cek_galat(jawaban, 413, "foto_terlalu_besar")
    _cek_kepala_keamanan(jawaban)


def test_badan_tepat_di_batas_tidak_ditolak_karena_ukuran(klien):
    # Spasi saja bukan JSON sah, jadi 400. Yang diuji: bukan 413.
    jawaban = klien.post("/uji/contoh", content=b" " * BATAS_BADAN, headers=JSON)
    _cek_galat(jawaban, 400, "masukan_tidak_sah")


# --- CORS (T23) ---------------------------------------------------------------


def test_cors_asal_diizinkan(klien):
    jawaban = klien.get("/api/sehat", headers={"origin": ASAL_WEB})
    assert jawaban.status_code == 200
    assert jawaban.headers["access-control-allow-origin"] == ASAL_WEB
    assert "access-control-allow-credentials" not in jawaban.headers


def test_cors_asal_lain_tanpa_izin(klien):
    jawaban = klien.get("/api/sehat", headers={"origin": ASAL_LAIN})
    assert "access-control-allow-origin" not in jawaban.headers
    _cek_kepala_keamanan(jawaban)


def test_cors_pendahuluan_asal_diizinkan(klien):
    jawaban = klien.options(
        "/api/aduan",
        headers={
            "origin": ASAL_WEB,
            "access-control-request-method": "POST",
            "access-control-request-headers": "content-type, x-firebase-appcheck",
        },
    )
    assert jawaban.status_code == 200
    assert jawaban.headers["access-control-allow-origin"] == ASAL_WEB
    assert "access-control-allow-credentials" not in jawaban.headers
    _cek_kepala_keamanan(jawaban)


def test_cors_pendahuluan_kode_bukti_di_kepala(klien):
    # Rute 12 dan 13 membawa kode bukti di kepala X-Kode-Bukti (kontrak #45).
    jawaban = klien.options(
        "/api/bukti",
        headers={
            "origin": ASAL_WEB,
            "access-control-request-method": "POST",
            "access-control-request-headers": "content-type, x-firebase-appcheck, x-kode-bukti",
        },
    )
    assert jawaban.status_code == 200
    assert "x-kode-bukti" in jawaban.headers["access-control-allow-headers"].lower()


@pytest.mark.parametrize(
    "kepala",
    [
        {"origin": ASAL_LAIN, "access-control-request-method": "POST"},
        {"origin": ASAL_WEB, "access-control-request-method": "PUT"},
        {"origin": ASAL_WEB, "access-control-request-method": "POST", "access-control-request-headers": "x-lain"},
    ],
)
def test_cors_pendahuluan_ditolak(klien, kepala):
    jawaban = klien.options("/api/aduan", headers=kepala)
    _cek_galat(jawaban, 400, "masukan_tidak_sah")
    assert "access-control-allow-origin" not in jawaban.headers
    _cek_kepala_keamanan(jawaban)
