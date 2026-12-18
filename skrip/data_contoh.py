"""Bagian bersama skrip data contoh (butir D2).

Membaca data/contoh/kasus.json, memeriksanya, dan menyusun dokumen Firestore
yang bentuknya sama dengan kontrak/tipe.ts (Kasus, Jejak, Aduan, Lacak).
Tidak menyentuh jaringan; yang menulis ke Firestore hanya skrip isi dan bersihkan.

Data contoh ditandai lewat rentang ID yang dicadangkan, bukan lewat isian baru,
karena kontrak tidak punya isian penanda: kasus K-9001 sampai K-9999 dan kode
lacak TL-9001 sampai TL-9999. Server memakai K- tiga angka.
"""

import argparse
import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

AKAR = Path(__file__).resolve().parent.parent
BERKAS_CONTOH = AKAR / "data" / "contoh" / "kasus.json"
BERKAS_KATEGORI = AKAR / "data" / "kategori-lontara.json"
BERKAS_FIREBASERC = AKAR / ".firebaserc"

WITA = timezone(timedelta(hours=8))
STATUS = ("diterima", "diperiksa", "diteruskan", "selesai")
TINGKAT = ("rendah", "sedang", "tinggi")
LINGKUNGAN = ("staging", "produksi")

# Sama dengan BATAS di kontrak/tipe.ts.
BATAS = {"judul": 80, "detail": 1000, "detail_alamat": 200, "sejak": 60, "kontak_pelapor": 20, "pesan_selesai": 300}

POLA_KASUS = re.compile(r"^K-9\d{3}$")
POLA_LACAK = re.compile(r"^TL-9\d{3}$")
POLA_HP = re.compile(r"^0800 0000 \d{4}$")

# Isian yang boleh ada di dokumen lacak (kontrak Lacak). Tanpa data pribadi, koordinat, atau foto.
ISIAN_LACAK = {"kode_lacak", "status", "kategori", "judul", "nama_jalan", "jumlah_pelapor", "waktu_status", "ringkasan_jejak", "kabar_selesai"}

_BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz"


class DataContohTidakSah(Exception):
    """Berkas data contoh tidak cocok dengan kontrak."""


def geohash(lintang: float, bujur: float, presisi: int = 10) -> str:
    """Geohash standar, presisi 10 seperti bawaan geofire-common."""
    rentang_lintang, rentang_bujur = [-90.0, 90.0], [-180.0, 180.0]
    hasil, bit, nilai, genap = [], 0, 0, True
    while len(hasil) < presisi:
        rentang, titik = (rentang_bujur, bujur) if genap else (rentang_lintang, lintang)
        tengah = (rentang[0] + rentang[1]) / 2
        if titik >= tengah:
            nilai = (nilai << 1) | 1
            rentang[0] = tengah
        else:
            nilai <<= 1
            rentang[1] = tengah
        genap = not genap
        bit += 1
        if bit == 5:
            hasil.append(_BASE32[nilai])
            bit, nilai = 0, 0
    return "".join(hasil)


def waktu_iso(t: datetime) -> str:
    """ISO 8601 berzona WITA, sama dengan sekarang_wita() di server."""
    return t.astimezone(WITA).isoformat(timespec="seconds")


def id_aduan(kode_lacak: str) -> str:
    return "a_" + kode_lacak[3:]


def muat_kategori() -> set[str]:
    return set(json.loads(BERKAS_KATEGORI.read_text(encoding="utf-8"))["kategori"])


def muat_contoh(berkas: Path = BERKAS_CONTOH) -> list[dict]:
    data = json.loads(berkas.read_text(encoding="utf-8"))
    kasus = data["kasus"]
    periksa_contoh(kasus, muat_kategori())
    return kasus


def periksa_contoh(daftar_kasus: list[dict], kategori_sah: set[str]) -> None:
    """Melempar DataContohTidakSah pada isian pertama yang melanggar kontrak."""

    def gagal(pesan: str) -> None:
        raise DataContohTidakSah(pesan)

    def teks(isi: object, nama: str, wajib: bool = True) -> None:
        if isi is None and not wajib:
            return
        if not isinstance(isi, str) or not isi.strip():
            gagal(f"{nama} kosong")
        if nama.split(".")[-1] in BATAS and len(isi) > BATAS[nama.split(".")[-1]]:
            gagal(f"{nama} melewati {BATAS[nama.split('.')[-1]]} karakter")

    id_kasus_terpakai, kode_terpakai = set(), set()
    for k in daftar_kasus:
        ik = k.get("id_kasus", "")
        if not POLA_KASUS.match(ik) or ik in id_kasus_terpakai:
            gagal(f"id_kasus {ik!r} tidak di rentang K-9001..K-9999 atau ganda")
        id_kasus_terpakai.add(ik)
        if k.get("status") not in STATUS:
            gagal(f"{ik}: status tidak sah")
        if k.get("kategori") not in kategori_sah:
            gagal(f"{ik}: kategori {k.get('kategori')!r} bukan salah satu dari 47 kategori")
        teks(k.get("judul_usulan"), f"{ik}.judul")
        for isian in ("nama_jalan", "kelurahan", "kecamatan"):
            teks(k.get(isian), f"{ik}.{isian}")
        titik = k.get("titik") or {}
        if not (-5.25 < titik.get("lintang", 0) < -5.03 and 119.35 < titik.get("bujur", 0) < 119.56):
            gagal(f"{ik}: titik di luar Makassar")
        if k.get("tanpa_saran_agen"):
            if any(isian in k for isian in ("tingkat_mendesak", "alasan_mendesak", "tingkat_kerusakan")):
                gagal(f"{ik}: kasus tanpa saran agen tidak boleh membawa perkiraan AI")
        else:
            if k.get("tingkat_mendesak") not in TINGKAT:
                gagal(f"{ik}: tingkat_mendesak tidak sah")
            teks(k.get("alasan_mendesak"), f"{ik}.alasan_mendesak")
        if k.get("tingkat_kerusakan") is not None and k["tingkat_kerusakan"] not in TINGKAT:
            gagal(f"{ik}: tingkat_kerusakan tidak sah")
        if k["status"] == "selesai":
            teks(k.get("pesan_selesai"), f"{ik}.pesan_selesai")
        elif "pesan_selesai" in k:
            gagal(f"{ik}: pesan_selesai hanya untuk status selesai")

        aduan = k.get("aduan") or []
        if not aduan:
            gagal(f"{ik}: tanpa aduan")
        for a in aduan:
            kode = a.get("kode_lacak", "")
            if not POLA_LACAK.match(kode) or kode in kode_terpakai:
                gagal(f"{ik}: kode_lacak {kode!r} tidak di rentang TL-9001..TL-9999 atau ganda")
            kode_terpakai.add(kode)
            if a.get("kanal") not in ("suara", "ketik"):
                gagal(f"{kode}: kanal tidak sah")
            if not isinstance(a.get("menit_lalu"), int) or a["menit_lalu"] < 1:
                gagal(f"{kode}: menit_lalu harus bilangan bulat positif")
            teks(a.get("judul"), f"{kode}.judul")
            teks(a.get("detail"), f"{kode}.detail")
            teks(a.get("detail_alamat"), f"{kode}.detail_alamat")
            teks(a.get("sejak"), f"{kode}.sejak", wajib=False)
            if "kontak_pelapor" in a:
                if not POLA_HP.match(a["kontak_pelapor"]):
                    gagal(f"{kode}: kontak_pelapor contoh harus nomor karangan 0800 0000 xxxx")
                if a["kontak_pelapor"].replace(" ", "") in (a["judul"] + a["detail"] + a["detail_alamat"]).replace(" ", ""):
                    gagal(f"{kode}: nomor HP tidak boleh ada di teks aduan")
            for penanda in re.findall(r"\[([^\]]+)\]", a["judul"] + a["detail"] + a["detail_alamat"]):
                if penanda not in a.get("disamarkan", []):
                    gagal(f"{kode}: penanda [{penanda}] tanpa isian disamarkan")


def _waktu_status(status: str, awal: datetime, akhir: datetime) -> dict[str, str]:
    lewat = STATUS[: STATUS.index(status) + 1]
    langkah = (akhir - awal) / (len(lewat) - 1) if len(lewat) > 1 else timedelta(0)
    return {tahap: waktu_iso(awal + langkah * i) for i, tahap in enumerate(lewat)}


def _jejak(k: dict, waktu_awal: datetime) -> list[dict]:
    if k.get("tanpa_saran_agen"):
        return []
    n = len(k["aduan"])
    langkah = [
        ("periksa_kategori", "Memeriksa kategori", "Cerita dan kategori dari warga", f"Kategori {k['kategori']} sesuai", "Isi cerita cocok dengan kategori ini."),
        ("tentukan_wilayah", "Menentukan wilayah", "Titik lokasi aduan", f"{k['kelurahan']}, {k['kecamatan']}", "Titik berada di dalam wilayah kelurahan ini."),
        (
            "cari_kasus_serupa",
            "Mencari aduan serupa",
            f"Kategori {k['kategori']}, radius 100 m",
            f"{n - 1} aduan serupa ditemukan" if n > 1 else "Tidak ada kasus serupa",
            "Kategori sama, jarak dekat, dan ceritanya mirip." if n > 1 else "Tidak ada kasus aktif berkategori sama di sekitar titik ini.",
        ),
        (
            "gabung_ke_kasus",
            "Menggabung aduan",
            f"{n} aduan",
            f"Digabung ke {k['id_kasus']}, {n} pelapor" if n > 1 else f"Kasus baru {k['id_kasus']}",
            "Satu masalah di satu tempat menjadi satu tiket." if n > 1 else "Belum ada kasus untuk masalah ini.",
        ),
        ("usulkan_kategori", "Menyusun judul usulan", "Cerita para pelapor", k["judul_usulan"], "Judul singkat untuk form Lontara+, perkiraan AI."),
    ]
    if k.get("tingkat_mendesak"):
        langkah.append(("nilai_urgensi", "Menilai tingkat mendesak", "Cerita dan lokasi", f"Mendesak {k['tingkat_mendesak']}", k["alasan_mendesak"]))
    hasil = []
    for i, (alat, nama, masukan, keluaran, alasan) in enumerate(langkah, start=1):
        hasil.append(
            {
                "urutan": i,
                "alat": alat,
                "langkah": nama,
                "ringkasan_masukan": masukan,
                "hasil": keluaran,
                "alasan": alasan,
                "waktu": waktu_iso(waktu_awal + timedelta(seconds=i)),
                "lama_ms": 400 + 150 * i,
            }
        )
    return hasil


def _ringkasan_jejak(k: dict) -> list[str]:
    n = len(k["aduan"])
    baris = ["Aduan diterima Tabe'"]
    if k.get("tanpa_saran_agen"):
        baris.append("Menunggu diperiksa petugas")
        return baris
    baris.append(f"Kategori dipastikan: {k['kategori']}")
    baris.append(f"Wilayah: {k['kelurahan']}, {k['kecamatan']}")
    baris.append(f"Digabung dengan aduan {n - 1} warga lain" if n > 1 else "Dicatat sebagai kasus baru")
    lanjut = {"diperiksa": "Sedang diperiksa petugas", "diteruskan": "Diteruskan ke Lontara+", "selesai": "Sudah ditangani"}
    if k["status"] in lanjut:
        baris.append(lanjut[k["status"]])
    return baris[:5]


def susun_dokumen(daftar_kasus: list[dict], sekarang: datetime) -> dict[str, dict]:
    """Semua dokumen yang ditulis, dengan kunci jalur Firestore, misalnya "kasus/K-9001"."""
    dok: dict[str, dict] = {}
    for k in daftar_kasus:
        ik = k["id_kasus"]
        menit = [a["menit_lalu"] for a in k["aduan"]]
        awal = sekarang - timedelta(minutes=max(menit))
        terbaru = sekarang - timedelta(minutes=min(menit))
        # Status maju dari aduan pertama sampai sedikit sesudah aduan terbaru.
        akhir = terbaru if k["status"] == "diterima" else terbaru + (sekarang - terbaru) / 2
        waktu_status = _waktu_status(k["status"], awal, akhir)
        jejak = _jejak(k, awal)

        kasus = {
            "id_kasus": ik,
            "status": k["status"],
            "kategori": k["kategori"],
            "judul_usulan": k["judul_usulan"],
            "kategori_usulan": k["kategori"],
            "titik": dict(k["titik"]),
            "geohash": geohash(k["titik"]["lintang"], k["titik"]["bujur"]),
            "nama_jalan": k["nama_jalan"],
            "kelurahan": k["kelurahan"],
            "kecamatan": k["kecamatan"],
            "jumlah_pelapor": len(k["aduan"]),
            "id_aduan": [id_aduan(a["kode_lacak"]) for a in k["aduan"]],
            "foto": [],
            "waktu_dibuat": waktu_iso(awal),
            "waktu_diubah": waktu_iso(akhir),
            "waktu_status": waktu_status,
        }
        for isian in ("tingkat_mendesak", "alasan_mendesak", "tingkat_kerusakan"):
            if isian in k:
                kasus[isian] = k[isian]
        if k.get("tanpa_saran_agen"):
            kasus["tanpa_saran_agen"] = True
        dok[f"kasus/{ik}"] = kasus
        for j in jejak:
            dok[f"kasus/{ik}/jejak/{j['urutan']:02d}"] = j

        for i, a in enumerate(k["aduan"]):
            # Titik tiap pelapor bergeser beberapa meter, tetap di dalam 100 m.
            lintang = round(k["titik"]["lintang"] + 0.00009 * (i % 2) - 0.00006 * (i // 2), 6)
            bujur = round(k["titik"]["bujur"] + 0.00008 * (i // 2) - 0.00005 * (i % 2), 6)
            aduan = {
                "id_aduan": id_aduan(a["kode_lacak"]),
                "kode_lacak": a["kode_lacak"],
                "id_kasus": ik,
                "judul": a["judul"],
                "detail": a["detail"],
                "kategori": k["kategori"],
                "detail_alamat": a["detail_alamat"],
                "lokasi": {
                    "lintang": lintang,
                    "bujur": bujur,
                    "sumber": "gps",
                    "nama_jalan": k["nama_jalan"],
                    "kelurahan": k["kelurahan"],
                    "kecamatan": k["kecamatan"],
                },
                "geohash": geohash(lintang, bujur),
                "foto": [],
                "kanal": a["kanal"],
                "waktu": waktu_iso(sekarang - timedelta(minutes=a["menit_lalu"])),
            }
            for isian in ("sejak", "kontak_pelapor", "disamarkan"):
                if isian in a:
                    aduan[isian] = a[isian]
            if "tingkat_kerusakan" in k:
                aduan["tingkat_kerusakan"] = k["tingkat_kerusakan"]
            dok[f"aduan/{aduan['id_aduan']}"] = aduan

            lacak = {
                "kode_lacak": a["kode_lacak"],
                "status": k["status"],
                "kategori": k["kategori"],
                "judul": a["judul"],
                "nama_jalan": k["nama_jalan"],
                "jumlah_pelapor": len(k["aduan"]),
                "waktu_status": waktu_status,
                "ringkasan_jejak": _ringkasan_jejak(k),
            }
            if k["status"] == "selesai":
                lacak["kabar_selesai"] = {"pesan": k["pesan_selesai"], "ada_foto_sesudah": False, "waktu": waktu_status["selesai"]}
            dok[f"lacak/{a['kode_lacak']}"] = lacak
    return dok


def daftar_id(daftar_kasus: list[dict]) -> tuple[list[str], list[str], list[str]]:
    """ID kasus, ID aduan, dan kode lacak contoh, sesuai berkas data."""
    kasus = [k["id_kasus"] for k in daftar_kasus]
    kode = [a["kode_lacak"] for k in daftar_kasus for a in k["aduan"]]
    return kasus, [id_aduan(c) for c in kode], kode


# ---------------------------------------------------------------------------
# Bagian bersama baris perintah
# ---------------------------------------------------------------------------


def baca_argumen(uraian: str) -> argparse.Namespace:
    p = argparse.ArgumentParser(description=uraian)
    p.add_argument("lingkungan", choices=LINGKUNGAN, help="Tujuan, wajib disebut: staging atau produksi.")
    p.add_argument("--kering", action="store_true", help="Hanya menampilkan yang akan dikerjakan, tanpa menyentuh Firestore.")
    return p.parse_args()


def id_project(lingkungan: str) -> str:
    return json.loads(BERKAS_FIREBASERC.read_text(encoding="utf-8"))["projects"][lingkungan]


def pastikan_produksi(project: str) -> None:
    """Untuk produksi, ID project harus diketik ulang (docs/LINGKUNGAN.md aturan 3)."""
    print(f"PRODUKSI. Ketik ulang ID project ({project}) untuk lanjut, atau Enter untuk batal:")
    if input("> ").strip() != project:
        sys.exit("Dibatalkan. Tidak ada yang diubah.")


def buka_aplikasi(project: str):
    """Aplikasi Firebase Admin dengan Application Default Credentials. Kunci tidak pernah ditulis di kode.

    Menolak bila berkas kunci di GOOGLE_APPLICATION_CREDENTIALS milik project lain.
    """
    berkas_kunci = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS", "").strip()
    if berkas_kunci:
        try:
            pemilik = json.loads(Path(berkas_kunci).read_text(encoding="utf-8")).get("project_id")
        except (OSError, ValueError):
            sys.exit("GOOGLE_APPLICATION_CREDENTIALS tidak menunjuk berkas kunci yang bisa dibaca.")
        if pemilik and pemilik != project:
            sys.exit(f"Kunci akun layanan milik project lain ({pemilik}), bukan {project}. Dibatalkan.")
    try:
        import firebase_admin
        from firebase_admin import credentials
    except ImportError:
        sys.exit("Pustaka firebase-admin belum terpasang: python -m pip install -r skrip/requirements.txt")
    return firebase_admin.initialize_app(credentials.ApplicationDefault(), {"projectId": project}, name=f"tabe-skrip-{project}")


def buka_firestore(project: str):
    """Klien Firestore untuk project tujuan (lihat buka_aplikasi)."""
    from firebase_admin import firestore

    return firestore.client(buka_aplikasi(project))
