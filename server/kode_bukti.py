"""Kode tautan bukti (KM5, docs/KEAMANAN.md bagian "Kode lacak dan tautan bukti").

Kode dibuat dari secrets.token_urlsafe(16): 22 karakter, 128 bit. Yang disimpan di Firestore
hanya hash SHA-256-nya (misalnya sebagai id dokumen tautan_bukti), jadi kode tidak bisa dibaca
balik dari basis data. Sebelum mencari, periksa bentuknya dengan bentuk_sah(). Di log, tulis
untuk_log(kode) saja (4 karakter pertama).
"""

import hashlib
import re
import secrets

PANJANG_KODE = 22
_POLA_KODE = re.compile(r"[A-Za-z0-9_-]{22}")


def hash_kode(kode: str) -> str:
    """Hash SHA-256 kode dalam heksadesimal (64 karakter)."""
    return hashlib.sha256(kode.encode("utf-8")).hexdigest()


def buat_kode_bukti() -> tuple[str, str]:
    """Kode baru dan hash-nya: (kode untuk tautan, hash untuk disimpan)."""
    kode = secrets.token_urlsafe(16)
    return kode, hash_kode(kode)


def bentuk_sah(kode: str) -> bool:
    """True bila kode berbentuk 22 karakter base64url. Diperiksa sebelum membaca Firestore."""
    return isinstance(kode, str) and _POLA_KODE.fullmatch(kode) is not None


def untuk_log(kode: str) -> str:
    """Empat karakter pertama, satu-satunya bagian kode yang boleh masuk log."""
    return kode[:4] if bentuk_sah(kode) else "tidak-sah"
