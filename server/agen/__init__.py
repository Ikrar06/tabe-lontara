"""Antarmuka agen pengolah Tabe' Lontara. Pemilik jalur J2, pemakai jalur J1.

Rute di server/rute/ hanya memanggil lima fungsi di berkas ini dan tidak mengimpor bagian
dalam server/agen/. Tanda tangan sama persis dengan ARCHITECTURE.md bagian Alur 3 dan tidak
diubah tanpa persetujuan pemilik J2.

Isi sekarang adalah kerangka (K0), tanpa panggilan model, Firestore, atau jaringan. Isi
sebenarnya menyusul di A6 (olah_aduan), A5 (balas_percakapan), B2 (nilai_foto), B6 (cek_bukti),
dan B5 (susun_ringkasan).

Pegangan untuk pemanggil:
- olah_aduan tidak melempar galat untuk id_aduan yang sah. Kegagalan agen ditangani di dalam:
  kasus tetap dibuat dengan tanpa_saran_agen. Rute tetap membungkus panggilannya, karena
  kegagalan agen tidak boleh menggagalkan jawaban 201.
- Empat fungsi lainnya mengembalikan dict berbentuk kontrak (kontrak/tipe.ts), atau melempar
  galat bila model gagal, melewati batas waktu, atau keluarannya tidak sah. Rute menangkap galat
  jenis apa pun dan menjawab 502 model_gagal.
"""

from datetime import datetime, timedelta, timezone

__all__ = ["olah_aduan", "balas_percakapan", "nilai_foto", "cek_bukti", "susun_ringkasan"]

# Sementara sampai J1 membuat sekarang_wita() di A1 (aturan server: waktu dibuat satu fungsi).
# WITA tidak memakai waktu musim panas, jadi selisih tetap +08:00 cukup tanpa basis data zona.
_WITA = timezone(timedelta(hours=8))

# Kalimat tetap jalur ketik bila balasan tidak bisa disusun (cadangan A5).
_KALIMAT_ULANG = "Maaf, bisa diulang?"


async def olah_aduan(id_aduan: str) -> None:
    """Mengolah satu aduan yang sudah tersimpan. Dipanggil POST /api/aduan sebagai tugas latar.

    Langkahnya kategori, wilayah, gabung kasus, judul usulan, urgensi, dan jejak (A6).
    Kerangka: tidak mengerjakan apa pun, jadi belum ada kasus yang dibuat.
    """
    return None


async def balas_percakapan(riwayat: list[dict], kartu: dict, lokasi_awal: dict | None = None) -> dict:
    """Balasan Tabe' untuk jalur ketik (POST /api/percakapan), berbentuk JawabanPercakapan.

    Kerangka: kalimat tetap tanpa panggilan fungsi, jadi kartu di HP warga tidak berubah.
    """
    return {"jawaban": _KALIMAT_ULANG, "panggilan": []}


async def nilai_foto(foto: bytes) -> dict:
    """Usulan kategori dan tingkat kerusakan dari foto (POST /api/foto/nilai), berbentuk NilaiFoto.

    Kerangka: melempar galat. NilaiFoto wajib berisi kategori dan tingkat kerusakan, dan nilai
    karangan akan tampil di layar sebagai perkiraan AI. Rute menjawab 502 model_gagal, sama
    seperti saat model gagal.
    """
    raise NotImplementedError("nilai_foto belum dibangun (B2)")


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
