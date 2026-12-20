"""Alamat 15: POST /api/ringkasan/perbarui (B5, KM2).

Memeriksa hak petugas (wajib_petugas), validasi badan kosong, bentuk keluaran Ringkasan,
penanganan kegagalan/timeout agen menjadi 502 model_gagal, dan log tanpa isi aduan.
"""

import asyncio
import logging

import pytest
from fastapi.testclient import TestClient

import agen
import penjaga
from main import buat_app
from penjaga import PencatatLaju
from rute import ringkasan as rute_ringkasan
from setelan import Setelan

ASAL_WEB = "https://tabe-lontara.web.app"
TOKEN_PETUGAS = "token-id-petugas"
TOKEN_WARGA = "token-id-warga"
KEPALA_PETUGAS = {"Authorization": f"Bearer {TOKEN_PETUGAS}", "content-type": "application/json"}

RINGKASAN_CONTOH = {
    "diperbarui": "2026-12-20T14:00:00+08:00",
    "butir": [
        {
            "id_kasus": "K-031",
            "judul": "Jalan berlubang di Jl. Sultan Alauddin",
            "alasan": "Tiga pelapor dalam dua jam dan ada pengendara hampir jatuh.",
        }
    ],
}


@pytest.fixture
def aplikasi(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setattr(penjaga, "_laju", PencatatLaju())

    async def periksa_token(token: str) -> dict:
        if token == TOKEN_PETUGAS:
            return {"uid": "petugas-1", "petugas": True}
        if token == TOKEN_WARGA:
            return {"uid": "warga-1"}
        raise ValueError("token tidak sah")

    monkeypatch.setattr(penjaga, "_periksa_id_token", periksa_token)
    setelan = Setelan(
        lingkungan="staging",
        versi="a1b2c3d",
        app_check_wajib=True,
        asal_web_diizinkan=(ASAL_WEB,),
        model_flash="flash-uji",
    )
    return TestClient(buat_app(setelan))


def test_tanpa_token_ditolak_401(aplikasi: TestClient) -> None:
    jawaban = aplikasi.post("/api/ringkasan/perbarui", json={})
    assert jawaban.status_code == 401
    assert jawaban.json()["galat"]["kode"] == "tidak_berhak"


def test_akun_tanpa_klaim_petugas_ditolak_403(aplikasi: TestClient) -> None:
    jawaban = aplikasi.post(
        "/api/ringkasan/perbarui",
        headers={"Authorization": f"Bearer {TOKEN_WARGA}"},
        json={},
    )
    assert jawaban.status_code == 403
    assert jawaban.json()["galat"]["kode"] == "tidak_berhak"


def test_badan_tidak_kosong_ditolak_400(aplikasi: TestClient) -> None:
    jawaban = aplikasi.post(
        "/api/ringkasan/perbarui",
        headers=KEPALA_PETUGAS,
        json={"tambahan": "tidak-dikenal"},
    )
    assert jawaban.status_code == 400
    assert jawaban.json()["galat"]["kode"] == "masukan_tidak_sah"


def test_sukses_mengembalikan_ringkasan(aplikasi: TestClient, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture) -> None:
    async def susun_tiruan() -> dict:
        return RINGKASAN_CONTOH

    monkeypatch.setattr(agen, "susun_ringkasan", susun_tiruan)

    with caplog.at_level(logging.INFO, logger="tabe"):
        jawaban = aplikasi.post("/api/ringkasan/perbarui", headers=KEPALA_PETUGAS, json={})

    assert jawaban.status_code == 200
    assert jawaban.json() == RINGKASAN_CONTOH
    teks_log = "\n".join(caplog.messages)
    assert "ringkasan_diperbarui" in teks_log
    assert "Jalan berlubang" not in teks_log
    assert "pengendara hampir jatuh" not in teks_log


def test_agen_gagal_menjawab_502_dan_log_tanpa_isi(
    aplikasi: TestClient, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    async def susun_gagal() -> dict:
        raise RuntimeError("isi aduan rahasia: 081234567890")

    monkeypatch.setattr(agen, "susun_ringkasan", susun_gagal)

    with caplog.at_level(logging.INFO, logger="tabe"):
        jawaban = aplikasi.post("/api/ringkasan/perbarui", headers=KEPALA_PETUGAS, json={})

    assert jawaban.status_code == 502
    assert jawaban.json()["galat"]["kode"] == "model_gagal"
    assert "081234567890" not in jawaban.text
    teks_log = "\n".join(caplog.messages)
    assert "ringkasan_gagal" in teks_log
    assert "081234567890" not in teks_log


def test_agen_lewat_batas_waktu_menjawab_502(aplikasi: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    async def susun_lambat() -> dict:
        await asyncio.sleep(1.0)
        return RINGKASAN_CONTOH

    monkeypatch.setattr(agen, "susun_ringkasan", susun_lambat)
    monkeypatch.setattr(rute_ringkasan, "BATAS_WAKTU_DETIK", 0.01)

    jawaban = aplikasi.post("/api/ringkasan/perbarui", headers=KEPALA_PETUGAS, json={})

    assert jawaban.status_code == 502
    assert jawaban.json()["galat"]["kode"] == "model_gagal"
