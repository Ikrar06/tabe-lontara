"""Hitungan lokasi tanpa pustaka: geohash dan jarak dua titik.

Geohash dipakai untuk menyaring kasus di sekitar sebuah titik (agen pengolah dan kasus sekitar),
sama bentuknya dengan geofire-common di browser.
"""

import math

_BASIS32 = "0123456789bcdefghjkmnpqrstuvwxyz"
_JARI_JARI_BUMI_M = 6_371_000.0


def geohash(lintang: float, bujur: float, presisi: int = 9) -> str:
    """Geohash standar. Presisi 9 sekitar 5 m, presisi 7 sekitar 150 m."""
    if not 1 <= presisi <= 12:
        raise ValueError("presisi geohash 1 sampai 12")
    rentang_lintang = [-90.0, 90.0]
    rentang_bujur = [-180.0, 180.0]
    hasil: list[str] = []
    bit = 0
    jumlah_bit = 0
    giliran_bujur = True
    while len(hasil) < presisi:
        rentang, nilai = (rentang_bujur, bujur) if giliran_bujur else (rentang_lintang, lintang)
        tengah = (rentang[0] + rentang[1]) / 2
        if nilai >= tengah:
            bit = (bit << 1) | 1
            rentang[0] = tengah
        else:
            bit <<= 1
            rentang[1] = tengah
        giliran_bujur = not giliran_bujur
        jumlah_bit += 1
        if jumlah_bit == 5:
            hasil.append(_BASIS32[bit])
            bit = 0
            jumlah_bit = 0
    return "".join(hasil)


def jarak_m(lintang_a: float, bujur_a: float, lintang_b: float, bujur_b: float) -> float:
    """Jarak lingkaran besar dua titik dalam meter (haversine)."""
    phi_a = math.radians(lintang_a)
    phi_b = math.radians(lintang_b)
    d_phi = math.radians(lintang_b - lintang_a)
    d_lambda = math.radians(bujur_b - bujur_a)
    a = math.sin(d_phi / 2) ** 2 + math.cos(phi_a) * math.cos(phi_b) * math.sin(d_lambda / 2) ** 2
    return 2 * _JARI_JARI_BUMI_M * math.asin(min(1.0, math.sqrt(a)))
