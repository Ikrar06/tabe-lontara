"""Akses Firestore dan Storage untuk aduan baru (J1). Rute tidak memanggil klien langsung.

Koleksi: `aduan` (hanya petugas), `lacak` (siapa pun yang tahu kodenya, tanpa data pribadi),
`pencacah/kode_lacak` (nomor terakhir, tertutup untuk browser). Data kasus, lacak sesudah aduan
diterima, dan bukti ditulis simpan_kasus.py (J1b) dan agen pengolah (J2).
"""

import asyncio
import secrets
from typing import Any

from google.cloud import firestore

import klien

KOLEKSI_ADUAN = "aduan"
KOLEKSI_LACAK = "lacak"
KOLEKSI_KASUS = "kasus"
KOLEKSI_PENCACAH = "pencacah"
KOLEKSI_KASUS_PUBLIK = "kasus_publik"
# Geohash presisi 7: petak sekitar 150 m. Halaman publik tidak memuat koordinat presisi.
PRESISI_PETAK = 7
DOKUMEN_PENCACAH_LACAK = "kode_lacak"

# TL-9001 sampai TL-9999 milik data contoh D2 dan dihapus skrip/bersihkan-data.py.
_RENTANG_CONTOH = range(9000, 10000)
# Aduan yang mendukung kasus dibatasi supaya transaksi tetap kecil.
_PALING_BANYAK_ADUAN_PER_KASUS = 100


def dokumen_publik(kasus: dict[str, Any]) -> dict[str, Any] | None:
    """Salinan kasus untuk peta sekitar warga (C3): hanya isian KasusPublik di kontrak, tanpa
    titik, foto, cerita, atau kontak. None bila kasus tidak boleh tampil di peta publik:
    kategori di `sembunyi_di_peta_publik` (sama dengan rute kasus-sekitar) atau di luar Makassar."""
    from rute.kasus_sekitar import kategori_tersembunyi

    if kasus.get("kategori") in kategori_tersembunyi() or kasus.get("di_luar_makassar") is True:
        return None
    return {
        "id_kasus": str(kasus.get("id_kasus") or ""),
        "kategori": str(kasus.get("kategori") or ""),
        "petak": str(kasus.get("geohash") or "")[:PRESISI_PETAK],
        "nama_jalan": str(kasus.get("nama_jalan") or ""),
        "kelurahan": str(kasus.get("kelurahan") or ""),
        "status": str(kasus.get("status") or "diterima"),
        "jumlah_pelapor": int(kasus.get("jumlah_pelapor") or 1),
    }


def tulis_publik(tx: Any, db: Any, id_kasus: str, kasus: dict[str, Any]) -> None:
    """Menulis kasus_publik di dalam transaksi, atau menghapusnya bila kasus tidak boleh tampil."""
    ref = db.collection(KOLEKSI_KASUS_PUBLIK).document(id_kasus)
    dokumen = dokumen_publik(kasus)
    if dokumen is None:
        tx.delete(ref)
    else:
        tx.set(ref, dokumen)


def nomor_lacak_berikut(nomor_lama: int) -> int:
    """Nomor berikutnya, melompati rentang data contoh TL-9xxx."""
    nomor = nomor_lama + 1
    return 10_000 if nomor in _RENTANG_CONTOH else nomor


def kode_lacak(nomor: int) -> str:
    return f"TL-{nomor:04d}"


def id_aduan_baru() -> str:
    return f"a_{secrets.token_hex(6)}"


async def unggah_foto(id_aduan: str, daftar_isi: list[bytes]) -> list[str]:
    """Mengunggah foto yang sudah disandi ulang. Nama berkas acak buatan server, jenis isi
    image/jpeg, tanpa akses publik. Mengembalikan jalur berkas di bucket."""
    if not daftar_isi:
        return []
    gudang = klien.gudang()
    jalur: list[str] = []
    for isi in daftar_isi:
        nama = f"aduan/{id_aduan}/{secrets.token_hex(8)}.jpg"
        blob = gudang.blob(nama)
        await asyncio.to_thread(blob.upload_from_string, isi, content_type="image/jpeg")
        jalur.append(nama)
    return jalur


async def hapus_foto(jalur: list[str]) -> None:
    """Membersihkan foto yang terlanjur diunggah bila aduan gagal disimpan. Galat diabaikan."""
    if not jalur:
        return
    gudang = klien.gudang()
    for nama in jalur:
        try:
            await asyncio.to_thread(gudang.blob(nama).delete)
        except Exception:
            pass


async def simpan_aduan_baru(aduan: dict[str, Any], lacak: dict[str, Any], dukung_id_kasus: str | None) -> str:
    """Menyimpan dokumen `aduan` dan `lacak` dalam satu transaksi dengan nomor dari pencacah.

    `aduan` dan `lacak` sudah berbentuk kontrak kecuali `kode_lacak`, yang diisi di sini. Bila
    `dukung_id_kasus` menunjuk kasus yang ada dan belum selesai, aduan langsung digabung ke kasus itu:
    `id_kasus` terisi, jumlah pelapor bertambah di kasus dan di semua dokumen lacaknya, dan lacak
    baru mengikuti status kasus. Mengembalikan kode lacak.
    """
    db = klien.firestore()
    ref_pencacah = db.collection(KOLEKSI_PENCACAH).document(DOKUMEN_PENCACAH_LACAK)
    ref_aduan = db.collection(KOLEKSI_ADUAN).document(aduan["id_aduan"])

    @firestore.async_transactional
    async def jalankan(tx: firestore.AsyncTransaction) -> str:
        # Semua baca sebelum tulis (aturan transaksi Firestore).
        snap_pencacah = await ref_pencacah.get(transaction=tx)
        nomor_lama = int((snap_pencacah.to_dict() or {}).get("nilai", 0)) if snap_pencacah.exists else 0
        nomor = nomor_lacak_berikut(nomor_lama)
        kode = kode_lacak(nomor)

        dokumen_aduan = {**aduan, "kode_lacak": kode}
        dokumen_lacak = {**lacak, "kode_lacak": kode}
        ubah_kasus: tuple[Any, dict[str, Any], list[str]] | None = None
        kasus_dukung: dict[str, Any] = {}
        if dukung_id_kasus:
            ref_kasus = db.collection(KOLEKSI_KASUS).document(dukung_id_kasus)
            snap_kasus = await ref_kasus.get(transaction=tx)
            kasus = snap_kasus.to_dict() if snap_kasus.exists else None
            id_lain = list((kasus or {}).get("id_aduan") or [])
            if kasus and kasus.get("status") != "selesai" and len(id_lain) < _PALING_BANYAK_ADUAN_PER_KASUS:
                kode_lain: list[str] = []
                for id_lain_satu in id_lain:
                    snap = await db.collection(KOLEKSI_ADUAN).document(str(id_lain_satu)).get(transaction=tx)
                    kode_satu = (snap.to_dict() or {}).get("kode_lacak") if snap.exists else None
                    if isinstance(kode_satu, str):
                        kode_lain.append(kode_satu)
                jumlah = len(id_lain) + 1
                dokumen_aduan["id_kasus"] = dukung_id_kasus
                dokumen_lacak["status"] = kasus.get("status", dokumen_lacak["status"])
                dokumen_lacak["waktu_status"] = kasus.get("waktu_status", dokumen_lacak["waktu_status"])
                dokumen_lacak["jumlah_pelapor"] = jumlah
                ubah = {
                    "id_aduan": firestore.ArrayUnion([aduan["id_aduan"]]),
                    "jumlah_pelapor": jumlah,
                    "waktu_diubah": aduan["waktu"],
                }
                if aduan.get("foto"):
                    ubah["foto"] = firestore.ArrayUnion(aduan["foto"])
                ubah_kasus = (ref_kasus, ubah, kode_lain)
                kasus_dukung = kasus

        tx.set(ref_pencacah, {"nilai": nomor})
        tx.create(ref_aduan, dokumen_aduan)
        tx.create(db.collection(KOLEKSI_LACAK).document(kode), dokumen_lacak)
        if ubah_kasus:
            ref_kasus, ubah, kode_lain = ubah_kasus
            tx.update(ref_kasus, ubah)
            for kode_satu in kode_lain:
                tx.update(db.collection(KOLEKSI_LACAK).document(kode_satu), {"jumlah_pelapor": ubah["jumlah_pelapor"]})
            tulis_publik(tx, db, ref_kasus.id, {**kasus_dukung, "jumlah_pelapor": ubah["jumlah_pelapor"]})
        return kode

    return await jalankan(db.transaction())
