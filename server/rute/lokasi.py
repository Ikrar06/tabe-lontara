"""Alamat 2 dan 3: POST /api/lokasi/balik dan POST /api/lokasi/cari (A3).

Tanpa login: App Check dan batas laju 30 per 10 menit per alamat IP, satu kunci untuk kedua
rute (docs/KEAMANAN.md). Titik di luar Makassar tetap dijawab dengan di_makassar false; warga
tidak ditolak karena lokasi. Bila Geocoding gagal, jawabannya 503 supaya web jatuh ke isian manual.
"""

from fastapi import APIRouter, Depends

import geokode
from galat import GalatApi
from model import CariLokasi, HasilCariLokasi, HasilLokasi, Titik
from penjaga import batas_laju, wajib_app_check
from periksa import titik_masuk_akal

router = APIRouter()

BATAS_LOKASI_PER_IP = 30
_PENJAGA = [Depends(batas_laju("lokasi", BATAS_LOKASI_PER_IP)), Depends(wajib_app_check)]


def _hasil(tempat: geokode.Tempat) -> HasilLokasi:
    return HasilLokasi(
        lintang=tempat.lintang,
        bujur=tempat.bujur,
        nama_jalan=tempat.nama_jalan,
        kelurahan=tempat.kelurahan,
        kecamatan=tempat.kecamatan,
        di_makassar=tempat.di_makassar,
    )


@router.post("/api/lokasi/balik", response_model=HasilLokasi, dependencies=_PENJAGA)
async def lokasi_balik(badan: Titik) -> HasilLokasi:
    titik_masuk_akal(badan.lintang, badan.bujur)
    try:
        tempat = await geokode.balik(badan.lintang, badan.bujur)
    except geokode.GeokodeGagal as exc:
        geokode.catat_gagal("balik", exc)
        raise GalatApi(503, "galat_server", "Nama tempat belum bisa dicari. Isi alamatnya sendiri.") from None
    return _hasil(tempat)


@router.post("/api/lokasi/cari", response_model=HasilCariLokasi, dependencies=_PENJAGA)
async def lokasi_cari(badan: CariLokasi) -> HasilCariLokasi:
    alamat = " ".join(badan.alamat.split())
    if not alamat:
        raise GalatApi(400, "masukan_tidak_sah")
    try:
        daftar = await geokode.cari(alamat)
    except geokode.GeokodeGagal as exc:
        geokode.catat_gagal("cari", exc)
        raise GalatApi(503, "galat_server", "Alamat belum bisa dicari. Coba lagi sebentar lagi.") from None
    return HasilCariLokasi(hasil=[_hasil(t) for t in daftar])
