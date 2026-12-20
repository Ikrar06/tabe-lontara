"""Uji antarmuka server/agen/__init__.py: nama, tanda tangan, async, dan bentuk kembalian.

Tanda tangan dibandingkan dengan teks di ARCHITECTURE.md bagian Alur 3, supaya pemakai J1 tidak
terputus diam-diam. Dijalankan dari server/ bersama uji lain: .venv\\Scripts\\python -m pytest -q
Nama berkas uji di sini tidak boleh sama dengan nama berkas di server/uji/ (import mode prepend).
"""

import asyncio
import copy
import inspect
from datetime import datetime, timedelta

import pytest
from google.genai import types

import agen
import klien
from setelan import Setelan

TANDA_TANGAN = {
    "olah_aduan": "(id_aduan: str) -> None",
    "balas_percakapan": "(riwayat: list[dict], kartu: dict, lokasi_awal: dict | None = None) -> dict",
    "nilai_foto": "(foto: bytes) -> dict",
    "cek_bukti": "(id_kasus: str, foto: bytes, titik: dict) -> dict",
    "susun_ringkasan": "() -> dict",
}

# Contoh dari kontrak/api.md alamat 2 dan 5.
LOKASI_AWAL = {
    "lintang": -5.1611,
    "bujur": 119.4362,
    "nama_jalan": "Jl. Sultan Alauddin",
    "kelurahan": "Gunung Sari",
    "kecamatan": "Rappocini",
    "di_makassar": True,
}
RIWAYAT = [{"peran": "warga", "teks": "lampu jalan mati sudah seminggu"}]

# Tanda awal JPEG saja; kerangka tidak membaca isinya.
FOTO = b"\xff\xd8\xff\xe0"


def test_hanya_lima_fungsi_publik():
    assert sorted(agen.__all__) == sorted(TANDA_TANGAN)


@pytest.mark.parametrize("nama", sorted(TANDA_TANGAN))
def test_fungsi_async_dengan_tanda_tangan_tetap(nama):
    fungsi = getattr(agen, nama)
    assert inspect.iscoroutinefunction(fungsi)
    assert str(inspect.signature(fungsi)) == TANDA_TANGAN[nama]


def test_olah_aduan_tidak_melempar_galat():
    assert asyncio.run(agen.olah_aduan("A-0001")) is None


class GeminiTiruan:
    """Klien Gemini tiruan: satu jawaban teks, tanpa jaringan."""

    def __init__(self):
        self.aio = self
        self.models = self
        self.jumlah = 0

    async def generate_content(self, *, model, contents, config):
        self.jumlah += 1
        return types.GenerateContentResponse(
            candidates=[types.Candidate(content=types.Content(role="model", parts=[types.Part(text="Lokasinya di mana?")]))]
        )


@pytest.fixture
def gemini(monkeypatch):
    tiruan = GeminiTiruan()
    klien.pasang(
        Setelan(lingkungan="pengembangan", versi="lokal", app_check_wajib=False, asal_web_diizinkan=(), model_flash="flash-uji")
    )
    monkeypatch.setattr(klien, "gemini", lambda: tiruan)
    return tiruan


@pytest.mark.parametrize("lokasi_awal", [None, LOKASI_AWAL])
def test_balas_percakapan_berbentuk_jawaban_percakapan(gemini, lokasi_awal):
    kartu = {"foto": []}
    kartu_awal = copy.deepcopy(kartu)

    hasil = asyncio.run(agen.balas_percakapan(RIWAYAT, kartu, lokasi_awal))

    assert set(hasil) == {"jawaban", "panggilan"}
    assert hasil == {"jawaban": "Lokasinya di mana?", "panggilan": []}
    assert kartu == kartu_awal
    assert gemini.jumlah == 1


def test_balas_percakapan_tanpa_lokasi_awal(gemini):
    hasil = asyncio.run(agen.balas_percakapan(RIWAYAT, {"foto": []}))
    assert hasil["panggilan"] == []


def test_nilai_foto_berbentuk_nilai_foto(gemini, monkeypatch):
    jawaban = '{"terbaca": true, "kategori": "Jalan Bolong", "tingkat_kerusakan": "sedang", "alasan": "Lubang di tengah lajur."}'

    async def generate_content(*, model, contents, config):
        return types.GenerateContentResponse(
            candidates=[types.Candidate(content=types.Content(role="model", parts=[types.Part(text=jawaban)]))]
        )

    monkeypatch.setattr(gemini, "generate_content", generate_content)
    hasil = asyncio.run(agen.nilai_foto(FOTO))
    assert set(hasil) == {"kategori", "tingkat_kerusakan", "alasan"}


def test_cek_bukti_berbentuk_cek_bukti(monkeypatch):
    import simpan_kasus

    async def baca_kasus(id_kasus):
        return {"titik": {"lintang": -5.1611, "bujur": 119.4362}, "waktu_status": {}, "foto": []}

    monkeypatch.setattr(simpan_kasus, "baca_kasus", baca_kasus)
    hasil = asyncio.run(agen.cek_bukti("K-0001", FOTO, {"lintang": -5.1611, "bujur": 119.4362}))
    assert set(hasil) == {"lokasi", "waktu", "kemiripan"}
    assert hasil["kemiripan"] is None


def test_susun_ringkasan_berbentuk_ringkasan_kosong(monkeypatch):
    # Tanpa kasus aktif: Firestore diganti tiruan dan model tidak dipanggil.
    from agen import ringkasan as modul_ringkasan

    disimpan: list[dict] = []

    async def tanpa_kasus() -> list[dict]:
        return []

    async def simpan(ringkasan: dict) -> None:
        disimpan.append(ringkasan)

    async def model_tidak_boleh_dipanggil(_daftar):
        raise AssertionError("model tidak dipanggil bila tidak ada kasus aktif")

    monkeypatch.setattr(modul_ringkasan, "baca_kasus_aktif", tanpa_kasus)
    monkeypatch.setattr(modul_ringkasan, "simpan_ringkasan", simpan)
    monkeypatch.setattr(modul_ringkasan, "_panggil_model", model_tidak_boleh_dipanggil)

    hasil = asyncio.run(agen.susun_ringkasan())

    assert disimpan == [hasil]

    assert set(hasil) == {"diperbarui", "butir"}
    assert hasil["butir"] == []
    assert hasil["diperbarui"].endswith("+08:00")
    assert datetime.fromisoformat(hasil["diperbarui"]).utcoffset() == timedelta(hours=8)
