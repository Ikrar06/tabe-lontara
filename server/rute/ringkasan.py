"""Alamat 15: POST /api/ringkasan/perbarui, menyusun ulang Ringkasan dari Tabe' (B5).

Rute Petugas: wajib_petugas menuntut ID token sah dan klaim `petugas: true` beserta batas laju.
Log hanya memuat jumlah butir, uid, atau jenis galat; tidak memuat judul, alasan, atau isi aduan.
"""

import asyncio
import logging

from fastapi import APIRouter, Depends

import agen
from catat import peristiwa
from galat import GalatApi
from model import BadanKosong, Ringkasan
from penjaga import wajib_petugas

router = APIRouter()

# Di bawah batas 60 detik Firebase Hosting; memuat baca Firestore, satu panggilan Flash, dan tulis.
BATAS_WAKTU_DETIK = 25.0


@router.post("/api/ringkasan/perbarui", response_model=Ringkasan)
async def perbarui_ringkasan(
    _badan: BadanKosong,
    uid: str = Depends(wajib_petugas),
) -> Ringkasan:
    try:
        hasil = await asyncio.wait_for(agen.susun_ringkasan(), timeout=BATAS_WAKTU_DETIK)
        jawaban = Ringkasan.model_validate(hasil)
    except Exception as exc:
        # Nama jenis galat saja; pesan pustaka bisa memuat isi kasus.
        peristiwa("ringkasan_gagal", logging.WARNING, sebab=type(exc).__name__, uid=uid)
        raise GalatApi(502, "model_gagal") from None
    peristiwa("ringkasan_diperbarui", jumlah_butir=len(jawaban.butir), uid=uid)
    return jawaban
