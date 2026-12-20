"""Alamat 4: POST /api/aduan (A1, kontrak/api.md bagian 4).

Urutan: batas laju dan App Check, bentuk dan panjang (Pydantic), pemeriksaan ulang (periksa.py),
foto disandi ulang lalu diunggah, dokumen `aduan` dan `lacak` disimpan bersama kode lacak dalam
satu transaksi (simpan.py), jawaban 201, baru agen pengolah berjalan di latar dengan batas waktu.

Kiriman ganda (warga menekan Kirim dua kali, atau browser mengulang setelah jaringan putus)
dijawab dengan hasil yang sama selama 10 menit, per alamat IP dan isi badan yang persis sama.
Penahan ini di ingatan per instans; di Cloud Run dengan beberapa instans kiriman ganda bisa lolos.
"""

import asyncio
import hashlib
import logging
import time
from collections import OrderedDict
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, Request

import agen
import simpan
from catat import peristiwa
from galat import GalatApi
from geo import geohash
from model import Aduan, AduanBaru, AduanDiterima, Lacak
from penjaga import alamat_ip, batas_laju, wajib_app_check
from periksa import baca_data_url_jpeg, kategori_sah, kontak_sah, samarkan, sandi_ulang_jpeg, titik_masuk_akal
from sumber import Sumber
from waktu import sekarang_wita

router = APIRouter()

BATAS_ADUAN_PER_IP = 5
BATAS_WAKTU_AGEN_DETIK = 20.0


class PenahanGanda:
    """Hasil per kunci selama `jendela` detik. Permintaan kembar yang datang saat yang pertama
    masih berjalan menunggu hasil yang sama. Ukuran kamus dibatasi; yang tertua dibuang."""

    def __init__(self, jendela: float = 600.0, maks: int = 2_000) -> None:
        self.jendela = jendela
        self.maks = maks
        self._isi: OrderedDict[str, tuple[float, asyncio.Future[AduanDiterima]]] = OrderedDict()

    def _sapu(self, kini: float) -> None:
        # Kamus urut waktu masuk: buang dari depan yang kedaluwarsa atau yang melewati ukuran.
        while self._isi:
            waktu, _ = next(iter(self._isi.values()))
            if kini - waktu < self.jendela and len(self._isi) <= self.maks:
                break
            self._isi.popitem(last=False)

    def __len__(self) -> int:
        return len(self._isi)

    def ambil(self, kunci: str) -> asyncio.Future[AduanDiterima] | None:
        kini = time.monotonic()
        self._sapu(kini)
        ada = self._isi.get(kunci)
        if ada is None or kini - ada[0] >= self.jendela:
            return None
        return ada[1]

    def mulai(self, kunci: str) -> asyncio.Future[AduanDiterima]:
        masa: asyncio.Future[AduanDiterima] = asyncio.get_running_loop().create_future()
        self._isi[kunci] = (time.monotonic(), masa)
        self._sapu(time.monotonic())
        return masa

    def lepas(self, kunci: str, masa: asyncio.Future[AduanDiterima], exc: Exception | None) -> None:
        """Kiriman yang gagal boleh diulang, jadi kuncinya dilepas. Yang sedang menunggu ikut
        menerima galat yang sama (exc), atau pembatalan bila exc None."""
        ada = self._isi.get(kunci)
        if ada is not None and ada[1] is masa:
            del self._isi[kunci]
        if masa.done():
            return
        if exc is None:
            masa.cancel()
        else:
            masa.set_exception(exc)
            # Tandai sudah dibaca supaya asyncio tidak mengeluh bila tidak ada yang menunggu.
            masa.exception()


_penahan = PenahanGanda()


def _kunci_ganda(request: Request, badan: AduanBaru) -> str:
    pengguna, _ = alamat_ip(request)
    return hashlib.sha256(f"{pengguna}\n{badan.model_dump_json()}".encode()).hexdigest()


def _teks_wajib(teks: str) -> str:
    rapi = teks.strip()
    if not rapi:
        raise GalatApi(400, "masukan_tidak_sah")
    return rapi


def _teks_pilihan(teks: str | None) -> str | None:
    rapi = (teks or "").strip()
    return rapi or None


async def _jalankan_agen(id_aduan: str) -> None:
    """Agen pengolah di latar. Kegagalannya tidak menyentuh aduan yang sudah tersimpan."""
    try:
        await asyncio.wait_for(agen.olah_aduan(id_aduan), timeout=BATAS_WAKTU_AGEN_DETIK)
    except Exception as exc:
        peristiwa("agen_gagal", logging.WARNING, id_aduan=id_aduan, sebab=type(exc).__name__)


async def _terima(badan: AduanBaru, sumber: Sumber) -> tuple[AduanDiterima, dict[str, Any]]:
    kategori = kategori_sah(badan.kategori, sumber)
    titik_masuk_akal(badan.lokasi.lintang, badan.lokasi.bujur)
    if badan.sumber_foto is not None and len(badan.sumber_foto) != len(badan.foto):
        raise GalatApi(400, "masukan_tidak_sah")
    kontak = _teks_pilihan(badan.kontak_pelapor)
    kontak = kontak_sah(kontak) if kontak else None
    # K-28: nomor hanya disimpan untuk kategori yang membutuhkannya dan bila warga setuju.
    kebutuhan = sumber.kebutuhan_kontak(kategori)
    if kebutuhan not in ("wajib", "opsional") or badan.izin_kontak is not True:
        kontak = None

    # Penyamaran diulang di server; teks dari browser yang sudah disamarkan tidak berubah.
    disamarkan: list[str] = []

    def samar(teks: str | None) -> str | None:
        if teks is None:
            return None
        hasil, jenis = samarkan(teks)
        disamarkan.extend(j for j in jenis if j not in disamarkan)
        return hasil

    judul = samar(_teks_wajib(badan.judul))
    detail = samar(_teks_wajib(badan.detail))
    detail_alamat = samar(_teks_pilihan(badan.detail_alamat)) or ""
    sejak = samar(_teks_pilihan(badan.sejak))

    # Foto diperiksa semua sebelum ada yang diunggah.
    mentah = [baca_data_url_jpeg(f) for f in badan.foto]
    bersih = [await asyncio.to_thread(sandi_ulang_jpeg, m) for m in mentah]

    id_aduan = simpan.id_aduan_baru()
    waktu = sekarang_wita()
    lokasi = badan.lokasi.model_dump(exclude_none=True)

    jalur_foto = await simpan.unggah_foto(id_aduan, bersih)
    aduan: dict[str, Any] = {
        "id_aduan": id_aduan,
        "id_kasus": None,
        "judul": judul,
        "detail": detail,
        "kategori": kategori,
        "detail_alamat": detail_alamat,
        "lokasi": lokasi,
        "geohash": geohash(badan.lokasi.lintang, badan.lokasi.bujur),
        "foto": jalur_foto,
        "kanal": badan.kanal,
        "waktu": waktu,
    }
    if sejak:
        aduan["sejak"] = sejak
    if badan.sumber_foto is not None and jalur_foto:
        aduan["sumber_foto"] = list(badan.sumber_foto)
    if kontak:
        aduan["kontak_pelapor"] = kontak
        if kebutuhan == "opsional":
            aduan["kontak_rahasia"] = True
    if disamarkan:
        aduan["disamarkan"] = disamarkan
    lacak: dict[str, Any] = {
        "status": "diterima",
        "kategori": kategori,
        "judul": judul,
        "nama_jalan": badan.lokasi.nama_jalan or badan.lokasi.kelurahan or "",
        "jumlah_pelapor": 1,
        "waktu_status": {"diterima": waktu},
        "ringkasan_jejak": [],
    }
    # Bentuk dokumen diperiksa terhadap kontrak sebelum ditulis (kode lacak diisi saat transaksi).
    Aduan.model_validate({**aduan, "kode_lacak": "TL-0000"})
    Lacak.model_validate({**lacak, "kode_lacak": "TL-0000"})

    try:
        kode_lacak = await simpan.simpan_aduan_baru(aduan, lacak, badan.dukung_id_kasus)
    except Exception:
        await simpan.hapus_foto(jalur_foto)
        raise
    ringkas = {"id_aduan": id_aduan, "kanal": badan.kanal, "jumlah_foto": len(jalur_foto), "disamarkan": len(disamarkan)}
    return AduanDiterima(id_aduan=id_aduan, kode_lacak=kode_lacak, waktu=waktu), ringkas


@router.post(
    "/api/aduan",
    status_code=201,
    response_model=AduanDiterima,
    dependencies=[Depends(batas_laju("aduan", BATAS_ADUAN_PER_IP)), Depends(wajib_app_check)],
)
async def terima_aduan(badan: AduanBaru, request: Request, latar: BackgroundTasks) -> AduanDiterima:
    kunci = _kunci_ganda(request, badan)
    sebelumnya = _penahan.ambil(kunci)
    if sebelumnya is not None:
        peristiwa("aduan_ganda")
        return await asyncio.shield(sebelumnya)

    masa = _penahan.mulai(kunci)
    try:
        hasil, ringkas = await _terima(badan, request.app.state.sumber)
        masa.set_result(hasil)
    except Exception as exc:
        _penahan.lepas(kunci, masa, exc)
        if not isinstance(exc, GalatApi):
            peristiwa("aduan_gagal", logging.ERROR, sebab=type(exc).__name__)
        raise
    finally:
        # Dibatalkan (server berhenti): kunci dilepas tanpa hasil.
        if not masa.done():
            _penahan.lepas(kunci, masa, None)
    peristiwa("aduan_diterima", **ringkas)
    latar.add_task(_jalankan_agen, hasil.id_aduan)
    return hasil
