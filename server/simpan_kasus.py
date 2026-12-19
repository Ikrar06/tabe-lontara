"""Akses Firestore dan Storage untuk rute kasus petugas (J1b). Rute tidak memanggil klien langsung.

Perubahan status (alamat 8 dan 10) memperbarui dokumen `kasus`, semua dokumen `lacak` milik aduan
di dalamnya, dan `kasus_publik` bila ada, dalam satu transaksi. Tautan bukti (alamat 9) disimpan
di `tautan_bukti` dengan id dokumen = hash kode; kodenya sendiri tidak pernah disimpan.
"""

import asyncio
import functools
from datetime import timedelta
from typing import Any

import google.auth
import google.auth.transport.requests
from google.cloud import firestore
from google.cloud.firestore_v1.base_query import FieldFilter

import klien
import simpan
from kode_bukti import buat_kode_bukti

KOLEKSI_TAUTAN_BUKTI = "tautan_bukti"
KOLEKSI_BUKTI = "bukti"
KOLEKSI_KASUS_PUBLIK = "kasus_publik"

PESAN_SELESAI_BAWAAN = "Aduan sudah selesai ditangani petugas."
# Alamat foto bertanda tangan untuk paket Lontara+ (kontrak/api.md bagian 9).
MASA_ALAMAT_FOTO = timedelta(minutes=60)


class KasusTidakAda(Exception):
    """Dokumen kasus tidak ada. Rute menjawab 404 tidak_ditemukan."""


class KasusSudahSelesai(Exception):
    """Kasus berstatus selesai, jadi tidak diteruskan lagi dan tautan bukti tidak dibuat."""


async def _baca_kasus(db: Any, tx: Any, id_kasus: str) -> tuple[Any, dict[str, Any]]:
    ref = db.collection(simpan.KOLEKSI_KASUS).document(id_kasus)
    snap = await ref.get(transaction=tx)
    if not snap.exists:
        raise KasusTidakAda(id_kasus)
    return ref, snap.to_dict() or {}


async def _aduan_kasus(db: Any, tx: Any, kasus: dict[str, Any]) -> list[dict[str, Any]]:
    """Dokumen aduan milik kasus, urut waktu masuk. Aduan yang hilang dilewati."""
    hasil: list[dict[str, Any]] = []
    for id_aduan in list(kasus.get("id_aduan") or [])[: simpan._PALING_BANYAK_ADUAN_PER_KASUS]:
        snap = await db.collection(simpan.KOLEKSI_ADUAN).document(str(id_aduan)).get(transaction=tx)
        if snap.exists:
            hasil.append(snap.to_dict() or {})
    return sorted(hasil, key=lambda a: str(a.get("waktu", "")))


def _kode_lacak(aduan: list[dict[str, Any]]) -> list[str]:
    return [a["kode_lacak"] for a in aduan if isinstance(a.get("kode_lacak"), str)]


async def _cek_bukti_disetujui(db: Any, tx: Any, id_kasus: str) -> dict[str, Any] | None:
    """`cek` dari bukti terbaru yang disetujui petugas (alamat 14), atau None."""
    kueri = db.collection(KOLEKSI_BUKTI).where(filter=FieldFilter("id_kasus", "==", id_kasus))
    disetujui = [d.to_dict() or {} async for d in kueri.stream(transaction=tx)]
    disetujui = [b for b in disetujui if b.get("keputusan") == "disetujui" and isinstance(b.get("cek"), dict)]
    if not disetujui:
        return None
    return max(disetujui, key=lambda b: str(b.get("waktu", "")))["cek"]


async def _tautan_aktif(db: Any, tx: Any, id_kasus: str) -> list[Any]:
    kueri = db.collection(KOLEKSI_TAUTAN_BUKTI).where(filter=FieldFilter("id_kasus", "==", id_kasus))
    return [d.reference async for d in kueri.stream(transaction=tx) if (d.to_dict() or {}).get("status") == "aktif"]


def kabar_selesai(pesan: str | None, cek_bukti: dict[str, Any] | None, waktu: str) -> dict[str, Any]:
    """Isi `lacak.kabar_selesai`. Tanpa alamat foto dan tanpa koordinat (kontrak bagian 8)."""
    kabar: dict[str, Any] = {"pesan": pesan or PESAN_SELESAI_BAWAAN, "waktu": waktu}
    if cek_bukti is not None:
        kabar["cek_bukti"] = cek_bukti
        kabar["ada_foto_sesudah"] = True
    return kabar


async def ubah_status(
    id_kasus: str,
    status: str,
    waktu: str,
    *,
    pesan: str | None = None,
    nomor_tiket_lontara: str | None = None,
) -> int:
    """Menyetel status kasus dan menyalinnya ke semua lacak dan kasus_publik dalam satu transaksi.

    Status `selesai` mengisi `kabar_selesai` di semua lacak dan menutup tautan bukti yang masih
    aktif. Status lain menghapus `kabar_selesai` (kasus dibuka lagi). Mengembalikan jumlah lacak
    yang diperbarui. Melempar KasusTidakAda bila kasus tidak ada.
    """
    db = klien.firestore()

    @firestore.async_transactional
    async def jalankan(tx: firestore.AsyncTransaction) -> int:
        # Semua baca sebelum tulis (aturan transaksi Firestore).
        ref_kasus, kasus = await _baca_kasus(db, tx, id_kasus)
        daftar_kode = _kode_lacak(await _aduan_kasus(db, tx, kasus))
        ref_publik = db.collection(KOLEKSI_KASUS_PUBLIK).document(id_kasus)
        ada_publik = (await ref_publik.get(transaction=tx)).exists
        selesai = status == "selesai"
        cek = await _cek_bukti_disetujui(db, tx, id_kasus) if selesai else None
        tautan = await _tautan_aktif(db, tx, id_kasus) if selesai else []

        ubah_kasus: dict[str, Any] = {"status": status, f"waktu_status.{status}": waktu, "waktu_diubah": waktu}
        if nomor_tiket_lontara:
            ubah_kasus["nomor_tiket_lontara"] = nomor_tiket_lontara
        ubah_lacak: dict[str, Any] = {
            "status": status,
            f"waktu_status.{status}": waktu,
            "kabar_selesai": kabar_selesai(pesan, cek, waktu) if selesai else firestore.DELETE_FIELD,
        }

        tx.update(ref_kasus, ubah_kasus)
        for kode in daftar_kode:
            tx.update(db.collection(simpan.KOLEKSI_LACAK).document(kode), ubah_lacak)
        if ada_publik:
            tx.update(ref_publik, {"status": status})
        for ref in tautan:
            tx.update(ref, {"status": "ditutup", "waktu_ditutup": waktu})
        return len(daftar_kode)

    return await jalankan(db.transaction())


async def baca_untuk_paket(id_kasus: str) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Dokumen kasus dan aduannya (urut waktu) untuk menyusun paket Lontara+."""
    db = klien.firestore()
    ref = db.collection(simpan.KOLEKSI_KASUS).document(id_kasus)
    snap = await ref.get()
    if not snap.exists:
        raise KasusTidakAda(id_kasus)
    kasus = snap.to_dict() or {}
    if kasus.get("status") == "selesai":
        raise KasusSudahSelesai(id_kasus)
    return kasus, await _aduan_kasus(db, None, kasus)


async def buat_tautan_bukti(id_kasus: str, waktu: str) -> str:
    """Membuat kode tautan bukti baru untuk kasus dan menutup tautan lama yang masih aktif,
    sehingga hanya tautan di paket terakhir yang berlaku. Mengembalikan kode (bukan hash)."""
    db = klien.firestore()
    kode, hash_kode = buat_kode_bukti()

    @firestore.async_transactional
    async def jalankan(tx: firestore.AsyncTransaction) -> None:
        await _baca_kasus(db, tx, id_kasus)
        lama = await _tautan_aktif(db, tx, id_kasus)
        for ref in lama:
            tx.update(ref, {"status": "ditutup", "waktu_ditutup": waktu})
        tx.create(
            db.collection(KOLEKSI_TAUTAN_BUKTI).document(hash_kode),
            {"id_kasus": id_kasus, "status": "aktif", "waktu_dibuat": waktu},
        )

    await jalankan(db.transaction())
    return kode


@functools.cache
def _kredensial() -> Any:
    kredensial, _ = google.auth.default(scopes=["https://www.googleapis.com/auth/cloud-platform"])
    return kredensial


def _tanda_tangani(jalur: str) -> str:
    blob = klien.gudang().blob(jalur)
    try:
        # Berkas kunci akun layanan bisa menandatangani sendiri.
        return blob.generate_signed_url(version="v4", expiration=MASA_ALAMAT_FOTO, method="GET")
    except AttributeError:
        # Cloud Run: kredensial bawaan tanpa kunci privat, tanda tangan lewat IAM signBlob.
        kredensial = _kredensial()
        kredensial.refresh(google.auth.transport.requests.Request())
        return blob.generate_signed_url(
            version="v4",
            expiration=MASA_ALAMAT_FOTO,
            method="GET",
            service_account_email=kredensial.service_account_email,
            access_token=kredensial.token,
        )


async def alamat_foto(jalur: list[str]) -> list[str]:
    """Alamat bertanda tangan (60 menit) untuk tiap jalur foto, urutan sama. Melempar galat
    bila Storage belum siap atau kredensial tidak bisa menandatangani."""
    return [await asyncio.to_thread(_tanda_tangani, satu) for satu in jalur]
