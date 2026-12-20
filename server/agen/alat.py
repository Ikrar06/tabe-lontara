"""Alat agen pengolah (A6): langkah kode, kemiripan makna, dan penulisan Firestore.

Alat di sini hanya membaca aduan, mencari kasus aktif di sekitar titik, membuat kasus atau
menggabung aduan ke kasus, menulis jejak, dan memperbarui lacak pelapor. Tidak ada alat untuk
meneruskan, menutup, menghapus, mengirim pesan, atau membuka alamat web (AGENTS.md aturan 5).
Model tidak memanggil alat ini secara langsung; pengolah.py yang memanggilnya dengan nilai yang
sudah diperiksa.

Koleksi: `kasus` dan `kasus/{id}/jejak` (petugas), `lacak` (pelapor, tanpa data pribadi),
`pencacah/kasus` (nomor kasus terakhir). Jejak dan lacak tidak memuat kontak, koordinat, atau
alamat foto.
"""

from __future__ import annotations

import asyncio
import math
import time
from dataclasses import dataclass, field
from typing import Any

from google.cloud import firestore
from google.cloud.firestore_v1.base_query import FieldFilter
from google.genai import types

import geo
import klien
import model
import simpan
from model import BATAS, PANJANG_ALASAN, PANJANG_NAMA_TEMPAT
from periksa import samarkan
from waktu import sekarang_wita

DOKUMEN_PENCACAH_KASUS = "kasus"
SUB_JEJAK = "jejak"

RADIUS_GABUNG_M = 100.0
# Sel geohash presisi 6 berukuran sekitar 1,2 km x 0,6 km. Sembilan titik bergeser 0,0015 derajat
# (sekitar 165 m) dari titik aduan menemukan semua sel yang bisa memuat kasus dalam 100 m.
PRESISI_SEL = 6
GESER_DERAJAT = 0.0015
PALING_BANYAK_KANDIDAT_PER_SEL = 50
PALING_BANYAK_KANDIDAT = 10
PALING_BANYAK_ADUAN_PER_KASUS = 100
# Nomor kasus contoh D2 memakai K-9001 sampai K-9999; nomor sungguhan melompatinya.
_RENTANG_CONTOH = range(9000, 10000)
# Jejak tiap aduan diberi blok urutan sendiri: aduan ke-n di kasus memakai n*10+1 sampai n*10+6.
LANGKAH_PER_ADUAN = 10
BATAS_WAKTU_EMBEDDING_DETIK = 5.0
DIMENSI_EMBEDDING = 768
STATUS_AKTIF = frozenset({"diterima", "diperiksa", "diteruskan"})
PANJANG_HASIL_JEJAK = 300


@dataclass
class Proses:
    """Keadaan satu pengolahan aduan. Dipegang pengolah.py, tidak disimpan."""

    id_aduan: str
    aduan: dict[str, Any]
    kategori: str = ""
    kategori_usulan: str = ""
    wilayah: dict[str, str] = field(default_factory=dict)
    kasus_tujuan: str | None = None
    id_kasus: str | None = None
    kasus_baru: bool = False
    jumlah_pelapor: int = 1
    indeks_aduan: int = 0
    # saran_tersimpan: langkah 5 dan 6 dari model tersimpan. akhir_ditulis: penulisan terakhir
    # (saran atau tanda tanpa saran) sudah dilakukan, jadi tidak perlu pemulihan.
    saran_tersimpan: bool = False
    akhir_ditulis: bool = False
    jejak: list[dict[str, Any]] = field(default_factory=list)
    jejak_ditulis: int = 0
    catatan_langkah: dict[str, str] = field(default_factory=dict)


def teks_aman(teks: object, batas: int) -> str:
    """Teks yang boleh masuk jejak atau kasus: data pribadi disamarkan, dipotong tanpa membelah penanda."""
    if not isinstance(teks, str):
        return ""
    hasil = samarkan(" ".join(teks.split()))[0]
    if len(hasil) <= batas:
        return hasil
    hasil = hasil[:batas]
    if hasil.rfind("[") > hasil.rfind("]"):
        hasil = hasil[: hasil.rfind("[")]
    return hasil.rstrip()


def catat_jejak(
    proses: Proses,
    alat: str,
    langkah: str,
    ringkasan_masukan: str,
    hasil: str,
    alasan: str,
    lama_ms: int | None = None,
) -> dict[str, Any]:
    """Menambah satu langkah ke jejak. Ditulis ke `kasus/{id}/jejak` saat kasus sudah diketahui."""
    nomor = len(proses.jejak) + 1
    dokumen: dict[str, Any] = {
        "urutan": nomor,
        "alat": alat,
        "langkah": langkah,
        "ringkasan_masukan": teks_aman(ringkasan_masukan, PANJANG_HASIL_JEJAK),
        "hasil": teks_aman(hasil, PANJANG_HASIL_JEJAK),
        "alasan": teks_aman(alasan, PANJANG_ALASAN),
        "waktu": sekarang_wita(),
    }
    if lama_ms is not None:
        dokumen["lama_ms"] = max(0, int(lama_ms))
    model.Jejak.model_validate(dokumen)
    proses.jejak.append(dokumen)
    return dokumen


def _jejak_belum_ditulis(proses: Proses) -> list[tuple[str, dict[str, Any]]]:
    """Pasangan (id dokumen, isi) untuk jejak yang belum ditulis, dengan urutan blok aduan ini."""
    dasar = proses.indeks_aduan * LANGKAH_PER_ADUAN
    hasil = []
    for dokumen in proses.jejak[proses.jejak_ditulis :]:
        urutan = dasar + int(dokumen["urutan"])
        hasil.append((f"{urutan:04d}", {**dokumen, "urutan": urutan}))
    return hasil


def lama_ms_sejak(mulai: float) -> int:
    return int((time.monotonic() - mulai) * 1000)


# ---------------------------------------------------------------------------
# Membaca aduan
# ---------------------------------------------------------------------------


async def baca_aduan(id_aduan: str) -> dict[str, Any] | None:
    snap = await klien.firestore().collection(simpan.KOLEKSI_ADUAN).document(id_aduan).get()
    return snap.to_dict() if snap.exists else None


# ---------------------------------------------------------------------------
# Langkah 2: wilayah
# ---------------------------------------------------------------------------


def tentukan_wilayah(proses: Proses) -> dict[str, str]:
    """Nama jalan, kelurahan, dan kecamatan dari lokasi aduan.

    Lokasi berasal dari hasil pencarian atau GPS yang sudah dibalik server. Geocoding balik di
    server (geokode.py, jalur J1b) belum ada; setelah ada, langkah ini memakainya.
    """
    mulai = time.monotonic()
    lokasi = proses.aduan.get("lokasi") or {}
    wilayah = {
        kunci: teks_aman(lokasi.get(kunci), PANJANG_NAMA_TEMPAT) for kunci in ("nama_jalan", "kelurahan", "kecamatan")
    }
    proses.wilayah = wilayah
    if wilayah["kelurahan"] or wilayah["kecamatan"]:
        hasil = f"Kelurahan {wilayah['kelurahan'] or '-'}, Kecamatan {wilayah['kecamatan'] or '-'}"
        alasan = "Diambil dari lokasi aduan."
    else:
        hasil = "Wilayah belum diketahui"
        alasan = "Lokasi aduan tidak memuat kelurahan dan kecamatan; petugas melengkapi."
    catat_jejak(
        proses,
        "tentukan_wilayah",
        "Menentukan wilayah",
        f"Titik dari {lokasi.get('sumber', 'tidak diketahui')}",
        hasil,
        alasan,
        lama_ms_sejak(mulai),
    )
    return wilayah


# ---------------------------------------------------------------------------
# Langkah 3: kasus serupa
# ---------------------------------------------------------------------------


def sel_sekitar(lintang: float, bujur: float) -> list[str]:
    """Awalan geohash presisi 6 yang menutup kotak sekitar 165 m di sekeliling titik."""
    sel: list[str] = []
    for d_lintang in (-GESER_DERAJAT, 0.0, GESER_DERAJAT):
        for d_bujur in (-GESER_DERAJAT, 0.0, GESER_DERAJAT):
            awalan = geo.geohash(lintang + d_lintang, bujur + d_bujur, PRESISI_SEL)
            if awalan not in sel:
                sel.append(awalan)
    return sel


def kandidat_sah(kasus: dict[str, Any], kategori: set[str], lintang: float, bujur: float) -> float | None:
    """Jarak ke kasus bila kasus aktif, berkategori sama, dan dalam 100 m. Selain itu None."""
    if kasus.get("status") not in STATUS_AKTIF or kasus.get("kategori") not in kategori:
        return None
    if len(kasus.get("id_aduan") or []) >= PALING_BANYAK_ADUAN_PER_KASUS:
        return None
    titik = kasus.get("titik") or {}
    try:
        jarak = geo.jarak_m(lintang, bujur, float(titik["lintang"]), float(titik["bujur"]))
    except (KeyError, TypeError, ValueError):
        return None
    return jarak if jarak <= RADIUS_GABUNG_M else None


async def cari_kandidat(lintang: float, bujur: float, kategori: set[str]) -> list[tuple[dict[str, Any], float]]:
    """Kasus aktif berkategori sama dalam 100 m, terdekat dulu. Hanya kueri rentang geohash
    (indeks satu isian bawaan); kategori, status, dan jarak disaring di sini."""
    db = klien.firestore()
    ditemukan: dict[str, tuple[dict[str, Any], float]] = {}
    for awalan in sel_sekitar(lintang, bujur):
        kueri = (
            db.collection(simpan.KOLEKSI_KASUS)
            .where(filter=FieldFilter("geohash", ">=", awalan))
            .where(filter=FieldFilter("geohash", "<", awalan + "~"))
            .limit(PALING_BANYAK_KANDIDAT_PER_SEL)
        )
        async for snap in kueri.stream():
            kasus = snap.to_dict() or {}
            jarak = kandidat_sah(kasus, kategori, lintang, bujur)
            if jarak is not None and isinstance(kasus.get("id_kasus"), str):
                ditemukan[kasus["id_kasus"]] = (kasus, jarak)
    return sorted(ditemukan.values(), key=lambda pasangan: pasangan[1])[:PALING_BANYAK_KANDIDAT]


def teks_untuk_kemiripan(judul: object, detail: object) -> str:
    return " ".join(part for part in (str(judul or "").strip(), str(detail or "").strip()) if part)[:2000]


async def teks_kasus(kasus: dict[str, Any]) -> str:
    """Judul dan detail aduan pertama kasus; judul usulan bila aduan itu tidak terbaca."""
    daftar = kasus.get("id_aduan") or []
    if daftar:
        aduan_pertama = await baca_aduan(str(daftar[0]))
        if aduan_pertama:
            return teks_untuk_kemiripan(aduan_pertama.get("judul"), aduan_pertama.get("detail"))
    return teks_untuk_kemiripan(kasus.get("judul_usulan"), "")


def kosinus(a: list[float], b: list[float]) -> float:
    atas = sum(x * y for x, y in zip(a, b, strict=False))
    bawah = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b))
    return atas / bawah if bawah else 0.0


async def skor_kemiripan(teks_baru: str, teks_lain: list[str]) -> list[float]:
    """Kemiripan makna teks baru dengan tiap teks lain, satu panggilan embedding. Vektor tidak disimpan.

    Tiap teks dikirim sebagai Content tersendiri: gemini-embedding-2 menjadikan daftar string biasa
    satu isi multimodal dengan satu vektor.
    """
    nama_model = klien.setelan().model_embedding
    if not nama_model:
        raise klien.KlienBelumSiap("MODEL_EMBEDDING kosong")
    jawaban = await asyncio.wait_for(
        klien.gemini().aio.models.embed_content(
            model=nama_model,
            contents=[types.Content(parts=[types.Part(text=teks)]) for teks in (teks_baru, *teks_lain)],
            config=types.EmbedContentConfig(task_type="SEMANTIC_SIMILARITY", output_dimensionality=DIMENSI_EMBEDDING),
        ),
        timeout=BATAS_WAKTU_EMBEDDING_DETIK,
    )
    vektor = [list(e.values or []) for e in (jawaban.embeddings or [])]
    if len(vektor) != len(teks_lain) + 1 or not all(vektor):
        raise ValueError("jumlah vektor tidak sesuai")
    return [kosinus(vektor[0], v) for v in vektor[1:]]


def pilih_kasus(
    kandidat: list[tuple[dict[str, Any], float]], skor: list[float] | None, ambang: float
) -> tuple[dict[str, Any] | None, float | None]:
    """Kasus tujuan gabung. Dengan skor: yang paling mirip di atas ambang. Tanpa skor (embedding
    gagal): yang terdekat, karena kategori dan jarak 100 m sudah cocok (penyederhanaan cadangan)."""
    if not kandidat:
        return None, None
    if skor is None:
        return kandidat[0][0], None
    terbaik = max(range(len(kandidat)), key=lambda i: skor[i])
    if skor[terbaik] >= ambang:
        return kandidat[terbaik][0], skor[terbaik]
    return None, skor[terbaik]


def _angka(nilai: float) -> str:
    return f"{nilai:.2f}".replace(".", ",")


async def cari_kasus_serupa(proses: Proses) -> str | None:
    """Langkah 3. Mengisi proses.kasus_tujuan dan mencatat jejak. Galat embedding tidak dilempar."""
    mulai = time.monotonic()
    lokasi = proses.aduan["lokasi"]
    lintang, bujur = float(lokasi["lintang"]), float(lokasi["bujur"])
    kategori = {k for k in (proses.aduan.get("kategori"), proses.kategori) if k}
    kandidat = await cari_kandidat(lintang, bujur, kategori)
    skor: list[float] | None = None
    catatan = ""
    if kandidat:
        try:
            teks_lain = [await teks_kasus(kasus) for kasus, _ in kandidat]
            teks_baru = teks_untuk_kemiripan(proses.aduan.get("judul"), proses.aduan.get("detail"))
            skor = await skor_kemiripan(teks_baru, teks_lain)
        except Exception as exc:
            proses.catatan_langkah["cari_kasus_serupa"] = type(exc).__name__
            catatan = " Kemiripan makna tidak terbaca, jadi dipakai kategori dan jarak saja."
    ambang = klien.setelan().ambang_kemiripan
    tujuan, skor_tujuan = pilih_kasus(kandidat, skor, ambang)
    proses.kasus_tujuan = tujuan["id_kasus"] if tujuan else None

    if not kandidat:
        hasil = "Tidak ada kasus aktif serupa dalam 100 m"
        alasan = "Aduan ini akan menjadi kasus baru."
    elif tujuan:
        jarak = next(j for k, j in kandidat if k is tujuan)
        hasil = f"Serupa dengan {tujuan['id_kasus']}, {round(jarak)} m"
        if skor_tujuan is not None:
            hasil += f", kemiripan {_angka(skor_tujuan)}"
        alasan = "Kategori sama, jarak di bawah 100 m, dan isi aduan mirip." + catatan
    else:
        hasil = f"{len(kandidat)} kasus berkategori sama di sekitar, kemiripan tertinggi {_angka(skor_tujuan or 0)}"
        alasan = f"Di bawah ambang {_angka(ambang)}, jadi masalahnya dianggap berbeda."
    catat_jejak(
        proses,
        "cari_kasus_serupa",
        "Mencari aduan serupa",
        f"Kategori {', '.join(sorted(kategori))}, radius 100 m",
        hasil,
        alasan,
        lama_ms_sejak(mulai),
    )
    return proses.kasus_tujuan


# ---------------------------------------------------------------------------
# Langkah 4: gabung atau kasus baru
# ---------------------------------------------------------------------------


def nomor_kasus_berikut(nomor_lama: int) -> int:
    nomor = nomor_lama + 1
    if nomor in _RENTANG_CONTOH:
        nomor = _RENTANG_CONTOH.stop
    return nomor


def id_kasus(nomor: int) -> str:
    return f"K-{nomor:03d}"


def kasus_baru(proses: Proses, id_baru: str, waktu: str) -> dict[str, Any]:
    """Dokumen kasus baru, diperiksa terhadap model kontrak sebelum ditulis."""
    aduan = proses.aduan
    lokasi = aduan["lokasi"]
    dokumen: dict[str, Any] = {
        "id_kasus": id_baru,
        "status": "diterima",
        "kategori": proses.kategori or aduan["kategori"],
        "judul_usulan": teks_aman(aduan.get("judul"), BATAS["judul"]),
        "kategori_usulan": proses.kategori_usulan or proses.kategori or aduan["kategori"],
        "titik": {"lintang": float(lokasi["lintang"]), "bujur": float(lokasi["bujur"])},
        "geohash": aduan.get("geohash") or geo.geohash(float(lokasi["lintang"]), float(lokasi["bujur"])),
        "nama_jalan": proses.wilayah.get("nama_jalan", ""),
        "kelurahan": proses.wilayah.get("kelurahan", ""),
        "kecamatan": proses.wilayah.get("kecamatan", ""),
        "jumlah_pelapor": 1,
        "id_aduan": [proses.id_aduan],
        "foto": list(aduan.get("foto") or []),
        "waktu_dibuat": waktu,
        "waktu_diubah": waktu,
        "waktu_status": {"diterima": aduan.get("waktu") or waktu},
    }
    if aduan.get("di_luar_makassar") is True:
        dokumen["di_luar_makassar"] = True
    if aduan.get("tingkat_kerusakan") in ("rendah", "sedang", "tinggi"):
        dokumen["tingkat_kerusakan"] = aduan["tingkat_kerusakan"]
    model.Kasus.model_validate(dokumen)
    return dokumen


async def gabung_ke_kasus(proses: Proses) -> str:
    """Langkah 4 dalam satu transaksi: kasus baru atau gabung, aduan.id_kasus, lacak semua pelapor,
    dan jejak langkah 1 sampai 4. Bila aduan sudah punya kasus, tidak mengubah apa pun."""
    mulai = time.monotonic()
    db = klien.firestore()
    ref_aduan = db.collection(simpan.KOLEKSI_ADUAN).document(proses.id_aduan)
    ref_pencacah = db.collection(simpan.KOLEKSI_PENCACAH).document(DOKUMEN_PENCACAH_KASUS)
    kode_sendiri = proses.aduan.get("kode_lacak")
    panjang_jejak = len(proses.jejak)

    @firestore.async_transactional
    async def jalankan(tx: firestore.AsyncTransaction) -> tuple[str, bool, int, int]:
        # Transaksi bisa diulang saat bentrok; jejak langkah 4 dari percobaan sebelumnya dibuang.
        del proses.jejak[panjang_jejak:]
        snap_aduan = await ref_aduan.get(transaction=tx)
        aduan_kini = snap_aduan.to_dict() if snap_aduan.exists else None
        if not aduan_kini:
            raise LookupError("aduan hilang")
        if aduan_kini.get("id_kasus"):
            return str(aduan_kini["id_kasus"]), False, 0, -1

        kasus: dict[str, Any] | None = None
        ref_kasus = None
        if proses.kasus_tujuan:
            ref_kasus = db.collection(simpan.KOLEKSI_KASUS).document(proses.kasus_tujuan)
            snap_kasus = await ref_kasus.get(transaction=tx)
            kasus = snap_kasus.to_dict() if snap_kasus.exists else None
            if not kasus or kasus.get("status") not in STATUS_AKTIF:
                kasus = None
            elif len(kasus.get("id_aduan") or []) >= PALING_BANYAK_ADUAN_PER_KASUS:
                kasus = None

        waktu = sekarang_wita()
        if kasus is not None and ref_kasus is not None:
            id_lain = [str(i) for i in (kasus.get("id_aduan") or []) if str(i) != proses.id_aduan]
            kode_lain: list[str] = []
            for id_satu in id_lain:
                snap = await db.collection(simpan.KOLEKSI_ADUAN).document(id_satu).get(transaction=tx)
                kode = (snap.to_dict() or {}).get("kode_lacak") if snap.exists else None
                if isinstance(kode, str):
                    kode_lain.append(kode)
            jumlah = len(id_lain) + 1
            ubah: dict[str, Any] = {
                "id_aduan": firestore.ArrayUnion([proses.id_aduan]),
                "jumlah_pelapor": jumlah,
                "waktu_diubah": waktu,
            }
            if proses.aduan.get("foto"):
                ubah["foto"] = firestore.ArrayUnion(list(proses.aduan["foto"]))
            tx.update(ref_kasus, ubah)
            for kode in kode_lain:
                tx.update(db.collection(simpan.KOLEKSI_LACAK).document(kode), {"jumlah_pelapor": jumlah})
            id_tujuan = str(kasus["id_kasus"])
            tx.set(
                db.collection(simpan.KOLEKSI_KASUS_PUBLIK).document(id_tujuan),
                simpan.dokumen_publik({**kasus, "jumlah_pelapor": jumlah}),
            )
            status = kasus.get("status", "diterima")
            waktu_status = kasus.get("waktu_status") or {}
            baru = False
            indeks = len(id_lain)
        else:
            snap_pencacah = await ref_pencacah.get(transaction=tx)
            nomor_lama = int((snap_pencacah.to_dict() or {}).get("nilai", 0)) if snap_pencacah.exists else 0
            nomor = nomor_kasus_berikut(nomor_lama)
            id_tujuan = id_kasus(nomor)
            dokumen = kasus_baru(proses, id_tujuan, waktu)
            tx.set(ref_pencacah, {"nilai": nomor})
            tx.create(db.collection(simpan.KOLEKSI_KASUS).document(id_tujuan), dokumen)
            tx.set(db.collection(simpan.KOLEKSI_KASUS_PUBLIK).document(id_tujuan), simpan.dokumen_publik(dokumen))
            jumlah, status, waktu_status, baru, indeks = 1, "diterima", dokumen["waktu_status"], True, 0

        proses.indeks_aduan = indeks
        tx.update(ref_aduan, {"id_kasus": id_tujuan})
        if isinstance(kode_sendiri, str):
            tx.update(
                db.collection(simpan.KOLEKSI_LACAK).document(kode_sendiri),
                {"jumlah_pelapor": jumlah, "status": status, "waktu_status": waktu_status},
            )
        ref_jejak = db.collection(simpan.KOLEKSI_KASUS).document(id_tujuan).collection(SUB_JEJAK)
        catat_jejak(
            proses,
            "gabung_ke_kasus",
            "Menggabung atau membuat kasus",
            f"Kasus tujuan: {proses.kasus_tujuan or 'tidak ada'}",
            f"Digabung ke {id_tujuan}, {jumlah} pelapor" if not baru else f"Kasus baru {id_tujuan}",
            "Masalah yang sama dilaporkan warga lain di sekitar lokasi."
            if not baru
            else "Belum ada kasus aktif yang sama di sekitar lokasi.",
            lama_ms_sejak(mulai),
        )
        for id_dok, isi in _jejak_belum_ditulis(proses):
            tx.set(ref_jejak.document(id_dok), isi)
        return id_tujuan, baru, jumlah, indeks

    id_tujuan, baru, jumlah, indeks = await jalankan(db.transaction())
    proses.id_kasus = id_tujuan
    if indeks >= 0:
        proses.kasus_baru = baru
        proses.jumlah_pelapor = jumlah
        proses.jejak_ditulis = len(proses.jejak)
    return id_tujuan


# ---------------------------------------------------------------------------
# Langkah 5 dan 6, ringkasan lacak, tanda tanpa saran
# ---------------------------------------------------------------------------


def ringkasan_jejak(proses: Proses, tingkat: str | None) -> list[str]:
    """Paling banyak lima baris bahasa biasa untuk pelapor. Tanpa kode kasus, koordinat, atau teks warga."""
    baris = [f"Tabe' memeriksa kategori: {proses.kategori or proses.aduan.get('kategori', '')}."]
    if proses.wilayah.get("kelurahan") or proses.wilayah.get("kecamatan"):
        bagian = [
            f"Kelurahan {proses.wilayah['kelurahan']}" if proses.wilayah.get("kelurahan") else "",
            f"Kecamatan {proses.wilayah['kecamatan']}" if proses.wilayah.get("kecamatan") else "",
        ]
        baris.append("Wilayah: " + ", ".join(b for b in bagian if b) + ".")
    if proses.jumlah_pelapor > 1:
        baris.append(f"Digabung dengan laporan warga lain di sekitar lokasi, kini {proses.jumlah_pelapor} pelapor.")
    else:
        baris.append("Tercatat sebagai kasus baru.")
    if tingkat:
        baris.append(f"Perkiraan AI: tingkat mendesak {tingkat}.")
    else:
        baris.append("Menunggu pemeriksaan petugas.")
    return baris[:5]


async def simpan_saran(proses: Proses, usulan: dict[str, Any] | None, *, tandai_tanpa_saran: bool = True) -> None:
    """Menulis hasil langkah 5 dan 6, jejak yang belum ditulis, dan ringkasan di lacak aduan ini, dalam
    satu batch. `usulan` None berarti kasus ditandai tanpa_saran_agen, kecuali `tandai_tanpa_saran` False.
    Judul dan kategori usulan hanya ditulis untuk kasus baru; petugas mungkin sudah mengubahnya."""
    if not proses.id_kasus:
        return
    db = klien.firestore()
    ref_kasus = db.collection(simpan.KOLEKSI_KASUS).document(proses.id_kasus)
    ubah: dict[str, Any] = {"waktu_diubah": sekarang_wita()}
    if usulan:
        ubah["tingkat_mendesak"] = usulan["tingkat_mendesak"]
        ubah["alasan_mendesak"] = usulan["alasan_mendesak"]
        ubah["tanpa_saran_agen"] = False
        if proses.kasus_baru and "judul_usulan" in usulan:
            ubah["judul_usulan"] = usulan["judul_usulan"]
            ubah["kategori_usulan"] = usulan["kategori_usulan"]
    elif tandai_tanpa_saran:
        ubah["tanpa_saran_agen"] = True
    batch = db.batch()
    batch.update(ref_kasus, ubah)
    for id_dok, isi in _jejak_belum_ditulis(proses):
        batch.set(ref_kasus.collection(SUB_JEJAK).document(id_dok), isi)
    kode = proses.aduan.get("kode_lacak")
    if isinstance(kode, str):
        tingkat = usulan["tingkat_mendesak"] if usulan else None
        batch.update(
            db.collection(simpan.KOLEKSI_LACAK).document(kode), {"ringkasan_jejak": ringkasan_jejak(proses, tingkat)}
        )
    await batch.commit()
    proses.jejak_ditulis = len(proses.jejak)
    proses.saran_tersimpan = usulan is not None or not tandai_tanpa_saran
    proses.akhir_ditulis = True
