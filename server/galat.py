"""Jawaban gagal berbentuk { "galat": Galat } (kontrak/api.md, "Ketentuan umum").

Dipisah dari main.py supaya rute dan penjaga bisa melempar GalatApi tanpa impor berputar.
"""

from collections.abc import Mapping

from starlette.responses import JSONResponse

from model import Galat, JawabanGalat, KodeGalat

# Pesan bawaan untuk setiap kode. Boleh ditampilkan ke warga atau petugas.
PESAN: dict[KodeGalat, str] = {
    "masukan_tidak_sah": "Permintaan tidak bisa diproses. Periksa isian lalu coba lagi.",
    "kategori_tidak_dikenal": "Kategori aduan tidak dikenali. Coba pilih ulang.",
    "teks_terlalu_panjang": "Teksnya terlalu panjang. Persingkat lalu coba lagi.",
    "foto_terlalu_besar": "Kiriman terlalu besar. Kurangi foto lalu coba lagi.",
    "tidak_berhak": "Tidak berhak membuka ini.",
    "tidak_ditemukan": "Yang dicari tidak ditemukan.",
    "tautan_tidak_aktif": "Tautan ini sudah tidak aktif.",
    "terlalu_sering": "Terlalu sering. Tunggu sebentar lalu coba lagi.",
    "model_gagal": "Tabe' sedang tidak bisa menjawab. Coba lagi sebentar lagi.",
    "galat_server": "Ada gangguan di server. Coba lagi sebentar lagi.",
}


def jawaban_galat(
    status: int,
    kode: KodeGalat,
    pesan: str | None = None,
    headers: Mapping[str, str] | None = None,
) -> JSONResponse:
    isi = JawabanGalat(galat=Galat(kode=kode, pesan=pesan or PESAN[kode]))
    return JSONResponse(isi.model_dump(), status_code=status, headers=headers)


class GalatApi(Exception):
    """Dilempar rute untuk menjawab gagal dengan kode dari kontrak, misalnya
    `raise GalatApi(400, "kategori_tidak_dikenal", "Kategori aduan tidak dikenali.")`.

    `pesan` harus kalimat tetap buatan kita, tidak pernah berisi masukan pengguna atau pesan
    asli pustaka.
    """

    def __init__(self, status: int, kode: KodeGalat, pesan: str | None = None) -> None:
        super().__init__(kode)
        self.status = status
        self.kode: KodeGalat = kode
        self.pesan = pesan
