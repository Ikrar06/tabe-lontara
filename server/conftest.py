"""Setelan pytest. Ditaruh di akar server/ supaya pytest menambahkan folder ini ke sys.path.

main.py membuat aplikasi saat diimpor, jadi lingkungan dipaksa ke pengembangan lebih dulu,
tidak bergantung pada server/.env atau variabel di terminal. Uji membuat aplikasinya sendiri
lewat buat_app() untuk tiap lingkungan.
"""

import os

os.environ["LINGKUNGAN"] = "pengembangan"
os.environ["APP_CHECK_WAJIB"] = "1"
os.environ["ASAL_WEB_DIIZINKAN"] = "http://localhost:5173"
os.environ.pop("VERSI", None)
