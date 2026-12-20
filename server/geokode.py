"""Geocoding API: titik menjadi nama tempat, alamat menjadi titik (J1b, issue #51).

Dipakai rute 2 dan 3 (A3) dan agen pengolah (A6). Server hanya memanggil alamat Geocoding API
yang tetap di bawah, tidak pernah alamat dari masukan. Kunci MAPS_API_KEY_SERVER dibaca saat
dipanggil dan tidak disimpan. Log tidak memuat teks alamat, koordinat, atau kunci.

`di_makassar` dari komponen alamat: administrative_area_level_2 bernama Kota Makassar.
"""

import logging
import os
import re
import time
from collections import OrderedDict
from dataclasses import dataclass, replace
from typing import Any

import httpx

from catat import peristiwa
from model import PANJANG_NAMA_TEMPAT

ALAMAT_GEOCODING = "https://maps.googleapis.com/maps/api/geocode/json"
BATAS_WAKTU_DETIK = 5.0
# Kotak Kota Makassar, hanya untuk mengutamakan hasil cari (bukan penentu di_makassar).
KOTAK_MAKASSAR = "-5.232,119.370|-5.030,119.560"

_TEMBOLOK_UKURAN = 500
_TEMBOLOK_DETIK = 30 * 60
_AWALAN_KECAMATAN = re.compile(r"^(?:kecamatan|kec\.?)\s+", re.IGNORECASE)
_AWALAN_KELURAHAN = re.compile(r"^(?:kelurahan|kel\.?|desa)\s+", re.IGNORECASE)


@dataclass(frozen=True)
class Tempat:
    lintang: float
    bujur: float
    nama_jalan: str
    kelurahan: str
    kecamatan: str
    di_makassar: bool


class GeokodeGagal(Exception):
    """Kunci kosong, Geocoding menolak, atau waktu habis. Pesannya tanpa nilai kunci atau alamat."""


# ---------------------------------------------------------------------------
# Membaca jawaban Geocoding (fungsi murni)
# ---------------------------------------------------------------------------


def _rapi(teks: str, awalan: re.Pattern[str] | None = None) -> str:
    teks = " ".join(str(teks).split())
    if awalan is not None:
        teks = awalan.sub("", teks)
    return teks[:PANJANG_NAMA_TEMPAT]


def _komponen(hasil: dict[str, Any], jenis: str, nama: str = "long_name") -> str:
    for satu in hasil.get("address_components") or []:
        if jenis in (satu.get("types") or []):
            return str(satu.get(nama) or "")
    return ""


def _makassar(nama_kota: str) -> bool:
    return "makassar" in nama_kota.lower()


def tempat_dari(hasil: list[dict[str, Any]], lintang: float, bujur: float) -> Tempat:
    """Menggabungkan beberapa hasil Geocoding untuk satu titik: tiap isian diambil dari hasil
    pertama yang memuatnya (jawaban balik sering memecah jalan dan wilayah ke hasil berbeda)."""

    def pertama(jenis: str, nama: str = "long_name") -> str:
        return next((n for h in hasil if (n := _komponen(h, jenis, nama))), "")

    return Tempat(
        lintang=lintang,
        bujur=bujur,
        nama_jalan=_rapi(pertama("route", "short_name")),
        kelurahan=_rapi(pertama("administrative_area_level_4"), _AWALAN_KELURAHAN),
        kecamatan=_rapi(pertama("administrative_area_level_3"), _AWALAN_KECAMATAN),
        di_makassar=_makassar(pertama("administrative_area_level_2")),
    )


def tempat_satu(hasil: dict[str, Any]) -> Tempat | None:
    lokasi = (hasil.get("geometry") or {}).get("location") or {}
    lintang, bujur = lokasi.get("lat"), lokasi.get("lng")
    if not isinstance(lintang, int | float) or not isinstance(bujur, int | float):
        return None
    if not (-90 <= lintang <= 90 and -180 <= bujur <= 180):
        return None
    return tempat_dari([hasil], float(lintang), float(bujur))


def baca_jawaban(isi: Any) -> list[dict[str, Any]]:
    """Daftar `results` bila status OK, kosong bila ZERO_RESULTS, selain itu GeokodeGagal."""
    if not isinstance(isi, dict):
        raise GeokodeGagal("jawaban_rusak")
    status = isi.get("status")
    if status == "ZERO_RESULTS":
        return []
    if status != "OK" or not isinstance(isi.get("results"), list):
        raise GeokodeGagal(f"status_{status if isinstance(status, str) else 'tidak_dikenal'}"[:40])
    return [h for h in isi["results"] if isinstance(h, dict)]


# ---------------------------------------------------------------------------
# Panggilan
# ---------------------------------------------------------------------------


def _kunci() -> str:
    kunci = os.environ.get("MAPS_API_KEY_SERVER", "").strip()
    if not kunci:
        raise GeokodeGagal("kunci_kosong")
    return kunci


async def _ambil(parameter: dict[str, str]) -> Any:
    """Satu permintaan ke Geocoding API. Diganti tiruan di uji."""
    try:
        async with httpx.AsyncClient(timeout=BATAS_WAKTU_DETIK) as http:
            jawaban = await http.get(ALAMAT_GEOCODING, params={**parameter, "key": _kunci()})
    except httpx.HTTPError as exc:
        raise GeokodeGagal(type(exc).__name__) from None
    if jawaban.status_code != 200:
        raise GeokodeGagal(f"http_{jawaban.status_code}")
    try:
        return jawaban.json()
    except ValueError:
        raise GeokodeGagal("jawaban_rusak") from None


class _Tembolok:
    """Hasil balik per titik yang dibulatkan, di ingatan per instans."""

    def __init__(self) -> None:
        self._isi: OrderedDict[tuple[float, float], tuple[float, Tempat]] = OrderedDict()

    def ambil(self, kunci: tuple[float, float]) -> Tempat | None:
        ada = self._isi.get(kunci)
        if ada is None or time.monotonic() - ada[0] > _TEMBOLOK_DETIK:
            return None
        return ada[1]

    def simpan(self, kunci: tuple[float, float], tempat: Tempat) -> None:
        self._isi[kunci] = (time.monotonic(), tempat)
        self._isi.move_to_end(kunci)
        while len(self._isi) > _TEMBOLOK_UKURAN:
            self._isi.popitem(last=False)


_tembolok = _Tembolok()


async def balik(lintang: float, bujur: float) -> Tempat:
    """Nama jalan, kelurahan, dan kecamatan untuk satu titik. Titiknya dikembalikan apa adanya."""
    kunci = (round(lintang, 4), round(bujur, 4))
    ada = _tembolok.ambil(kunci)
    if ada is not None:
        return Tempat(lintang, bujur, ada.nama_jalan, ada.kelurahan, ada.kecamatan, ada.di_makassar)
    hasil = baca_jawaban(await _ambil({"latlng": f"{lintang:.6f},{bujur:.6f}", "language": "id", "region": "id"}))
    tempat = tempat_dari(hasil, lintang, bujur)
    _tembolok.simpan(kunci, tempat)
    peristiwa("geokode_balik", jumlah=len(hasil), di_makassar=tempat.di_makassar)
    return tempat


async def cari(alamat: str, paling_banyak: int = 3) -> list[Tempat]:
    """Titik untuk alamat atau patokan, dibatasi di Indonesia dan diutamakan di Makassar.
    Hasil di Makassar diurutkan lebih dulu; hasil di luar Makassar tetap dikembalikan."""
    parameter = {
        "address": " ".join(alamat.split()),
        "language": "id",
        "region": "id",
        "components": "country:ID",
        "bounds": KOTAK_MAKASSAR,
    }
    hasil = baca_jawaban(await _ambil(parameter))
    tempat = [t for h in hasil if (t := tempat_satu(h)) is not None]
    urut = [await _lengkapi_wilayah(t) for t in sorted(tempat, key=lambda t: not t.di_makassar)[:paling_banyak]]
    peristiwa("geokode_cari", jumlah=len(urut), di_makassar=sum(t.di_makassar for t in urut))
    return urut


async def _lengkapi_wilayah(tempat: Tempat) -> Tempat:
    """Hasil cari untuk patokan (pusat belanja, kantor) sering tanpa kelurahan dan kecamatan, padahal
    form Lontara+ dan dasbor membutuhkannya. Kekurangannya diisi dari geokode balik titik yang sama;
    bila balik gagal, hasil cari dipakai apa adanya supaya warga tetap bisa memilih lokasinya."""
    if tempat.kelurahan and tempat.kecamatan:
        return tempat
    try:
        wilayah = await balik(tempat.lintang, tempat.bujur)
    except GeokodeGagal as exc:
        catat_gagal("lengkapi_wilayah", exc)
        return tempat
    return replace(
        tempat,
        nama_jalan=tempat.nama_jalan or wilayah.nama_jalan,
        kelurahan=tempat.kelurahan or wilayah.kelurahan,
        kecamatan=tempat.kecamatan or wilayah.kecamatan,
    )


def catat_gagal(langkah: str, exc: GeokodeGagal) -> None:
    peristiwa("geokode_gagal", logging.WARNING, langkah=langkah, sebab=str(exc))
