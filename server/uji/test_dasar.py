"""Bagian dasar server: kode bukti (KM5), waktu WITA, log terstruktur, klien, dan cermin kontrak."""

import hashlib
import json
import logging
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import get_args

import pytest

import catat
import klien
from kode_bukti import buat_kode_bukti, bentuk_sah, hash_kode, untuk_log
from model import BATAS, KodeGalat, NamaFungsi, Status, SumberFoto
from waktu import format_wita, sekarang_wita

TIPE_TS = Path(__file__).resolve().parents[2] / "kontrak" / "tipe.ts"


# --- Kode bukti ----------------------------------------------------------------


def test_kode_bukti_22_karakter_acak_dan_hash_sha256():
    kode_semua = set()
    for _ in range(500):
        kode, hash_ = buat_kode_bukti()
        assert len(kode) == 22 and bentuk_sah(kode)
        assert hash_ == hashlib.sha256(kode.encode()).hexdigest() == hash_kode(kode)
        kode_semua.add(kode)
    assert len(kode_semua) == 500


@pytest.mark.parametrize("kode", ["", "7Qm2xK", "a" * 21, "a" * 23, "a" * 21 + "/", "a" * 21 + "=", "ä" * 22, "a" * 21 + "\n"])
def test_bentuk_kode_bukti_ditolak(kode):
    assert not bentuk_sah(kode)


def test_kode_bukti_di_log_hanya_empat_karakter():
    kode, _ = buat_kode_bukti()
    assert untuk_log(kode) == kode[:4]
    assert untuk_log("bukan kode") == "tidak-sah"


# --- Waktu ---------------------------------------------------------------------


def test_sekarang_wita_berbentuk_kontrak():
    assert re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+08:00", sekarang_wita())


def test_format_wita_dari_zona_lain():
    utc = datetime(2026, 12, 20, 6, 5, 0, 123456, tzinfo=timezone.utc)
    assert format_wita(utc) == "2026-12-20T14:05:00+08:00"
    assert format_wita(utc + timedelta(hours=10)) == "2026-12-21T00:05:00+08:00"


def test_format_wita_menolak_waktu_tanpa_zona():
    with pytest.raises(ValueError):
        format_wita(datetime(2026, 12, 20, 14, 5))


# --- Log -----------------------------------------------------------------------


def test_log_json_satu_baris_dengan_jejak(capfd):
    catat.pasang_log(json_satu_baris=True)
    token = catat.jejak_permintaan.set("projects/contoh/traces/abc123")
    try:
        catat.peristiwa("app_check_gagal", logging.WARNING, rute="/api/aduan", sebab="ValueError")
    finally:
        catat.jejak_permintaan.reset(token)
    baris = capfd.readouterr().out.strip().splitlines()[-1]
    isi = json.loads(baris)
    assert isi == {
        "severity": "WARNING",
        "message": "app_check_gagal",
        "rute": "/api/aduan",
        "sebab": "ValueError",
        "logging.googleapis.com/trace": "projects/contoh/traces/abc123",
    }


@pytest.mark.parametrize(
    ("kepala", "project", "harapan"),
    [
        ("105445aa7843bc8bf206b12000100000/1;o=1", "contoh", "projects/contoh/traces/105445aa7843bc8bf206b12000100000"),
        ("abc", "", None),
        (None, "contoh", None),
        ("", "contoh", None),
        ("../../x/1;o=1", "contoh", None),
        ("a" * 65 + "/1", "contoh", None),
    ],
)
def test_jejak_dari_kepala(kepala, project, harapan):
    assert catat.jejak_dari_kepala(kepala, project) == harapan


# --- Klien ---------------------------------------------------------------------


def test_klien_gemini_tanpa_kunci_gagal_tanpa_menyebut_kunci(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    klien.gemini.cache_clear()
    with pytest.raises(klien.KlienBelumSiap):
        klien.gemini()


# --- Cermin kontrak --------------------------------------------------------------


def _teks_tipe() -> str:
    return TIPE_TS.read_text(encoding="utf-8")


def _union_ts(nama: str) -> set[str]:
    cocok = re.search(rf"export type {nama} =(.*?);", _teks_tipe(), flags=re.DOTALL)
    assert cocok, nama
    return set(re.findall(r"'([^']+)'", cocok.group(1)))


def test_batas_sama_dengan_kontrak():
    blok = re.search(r"export const BATAS = \{(.*?)\} as const;", _teks_tipe(), flags=re.DOTALL)
    assert blok
    ts = {k: int(v) for k, v in re.findall(r"^\s*(\w+):\s*([\d_]+),", blok.group(1), flags=re.MULTILINE)}
    assert ts == BATAS


@pytest.mark.parametrize(
    ("nama_ts", "literal_py"),
    [("KodeGalat", KodeGalat), ("NamaFungsi", NamaFungsi), ("Status", Status), ("SumberFoto", SumberFoto)],
)
def test_daftar_nilai_sama_dengan_kontrak(nama_ts, literal_py):
    assert _union_ts(nama_ts) == set(get_args(literal_py))
