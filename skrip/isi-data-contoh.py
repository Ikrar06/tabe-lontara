"""Mengisi Firestore dengan data contoh (butir D2).

Pakai (dari akar repositori):
    python skrip/isi-data-contoh.py staging --kering   # lihat dulu, tanpa menyentuh Firestore
    python skrip/isi-data-contoh.py staging            # isi project staging
    python skrip/isi-data-contoh.py produksi           # minta ID project diketik ulang

Kunci: set GOOGLE_APPLICATION_CREDENTIALS ke berkas kunci akun layanan project
tujuan, atau login lewat `gcloud auth application-default login`. Kunci tidak
pernah disimpan di repositori.

Menulis koleksi kasus, kasus/{id}/jejak, aduan, dan lacak, hanya di rentang ID
contoh. Boleh dijalankan ulang: dokumen contoh ditimpa dan waktunya disegarkan.
Menolak jalan bila ada aduan sungguhan yang sudah tergabung ke kasus contoh.
"""

import sys
from datetime import datetime

from data_contoh import (
    WITA,
    baca_argumen,
    buka_firestore,
    daftar_id,
    id_project,
    muat_contoh,
    pastikan_produksi,
    susun_dokumen,
)


def main() -> None:
    arg = baca_argumen("Mengisi Firestore dengan data contoh Tabe' Lontara.")
    kasus = muat_contoh()
    dokumen = susun_dokumen(kasus, datetime.now(WITA))
    id_kasus, id_aduan, _ = daftar_id(kasus)
    project = id_project(arg.lingkungan)

    hitung: dict[str, int] = {}
    for jalur in dokumen:
        koleksi = "kasus/jejak" if "/jejak/" in jalur else jalur.split("/")[0]
        hitung[koleksi] = hitung.get(koleksi, 0) + 1
    ringkas = ", ".join(f"{n} {nama}" for nama, n in hitung.items())
    print(f"Tujuan: {arg.lingkungan} ({project}). Akan ditulis: {ringkas}.")

    if arg.kering:
        for jalur in dokumen:
            print("  tulis", jalur)
        print("Mode kering: tidak ada yang ditulis.")
        return
    if arg.lingkungan == "produksi":
        pastikan_produksi(project)

    db = buka_firestore(project)
    milik_contoh = set(id_aduan)
    for ik in id_kasus:
        ada = db.document(f"kasus/{ik}").get()
        if ada.exists:
            asing = set(ada.to_dict().get("id_aduan", [])) - milik_contoh
            if asing:
                sys.exit(f"{ik} sudah memuat {len(asing)} aduan sungguhan. Dibatalkan supaya data itu tidak tertimpa.")

    batch, isi = db.batch(), 0
    for jalur, data in dokumen.items():
        batch.set(db.document(jalur), data)
        isi += 1
        if isi == 400:
            batch.commit()
            batch, isi = db.batch(), 0
    if isi:
        batch.commit()
    print(f"Selesai. {len(dokumen)} dokumen contoh ditulis ke {project}.")


if __name__ == "__main__":
    main()
