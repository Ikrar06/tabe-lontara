"""Penjaga rute (docs/KEAMANAN.md): batas laju, App Check, dan hak petugas.

Dipakai sebagai dependensi FastAPI, misalnya:

    @router.post("/api/aduan", dependencies=[Depends(batas_laju("aduan", 5)), Depends(wajib_app_check)])
    @router.post("/api/kasus/{id_kasus}/status")
    async def ubah_status(..., uid: str = Depends(wajib_petugas)): ...

Semua rute Petugas memakai wajib_petugas. Jangan menulis pemeriksaan hak sendiri di rute.
Gagal memeriksa berarti menolak: galat apa pun dari pemeriksa dijawab 401.

Batas laju dihitung di ingatan satu instans, dengan dua kunci alamat IP yang berlaku bersamaan
(lihat alamat_ip). Karena ada beberapa instans, angka di sini adalah batas per instans; pagar
sesungguhnya adalah App Check, --max-instances, dan batas belanja.
"""

import asyncio
import ipaddress
import logging
import time
from collections import deque
from collections.abc import Awaitable, Callable
from typing import Any

from fastapi import Request
from firebase_admin import app_check, auth

import klien
from catat import peristiwa
from galat import GalatApi

JENDELA_DETIK = 600.0
# Kunci "hop" (alamat yang dicatat Google Front End) dipakai banyak pengguna sekaligus bila
# permintaan lewat Firebase Hosting, jadi batasnya kelipatan batas per pengguna.
KELIPATAN_HOP = 20
# Rute Petugas: per alamat IP sebelum token diperiksa, per akun sesudahnya.
BATAS_PETUGAS_PER_IP = 120
BATAS_PETUGAS_PER_AKUN = 60
# Token yang lebih panjang dari ini ditolak tanpa diperiksa.
PANJANG_TOKEN_MAKS = 4096

KEPALA_APP_CHECK = "x-firebase-appcheck"


# ---------------------------------------------------------------------------
# Batas laju
# ---------------------------------------------------------------------------


class PencatatLaju:
    """Jendela geser per kunci. Permintaan yang ditolak tidak dihitung.

    Ukuran ingatan dibatasi: tiap kunci menyimpan paling banyak `jumlah` waktu, kunci yang
    jendelanya sudah lewat dibuang berkala, dan bila jumlah kunci mencapai `maks_kunci`, kunci
    tertua dibuang lebih dulu.
    """

    def __init__(
        self,
        jendela: float = JENDELA_DETIK,
        maks_kunci: int = 50_000,
        sapu_tiap: float = 60.0,
        jam: Callable[[], float] = time.monotonic,
    ) -> None:
        self._jendela = jendela
        self._maks_kunci = maks_kunci
        self._sapu_tiap = sapu_tiap
        self._jam = jam
        self._catatan: dict[str, deque[float]] = {}
        self._sapu_terakhir = jam()

    def __len__(self) -> int:
        return len(self._catatan)

    def izinkan(self, aturan: list[tuple[str, int]]) -> bool:
        """True dan mencatat satu permintaan di semua kunci bila setiap kunci masih di bawah batasnya.
        False tanpa mencatat apa pun bila salah satu kunci sudah penuh."""
        kini = self._jam()
        self._sapu(kini)
        batas_lama = kini - self._jendela
        for kunci, jumlah in aturan:
            antre = self._catatan.get(kunci)
            if antre is None:
                continue
            while antre and antre[0] <= batas_lama:
                antre.popleft()
            if len(antre) >= jumlah:
                return False
        for kunci, _ in aturan:
            antre = self._catatan.get(kunci)
            if antre is None:
                while len(self._catatan) >= self._maks_kunci:
                    del self._catatan[next(iter(self._catatan))]
                antre = self._catatan[kunci] = deque()
            antre.append(kini)
        return True

    def _sapu(self, kini: float) -> None:
        if kini - self._sapu_terakhir < self._sapu_tiap:
            return
        self._sapu_terakhir = kini
        batas_lama = kini - self._jendela
        for kunci in [k for k, antre in self._catatan.items() if not antre or antre[-1] <= batas_lama]:
            del self._catatan[kunci]


_laju = PencatatLaju()


def _ip_dinormalkan(teks: str) -> str | None:
    """Alamat IP dalam bentuk baku. IPv6 dikelompokkan per /64, karena satu pengguna biasanya
    memegang satu /64 utuh dan bisa berganti alamat di dalamnya."""
    try:
        ip = ipaddress.ip_address(teks.strip())
    except ValueError:
        return None
    if isinstance(ip, ipaddress.IPv6Address):
        if ip.ipv4_mapped is not None:
            return str(ip.ipv4_mapped)
        return str(ipaddress.IPv6Network((ip, 64), strict=False))
    return str(ip)


def alamat_ip(request: Request) -> tuple[str, str]:
    """(kunci pengguna, kunci hop) untuk batas laju.

    Google Front End di depan Cloud Run menambahkan alamat pengirim langsung di ujung kanan
    X-Forwarded-For, jadi entri paling kanan tidak bisa dipalsukan (kunci hop). Bila permintaan
    lewat Firebase Hosting, alamat warga ada satu langkah di kirinya (kunci pengguna). Entri yang
    lebih kiri bisa diisi pengirim sendiri dan diabaikan. Bila pengirim memalsukan entri kedua
    dari kanan dengan memanggil run.app langsung, kunci hop tetap menahannya. Bentuk sebenarnya di
    belakang Hosting diuji saat deploy percobaan (catatan/j1.md).
    """
    entri = [e.strip() for e in request.headers.get("x-forwarded-for", "").split(",") if e.strip()]
    if not entri:
        langsung = _ip_dinormalkan(request.client.host) if request.client else None
        ip = langsung or "tanpa-alamat"
        return ip, ip
    hop = _ip_dinormalkan(entri[-1]) or "tidak-sah"
    pengguna = (_ip_dinormalkan(entri[-2]) or "tidak-sah") if len(entri) >= 2 else hop
    return pengguna, hop


def _rute(request: Request) -> str:
    """Pola rute (misalnya /api/kasus/{id_kasus}/status), bukan alamat sebenarnya."""
    rute = request.scope.get("route")
    return getattr(rute, "path", None) or "-"


def _periksa_laju_ip(request: Request, nama: str, jumlah: int) -> None:
    pengguna, hop = alamat_ip(request)
    if not _laju.izinkan([(f"{nama}|ip|{pengguna}", jumlah), (f"{nama}|hop|{hop}", jumlah * KELIPATAN_HOP)]):
        peristiwa("batas_laju", logging.WARNING, rute=_rute(request), kunci="ip")
        raise GalatApi(429, "terlalu_sering")


def batas_laju(nama: str, jumlah: int) -> Callable[[Request], Awaitable[None]]:
    """Dependensi: paling banyak `jumlah` permintaan per 10 menit per alamat IP untuk satu rute.
    `nama` pendek dan tetap, misalnya "token-live". Melewati batas dijawab 429 terlalu_sering."""

    async def periksa_batas_laju(request: Request) -> None:
        _periksa_laju_ip(request, nama, jumlah)

    return periksa_batas_laju


# ---------------------------------------------------------------------------
# App Check
# ---------------------------------------------------------------------------


async def _periksa_token_app_check(token: str) -> None:
    """Melempar galat bila token App Check tidak sah. Tanpa consume (catatan/j1.md)."""
    await asyncio.to_thread(app_check.verify_token, token, klien.firebase())


async def wajib_app_check(request: Request) -> None:
    """Dependensi untuk rute tanpa login (kecuali /api/sehat): kepala X-Firebase-AppCheck sah.
    Tanpa token atau token tidak sah dijawab 401 tidak_berhak. Mati hanya bila
    APP_CHECK_WAJIB=0, yang hanya diterima setelan.py di pengembangan."""
    if not request.app.state.setelan.app_check_wajib:
        return
    token = request.headers.get(KEPALA_APP_CHECK, "").strip()
    if not token or len(token) > PANJANG_TOKEN_MAKS:
        peristiwa("app_check_gagal", logging.WARNING, rute=_rute(request), sebab="tanpa_token")
        raise GalatApi(401, "tidak_berhak")
    try:
        await _periksa_token_app_check(token)
    except Exception as exc:
        peristiwa("app_check_gagal", logging.WARNING, rute=_rute(request), sebab=type(exc).__name__)
        raise GalatApi(401, "tidak_berhak") from None


async def _app_check_sah(request: Request) -> tuple[bool, str]:
    """(sah, sebab gagal). Tidak melempar: galat pemeriksa dihitung tidak sah."""
    token = request.headers.get(KEPALA_APP_CHECK, "").strip()
    if not token or len(token) > PANJANG_TOKEN_MAKS:
        return False, "tanpa_token"
    try:
        await _periksa_token_app_check(token)
    except Exception as exc:
        return False, type(exc).__name__
    return True, ""


def batas_laju_app_check(
    nama: str, sah: int, gagal: int, tanpa_batas_sah: Callable[[Any], bool] | None = None
) -> Callable[[Request], Awaitable[None]]:
    """Dependensi pengganti batas_laju + wajib_app_check untuk rute mahal yang dipakai berulang
    (token Live): App Check diperiksa dulu, lalu dua batas terpisah per alamat IP per 10 menit.

    - Token App Check sah: `sah` permintaan. HP warga di satu wifi berbagi alamat IP, jadi batas
      ini longgar supaya warga bisa keluar lalu memulai percakapan lagi.
    - Tanpa token atau token tidak sah: `gagal` permintaan, lalu 429. Hitungannya terpisah, jadi
      penyerbu tanpa App Check di wifi yang sama tidak menghabiskan jatah HP yang sah.

    Gagal memeriksa tetap berarti menolak (401). Bila APP_CHECK_WAJIB=0 (hanya pengembangan),
    semua permintaan memakai batas `sah`. Bila `tanpa_batas_sah(setelan)` benar (sakelar demo,
    tidak pernah di produksi), permintaan dengan App Check sah tidak dibatasi.
    """

    async def periksa_batas_laju_app_check(request: Request) -> None:
        if not request.app.state.setelan.app_check_wajib:
            _periksa_laju_ip(request, nama, sah)
            return
        lolos, sebab = await _app_check_sah(request)
        if lolos:
            setelan = request.app.state.setelan
            if tanpa_batas_sah is not None and tanpa_batas_sah(setelan) and setelan.lingkungan != "produksi":
                return
            _periksa_laju_ip(request, nama, sah)
            return
        _periksa_laju_ip(request, f"{nama}|gagal", gagal)
        peristiwa("app_check_gagal", logging.WARNING, rute=_rute(request), sebab=sebab)
        raise GalatApi(401, "tidak_berhak")

    return periksa_batas_laju_app_check


# ---------------------------------------------------------------------------
# Hak petugas (KM2)
# ---------------------------------------------------------------------------


async def _periksa_id_token(token: str) -> dict[str, Any]:
    """Klaim ID token Firebase. check_revoked=True supaya pencabutan klaim langsung berlaku
    (skrip/beri-peran-petugas.py mencabut token lama setelah mengubah klaim)."""
    return await asyncio.to_thread(auth.verify_id_token, token, klien.firebase(), True)


async def wajib_petugas(request: Request) -> str:
    """Dependensi semua rute Petugas. Mengembalikan uid akun.

    Urutan: batas laju per alamat IP, lalu ID token dari `Authorization: Bearer` (tanpa atau
    tidak sah: 401), lalu klaim `petugas: true` (tanpa klaim: 403), lalu batas laju per akun.
    """
    _periksa_laju_ip(request, "petugas", BATAS_PETUGAS_PER_IP)
    skema, _, token = request.headers.get("authorization", "").partition(" ")
    token = token.strip()
    if skema.lower() != "bearer" or not token or len(token) > PANJANG_TOKEN_MAKS:
        peristiwa("hak_ditolak", logging.WARNING, rute=_rute(request), sebab="tanpa_token")
        raise GalatApi(401, "tidak_berhak")
    try:
        klaim = await _periksa_id_token(token)
    except Exception as exc:
        peristiwa("hak_ditolak", logging.WARNING, rute=_rute(request), sebab=type(exc).__name__)
        raise GalatApi(401, "tidak_berhak") from None
    uid = klaim.get("uid") or klaim.get("sub")
    if not isinstance(uid, str) or not uid:
        peristiwa("hak_ditolak", logging.WARNING, rute=_rute(request), sebab="tanpa_uid")
        raise GalatApi(401, "tidak_berhak")
    if klaim.get("petugas") is not True:
        peristiwa("hak_ditolak", logging.WARNING, rute=_rute(request), sebab="tanpa_klaim_petugas", uid=uid)
        raise GalatApi(403, "tidak_berhak")
    if not _laju.izinkan([(f"petugas|akun|{uid}", BATAS_PETUGAS_PER_AKUN)]):
        peristiwa("batas_laju", logging.WARNING, rute=_rute(request), kunci="akun", uid=uid)
        raise GalatApi(429, "terlalu_sering")
    return uid
