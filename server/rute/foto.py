"""Alamat 6: POST /api/foto/nilai, foto menjadi usulan kategori dan tingkat kerusakan (B2).

Tanpa login: App Check dan batas 10 per 10 menit per alamat IP (docs/KEAMANAN.md). Foto diperiksa
seperti di alamat 4 (awalan, ukuran, tanda JPEG, sandi ulang tanpa EXIF) sebelum dikirim ke model,
dan tidak disimpan. Hasil model diperiksa ulang lewat NilaiFoto dan daftar 47 kategori. Model gagal, lewat batas waktu,
atau foto tidak terbaca dijawab 502 model_gagal; layar warga lalu menulis "Foto belum terbaca"
dan aduan tetap bisa dikirim. Log hanya memuat nama jenis galat dan hasil tanpa alasan.
"""

import asyncio
import logging

from fastapi import APIRouter, Depends, Request

import agen
from catat import peristiwa
from galat import GalatApi
from model import NilaiFoto, PermintaanNilaiFoto
from penjaga import batas_laju, wajib_app_check
from periksa import baca_data_url_jpeg, sandi_ulang_jpeg

router = APIRouter()

BATAS_NILAI_PER_IP = 10
# Di bawah batas 60 detik Firebase Hosting; satu panggilan Flash dengan gambar.
BATAS_WAKTU_DETIK = 20.0
# Sebab rinci FotoTidakTerbaca (teks tetap di agen/foto.py). Hanya teks di daftar ini yang masuk log,
# supaya "warga memotret hal lain" (tidak terbaca) bisa dibedakan dari jawaban model yang rusak.
RINCIAN_TIDAK_TERBACA = frozenset({"bukan JSON", "tidak terbaca", "di luar daftar", "tanpa alasan"})


@router.post(
    "/api/foto/nilai",
    response_model=NilaiFoto,
    dependencies=[Depends(batas_laju("foto_nilai", BATAS_NILAI_PER_IP)), Depends(wajib_app_check)],
)
async def nilai_foto(badan: PermintaanNilaiFoto, request: Request) -> NilaiFoto:
    mentah = baca_data_url_jpeg(badan.foto)
    foto = await asyncio.to_thread(sandi_ulang_jpeg, mentah)
    try:
        hasil = await asyncio.wait_for(agen.nilai_foto(foto), timeout=BATAS_WAKTU_DETIK)
        nilai = NilaiFoto.model_validate(hasil)
        if nilai.kategori not in request.app.state.sumber.kategori_sah:
            raise ValueError("kategori di luar daftar")
    except Exception as exc:
        # Nama jenis galat saja; pesan pustaka bisa memuat isi permintaan.
        rincian = str(exc) if str(exc) in RINCIAN_TIDAK_TERBACA else "-"
        peristiwa("nilai_foto_gagal", logging.WARNING, sebab=type(exc).__name__, rincian=rincian)
        raise GalatApi(502, "model_gagal") from None
    peristiwa("nilai_foto_dijawab", kategori=nilai.kategori, tingkat_kerusakan=nilai.tingkat_kerusakan)
    return nilai
