"""Membaca dan memeriksa setelan server dari variabel lingkungan.

Aturan menyala ada di docs/LINGKUNGAN.md bagian "Aturan" butir 4: server menolak menyala bila
LINGKUNGAN kosong atau tidak dikenal, dan bila LINGKUNGAN bukan pengembangan tetapi
APP_CHECK_WAJIB bukan 1 atau ASAL_WEB_DIIZINKAN memuat localhost.

Di staging dan produksi, project, bucket, nama model, dan angka agen juga wajib terisi, dan kedua
kunci (GEMINI_API_KEY, MAPS_API_KEY_SERVER) wajib ada. Kunci hanya diperiksa keberadaannya: nilainya
tidak disimpan di Setelan, supaya tidak ikut tercetak bila Setelan dicatat. Klien membacanya langsung
dari lingkungan (klien.py). Di laptop semuanya boleh kosong; rute yang butuh akan gagal sendiri.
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
_POLA_PROJECT = re.compile(r"[a-z][a-z0-9-]{4,28}[a-z0-9]")
_POLA_BUCKET = re.compile(r"[a-z0-9][a-z0-9._-]{1,220}[a-z0-9]")
_POLA_MODEL = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,99}")
_POLA_SUARA = re.compile(r"[A-Za-z][A-Za-z0-9_-]{0,39}")

# Teks yang wajib terisi di staging dan produksi: (nama variabel, pola).
_WAJIB_TEKS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("GOOGLE_CLOUD_PROJECT", _POLA_PROJECT),
    ("BUCKET_FOTO", _POLA_BUCKET),
    ("MODEL_LIVE", _POLA_MODEL),
    ("MODEL_FLASH", _POLA_MODEL),
    ("MODEL_EMBEDDING", _POLA_MODEL),
)
# Teks pilihan di semua lingkungan, diperiksa bentuknya bila terisi.
_PILIHAN_TEKS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("MODEL_LIVE_CADANGAN", _POLA_MODEL),
    ("SUARA_LIVE", _POLA_SUARA),
)
# Angka: (nama, jenis, paling kecil, paling besar, nilai di laptop bila kosong).
_ANGKA: tuple[tuple[str, type, float, float, float], ...] = (
    ("DIMENSI_EMBEDDING", int, 128, 3072, 768),
    ("AMBANG_KEMIRIPAN", float, 0.01, 0.99, 0.82),
    ("JARAK_GABUNG_METER", float, 1, 10_000, 100),
)
# Kunci yang wajib ada di staging dan produksi. Hanya keberadaannya yang diperiksa.
_KUNCI_WAJIB = ("GEMINI_API_KEY", "MAPS_API_KEY_SERVER")


class SetelanTidakSah(Exception):
    """Setelan tidak cocok dengan lingkungannya. Server tidak boleh menyala."""


@dataclass(frozen=True)
class Setelan:
    lingkungan: Lingkungan
    # Tujuh huruf pertama hash commit, diisi skrip/deploy.sh. "lokal" di laptop.
    versi: str
    app_check_wajib: bool
    asal_web_diizinkan: tuple[str, ...]
    # Kosong hanya boleh di laptop.
    project: str = ""
    bucket_foto: str = ""
    model_live: str = ""
    model_live_cadangan: str = ""
    # Nama suara sesi Live. Kosong berarti suara bawaan model.
    suara_live: str = ""
    model_flash: str = ""
    model_embedding: str = ""
    dimensi_embedding: int = 768
    ambang_kemiripan: float = 0.82
    jarak_gabung_meter: float = 100.0
    # Sakelar demo: /api/token-live tanpa batas laju untuk permintaan dengan App Check sah.
    # Hanya diterima di pengembangan dan staging; App Check tetap wajib.
    token_live_tanpa_batas: bool = False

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

    tanpa_batas = env.get("TOKEN_LIVE_TANPA_BATAS", "").strip()
    if tanpa_batas not in ("", "0", "1"):
        raise SetelanTidakSah("TOKEN_LIVE_TANPA_BATAS harus 0 atau 1.")
    if tanpa_batas == "1" and lingkungan == "produksi":
        raise SetelanTidakSah("TOKEN_LIVE_TANPA_BATAS hanya boleh di pengembangan atau staging (demo).")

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

    teks: dict[str, str] = {}
    for nama, pola in _WAJIB_TEKS + _PILIHAN_TEKS:
        nilai = env.get(nama, "").strip()
        if not nilai:
            if not pengembangan and (nama, pola) in _WAJIB_TEKS:
                raise SetelanTidakSah(f"{nama} wajib diisi bila LINGKUNGAN={lingkungan}.")
        elif not pola.fullmatch(nilai):
            raise SetelanTidakSah(f"{nama} bentuknya tidak sah.")
        teks[nama] = nilai

    angka: dict[str, float] = {}
    for nama, jenis, kecil, besar, bawaan in _ANGKA:
        mentah = env.get(nama, "").strip()
        if not mentah:
            if not pengembangan:
                raise SetelanTidakSah(f"{nama} wajib diisi bila LINGKUNGAN={lingkungan}.")
            angka[nama] = bawaan
            continue
        try:
            nilai_angka = jenis(mentah)
        except ValueError:
            raise SetelanTidakSah(f"{nama} harus angka.") from None
        if not kecil <= nilai_angka <= besar:
            raise SetelanTidakSah(f"{nama} harus di antara {kecil} dan {besar}.")
        angka[nama] = nilai_angka

    if not pengembangan:
        for nama in _KUNCI_WAJIB:
            if not env.get(nama, "").strip():
                raise SetelanTidakSah(f"{nama} wajib ada bila LINGKUNGAN={lingkungan} (Secret Manager).")

    return Setelan(
        lingkungan=lingkungan,
        versi=versi,
        app_check_wajib=app_check_wajib,
        asal_web_diizinkan=asal,
        project=teks["GOOGLE_CLOUD_PROJECT"],
        bucket_foto=teks["BUCKET_FOTO"],
        model_live=teks["MODEL_LIVE"],
        model_live_cadangan=teks["MODEL_LIVE_CADANGAN"],
        suara_live=teks["SUARA_LIVE"],
        model_flash=teks["MODEL_FLASH"],
        model_embedding=teks["MODEL_EMBEDDING"],
        dimensi_embedding=int(angka["DIMENSI_EMBEDDING"]),
        ambang_kemiripan=float(angka["AMBANG_KEMIRIPAN"]),
        jarak_gabung_meter=float(angka["JARAK_GABUNG_METER"]),
        token_live_tanpa_batas=tanpa_batas == "1",
    )
