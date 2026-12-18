"""Membaca dan memeriksa setelan server dari variabel lingkungan.

Aturan menyala ada di docs/LINGKUNGAN.md bagian "Aturan" butir 4: server menolak menyala bila
LINGKUNGAN kosong atau tidak dikenal, dan bila LINGKUNGAN bukan pengembangan tetapi
APP_CHECK_WAJIB bukan 1 atau ASAL_WEB_DIIZINKAN memuat localhost.
"""

import re
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import get_args
from urllib.parse import urlsplit

from dotenv import load_dotenv

from model import Lingkungan

LINGKUNGAN_SAH: tuple[str, ...] = get_args(Lingkungan)

# server/.env hanya ada di laptop dan tidak pernah masuk image (.dockerignore, .gcloudignore).
BERKAS_ENV_LOKAL = Path(__file__).with_name(".env")

_POLA_VERSI = re.compile(r"[0-9a-f]{7}")
_POLA_ASAL = re.compile(r"https?://([A-Za-z0-9.-]+|\[[0-9A-Fa-f:]+\])(:[0-9]{1,5})?")
_HOST_LOKAL = frozenset({"localhost", "127.0.0.1", "::1", "0.0.0.0"})


class SetelanTidakSah(Exception):
    """Setelan tidak cocok dengan lingkungannya. Server tidak boleh menyala."""


@dataclass(frozen=True)
class Setelan:
    lingkungan: Lingkungan
    # Tujuh huruf pertama hash commit, diisi skrip/deploy.sh. "lokal" di laptop.
    versi: str
    app_check_wajib: bool
    asal_web_diizinkan: tuple[str, ...]

    @property
    def pengembangan(self) -> bool:
        return self.lingkungan == "pengembangan"


def muat_env_lokal() -> None:
    """Memuat server/.env bila ada. Nilai yang sudah ada di lingkungan tidak ditimpa."""
    if BERKAS_ENV_LOKAL.is_file():
        load_dotenv(BERKAS_ENV_LOKAL, override=False, encoding="utf-8")


def baca_setelan(env: Mapping[str, str]) -> Setelan:
    """Membaca setelan dari `env`. Melempar SetelanTidakSah bila server tidak boleh menyala."""
    lingkungan = env.get("LINGKUNGAN", "").strip()
    if lingkungan not in LINGKUNGAN_SAH:
        raise SetelanTidakSah(
            "LINGKUNGAN kosong atau tidak dikenal. Isi salah satu dari: pengembangan, staging, produksi."
        )
    pengembangan = lingkungan == "pengembangan"

    app_check = env.get("APP_CHECK_WAJIB", "").strip()
    if pengembangan:
        if app_check not in ("", "0", "1"):
            raise SetelanTidakSah("APP_CHECK_WAJIB harus 0 atau 1.")
        # Tanpa nilai berarti wajib. Mematikan App Check di laptop harus ditulis 0.
        app_check_wajib = app_check != "0"
    else:
        if app_check != "1":
            raise SetelanTidakSah(f"APP_CHECK_WAJIB harus 1 bila LINGKUNGAN={lingkungan}.")
        app_check_wajib = True

    asal = tuple(a.strip() for a in env.get("ASAL_WEB_DIIZINKAN", "").split(",") if a.strip())
    for satu in asal:
        if "*" in satu:
            raise SetelanTidakSah("ASAL_WEB_DIIZINKAN tidak boleh memuat bintang.")
        if not _POLA_ASAL.fullmatch(satu):
            raise SetelanTidakSah(
                "ASAL_WEB_DIIZINKAN harus berupa daftar asal dipisah koma, "
                "misalnya https://contoh.web.app, tanpa garis miring di akhir."
            )
        if not pengembangan and (urlsplit(satu).hostname or "") in _HOST_LOKAL:
            raise SetelanTidakSah(f"ASAL_WEB_DIIZINKAN tidak boleh memuat localhost bila LINGKUNGAN={lingkungan}.")

    versi = env.get("VERSI", "").strip()
    if not versi and pengembangan:
        versi = "lokal"
    elif not _POLA_VERSI.fullmatch(versi):
        raise SetelanTidakSah("VERSI harus tujuh huruf pertama hash commit (diisi skrip/deploy.sh).")

    return Setelan(
        lingkungan=lingkungan,
        versi=versi,
        app_check_wajib=app_check_wajib,
        asal_web_diizinkan=asal,
    )
