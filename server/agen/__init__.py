"""Antarmuka agen pengolah Tabe' Lontara. Pemilik jalur J2, pemakai jalur J1.

Rute di server/rute/ hanya memanggil lima fungsi di berkas ini dan tidak mengimpor bagian
dalam server/agen/. Tanda tangan sama persis dengan ARCHITECTURE.md bagian Alur 3 dan tidak
diubah tanpa persetujuan pemilik J2.

olah_aduan (A6, pengolah.py dengan google-adk), balas_percakapan (A5, percakapan.py), dan
nilai_foto (B2, baca_foto.py) sudah berisi. Dua lainnya masih kerangka (K0), tanpa panggilan model,
Firestore, atau jaringan; isinya menyusul di B6 (cek_bukti) dan B5 (susun_ringkasan).

Pegangan untuk pemanggil:
- olah_aduan tidak melempar galat untuk id_aduan yang sah. Kegagalan agen ditangani di dalam:
  kasus tetap dibuat dengan tanpa_saran_agen. Rute tetap membungkus panggilannya, karena
  kegagalan agen tidak boleh menggagalkan jawaban 201.
- Empat fungsi lainnya mengembalikan dict berbentuk kontrak (kontrak/tipe.ts), atau melempar
  galat bila model gagal, melewati batas waktu, atau keluarannya tidak sah. Rute menangkap galat
  jenis apa pun dan menjawab 502 model_gagal.
"""

from datetime import datetime, timedelta, timezone

from . import pengolah as _pengolah
from . import baca_foto as _baca_foto
from . import percakapan as _percakapan

__all__ = ["olah_aduan", "balas_percakapan", "nilai_foto", "cek_bukti", "susun_ringkasan"]

# Sementara sampai J1 membuat sekarang_wita() di A1 (aturan server: waktu dibuat satu fungsi).
# WITA tidak memakai waktu musim panas, jadi selisih tetap +08:00 cukup tanpa basis data zona.
_WITA = timezone(timedelta(hours=8))


async def olah_aduan(id_aduan: str) -> None:
    """Mengolah satu aduan yang sudah tersimpan. Dipanggil POST /api/aduan sebagai tugas latar.

    Langkahnya kategori, wilayah, gabung kasus, judul usulan, urgensi, dan jejak (A6). Kegagalan
    model atau batas waktu internal 14 detik ditangani di dalam: kasus tetap dibuat dengan
    tanpa_saran_agen. Lihat pengolah.py.
    """
    await _pengolah.olah(id_aduan)


async def balas_percakapan(riwayat: list[dict], kartu: dict, lokasi_awal: dict | None = None) -> dict:
    """Balasan Tabe' untuk jalur ketik (POST /api/percakapan), berbentuk JawabanPercakapan (A5).

    Flash dengan instruksi dan fungsi yang sama dengan sesi Live; riwayat dan kartu diperlakukan
    sebagai data. Galat Gemini dilempar (rute menjawab 502). Keluaran yang tidak bisa dipakai
    diminta ulang sekali, lalu dijawab "Maaf, bisa diulang?" tanpa panggilan. Lihat percakapan.py.
    """
    return await _percakapan.balas(riwayat, kartu, lokasi_awal)


async def nilai_foto(foto: bytes) -> dict:
    """Usulan kategori dan tingkat kerusakan dari foto (POST /api/foto/nilai), berbentuk NilaiFoto (B2).

    Flash membaca foto JPEG yang sudah disandi ulang rute, menjawab JSON berskema, lalu keluaran
    diperiksa ulang: kategori dari 47 nama, tingkat dari tiga, alasan disamarkan dan dipotong.
    Foto yang bukan masalah kota atau keluaran yang tidak bisa dipakai melempar galat, dan rute
    menjawab 502 model_gagal. Lihat baca_foto.py.
    """
    return await _baca_foto.nilai(foto)


async def cek_bukti(id_kasus: str, foto: bytes, titik: dict) -> dict:
    """Cek lokasi, waktu, dan kemiripan foto bukti (POST /api/bukti, kode di kepala X-Kode-Bukti).

    Berbentuk CekBukti. Kerangka: melempar galat. CekBukti wajib berisi lulus dan jarak_m, sedangkan titik kasus
    baru bisa dibaca setelah ada Firestore. Cara rute menangani kegagalan cek diputuskan di B6.
    """
    raise NotImplementedError("cek_bukti belum dibangun (B6)")


async def susun_ringkasan() -> dict:
    """Paling banyak lima kasus yang paling perlu perhatian (POST /api/ringkasan/perbarui).

    Berbentuk Ringkasan. Kerangka: daftar kosong dengan waktu sekarang.
    """
    return {"diperbarui": datetime.now(_WITA).isoformat(timespec="seconds"), "butir": []}
