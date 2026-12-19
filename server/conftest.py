"""Setelan pytest. Ditaruh di akar server/ supaya pytest menambahkan folder ini ke sys.path.

main.py membuat aplikasi saat diimpor, jadi lingkungan dipaksa ke pengembangan lebih dulu,
tidak bergantung pada server/.env atau variabel di terminal. Uji membuat aplikasinya sendiri
lewat buat_app() untuk tiap lingkungan.
"""

import os
from pathlib import Path

import setelan

# server/.env di laptop memuat kunci sungguhan. Uji tidak boleh membacanya: kunci sungguhan berarti
# panggilan sungguhan ke Gemini dan Firestore. Pemuatnya diarahkan ke berkas yang tidak ada.
setelan.BERKAS_ENV_LOKAL = Path(__file__).with_name(".env-tidak-dipakai-uji")
for nama in ("GEMINI_API_KEY", "MAPS_API_KEY_SERVER"):
    os.environ.pop(nama, None)

os.environ["LINGKUNGAN"] = "pengembangan"
os.environ["APP_CHECK_WAJIB"] = "1"
os.environ["ASAL_WEB_DIIZINKAN"] = "http://localhost:5173"
os.environ.pop("VERSI", None)
