"""Mengisi `kasus_publik` dari semua dokumen `kasus` (C3, peta sekitar warga).

Kasus baru sudah ditulis server; skrip ini untuk kasus yang dibuat sebelum C3. Hanya menulis
isian KasusPublik (tanpa titik, foto, cerita, atau kontak). Kasus berkategori tersembunyi atau di
luar Makassar tidak ditulis, dan dokumen publiknya dihapus bila sudah ada.

    python skrip/isi-kasus-publik.py staging
"""

import argparse
import sys
from pathlib import Path

from firebase_admin import firestore

from data_contoh import LINGKUNGAN, buka_aplikasi, id_project, pastikan_produksi

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "server"))
from simpan import KOLEKSI_KASUS_PUBLIK, dokumen_publik  # noqa: E402


def main() -> None:
    pengurai = argparse.ArgumentParser(description=__doc__)
    pengurai.add_argument("lingkungan", choices=LINGKUNGAN)
    arg = pengurai.parse_args()
    project = id_project(arg.lingkungan)
    if arg.lingkungan == "produksi":
        pastikan_produksi(project)
    db = firestore.client(buka_aplikasi(project))
    jumlah = 0
    disembunyikan = 0
    for snap in db.collection("kasus").stream():
        kasus = snap.to_dict() or {}
        if not kasus.get("geohash"):
            continue
        ref = db.collection(KOLEKSI_KASUS_PUBLIK).document(snap.id)
        dokumen = dokumen_publik({**kasus, "id_kasus": snap.id})
        if dokumen is None:
            # Kategori tersembunyi atau di luar Makassar tidak boleh ada di peta publik.
            ref.delete()
            disembunyikan += 1
            continue
        ref.set(dokumen)
        jumlah += 1
    print(f"{jumlah} kasus_publik ditulis, {disembunyikan} disembunyikan, di {project}.")


if __name__ == "__main__":
    main()
