"""Alamat 12, 13, 14: acuan bukti, kirim bukti, keputusan petugas (B6).

12 dan 13 tanpa login: kode tautan di kepala X-Kode-Bukti (tidak pernah di alamat, #45), App
Check, dan batas laju per IP. Kode berbentuk salah dijawab sama dengan kode yang tidak ada (404).
Di log, kode hanya lewat untuk_log(). 14 untuk Petugas lewat wajib_petugas.

Cek bukti memanggil agen (agen.cek_bukti, J2) dengan batas waktu. Bila agen gagal atau keluarannya
tidak sesuai skema, cek dasar (jarak ke titik kasus dan waktu server) dipakai, tanpa kemiripan.
Hasilnya perkiraan; petugas yang memutuskan.
"""

import asyncio
import logging
from typing import Any

from fastapi import APIRouter, Depends, Path, Request

import agen
import simpan_kasus
from catat import peristiwa
from galat import GalatApi
from geo import jarak_m
from kode_bukti import bentuk_sah, hash_kode, untuk_log
from model import AcuanBukti, Bukti, BuktiBaru, CekBukti, HasilKeputusanBukti, PutuskanBukti
from penjaga import batas_laju, wajib_app_check, wajib_petugas
from periksa import baca_data_url_jpeg, samarkan, sandi_ulang_jpeg
from waktu import sekarang_wita

router = APIRouter()

BATAS_ACUAN_PER_IP = 20
BATAS_KIRIM_PER_IP = 5
BATAS_WAKTU_CEK_DETIK = 20.0
# Foto bukti dianggap di tempat yang sama bila paling jauh sejauh ini dari titik kasus.
JARAK_LULUS_M = 100.0
POLA_ID_BUKTI = r"^b_[0-9a-f]{12}$"


def _kode(request: Request) -> str:
    """Kode dari kepala X-Kode-Bukti. Tidak ada atau berbentuk salah: 404 seperti kode tak dikenal."""
    kode = request.headers.get("x-kode-bukti", "").strip()
    if not bentuk_sah(kode):
        peristiwa("bukti_kode_ditolak", logging.WARNING, sebab="bentuk")
        raise GalatApi(404, "tidak_ditemukan")
    return kode


def cek_dasar(kasus: dict[str, Any], lintang: float, bujur: float, waktu: str) -> dict[str, Any]:
    """Cek tanpa model: jarak foto ke titik kasus dan waktu server terhadap waktu diteruskan."""
    titik = kasus.get("titik") or {}
    jarak = round(jarak_m(lintang, bujur, float(titik.get("lintang", 0)), float(titik.get("bujur", 0))), 1)
    dekat = jarak <= JARAK_LULUS_M
    diteruskan = (kasus.get("waktu_status") or {}).get("diteruskan")
    sesudah = isinstance(diteruskan, str) and waktu >= diteruskan
    return {
        "lokasi": {
            "lulus": dekat,
            "jarak_m": jarak,
            "keterangan": f"{round(jarak)} m dari titik aduan" if jarak < 10_000 else "Jauh dari titik aduan",
        },
        "waktu": {
            "lulus": sesudah,
            "keterangan": "Diambil setelah aduan diteruskan" if sesudah else "Diambil sebelum aduan tercatat diteruskan",
        },
        "kemiripan": None,
    }


async def periksa_bukti(id_kasus: str, foto: bytes, kasus: dict[str, Any], badan: BuktiBaru, waktu: str) -> dict[str, Any]:
    """Cek dari agen bila berhasil dan sesuai skema CekBukti, selain itu cek dasar."""
    try:
        hasil = await asyncio.wait_for(
            agen.cek_bukti(id_kasus, foto, {"lintang": badan.lintang, "bujur": badan.bujur}),
            timeout=BATAS_WAKTU_CEK_DETIK,
        )
        return CekBukti.model_validate(hasil).model_dump()
    except Exception as exc:
        peristiwa("cek_bukti_cadangan", logging.WARNING, id_kasus=id_kasus, sebab=type(exc).__name__)
        return cek_dasar(kasus, badan.lintang, badan.bujur, waktu)


async def _foto_atau_kosong(jalur: list[str], id_kasus: str) -> list[str]:
    try:
        return await simpan_kasus.alamat_foto(jalur)
    except Exception as exc:
        peristiwa("foto_bukti_gagal", logging.WARNING, id_kasus=id_kasus, sebab=type(exc).__name__)
        return []


@router.get(
    "/api/bukti",
    response_model=AcuanBukti,
    dependencies=[Depends(batas_laju("bukti_acuan", BATAS_ACUAN_PER_IP)), Depends(wajib_app_check)],
)
async def acuan_bukti(request: Request) -> AcuanBukti:
    kode = _kode(request)
    try:
        tautan, kasus = await simpan_kasus.baca_tautan(hash_kode(kode))
    except simpan_kasus.TautanTidakAda:
        peristiwa("bukti_kode_ditolak", logging.WARNING, sebab="tidak_ada", kode=untuk_log(kode))
        raise GalatApi(404, "tidak_ditemukan") from None
    status = tautan.get("status")
    status_tautan = status if status in ("aktif", "sudah_dipakai", "ditutup") else "ditutup"
    id_kasus = str(kasus.get("id_kasus") or tautan.get("id_kasus") or "")
    # Foto warga hanya untuk pemegang tautan yang masih aktif.
    foto = await _foto_atau_kosong(list(kasus.get("foto") or []), id_kasus) if status_tautan == "aktif" else []
    peristiwa("bukti_acuan", id_kasus=id_kasus, status_tautan=status_tautan, kode=untuk_log(kode))
    return AcuanBukti(
        judul=str(kasus.get("judul_usulan") or ""),
        kategori=str(kasus.get("kategori") or ""),
        nama_jalan=str(kasus.get("nama_jalan") or ""),
        foto_acuan=foto,
        status_tautan=status_tautan,
    )


@router.post(
    "/api/bukti",
    status_code=201,
    response_model=Bukti,
    dependencies=[Depends(batas_laju("bukti_kirim", BATAS_KIRIM_PER_IP)), Depends(wajib_app_check)],
)
async def kirim_bukti(badan: BuktiBaru, request: Request) -> Bukti:
    kode = _kode(request)
    hash_kode_ini = hash_kode(kode)
    try:
        tautan, kasus = await simpan_kasus.baca_tautan(hash_kode_ini)
    except simpan_kasus.TautanTidakAda:
        peristiwa("bukti_kode_ditolak", logging.WARNING, sebab="tidak_ada", kode=untuk_log(kode))
        raise GalatApi(404, "tidak_ditemukan") from None
    if tautan.get("status") != "aktif":
        raise GalatApi(410, "tautan_tidak_aktif")
    id_kasus = str(tautan.get("id_kasus"))

    foto = await asyncio.to_thread(sandi_ulang_jpeg, baca_data_url_jpeg(badan.foto))
    catatan = " ".join((badan.catatan_pekerjaan or "").split())
    catatan = samarkan(catatan)[0] if catatan else None
    waktu = sekarang_wita()
    cek = await periksa_bukti(id_kasus, foto, kasus, badan, waktu)

    id_bukti = simpan_kasus.id_bukti_baru()
    jalur = await simpan_kasus.unggah_foto_bukti(id_bukti, foto)
    dokumen: dict[str, Any] = {
        "id_bukti": id_bukti,
        "id_kasus": id_kasus,
        "foto": jalur,
        "titik": {"lintang": badan.lintang, "bujur": badan.bujur},
        "waktu": waktu,
        "cek": cek,
        "keputusan": "menunggu",
    }
    if catatan:
        dokumen["catatan_pekerjaan"] = catatan
    Bukti.model_validate(dokumen)
    try:
        await simpan_kasus.simpan_bukti(hash_kode_ini, dokumen, waktu)
    except simpan_kasus.TautanTidakAktif:
        await simpan_kasus.hapus_foto_bukti(jalur)
        raise GalatApi(410, "tautan_tidak_aktif") from None
    except Exception:
        await simpan_kasus.hapus_foto_bukti(jalur)
        raise

    alamat = await _foto_atau_kosong([jalur], id_kasus)
    peristiwa("bukti_diterima", id_kasus=id_kasus, id_bukti=id_bukti, kode=untuk_log(kode), lokasi_lulus=cek["lokasi"]["lulus"])
    return Bukti.model_validate({**dokumen, "foto": alamat[0] if alamat else ""})


@router.post("/api/bukti/{id_bukti}/keputusan", response_model=HasilKeputusanBukti)
async def putuskan(
    badan: PutuskanBukti,
    id_bukti: str = Path(pattern=POLA_ID_BUKTI, max_length=16),
    uid: str = Depends(wajib_petugas),
) -> HasilKeputusanBukti:
    waktu = sekarang_wita()
    try:
        id_kasus = await simpan_kasus.putuskan_bukti(id_bukti, badan.keputusan, waktu)
    except simpan_kasus.BuktiTidakAda:
        raise GalatApi(404, "tidak_ditemukan") from None
    peristiwa("bukti_diputuskan", id_bukti=id_bukti, id_kasus=id_kasus, keputusan=badan.keputusan, uid=uid)
    return HasilKeputusanBukti(id_bukti=id_bukti, keputusan=badan.keputusan, waktu=waktu)
