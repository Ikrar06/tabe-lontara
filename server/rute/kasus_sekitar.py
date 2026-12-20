"""Alamat 7: POST /api/kasus-sekitar (fungsi cek_kasus_sekitar Tabe', lapis C).

Tanpa login: App Check dan batas laju 30 per 10 menit per alamat IP (docs/KEAMANAN.md). Titik dan
kategori dikirim browser dari kartu, bukan dari model. Pencarian memakai penyaring yang sama dengan
agen pengolah (agen/alat.py: kasus aktif berkategori sama dalam 100 m, terdekat dulu), sehingga
kasus yang ditawarkan ke warga juga kasus yang bisa menerima dukungan.

Keluaran hanya id, judul, status, jumlah pelapor, dan jarak bulat: tanpa foto, cerita, ringkasan
petugas, atau koordinat. Isi permintaan tidak dicatat ke log.
"""

import logging
from typing import Any

from fastapi import APIRouter, Depends, Request
from pydantic import ValidationError

from agen.alat import STATUS_AKTIF, cari_kandidat
from catat import peristiwa
from galat import GalatApi
from model import HasilKasusSekitar, KasusSekitar, PermintaanKasusSekitar
from penjaga import batas_laju, wajib_app_check
from periksa import kategori_sah, titik_masuk_akal

router = APIRouter()

BATAS_PER_IP = 30
PALING_BANYAK = 3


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
            jarak_m=round(jarak),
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
    try:
        kandidat = await cari_kandidat(badan.lintang, badan.bujur, {kategori})
    except Exception as exc:
        peristiwa("kasus_sekitar_gagal", logging.WARNING, sebab=type(exc).__name__)
        raise GalatApi(503, "galat_server", "Kasus sekitar belum bisa dicek.") from None
    hasil = [k for k in (_ringkas(kasus, jarak) for kasus, jarak in kandidat) if k is not None]
    return HasilKasusSekitar(hasil=hasil[:PALING_BANYAK])
