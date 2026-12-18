"""Model Pydantic yang mencerminkan kontrak/tipe.ts. Nama isian sama persis dengan kontrak.

Baru memuat yang dipakai kerangka server (K0). Model aduan, kasus, dan lainnya ditambah di A1.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ModelKontrak(BaseModel):
    """Dasar semua model kontrak: isian yang tidak dikenal ditolak."""

    model_config = ConfigDict(extra="forbid")


# Nilai LINGKUNGAN di server (docs/LINGKUNGAN.md).
Lingkungan = Literal["pengembangan", "staging", "produksi"]

KodeGalat = Literal[
    "masukan_tidak_sah",
    "kategori_tidak_dikenal",
    "teks_terlalu_panjang",
    "lokasi_di_luar_makassar",
    "foto_terlalu_besar",
    "tidak_berhak",
    "tidak_ditemukan",
    "tautan_tidak_aktif",
    "terlalu_sering",
    "model_gagal",
    "galat_server",
]


class Galat(ModelKontrak):
    kode: KodeGalat
    # Kalimat yang boleh ditampilkan ke warga atau petugas.
    pesan: str = Field(max_length=200)


class JawabanGalat(ModelKontrak):
    """Bentuk semua jawaban gagal: { "galat": Galat }."""

    galat: Galat


class Sehat(ModelKontrak):
    """Jawaban GET /api/sehat."""

    sehat: Literal[True]
    # Tujuh huruf pertama hash commit yang sedang jalan, atau "lokal" di laptop.
    versi: str = Field(max_length=7)
    lingkungan: Lingkungan
