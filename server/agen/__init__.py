"""Antarmuka agen pengolah Tabe' Lontara. Pemilik jalur J2, pemakai jalur J1.

Rute di server/rute/ hanya memanggil lima fungsi di berkas ini dan tidak mengimpor bagian
dalam server/agen/. Tanda tangan sama persis dengan ARCHITECTURE.md bagian Alur 3 dan tidak
diubah tanpa persetujuan pemilik J2.

olah_aduan (A6, pengolah.py dengan google-adk) dan balas_percakapan (A5, percakapan.py) sudah
berisi. Tiga lainnya masih kerangka (K0), tanpa panggilan model, Firestore, atau jaringan; isinya
menyusul di B2 (nilai_foto), B6 (cek_bukti), dan B5 (susun_ringkasan).

Pegangan untuk pemanggil:
- olah_aduan tidak melempar galat untuk id_aduan yang sah. Kegagalan agen ditangani di dalam:
  kasus tetap dibuat dengan tanpa_saran_agen. Rute tetap membungkus panggilannya, karena
  kegagalan agen tidak boleh menggagalkan jawaban 201.
- Empat fungsi lainnya mengembalikan dict berbentuk kontrak (kontrak/tipe.ts), atau melempar
  galat bila model gagal, melewati batas waktu, atau keluarannya tidak sah. Rute menangkap galat
  jenis apa pun dan menjawab 502 model_gagal.
"""

from datetime import datetime, timedelta, timezone

from . import bukti as _bukti
from . import pengolah as _pengolah
from . import foto as _foto
from . import percakapan as _percakapan
from . import ringkasan as _ringkasan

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
    menjawab 502 model_gagal. Lihat foto.py.
    """
    return await _foto.nilai(foto)


async def cek_bukti(id_kasus: str, foto: bytes, titik: dict) -> dict:
    """Cek lokasi, waktu, dan kemiripan foto bukti (POST /api/bukti, kode di kepala X-Kode-Bukti), B6.

    Berbentuk CekBukti. Lokasi dan waktu dihitung tanpa model dari dokumen kasus; kemiripan dinilai
    Flash dari foto acuan warga dan foto bukti, null bila kasus tanpa foto atau penilaian gagal.
    Kasus tidak ada atau Firestore gagal melempar galat; rute lalu memakai cek dasar. Lihat
    bukti.py.
    """
    return await _bukti.cek(id_kasus, foto, titik)


async def susun_ringkasan() -> dict:
    """Paling banyak lima kasus yang paling perlu perhatian (POST /api/ringkasan/perbarui).

    Berbentuk Ringkasan. Membaca kasus aktif, memanggil Flash berskema, mencocokkan ulang
    id_kasus dan judul ke kasus yang ada, lalu menyimpan ke ringkasan_pagi. Lihat ringkasan.py.
    """
    return await _ringkasan.susun()
