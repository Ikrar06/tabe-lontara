"""Alamat 7: POST /api/kasus-sekitar (fungsi cek_kasus_sekitar Tabe', lapis C).

Tanpa login: App Check dan batas laju 30 per 10 menit per alamat IP (docs/KEAMANAN.md). Titik dan
kategori dikirim browser dari kartu, bukan dari model. Pencarian memakai penyaring yang sama dengan
agen pengolah (agen/alat.py: kasus aktif berkategori sama dalam 100 m, terdekat dulu), sehingga
kasus yang ditawarkan ke warga juga kasus yang bisa menerima dukungan.

Keluaran hanya id, judul, status, jumlah pelapor, dan jarak berpita: tanpa foto, cerita, ringkasan
petugas, atau koordinat. Isi permintaan tidak dicatat ke log.

Pencegah trilaterasi (rute ini tanpa login): titik permintaan dibulatkan ke kisi sekitar 110 m
sebelum mencari, jarak hanya dijawab 50 atau 100, dan kategori di sembunyi_di_peta_publik
(misalnya KDRT) tidak dijawab sama sekali.
"""

import functools
import json
import logging
import math
from typing import Any

from fastapi import APIRouter, Depends, Request
from pydantic import ValidationError

from agen.alat import STATUS_AKTIF, cari_kandidat
from catat import peristiwa
from galat import GalatApi
from model import HasilKasusSekitar, KasusSekitar, PermintaanKasusSekitar
from penjaga import batas_laju, wajib_app_check
from periksa import kategori_sah, titik_masuk_akal
from sumber import BERKAS_KATEGORI

router = APIRouter()

BATAS_PER_IP = 30
PALING_BANYAK = 3
# Kisi pembulatan titik, dalam derajat (sekitar 110 m di Makassar).
KISI_DERAJAT = 0.001
PITA_JARAK_M = (50, 100)


@functools.cache
def kategori_tersembunyi() -> frozenset[str]:
    """Kategori yang tidak tampil di peta publik juga tidak dijawab rute tanpa login ini."""
    data = json.loads(BERKAS_KATEGORI.read_text(encoding="utf-8"))
    return frozenset(data.get("sembunyi_di_peta_publik") or [])


def bulatkan(nilai: float) -> float:
    return round(math.floor(nilai / KISI_DERAJAT + 0.5) * KISI_DERAJAT, 6)


def pita_jarak(jarak: float) -> int:
    return next((pita for pita in PITA_JARAK_M if jarak <= pita), PITA_JARAK_M[-1])


def _ringkas(kasus: dict[str, Any], jarak: float) -> KasusSekitar | None:
    """Bentuk kontrak, atau None bila dokumen kasus tidak lengkap atau tidak aktif lagi."""
    if kasus.get("status") not in STATUS_AKTIF:
        return None
    try:
        return KasusSekitar(
            id_kasus=kasus["id_kasus"],
            judul=kasus["judul"],
            status=kasus["status"],
            jumlah_pelapor=int(kasus.get("jumlah_pelapor") or 1),
            jarak_m=pita_jarak(jarak),
        )
    except (KeyError, TypeError, ValueError, ValidationError):
        return None


@router.post(
    "/api/kasus-sekitar",
    response_model=HasilKasusSekitar,
    dependencies=[Depends(batas_laju("kasus_sekitar", BATAS_PER_IP)), Depends(wajib_app_check)],
)
async def kasus_sekitar(badan: PermintaanKasusSekitar, request: Request) -> HasilKasusSekitar:
    kategori = kategori_sah(badan.kategori, request.app.state.sumber)
    titik_masuk_akal(badan.lintang, badan.bujur)
    if kategori in kategori_tersembunyi():
        return HasilKasusSekitar(hasil=[])
    try:
        kandidat = await cari_kandidat(bulatkan(badan.lintang), bulatkan(badan.bujur), {kategori})
    except Exception as exc:
        peristiwa("kasus_sekitar_gagal", logging.WARNING, sebab=type(exc).__name__)
        raise GalatApi(503, "galat_server", "Kasus sekitar belum bisa dicek.") from None
    hasil = [k for k in (_ringkas(kasus, jarak) for kasus, jarak in kandidat) if k is not None]
    return HasilKasusSekitar(hasil=hasil[:PALING_BANYAK])
