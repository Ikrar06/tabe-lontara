"""Pemeriksaan keamanan sebelum alamat publik dibagikan (butir KM7).

Pakai (dari akar repositori, setelah git pull):
    python skrip/periksa-keamanan.py            # pustaka, repositori, dan hasil build yang sudah ada
    python skrip/periksa-keamanan.py --bangun   # bangun web/ dan petugas/ dulu, lalu periksa hasilnya

Pasang sekali: python -m pip install -r skrip/requirements.txt (berisi pip-audit).
Perlu internet untuk npm audit dan pip-audit.

Yang diperiksa:
- Pustaka web/ dan petugas/ (npm audit --omit=dev) dan server/ serta skrip/ (pip-audit).
- Hasil build: kunci akun layanan, kunci privat, peta sumber, dan kunci API Google (T6).
- Berkas .env atau kunci yang terlacak git, dan kunci di seluruh histori git (T32).
- Atribusi agen di pesan commit (T12).

Keluar dengan kode 1 bila ada yang GAGAL. PERLU DICEK berarti harus dilihat
manusia, misalnya kunci web Firebase yang memang wajar ada di hasil build.
Untuk --bangun yang mewakili produksi, jalankan di laptop yang punya
web/.env.production dan petugas/.env.production (laptop Deryl).
"""

import argparse
import sys

from keamanan import (
    GAGAL,
    LOLOS,
    PERLU_DICEK,
    bangun,
    gabung_status,
    periksa_atribusi,
    periksa_berkas_terlacak,
    periksa_build,
    periksa_histori,
    periksa_npm,
    periksa_pip,
)

TANDA = {LOLOS: "[ LOLOS ]", PERLU_DICEK: "[ CEK   ]", GAGAL: "[ GAGAL ]"}


def main() -> None:
    p = argparse.ArgumentParser(description="Pemeriksaan keamanan Tabe' Lontara (KM7).")
    p.add_argument("--bangun", action="store_true", help="Jalankan npm run build di web/ dan petugas/ sebelum memeriksa hasil build.")
    arg = p.parse_args()

    # Keluaran Windows kadang bukan UTF-8; jangan sampai pemeriksaan gagal karena huruf.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")

    hasil = [
        periksa_npm("web"),
        periksa_npm("petugas"),
        periksa_pip("Pustaka server/ (pip-audit)", ["-r", "server/requirements.txt", "--no-deps", "--disable-pip"]),
        periksa_pip("Pustaka skrip/ (pip-audit)", ["-r", "skrip/requirements.txt"]),
    ]
    for folder in ("web", "petugas"):
        gagal_bangun = bangun(folder) if arg.bangun else None
        hasil.append(gagal_bangun or periksa_build(folder))
    hasil += [periksa_berkas_terlacak(), periksa_histori(), periksa_atribusi()]

    for h in hasil:
        print(f"{TANDA[h.status]} {h.nama}")
        for baris in h.rincian:
            print(f"            {baris}")
    akhir = gabung_status(*(h.status for h in hasil))
    print()
    print(f"Hasil akhir: {akhir}. Catat di docs/UJI.md (T6, T12, T32) dan daftar periksa docs/KEAMANAN.md.")
    sys.exit(1 if akhir == GAGAL else 0)


if __name__ == "__main__":
    main()
