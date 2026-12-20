"""Akses Firestore dan Storage untuk rute kasus petugas (J1b). Rute tidak memanggil klien langsung.

Perubahan status (alamat 8 dan 10) memperbarui dokumen `kasus`, semua dokumen `lacak` milik aduan
di dalamnya, dan `kasus_publik` bila ada, dalam satu transaksi. Tautan bukti (alamat 9) disimpan
di `tautan_bukti` dengan id dokumen = hash kode; kodenya sendiri tidak pernah disimpan.
"""

import asyncio
import functools
import secrets
from dataclasses import dataclass
from datetime import timedelta
from typing import Any

import google.auth
import google.auth.transport.requests
from google.cloud import firestore
from google.cloud.firestore_v1.base_query import FieldFilter

import klien
import model
import simpan
from geo import jarak_m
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


def _tanda_tangani(jalur: str, masa: timedelta = MASA_ALAMAT_FOTO) -> str:
    blob = klien.gudang().blob(jalur)
    try:
        # Berkas kunci akun layanan bisa menandatangani sendiri.
        return blob.generate_signed_url(version="v4", expiration=masa, method="GET")
    except AttributeError:
        # Cloud Run: kredensial bawaan tanpa kunci privat, tanda tangan lewat IAM signBlob.
        kredensial = _kredensial()
        kredensial.refresh(google.auth.transport.requests.Request())
        return blob.generate_signed_url(
            version="v4",
            expiration=masa,
            method="GET",
            service_account_email=kredensial.service_account_email,
            access_token=kredensial.token,
        )


async def alamat_foto(jalur: list[str], masa: timedelta = MASA_ALAMAT_FOTO) -> list[str]:
    """Alamat bertanda tangan untuk tiap jalur foto, urutan sama. Melempar galat bila Storage
    belum siap atau kredensial tidak bisa menandatangani."""
    return [await asyncio.to_thread(_tanda_tangani, satu, masa) for satu in jalur]


# ---------------------------------------------------------------------------
# Bukti penanganan (alamat 12, 13, 14) dan foto lacak (alamat 17)
# ---------------------------------------------------------------------------


class TautanTidakAda(Exception):
    """Hash kode tidak ada di tautan_bukti. Dijawab sama dengan kode berbentuk salah."""


class TautanTidakAktif(Exception):
    """Tautan sudah dipakai atau ditutup."""


class BuktiTidakAda(Exception):
    pass


def id_bukti_baru() -> str:
    return f"b_{secrets.token_hex(6)}"


async def baca_tautan(hash_kode: str) -> tuple[dict[str, Any], dict[str, Any]]:
    """Dokumen tautan dan kasusnya. TautanTidakAda bila hash atau kasusnya tidak ada."""
    db = klien.firestore()
    snap = await db.collection(KOLEKSI_TAUTAN_BUKTI).document(hash_kode).get()
    if not snap.exists:
        raise TautanTidakAda()
    tautan = snap.to_dict() or {}
    snap_kasus = await db.collection(simpan.KOLEKSI_KASUS).document(str(tautan.get("id_kasus") or "-")).get()
    if not snap_kasus.exists:
        raise TautanTidakAda()
    return tautan, snap_kasus.to_dict() or {}


async def unggah_foto_bukti(id_bukti: str, isi: bytes) -> str:
    """Mengunggah foto bukti yang sudah disandi ulang. Nama acak buatan server, tanpa akses publik."""
    jalur = f"bukti/{id_bukti}/{secrets.token_hex(8)}.jpg"
    blob = klien.gudang().blob(jalur)
    await asyncio.to_thread(blob.upload_from_string, isi, content_type="image/jpeg")
    return jalur


async def hapus_foto_bukti(jalur: str) -> None:
    """Membersihkan foto bila bukti gagal disimpan. Galat diabaikan."""
    try:
        await asyncio.to_thread(klien.gudang().blob(jalur).delete)
    except Exception:
        pass


async def simpan_bukti(hash_kode: str, bukti: dict[str, Any], waktu: str) -> None:
    """Menyimpan dokumen bukti dan menandai tautan terpakai dalam satu transaksi, sehingga satu
    tautan hanya menghasilkan satu bukti walau dikirim bersamaan."""
    db = klien.firestore()
    ref_tautan = db.collection(KOLEKSI_TAUTAN_BUKTI).document(hash_kode)

    @firestore.async_transactional
    async def jalankan(tx: firestore.AsyncTransaction) -> None:
        snap = await ref_tautan.get(transaction=tx)
        if not snap.exists:
            raise TautanTidakAda()
        if (snap.to_dict() or {}).get("status") != "aktif":
            raise TautanTidakAktif()
        tx.create(db.collection(KOLEKSI_BUKTI).document(bukti["id_bukti"]), bukti)
        tx.update(ref_tautan, {"status": "sudah_dipakai", "waktu_dipakai": waktu, "id_bukti": bukti["id_bukti"]})

    await jalankan(db.transaction())


async def putuskan_bukti(id_bukti: str, keputusan: str, waktu: str) -> str:
    """Menyetel keputusan petugas. Disetujui juga menutup tautan kasus yang masih aktif.
    Mengembalikan id kasus. BuktiTidakAda bila bukti tidak ada."""
    db = klien.firestore()
    ref = db.collection(KOLEKSI_BUKTI).document(id_bukti)

    @firestore.async_transactional
    async def jalankan(tx: firestore.AsyncTransaction) -> str:
        snap = await ref.get(transaction=tx)
        if not snap.exists:
            raise BuktiTidakAda()
        id_kasus = str((snap.to_dict() or {}).get("id_kasus") or "")
        tautan = await _tautan_aktif(db, tx, id_kasus) if keputusan == "disetujui" and id_kasus else []
        tx.update(ref, {"keputusan": keputusan, "waktu_keputusan": waktu})
        for satu in tautan:
            tx.update(satu, {"status": "ditutup", "waktu_ditutup": waktu})
        return id_kasus

    return await jalankan(db.transaction())


async def foto_bukti_disetujui_untuk_lacak(kode_lacak: str) -> str | None:
    """Jalur foto bukti terbaru yang disetujui untuk kasus pemilik kode lacak, bila kasus selesai.
    LacakTidakAda bila kode tidak ada. None bila belum selesai atau tanpa bukti disetujui."""
    db = klien.firestore()
    snap = await db.collection(simpan.KOLEKSI_LACAK).document(kode_lacak).get()
    if not snap.exists:
        raise LacakTidakAda()
    lacak = snap.to_dict() or {}
    if lacak.get("status") != "selesai" or not (lacak.get("kabar_selesai") or {}).get("ada_foto_sesudah"):
        return None
    kueri = db.collection(simpan.KOLEKSI_ADUAN).where(filter=FieldFilter("kode_lacak", "==", kode_lacak)).limit(1)
    aduan = [d.to_dict() or {} async for d in kueri.stream()]
    id_kasus = aduan[0].get("id_kasus") if aduan else None
    if not isinstance(id_kasus, str) or not id_kasus:
        return None
    kueri_bukti = db.collection(KOLEKSI_BUKTI).where(filter=FieldFilter("id_kasus", "==", id_kasus))
    disetujui = [d.to_dict() or {} async for d in kueri_bukti.stream()]
    disetujui = [b for b in disetujui if b.get("keputusan") == "disetujui" and isinstance(b.get("foto"), str)]
    if not disetujui:
        return None
    return str(max(disetujui, key=lambda b: str(b.get("waktu", "")))["foto"])


class LacakTidakAda(Exception):
    pass


# ---------------------------------------------------------------------------
# Cek bukti (dipakai rute bukti sebagai cadangan dan agen cek_bukti)
# ---------------------------------------------------------------------------

JARAK_LULUS_M = 100.0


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


async def baca_kasus(id_kasus: str) -> dict[str, Any]:
    """Dokumen kasus tanpa transaksi, untuk dibaca saja."""
    snap = await klien.firestore().collection(simpan.KOLEKSI_KASUS).document(id_kasus).get()
    if not snap.exists:
        raise KasusTidakAda(id_kasus)
    return snap.to_dict() or {}


def _unduh(jalur: str) -> bytes:
    return klien.gudang().blob(jalur).download_as_bytes()


async def unduh_foto(jalur: str) -> bytes:
    """Isi satu foto dari bucket. Hanya jalur di dalam bucket, bukan alamat web."""
    if not jalur or "://" in jalur or jalur.startswith(("data:", "/")):
        raise ValueError("jalur foto tidak sah")
    return await asyncio.to_thread(_unduh, jalur)



# ---------------------------------------------------------------------------
# Pisah aduan dari kasus gabungan (alamat 11, C8)
# ---------------------------------------------------------------------------

# Sama dengan agen/alat.py: satu pencacah nomor kasus untuk agen dan rute pisah.
DOKUMEN_PENCACAH_KASUS = "kasus"


class PisahTidakBisa(Exception):
    """Aduan tidak bisa dipisah. Pesannya boleh ditampilkan ke petugas (400 masukan_tidak_sah)."""


@dataclass(frozen=True)
class RencanaPisah:
    """Semua tulisan satu transaksi pisah, disusun tanpa Firestore supaya bisa diuji."""

    kasus_baru: dict[str, Any]
    ubah_kasus_lama: dict[str, Any]
    kode_dipisah: str | None
    ubah_lacak_dipisah: dict[str, Any]
    kode_lain: list[str]
    jumlah_lama: int


def nomor_kasus_berikut(nomor_lama: int) -> int:
    """Nomor kasus berikutnya, melewati rentang data contoh (K-9000 sampai K-9999)."""
    nomor = nomor_lama + 1
    if nomor in simpan._RENTANG_CONTOH:
        nomor = simpan._RENTANG_CONTOH.stop
    return nomor


def _titik_aduan(aduan: dict[str, Any]) -> dict[str, float]:
    lokasi = aduan.get("lokasi") or {}
    return {"lintang": float(lokasi["lintang"]), "bujur": float(lokasi["bujur"])}


def _kasus_dari_aduan(lama: dict[str, Any], aduan: dict[str, Any], id_baru: str, waktu: str) -> dict[str, Any]:
    lokasi = aduan.get("lokasi") or {}
    diterima = str(aduan.get("waktu") or waktu)
    kategori = str(aduan.get("kategori") or lama.get("kategori") or "")
    dokumen: dict[str, Any] = {
        "id_kasus": id_baru,
        "status": "diterima",
        "kategori": kategori,
        "judul_usulan": str(aduan.get("judul") or lama.get("judul_usulan") or ""),
        "kategori_usulan": kategori,
        "titik": _titik_aduan(aduan),
        "geohash": str(aduan.get("geohash") or lama.get("geohash") or ""),
        # Wilayah aduan bila ada; bila tidak, wilayah kasus lama (aduan digabung karena berdekatan).
        "nama_jalan": str(lokasi.get("nama_jalan") or lama.get("nama_jalan") or ""),
        "kelurahan": str(lokasi.get("kelurahan") or lama.get("kelurahan") or ""),
        "kecamatan": str(lokasi.get("kecamatan") or lama.get("kecamatan") or ""),
        "jumlah_pelapor": 1,
        "id_aduan": [str(aduan["id_aduan"])],
        "foto": [str(f) for f in aduan.get("foto") or []],
        # Saran agen milik kasus lama; kasus hasil pisah diperiksa petugas tanpa saran.
        "tanpa_saran_agen": True,
        "waktu_dibuat": waktu,
        "waktu_diubah": waktu,
        "waktu_status": {"diterima": diterima},
    }
    if aduan.get("di_luar_makassar") is True:
        dokumen["di_luar_makassar"] = True
    if aduan.get("tingkat_kerusakan") in ("rendah", "sedang", "tinggi"):
        dokumen["tingkat_kerusakan"] = aduan["tingkat_kerusakan"]
    model.Kasus.model_validate(dokumen)
    return dokumen


def rencana_pisah(
    kasus: dict[str, Any], aduan_kasus: list[dict[str, Any]], id_aduan: str, id_baru: str, waktu: str
) -> RencanaPisah:
    """Menyusun tulisan untuk memisahkan `id_aduan` dari `kasus` menjadi kasus `id_baru`.

    `aduan_kasus` adalah dokumen aduan milik kasus, urut waktu. Melempar PisahTidakBisa bila kasus
    sudah selesai, aduan bukan bagian kasus, atau kasus tinggal satu aduan.
    """
    if kasus.get("status") == "selesai":
        raise PisahTidakBisa("Kasus yang sudah selesai tidak bisa dipisah.")
    daftar_id = [str(i) for i in kasus.get("id_aduan") or []]
    if id_aduan not in daftar_id:
        raise PisahTidakBisa("Aduan ini bukan bagian kasus tersebut.")
    if len(daftar_id) < 2:
        raise PisahTidakBisa("Kasus ini tinggal satu aduan.")
    dipisah = next((a for a in aduan_kasus if a.get("id_aduan") == id_aduan), None)
    if dipisah is None:
        raise PisahTidakBisa("Aduan ini tidak ditemukan.")

    sisa_id = [i for i in daftar_id if i != id_aduan]
    sisa = [a for a in aduan_kasus if a.get("id_aduan") != id_aduan]
    foto_dipisah = {str(f) for f in dipisah.get("foto") or []}
    ubah_lama: dict[str, Any] = {
        "id_aduan": sisa_id,
        "jumlah_pelapor": len(sisa_id),
        "foto": [str(f) for f in kasus.get("foto") or [] if str(f) not in foto_dipisah],
        "waktu_diubah": waktu,
    }
    # Judul dan titik kasus berasal dari aduan pertama; bila itu yang dipisah, pakai aduan berikutnya.
    if aduan_kasus and aduan_kasus[0].get("id_aduan") == id_aduan and sisa:
        ubah_lama["judul_usulan"] = str(sisa[0].get("judul") or kasus.get("judul_usulan") or "")
        ubah_lama["titik"] = _titik_aduan(sisa[0])
        ubah_lama["geohash"] = str(sisa[0].get("geohash") or kasus.get("geohash") or "")

    baru = _kasus_dari_aduan(kasus, dipisah, id_baru, waktu)
    kode = dipisah.get("kode_lacak")
    return RencanaPisah(
        kasus_baru=baru,
        ubah_kasus_lama=ubah_lama,
        kode_dipisah=kode if isinstance(kode, str) else None,
        ubah_lacak_dipisah={"jumlah_pelapor": 1, "status": "diterima", "waktu_status": dict(baru["waktu_status"])},
        kode_lain=_kode_lacak(sisa),
        jumlah_lama=len(sisa_id),
    )


async def pisah_aduan(id_kasus: str, id_aduan: str, waktu: str) -> str:
    """Memisahkan aduan menjadi kasus baru dalam satu transaksi: kasus baru, kasus lama, aduan,
    lacak semua pelapor, dan kasus_publik bila ada. Mengembalikan id kasus baru.
    Melempar KasusTidakAda atau PisahTidakBisa."""
    db = klien.firestore()
    ref_pencacah = db.collection(simpan.KOLEKSI_PENCACAH).document(DOKUMEN_PENCACAH_KASUS)

    @firestore.async_transactional
    async def jalankan(tx: firestore.AsyncTransaction) -> str:
        # Semua baca sebelum tulis (aturan transaksi Firestore).
        ref_kasus, kasus = await _baca_kasus(db, tx, id_kasus)
        aduan_kasus = await _aduan_kasus(db, tx, kasus)
        snap_pencacah = await ref_pencacah.get(transaction=tx)
        nomor_lama = int((snap_pencacah.to_dict() or {}).get("nilai", 0)) if snap_pencacah.exists else 0
        ref_publik = db.collection(KOLEKSI_KASUS_PUBLIK).document(id_kasus)
        ada_publik = (await ref_publik.get(transaction=tx)).exists

        nomor = nomor_kasus_berikut(nomor_lama)
        id_baru = f"K-{nomor:03d}"
        r = rencana_pisah(kasus, aduan_kasus, id_aduan, id_baru, waktu)

        tx.set(ref_pencacah, {"nilai": nomor})
        tx.create(db.collection(simpan.KOLEKSI_KASUS).document(id_baru), r.kasus_baru)
        tx.update(ref_kasus, r.ubah_kasus_lama)
        tx.update(db.collection(simpan.KOLEKSI_ADUAN).document(id_aduan), {"id_kasus": id_baru})
        if r.kode_dipisah:
            tx.update(db.collection(simpan.KOLEKSI_LACAK).document(r.kode_dipisah), r.ubah_lacak_dipisah)
        for kode in r.kode_lain:
            tx.update(db.collection(simpan.KOLEKSI_LACAK).document(kode), {"jumlah_pelapor": r.jumlah_lama})
        if ada_publik:
            tx.update(ref_publik, {"jumlah_pelapor": r.jumlah_lama})
        return id_baru

    return await jalankan(db.transaction())
