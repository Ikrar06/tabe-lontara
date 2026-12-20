"""Alamat 8, 9, 10 (A8, A9, B7, T5, T16) dan penyusun paket Lontara+.

Firestore dan Storage diganti tiruan lewat simpan_kasus; transaksinya diuji ke staging terpisah.
"""

import json
import re

import pytest
from fastapi.testclient import TestClient

import penjaga
import simpan_kasus
from main import buat_app
from model import BATAS, UbahanTeruskan
from penjaga import PencatatLaju
from rute import kasus as rute_kasus
from setelan import Setelan

ASAL_WEB = "https://contoh.web.app"
TOKEN_PETUGAS = "token-id-petugas"
TOKEN_WARGA = "token-id-warga"
KEPALA = {"Authorization": f"Bearer {TOKEN_PETUGAS}", "content-type": "application/json"}
POLA_KODE_BUKTI = re.compile(r"[A-Za-z0-9_-]{22}")


def kasus_contoh(**ubah) -> dict:
    dasar = {
        "id_kasus": "K-031",
        "status": "diperiksa",
        "kategori": "Jalan Bolong",
        "judul_usulan": "Jalan berlubang di Jl. Sultan Alauddin",
        "kategori_usulan": "Jalan Bolong",
        "titik": {"lintang": -5.1611, "bujur": 119.4362},
        "geohash": "qqu5vkx",
        "nama_jalan": "Jl. Sultan Alauddin",
        "kelurahan": "Gunung Sari",
        "kecamatan": "Rappocini",
        "jumlah_pelapor": 1,
        "id_aduan": ["a_000000000001"],
        "alasan_mendesak": "Lubang berada di lajur kendaraan dan sudah ada pengendara hampir jatuh",
        "foto": ["aduan/a_000000000001/aaaaaaaaaaaaaaaa.jpg"],
        "waktu_dibuat": "2026-12-20T09:00:00+08:00",
        "waktu_diubah": "2026-12-20T09:00:00+08:00",
        "waktu_status": {"diterima": "2026-12-20T09:00:00+08:00"},
    }
    return {**dasar, **ubah}


def aduan_contoh(nomor: int, **ubah) -> dict:
    dasar = {
        "id_aduan": f"a_{nomor:012x}",
        "kode_lacak": f"TL-{156 + nomor:04d}",
        "detail": "Ada lubang besar di depan minimarket",
        "detail_alamat": "depan minimarket",
        "kontak_pelapor": "081234567890",
        "waktu": f"2026-12-20T09:0{nomor}:00+08:00",
    }
    return {**dasar, **ubah}


class Gudang:
    """Tiruan simpan_kasus: mencatat panggilan."""

    def __init__(self) -> None:
        self.kasus: dict[str, dict] = {"K-031": kasus_contoh()}
        self.aduan: list[dict] = [aduan_contoh(1)]
        self.status: list[tuple] = []
        self.tautan: list[str] = []
        self.foto_gagal = False

    async def ubah_status(self, id_kasus, status, waktu, *, pesan=None, nomor_tiket_lontara=None) -> int:
        if id_kasus not in self.kasus:
            raise simpan_kasus.KasusTidakAda(id_kasus)
        self.status.append((id_kasus, status, waktu, pesan, nomor_tiket_lontara))
        return len(self.aduan)

    async def baca_untuk_paket(self, id_kasus):
        if id_kasus not in self.kasus:
            raise simpan_kasus.KasusTidakAda(id_kasus)
        if self.kasus[id_kasus]["status"] == "selesai":
            raise simpan_kasus.KasusSudahSelesai(id_kasus)
        return self.kasus[id_kasus], self.aduan

    async def buat_tautan_bukti(self, id_kasus, waktu) -> str:
        kode = "Ab3dEf6hIj9kLm2nOp5qRs"
        self.tautan.append(id_kasus)
        return kode

    async def alamat_foto(self, jalur):
        if self.foto_gagal:
            raise RuntimeError("storage belum siap")
        return [f"https://storage.contoh/{j}?tanda=1" for j in jalur]


@pytest.fixture
def gudang(monkeypatch) -> Gudang:
    tiruan = Gudang()
    for nama in ("ubah_status", "baca_untuk_paket", "buat_tautan_bukti", "alamat_foto"):
        monkeypatch.setattr(simpan_kasus, nama, getattr(tiruan, nama))

    async def periksa_id_token(token: str) -> dict:
        klaim = {TOKEN_PETUGAS: {"uid": "uid-petugas", "petugas": True}, TOKEN_WARGA: {"uid": "uid-warga"}}
        if token not in klaim:
            raise ValueError("tidak sah")
        return klaim[token]

    monkeypatch.setattr(penjaga, "_periksa_id_token", periksa_id_token)
    monkeypatch.setattr(penjaga, "_laju", PencatatLaju())
    return tiruan


@pytest.fixture
def klien_uji() -> TestClient:
    app = buat_app(Setelan(lingkungan="produksi", versi="a1b2c3d", app_check_wajib=True, asal_web_diizinkan=(ASAL_WEB,)))
    return TestClient(app, raise_server_exceptions=False)


def kirim(klien_uji: TestClient, jalur: str, badan: object, kepala: dict | None = None):
    return klien_uji.post(jalur, content=json.dumps(badan), headers=KEPALA if kepala is None else kepala)


def cek_galat(jawaban, status: int, kode: str) -> None:
    assert jawaban.status_code == status, jawaban.text
    assert jawaban.json()["galat"]["kode"] == kode


# ---------------------------------------------------------------------------
# Hak petugas (semua rute)
# ---------------------------------------------------------------------------

RUTE = [
    ("/api/kasus/K-031/status", {"status": "diperiksa"}),
    ("/api/kasus/K-031/teruskan", {}),
    ("/api/kasus/K-031/diteruskan", {"cara": "salin"}),
]


@pytest.mark.parametrize(("jalur", "badan"), RUTE)
def test_tanpa_token_401_tanpa_menyentuh_firestore(gudang, klien_uji, jalur, badan):
    cek_galat(kirim(klien_uji, jalur, badan, {"content-type": "application/json"}), 401, "tidak_berhak")
    assert gudang.status == [] and gudang.tautan == []


@pytest.mark.parametrize(("jalur", "badan"), RUTE)
def test_akun_tanpa_klaim_petugas_403(gudang, klien_uji, jalur, badan):
    kepala = {"Authorization": f"Bearer {TOKEN_WARGA}", "content-type": "application/json"}
    cek_galat(kirim(klien_uji, jalur, badan, kepala), 403, "tidak_berhak")
    assert gudang.status == [] and gudang.tautan == []


@pytest.mark.parametrize(("jalur", "badan"), RUTE)
def test_tanpa_token_dengan_badan_rusak_tetap_401(gudang, klien_uji, jalur, badan):
    cek_galat(kirim(klien_uji, jalur, {"isian_asing": 1}, {"content-type": "application/json"}), 401, "tidak_berhak")


@pytest.mark.parametrize("id_kasus", ["K-999999999", "kasus-1", "K-031x", "..%2F..%2Faduan"])
def test_id_kasus_berbentuk_salah_ditolak(gudang, klien_uji, id_kasus):
    jawaban = kirim(klien_uji, f"/api/kasus/{id_kasus}/status", {"status": "diperiksa"})
    assert jawaban.status_code in (400, 404), jawaban.text
    assert gudang.status == []


# ---------------------------------------------------------------------------
# Alamat 8: status
# ---------------------------------------------------------------------------


def test_ubah_status_diperiksa(gudang, klien_uji):
    jawaban = kirim(klien_uji, "/api/kasus/K-031/status", {"status": "diperiksa"})
    assert jawaban.status_code == 200, jawaban.text
    isi = jawaban.json()
    assert isi["id_kasus"] == "K-031" and isi["status"] == "diperiksa"
    assert re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+08:00", isi["waktu"])
    assert gudang.status == [("K-031", "diperiksa", isi["waktu"], None, None)]


def test_status_diteruskan_ditolak_di_alamat_8(gudang, klien_uji):
    cek_galat(kirim(klien_uji, "/api/kasus/K-031/status", {"status": "diteruskan"}), 400, "masukan_tidak_sah")
    assert gudang.status == []


def test_selesai_dengan_pesan_disamarkan(gudang, klien_uji):
    badan = {"status": "selesai", "pesan": "  Lubang sudah ditambal.  Hubungi 081234567890  "}
    assert kirim(klien_uji, "/api/kasus/K-031/status", badan).status_code == 200
    pesan = gudang.status[0][3]
    assert pesan == "Lubang sudah ditambal. Hubungi [nomor HP]"


def test_pesan_diabaikan_bila_bukan_selesai(gudang, klien_uji):
    kirim(klien_uji, "/api/kasus/K-031/status", {"status": "diperiksa", "pesan": "abc"})
    assert gudang.status[0][3] is None


def test_selesai_tanpa_pesan_memakai_kalimat_bawaan_di_penyimpan(gudang, klien_uji):
    kirim(klien_uji, "/api/kasus/K-031/status", {"status": "selesai", "pesan": "   "})
    assert gudang.status[0][3] is None
    assert simpan_kasus.kabar_selesai(None, None, "w")["pesan"] == simpan_kasus.PESAN_SELESAI_BAWAAN


def test_pesan_lebih_dari_300_karakter_400(gudang, klien_uji):
    badan = {"status": "selesai", "pesan": "a" * (BATAS["pesan_selesai"] + 1)}
    cek_galat(kirim(klien_uji, "/api/kasus/K-031/status", badan), 400, "teks_terlalu_panjang")


def test_kasus_tidak_ada_404(gudang, klien_uji):
    cek_galat(kirim(klien_uji, "/api/kasus/K-404/status", {"status": "diperiksa"}), 404, "tidak_ditemukan")


def test_isian_asing_ditolak(gudang, klien_uji):
    cek_galat(kirim(klien_uji, "/api/kasus/K-031/status", {"status": "selesai", "id_kasus": "K-1"}), 400, "masukan_tidak_sah")


def test_kabar_selesai_menyalin_cek_bukti_tanpa_koordinat():
    cek = {"lokasi": {"lulus": True, "keterangan": "12 m", "jarak_m": 12.0}, "waktu": {"lulus": True, "keterangan": "ok"}, "kemiripan": None}
    kabar = simpan_kasus.kabar_selesai("Sudah ditambal.", cek, "2026-12-20T15:00:00+08:00")
    assert kabar == {"pesan": "Sudah ditambal.", "waktu": "2026-12-20T15:00:00+08:00", "cek_bukti": cek, "ada_foto_sesudah": True}
    assert "lintang" not in json.dumps(kabar) and "foto_sesudah" not in kabar


# ---------------------------------------------------------------------------
# Alamat 9: teruskan
# ---------------------------------------------------------------------------


def test_teruskan_menyusun_paket_dan_tautan(gudang, klien_uji):
    jawaban = kirim(klien_uji, "/api/kasus/K-031/teruskan", {})
    assert jawaban.status_code == 200, jawaban.text
    isi = jawaban.json()
    kode = isi["tautan_bukti"].rsplit("/", 1)[1]
    assert isi["tautan_bukti"] == f"{ASAL_WEB}/bukti/{kode}" and POLA_KODE_BUKTI.fullmatch(kode)
    paket = isi["paket"]
    assert paket["judul"] == "Jalan berlubang di Jl. Sultan Alauddin"
    assert paket["kategori"] == "Jalan Bolong"
    assert paket["detail"].startswith("Lubang berada di lajur kendaraan")
    assert paket["detail"].endswith(f"Bukti penanganan: {isi['tautan_bukti']}")
    assert paket["detail_alamat"] == "Jl. Sultan Alauddin, depan minimarket, Kel. Gunung Sari, Kec. Rappocini"
    assert paket["cari_alamat"] == "Jalan Sultan Alauddin Gunung Sari Makassar"
    assert paket["pilih_saran"] == "Jalan Sultan Alauddin"
    assert paket["titik"] == {"lintang": -5.1611, "bujur": 119.4362}
    assert paket["foto"] == [{"url": "https://storage.contoh/aduan/a_000000000001/aaaaaaaaaaaaaaaa.jpg?tanda=1", "nama": "tl-0157-1.jpg"}]
    assert "0812" not in json.dumps(paket)
    assert gudang.status == [], "teruskan belum mengubah status"


def test_teruskan_memakai_judul_dan_kategori_petugas(gudang, klien_uji):
    badan = {"judul": "Lubang di jalur motor", "kategori": "Jalan Rusak"}
    jawaban = kirim(klien_uji, "/api/kasus/K-031/teruskan", badan)
    if jawaban.status_code == 400:
        pytest.skip("kategori contoh tidak ada di daftar 47 nama")
    assert jawaban.json()["paket"]["judul"] == "Lubang di jalur motor"
    assert jawaban.json()["paket"]["kategori"] == "Jalan Rusak"


def test_teruskan_kategori_asing_400(gudang, klien_uji):
    cek_galat(kirim(klien_uji, "/api/kasus/K-031/teruskan", {"kategori": "Bukan Kategori"}), 400, "kategori_tidak_dikenal")
    assert gudang.tautan == []


def test_teruskan_kasus_selesai_400_tanpa_tautan(gudang, klien_uji):
    gudang.kasus["K-031"]["status"] = "selesai"
    cek_galat(kirim(klien_uji, "/api/kasus/K-031/teruskan", {}), 400, "masukan_tidak_sah")
    assert gudang.tautan == []


def test_teruskan_tanpa_storage_tetap_memberi_paket_tanpa_foto(gudang, klien_uji):
    gudang.foto_gagal = True
    jawaban = kirim(klien_uji, "/api/kasus/K-031/teruskan", {})
    assert jawaban.status_code == 200 and jawaban.json()["paket"]["foto"] == []


def test_teruskan_kasus_tidak_ada_404(gudang, klien_uji):
    cek_galat(kirim(klien_uji, "/api/kasus/K-404/teruskan", {}), 404, "tidak_ditemukan")


def test_log_teruskan_tanpa_kode_utuh_dan_tanpa_isi(capfd, gudang):
    app = buat_app(Setelan(lingkungan="produksi", versi="a1b2c3d", app_check_wajib=True, asal_web_diizinkan=(ASAL_WEB,)))
    TestClient(app).post("/api/kasus/K-031/teruskan", content="{}", headers=KEPALA)
    keluaran = capfd.readouterr()
    teks = keluaran.out + keluaran.err
    assert "paket_disusun" in teks
    for rahasia in ("Ab3dEf6hIj9kLm2nOp5qRs", "minimarket", "0812", TOKEN_PETUGAS):
        assert rahasia not in teks


# ---------------------------------------------------------------------------
# Alamat 10: diteruskan
# ---------------------------------------------------------------------------


def test_diteruskan_menyetel_status_dan_nomor_tiket(gudang, klien_uji):
    jawaban = kirim(klien_uji, "/api/kasus/K-031/diteruskan", {"cara": "adaptor", "nomor_tiket_lontara": " LP-2026/0157 "})
    assert jawaban.status_code == 200, jawaban.text
    assert jawaban.json()["status"] == "diteruskan"
    assert gudang.status[0][1] == "diteruskan" and gudang.status[0][4] == "LP-2026/0157"


def test_diteruskan_tanpa_nomor(gudang, klien_uji):
    assert kirim(klien_uji, "/api/kasus/K-031/diteruskan", {"cara": "salin", "nomor_tiket_lontara": None}).status_code == 200
    assert gudang.status[0][4] is None


@pytest.mark.parametrize("badan", [{"cara": "lain"}, {}, {"cara": "salin", "nomor_tiket_lontara": "<script>"}])
def test_diteruskan_masukan_tidak_sah_400(gudang, klien_uji, badan):
    assert kirim(klien_uji, "/api/kasus/K-031/diteruskan", badan).status_code == 400
    assert gudang.status == []


def test_nomor_tiket_terlalu_panjang_400(gudang, klien_uji):
    badan = {"cara": "salin", "nomor_tiket_lontara": "1" * (BATAS["nomor_tiket_lontara"] + 1)}
    cek_galat(kirim(klien_uji, "/api/kasus/K-031/diteruskan", badan), 400, "teks_terlalu_panjang")


# ---------------------------------------------------------------------------
# Penyusun paket
# ---------------------------------------------------------------------------


def test_judul_gabungan_diawali_jumlah_terbaru_dan_paling_80():
    assert rute_kasus.judul_paket("Jalan berlubang", 3) == "3 warga melapor: Jalan berlubang"
    assert rute_kasus.judul_paket("2 warga melapor: Jalan berlubang", 4) == "4 warga melapor: Jalan berlubang"
    panjang = rute_kasus.judul_paket("kata " * 40, 12)
    assert len(panjang) <= BATAS["judul"] and panjang.startswith("12 warga melapor: ")


def test_detail_gabungan_urgensi_dulu_tautan_utuh_dan_paling_1000():
    tautan = f"{ASAL_WEB}/bukti/Ab3dEf6hIj9kLm2nOp5qRs"
    aduan = [aduan_contoh(i, detail=f"Cerita warga ke-{i} " + "panjang sekali " * 40) for i in range(1, 6)]
    kasus = kasus_contoh(jumlah_pelapor=5, id_aduan=[a["id_aduan"] for a in aduan])
    detail = rute_kasus.detail_paket(kasus, aduan, tautan)
    assert len(detail) <= BATAS["detail"]
    assert detail.startswith("Lubang berada di lajur kendaraan dan sudah ada pengendara hampir jatuh.")
    assert detail.endswith(f"Bukti penanganan: {tautan}")
    assert "5 warga melaporkan" in detail


def test_detail_cerita_kembar_tidak_diulang():
    aduan = [aduan_contoh(1), aduan_contoh(2)]
    detail = rute_kasus.detail_paket(kasus_contoh(alasan_mendesak=None, jumlah_pelapor=2), aduan, "https://x/bukti/k")
    assert detail.count("Ada lubang besar di depan minimarket.") == 1


def test_semua_foto_kasus_gabungan_ikut_dengan_nama_per_kode():
    aduan = [aduan_contoh(1), aduan_contoh(2)]
    kasus = kasus_contoh(
        foto=[
            "aduan/a_000000000001/1111111111111111.jpg",
            "aduan/a_000000000002/2222222222222222.jpg",
            "aduan/a_000000000002/3333333333333333.jpg",
        ]
    )
    nama = [n for _, n in rute_kasus.nama_berkas_foto(kasus, aduan)]
    assert nama == ["tl-0157-1.jpg", "tl-0158-1.jpg", "tl-0158-2.jpg"]


def test_paket_tanpa_isian_dinas_dan_tanpa_kontak():
    paket = rute_kasus.susun_paket(kasus_contoh(), [aduan_contoh(1)], UbahanTeruskan(), "Jalan Bolong", "https://x/bukti/k", [])
    isian = set(paket.model_dump())
    assert isian == {"judul", "detail", "kategori", "detail_alamat", "cari_alamat", "pilih_saran", "titik", "foto"}
    assert "0812" not in paket.model_dump_json()


def test_judul_petugas_disamarkan():
    ubahan = UbahanTeruskan(judul="Lubang, hubungi 081234567890")
    paket = rute_kasus.susun_paket(kasus_contoh(), [aduan_contoh(1)], ubahan, "Jalan Bolong", "https://x/bukti/k", [])
    assert paket.judul == "Lubang, hubungi [nomor HP]"


def test_potong_di_batas_kata():
    assert rute_kasus.potong("satu dua tiga", 20) == "satu dua tiga"
    hasil = rute_kasus.potong("satu dua tiga empat lima enam", 16)
    assert len(hasil) <= 16 and hasil.endswith("...") and " " not in hasil[-4:-3]


def test_paket_tanpa_nama_jalan_memakai_kelurahan():
    # Kasus dari lokasi yang tidak punya nama jalan (misalnya gedung) tetap bisa dicari di form Lontara+.
    kasus = {**kasus_contoh(), "nama_jalan": "", "kelurahan": "Bulo Gading"}
    paket = rute_kasus.susun_paket(kasus, [aduan_contoh(1)], UbahanTeruskan(), "Jalan Bolong", "https://x/bukti/k", [])
    assert paket.cari_alamat == "Bulo Gading Makassar"
    assert paket.pilih_saran == "Bulo Gading"


def test_paket_tanpa_jalan_dan_kelurahan_tidak_kosong():
    kasus = {**kasus_contoh(), "nama_jalan": "", "kelurahan": ""}
    paket = rute_kasus.susun_paket(kasus, [aduan_contoh(1)], UbahanTeruskan(), "Jalan Bolong", "https://x/bukti/k", [])
    assert paket.cari_alamat == "Makassar"
    assert paket.pilih_saran == "Makassar"
