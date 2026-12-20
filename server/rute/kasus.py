"""Alamat 8, 9, 10, 11: ubah status, susun paket Lontara+, tandai diteruskan, pisah aduan
(A8, A9, B7, C8).

Semua rute di sini untuk Petugas: dependensi wajib_petugas menuntut ID token sah dan klaim
`petugas: true`. Log hanya memuat id kasus, status, dan jumlah; tidak memuat judul, detail,
pesan, kode bukti utuh, atau kontak.
"""

import logging
import re
from typing import Any

from fastapi import APIRouter, Depends, Path, Request

import simpan_kasus
from catat import peristiwa
from galat import GalatApi
from kode_bukti import untuk_log
from model import (
    BATAS,
    POLA_ID_KASUS,
    HasilPisah,
    HasilStatus,
    HasilTeruskan,
    PaketLontara,
    PisahAduan,
    TandaiDiteruskan,
    UbahanTeruskan,
    UbahStatus,
)
from penjaga import wajib_petugas
from periksa import kategori_sah, samarkan
from waktu import sekarang_wita

router = APIRouter()

IdKasusAlamat = Path(pattern=POLA_ID_KASUS, max_length=16)

BATAS_DETAIL_ALAMAT = BATAS["detail_alamat"]
_AWALAN_GABUNGAN = re.compile(r"^\d+ warga melapor:\s*", re.IGNORECASE)
_AWALAN_JALAN = re.compile(r"^(?:jl\.?|jln\.?)\s+", re.IGNORECASE)
_NOMOR_TIKET = re.compile(r"^[A-Za-z0-9 ./#_-]+$")


# ---------------------------------------------------------------------------
# Penyusun paket (fungsi murni, diuji tanpa Firestore)
# ---------------------------------------------------------------------------


def potong(teks: str, batas: int) -> str:
    """Memotong di batas kata bila bisa, dengan "..." di akhir. Teks pendek tidak berubah."""
    teks = " ".join(teks.split())
    if len(teks) <= batas:
        return teks
    ruang = batas - 3
    potongan = teks[:ruang]
    spasi = potongan.rfind(" ")
    if spasi > ruang // 2:
        potongan = potongan[:spasi]
    return potongan.rstrip(" ,.;:") + "..."


def kalimat(teks: str) -> str:
    teks = " ".join(teks.split())
    if teks and teks[-1] not in ".!?":
        teks += "."
    return teks


def judul_paket(judul: str, jumlah_pelapor: int) -> str:
    """Kasus gabungan diawali "N warga melapor:" dengan N terbaru. Paling banyak 80 karakter."""
    dasar = _AWALAN_GABUNGAN.sub("", " ".join(judul.split()))
    if jumlah_pelapor > 1:
        awalan = f"{jumlah_pelapor} warga melapor: "
        return awalan + potong(dasar, BATAS["judul"] - len(awalan))
    return potong(dasar, BATAS["judul"])


def detail_paket(kasus: dict[str, Any], aduan: list[dict[str, Any]], tautan_bukti: str) -> str:
    """Kalimat urgensi lebih dulu, lalu cerita warga, lalu tautan bukti utuh di akhir.
    Paling banyak BATAS["detail"] karakter; yang dipotong selalu ceritanya, bukan tautannya."""
    ekor = f" Bukti penanganan: {tautan_bukti}"
    bagian: list[str] = []
    alasan = kasus.get("alasan_mendesak")
    if isinstance(alasan, str) and alasan.strip():
        bagian.append(kalimat(alasan))
    jumlah = int(kasus.get("jumlah_pelapor") or len(aduan) or 1)
    if jumlah > 1:
        bagian.append(f"{jumlah} warga melaporkan masalah yang sama.")
    terlihat: set[str] = set()
    for satu in aduan:
        cerita = kalimat(str(satu.get("detail") or ""))
        if cerita and cerita.lower() not in terlihat:
            terlihat.add(cerita.lower())
            bagian.append(cerita)
    isi = potong(" ".join(bagian), BATAS["detail"] - len(ekor))
    return isi + ekor


def nama_jalan_lengkap(nama_jalan: str) -> str:
    """"Jl. Sultan Alauddin" menjadi "Jalan Sultan Alauddin" untuk kotak cari alamat Lontara+."""
    return _AWALAN_JALAN.sub("Jalan ", " ".join(nama_jalan.split()))


def detail_alamat_paket(kasus: dict[str, Any], aduan: list[dict[str, Any]]) -> str:
    rincian = next((str(a["detail_alamat"]) for a in aduan if str(a.get("detail_alamat") or "").strip()), "")
    kelurahan = str(kasus.get("kelurahan") or "").strip()
    kecamatan = str(kasus.get("kecamatan") or "").strip()
    bagian = [
        str(kasus.get("nama_jalan") or "").strip(),
        rincian.strip(),
        f"Kel. {kelurahan}" if kelurahan else "",
        f"Kec. {kecamatan}" if kecamatan else "",
    ]
    return potong(", ".join(b for b in bagian if b), BATAS_DETAIL_ALAMAT)


def nama_berkas_foto(kasus: dict[str, Any], aduan: list[dict[str, Any]]) -> list[tuple[str, str]]:
    """Pasangan (jalur di bucket, nama berkas) untuk semua foto kasus, misalnya "tl-0157-1.jpg"."""
    kode_per_aduan = {str(a.get("id_aduan")): str(a.get("kode_lacak") or "") for a in aduan}
    urutan: dict[str, int] = {}
    hasil: list[tuple[str, str]] = []
    for jalur in kasus.get("foto") or []:
        if not isinstance(jalur, str):
            continue
        bagian = jalur.split("/")
        kode = kode_per_aduan.get(bagian[1], "") if len(bagian) > 2 else ""
        dasar = kode.lower() if kode else "foto"
        urutan[dasar] = urutan.get(dasar, 0) + 1
        hasil.append((jalur, f"{dasar}-{urutan[dasar]}.jpg"))
    return hasil


def susun_paket(
    kasus: dict[str, Any],
    aduan: list[dict[str, Any]],
    ubahan: UbahanTeruskan,
    kategori: str,
    tautan_bukti: str,
    foto: list[tuple[str, str]],
) -> PaketLontara:
    """Paket mengikuti isian form Buat Aduan Lontara+ persis (kontrak/api.md bagian 9)."""
    judul_dasar = ubahan.judul if ubahan.judul is not None else str(kasus.get("judul_usulan") or "")
    judul_dasar, _ = samarkan(judul_dasar)
    jalan = nama_jalan_lengkap(str(kasus.get("nama_jalan") or ""))
    kelurahan = str(kasus.get("kelurahan") or "").strip()
    jumlah = int(kasus.get("jumlah_pelapor") or len(aduan) or 1)
    return PaketLontara(
        judul=judul_paket(judul_dasar, jumlah),
        detail=detail_paket(kasus, aduan, tautan_bukti),
        kategori=kategori,
        detail_alamat=detail_alamat_paket(kasus, aduan),
        cari_alamat=" ".join(b for b in (jalan, kelurahan, "Makassar") if b),
        # Tanpa nama jalan (misalnya lokasi di dalam gedung) form Lontara+ dicari lewat kelurahan.
        pilih_saran=jalan or kelurahan or "Makassar",
        titik=kasus["titik"],
        foto=[{"url": url, "nama": nama} for url, nama in foto],
    )


def alamat_tautan_bukti(request: Request, kode: str) -> str:
    """Halaman /bukti/<kode> ada di web warga, yaitu asal pertama ASAL_WEB_DIIZINKAN."""
    asal = request.app.state.setelan.asal_web_diizinkan
    if not asal:
        peristiwa("teruskan_gagal", logging.ERROR, sebab="asal_web_kosong")
        raise GalatApi(500, "galat_server")
    return f"{asal[0]}/bukti/{kode}"


# ---------------------------------------------------------------------------
# Rute
# ---------------------------------------------------------------------------


def _tidak_ada(id_kasus: str, rute: str) -> GalatApi:
    peristiwa("kasus_tidak_ada", logging.WARNING, rute=rute, id_kasus=id_kasus)
    return GalatApi(404, "tidak_ditemukan")


@router.post("/api/kasus/{id_kasus}/status", response_model=HasilStatus)
async def ubah_status(
    badan: UbahStatus,
    id_kasus: str = IdKasusAlamat,
    uid: str = Depends(wajib_petugas),
) -> HasilStatus:
    pesan: str | None = None
    if badan.status == "selesai" and badan.pesan and badan.pesan.strip():
        pesan, _ = samarkan(" ".join(badan.pesan.split()))
    waktu = sekarang_wita()
    try:
        jumlah = await simpan_kasus.ubah_status(id_kasus, badan.status, waktu, pesan=pesan)
    except simpan_kasus.KasusTidakAda:
        raise _tidak_ada(id_kasus, "status") from None
    peristiwa("status_diubah", id_kasus=id_kasus, status=badan.status, jumlah_lacak=jumlah, uid=uid)
    return HasilStatus(id_kasus=id_kasus, status=badan.status, waktu=waktu)


@router.post("/api/kasus/{id_kasus}/teruskan", response_model=HasilTeruskan)
async def teruskan(
    badan: UbahanTeruskan,
    request: Request,
    id_kasus: str = IdKasusAlamat,
    uid: str = Depends(wajib_petugas),
) -> HasilTeruskan:
    try:
        kasus, aduan = await simpan_kasus.baca_untuk_paket(id_kasus)
    except simpan_kasus.KasusTidakAda:
        raise _tidak_ada(id_kasus, "teruskan") from None
    except simpan_kasus.KasusSudahSelesai:
        raise GalatApi(400, "masukan_tidak_sah", "Kasus ini sudah selesai.") from None
    kategori = kategori_sah(badan.kategori or str(kasus.get("kategori") or ""), request.app.state.sumber)

    kode = await simpan_kasus.buat_tautan_bukti(id_kasus, sekarang_wita())
    tautan = alamat_tautan_bukti(request, kode)

    berkas = nama_berkas_foto(kasus, aduan)
    try:
        alamat = await simpan_kasus.alamat_foto([jalur for jalur, _ in berkas])
        foto = [(url, nama) for url, (_, nama) in zip(alamat, berkas, strict=True)]
    except Exception as exc:
        # Paket tetap bisa disalin tanpa foto; petugas melihat foto di dashboard.
        peristiwa("foto_paket_gagal", logging.WARNING, id_kasus=id_kasus, sebab=type(exc).__name__)
        foto = []

    paket = susun_paket(kasus, aduan, badan, kategori, tautan, foto)
    peristiwa(
        "paket_disusun",
        id_kasus=id_kasus,
        jumlah_foto=len(foto),
        jumlah_aduan=len(aduan),
        kode_bukti=untuk_log(kode),
        uid=uid,
    )
    return HasilTeruskan(paket=paket, tautan_bukti=tautan)


@router.post("/api/kasus/{id_kasus}/diteruskan", response_model=HasilStatus)
async def tandai_diteruskan(
    badan: TandaiDiteruskan,
    id_kasus: str = IdKasusAlamat,
    uid: str = Depends(wajib_petugas),
) -> HasilStatus:
    nomor = " ".join((badan.nomor_tiket_lontara or "").split()) or None
    if nomor is not None and not _NOMOR_TIKET.fullmatch(nomor):
        raise GalatApi(400, "masukan_tidak_sah", "Nomor tiket Lontara+ tidak dikenali.")
    waktu = sekarang_wita()
    try:
        jumlah = await simpan_kasus.ubah_status(id_kasus, "diteruskan", waktu, nomor_tiket_lontara=nomor)
    except simpan_kasus.KasusTidakAda:
        raise _tidak_ada(id_kasus, "diteruskan") from None
    peristiwa("kasus_diteruskan", id_kasus=id_kasus, cara=badan.cara, jumlah_lacak=jumlah, uid=uid)
    return HasilStatus(id_kasus=id_kasus, status="diteruskan", waktu=waktu)


@router.post("/api/kasus/{id_kasus}/pisah", response_model=HasilPisah)
async def pisah(
    badan: PisahAduan,
    id_kasus: str = IdKasusAlamat,
    uid: str = Depends(wajib_petugas),
) -> HasilPisah:
    try:
        id_baru = await simpan_kasus.pisah_aduan(id_kasus, badan.id_aduan, sekarang_wita())
    except simpan_kasus.KasusTidakAda:
        raise _tidak_ada(id_kasus, "pisah") from None
    except simpan_kasus.PisahTidakBisa as galat:
        peristiwa("pisah_ditolak", logging.WARNING, id_kasus=id_kasus, id_aduan=badan.id_aduan)
        raise GalatApi(400, "masukan_tidak_sah", str(galat)) from None
    peristiwa("aduan_dipisah", id_kasus=id_kasus, id_aduan=badan.id_aduan, id_kasus_baru=id_baru, uid=uid)
    return HasilPisah(id_kasus_baru=id_baru)
