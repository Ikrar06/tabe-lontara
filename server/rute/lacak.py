"""Alamat 17: GET /api/lacak/{kode}/foto, foto sesudah untuk Detail aduan (B7).

Tanpa login: App Check dan batas laju. Hanya foto bukti petugas yang sudah disetujui, sebagai
alamat bertanda tangan 15 menit. Foto warga tidak pernah diberikan lewat sini, karena kode lacak
pendek dan berurutan (kontrak bagian 17).
"""

import logging
from datetime import timedelta

from fastapi import APIRouter, Depends, Path

import simpan_kasus
from catat import peristiwa
from galat import GalatApi
from model import POLA_KODE_LACAK, FotoLacak
from penjaga import batas_laju, wajib_app_check
from waktu import format_wita, sekarang

router = APIRouter()

BATAS_FOTO_LACAK_PER_IP = 30
MASA_FOTO_SESUDAH = timedelta(minutes=15)


@router.get(
    "/api/lacak/{kode}/foto",
    response_model=FotoLacak,
    dependencies=[Depends(batas_laju("lacak_foto", BATAS_FOTO_LACAK_PER_IP)), Depends(wajib_app_check)],
)
async def foto_lacak(kode: str = Path(pattern=POLA_KODE_LACAK, max_length=9)) -> FotoLacak:
    try:
        jalur = await simpan_kasus.foto_bukti_disetujui_untuk_lacak(kode)
    except simpan_kasus.LacakTidakAda:
        raise GalatApi(404, "tidak_ditemukan") from None
    if jalur is None:
        return FotoLacak(foto_sesudah=None, berlaku_sampai=None)
    berlaku = format_wita(sekarang() + MASA_FOTO_SESUDAH)
    try:
        alamat = await simpan_kasus.alamat_foto([jalur], MASA_FOTO_SESUDAH)
    except Exception as exc:
        peristiwa("foto_lacak_gagal", logging.WARNING, sebab=type(exc).__name__)
        raise GalatApi(503, "galat_server", "Foto belum bisa dimuat. Coba lagi sebentar lagi.") from None
    peristiwa("foto_lacak")
    return FotoLacak(foto_sesudah=alamat[0], berlaku_sampai=berlaku)
