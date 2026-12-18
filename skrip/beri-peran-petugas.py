"""Memberi atau mencabut peran petugas pada satu akun Firebase (butir KM7, KM2).

Pakai (dari akar repositori):
    python skrip/beri-peran-petugas.py staging petugas@contoh.id --kering
    python skrip/beri-peran-petugas.py staging petugas@contoh.id
    python skrip/beri-peran-petugas.py staging petugas@contoh.id --cabut
    python skrip/beri-peran-petugas.py produksi petugas@contoh.id   # minta ID project diketik ulang

Akun dibuat lebih dulu di Firebase console (Authentication, Add user), karena
pendaftaran dari aplikasi dimatikan (docs/KEAMANAN.md). Skrip ini tidak membuat
akun dan tidak pernah memegang kata sandi. Ia hanya menyetel klaim
`petugas: true`, yang dituntut server dan aturan Firestore, tanpa menghapus klaim
lain, lalu mencabut sesi lama akun itu supaya perubahan langsung berlaku.

Kunci sama dengan skrip data contoh: GOOGLE_APPLICATION_CREDENTIALS milik project tujuan.
"""

import argparse
import re
import sys

from data_contoh import LINGKUNGAN, buka_aplikasi, id_project, pastikan_produksi

POLA_EMAIL = re.compile(r"^[^@\s]{1,64}@[A-Za-z0-9.-]{1,252}\.[A-Za-z]{2,}$")


def email_sah(email: str) -> bool:
    return len(email) <= 254 and bool(POLA_EMAIL.match(email))


def klaim_baru(lama: dict | None, cabut: bool) -> dict:
    """Klaim lain tetap; hanya `petugas` yang disetel atau dibuang."""
    klaim = dict(lama or {})
    if cabut:
        klaim.pop("petugas", None)
    else:
        klaim["petugas"] = True
    return klaim


def main() -> None:
    p = argparse.ArgumentParser(description="Memberi atau mencabut peran petugas pada satu akun Firebase.")
    p.add_argument("lingkungan", choices=LINGKUNGAN, help="Tujuan, wajib disebut: staging atau produksi.")
    p.add_argument("email", help="Email akun yang sudah dibuat di Firebase console.")
    p.add_argument("--cabut", action="store_true", help="Cabut peran petugas, bukan memberi.")
    p.add_argument("--kering", action="store_true", help="Hanya menampilkan yang akan dikerjakan.")
    arg = p.parse_args()

    email = arg.email.strip().lower()
    if not email_sah(email):
        sys.exit("Alamat email tidak sah.")
    project = id_project(arg.lingkungan)
    aksi = "mencabut peran petugas dari" if arg.cabut else "memberi peran petugas ke"
    print(f"Tujuan: {arg.lingkungan} ({project}). Akan {aksi} {email}.")
    if arg.kering:
        print("Mode kering: tidak ada yang diubah.")
        return
    if arg.lingkungan == "produksi":
        pastikan_produksi(project)

    aplikasi = buka_aplikasi(project)
    from firebase_admin import auth

    try:
        pengguna = auth.get_user_by_email(email, app=aplikasi)
    except auth.UserNotFoundError:
        sys.exit("Akun belum ada. Buat dulu di Firebase console: Authentication, Users, Add user.")

    klaim = klaim_baru(pengguna.custom_claims, arg.cabut)
    auth.set_custom_user_claims(pengguna.uid, klaim or None, app=aplikasi)
    # Sesi lama tidak lagi berlaku; server memeriksa token dengan check_revoked=True.
    auth.revoke_refresh_tokens(pengguna.uid, app=aplikasi)
    if arg.cabut:
        print(f"Selesai. {email} tidak lagi petugas, dan sesinya sudah dicabut.")
    else:
        print(f"Selesai. {email} sekarang petugas. Minta pemiliknya keluar lalu masuk lagi di dashboard.")


if __name__ == "__main__":
    main()
