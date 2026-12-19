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

import agen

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


@pytest.mark.parametrize("lokasi_awal", [None, LOKASI_AWAL])
def test_balas_percakapan_berbentuk_jawaban_percakapan(lokasi_awal):
    kartu = {"foto": []}
    kartu_awal = copy.deepcopy(kartu)

    hasil = asyncio.run(agen.balas_percakapan(RIWAYAT, kartu, lokasi_awal))

    assert set(hasil) == {"jawaban", "panggilan"}
    assert isinstance(hasil["jawaban"], str) and hasil["jawaban"]
    assert hasil["panggilan"] == []
    assert kartu == kartu_awal


def test_balas_percakapan_tanpa_lokasi_awal():
    hasil = asyncio.run(agen.balas_percakapan(RIWAYAT, {"foto": []}))
    assert hasil["panggilan"] == []


def test_nilai_foto_melempar_galat_selama_kerangka():
    with pytest.raises(NotImplementedError):
        asyncio.run(agen.nilai_foto(FOTO))


def test_cek_bukti_melempar_galat_selama_kerangka():
    with pytest.raises(NotImplementedError):
        asyncio.run(agen.cek_bukti("K-0001", FOTO, {"lintang": -5.1611, "bujur": 119.4362}))


def test_susun_ringkasan_berbentuk_ringkasan_kosong():
    hasil = asyncio.run(agen.susun_ringkasan())

    assert set(hasil) == {"diperbarui", "butir"}
    assert hasil["butir"] == []
    assert hasil["diperbarui"].endswith("+08:00")
    assert datetime.fromisoformat(hasil["diperbarui"]).utcoffset() == timedelta(hours=8)
