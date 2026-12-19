"""Alamat 5: POST /api/percakapan, jalur ketik tanpa streaming (A5, kontrak/api.md bagian 5).

Batas 30 per 10 menit per alamat IP dan App Check (docs/KEAMANAN.md). Riwayat dan kartu dari
browser hanya diteruskan ke balas_percakapan sebagai data: tidak disimpan dan tidak dicatat ke
log. Log hanya memuat jumlah pesan dan jumlah panggilan.
"""

import asyncio
import logging

from fastapi import APIRouter, Depends

import agen
from catat import peristiwa
from galat import GalatApi
from model import JawabanPercakapan, PermintaanPercakapan
from penjaga import batas_laju, wajib_app_check

router = APIRouter()

BATAS_PERCAKAPAN_PER_IP = 30
# Di bawah batas 60 detik Firebase Hosting; satu permintaan bisa berisi dua panggilan Flash.
BATAS_WAKTU_DETIK = 25.0


@router.post(
    "/api/percakapan",
    response_model=JawabanPercakapan,
    dependencies=[Depends(batas_laju("percakapan", BATAS_PERCAKAPAN_PER_IP)), Depends(wajib_app_check)],
)
async def percakapan(badan: PermintaanPercakapan) -> JawabanPercakapan:
    riwayat = [pesan.model_dump() for pesan in badan.riwayat]
    kartu = badan.kartu.model_dump(exclude_none=True)
    lokasi_awal = badan.lokasi_awal.model_dump() if badan.lokasi_awal else None
    try:
        hasil = await asyncio.wait_for(
            agen.balas_percakapan(riwayat, kartu, lokasi_awal), timeout=BATAS_WAKTU_DETIK
        )
        jawaban = JawabanPercakapan.model_validate(hasil)
    except Exception as exc:
        # Nama jenis galat saja; pesan pustaka bisa memuat isi permintaan.
        peristiwa("percakapan_gagal", logging.WARNING, sebab=type(exc).__name__)
        raise GalatApi(502, "model_gagal") from None
    peristiwa("percakapan_dijawab", jumlah_pesan=len(riwayat), jumlah_panggilan=len(jawaban.panggilan))
    return jawaban
