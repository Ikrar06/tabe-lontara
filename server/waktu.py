"""Satu sumber waktu server (aturan server: semua waktu dibuat lewat sekarang_wita()).

Bentuknya ISO 8601 berzona WITA (+08:00) sampai detik, misalnya "2026-12-20T14:05:00+08:00",
sama di Firestore dan di jawaban API, sehingga bisa diurutkan sebagai teks. WITA tidak memakai
waktu musim panas, jadi selisih tetap +08:00 cukup tanpa basis data zona waktu.
"""

from datetime import datetime, timedelta, timezone

WITA = timezone(timedelta(hours=8))


def sekarang() -> datetime:
    """Waktu sekarang berzona WITA, untuk dihitung (misalnya ditambah menit)."""
    return datetime.now(WITA)


def format_wita(waktu: datetime) -> str:
    """Waktu berzona apa pun menjadi teks ISO 8601 WITA sampai detik."""
    if waktu.tzinfo is None:
        raise ValueError("waktu harus berzona")
    return waktu.astimezone(WITA).isoformat(timespec="seconds")


def sekarang_wita() -> str:
    """Waktu sekarang sebagai teks ISO 8601 WITA, misalnya "2026-12-20T14:05:00+08:00"."""
    return format_wita(sekarang())
