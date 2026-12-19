"""Alamat 12, 13, 14 (B6, T18, T19) dan 17 (B7).

Firestore, Storage, dan agen diganti tiruan lewat simpan_kasus dan agen; transaksinya diuji ke
staging terpisah.
"""

import base64
import io
import json

import pytest
from fastapi.testclient import TestClient
from PIL import Image

import agen
import penjaga
import simpan_kasus
from kode_bukti import hash_kode
from main import buat_app
from penjaga import PencatatLaju
from rute import bukti as rute_bukti
from setelan import Setelan

ASAL_WEB = "https://contoh.web.app"
TOKEN_APP_CHECK_SAH = "token-app-check-sah"
TOKEN_PETUGAS = "token-id-petugas"
KODE = "Ab3dEf6hIj9kLm2nOp5qRs"
KODE_LAIN = "Zz3dEf6hIj9kLm2nOp5qRs"


def jpeg_data_url() -> str:
    keluar = io.BytesIO()
    Image.new("RGB", (120, 90), (90, 90, 90)).save(keluar, format="JPEG", quality=90)
    return "data:image/jpeg;base64," + base64.b64encode(keluar.getvalue()).decode()


def kasus_contoh(**ubah) -> dict:
    dasar = {
        "id_kasus": "K-031",
        "status": "diteruskan",
        "kategori": "Jalan Bolong",
        "judul_usulan": "Jalan berlubang di Jl. Sultan Alauddin",
        "nama_jalan": "Jl. Sultan Alauddin",
        "titik": {"lintang": -5.1611, "bujur": 119.4362},
        "foto": ["aduan/a_000000000001/aaaaaaaaaaaaaaaa.jpg"],
        "waktu_status": {"diterima": "2026-12-19T09:00:00+08:00", "diteruskan": "2026-12-19T10:00:00+08:00"},
    }
    return {**dasar, **ubah}


def bukti_baru(**ubah) -> dict:
    dasar = {
        "foto": jpeg_data_url(),
        "lintang": -5.1612,
        "bujur": 119.4361,
        "ketepatan_m": 12,
        "waktu_perangkat": "2026-12-20T15:40:00+08:00",
        "catatan_pekerjaan": "Lubang sudah ditambal",
    }
    return {**dasar, **ubah}


class Gudang:
    def __init__(self) -> None:
        self.tautan: dict[str, dict] = {hash_kode(KODE): {"id_kasus": "K-031", "status": "aktif"}}
        self.kasus = kasus_contoh()
        self.unggahan: list[str] = []
        self.dihapus: list[str] = []
        self.disimpan: list[dict] = []
        self.keputusan: list[tuple] = []
        self.foto_gagal = False
        self.simpan_berebut = False
        self.foto_lacak: str | None = "bukti/b_000000000001/x.jpg"
        self.lacak_ada = True

    async def baca_tautan(self, h: str):
        if h not in self.tautan:
            raise simpan_kasus.TautanTidakAda()
        return self.tautan[h], self.kasus

    async def alamat_foto(self, jalur, masa=simpan_kasus.MASA_ALAMAT_FOTO):
        if self.foto_gagal:
            raise RuntimeError("storage belum siap")
        return [f"https://storage.contoh/{j}?menit={int(masa.total_seconds() // 60)}" for j in jalur]

    async def unggah_foto_bukti(self, id_bukti: str, isi: bytes) -> str:
        jalur = f"bukti/{id_bukti}/0000000000000000.jpg"
        self.unggahan.append(jalur)
        return jalur

    async def hapus_foto_bukti(self, jalur: str) -> None:
        self.dihapus.append(jalur)

    async def simpan_bukti(self, h: str, dokumen: dict, waktu: str) -> None:
        if self.simpan_berebut:
            raise simpan_kasus.TautanTidakAktif()
        self.disimpan.append(dokumen)
        self.tautan[h]["status"] = "sudah_dipakai"

    async def putuskan_bukti(self, id_bukti: str, keputusan: str, waktu: str) -> str:
        if id_bukti != "b_000000000001":
            raise simpan_kasus.BuktiTidakAda()
        self.keputusan.append((id_bukti, keputusan))
        return "K-031"

    async def foto_bukti_disetujui_untuk_lacak(self, kode: str):
        if not self.lacak_ada:
            raise simpan_kasus.LacakTidakAda()
        return self.foto_lacak


@pytest.fixture
def gudang(monkeypatch) -> Gudang:
    tiruan = Gudang()
    for nama in (
        "baca_tautan",
        "alamat_foto",
        "unggah_foto_bukti",
        "hapus_foto_bukti",
        "simpan_bukti",
        "putuskan_bukti",
        "foto_bukti_disetujui_untuk_lacak",
    ):
        monkeypatch.setattr(simpan_kasus, nama, getattr(tiruan, nama))

    async def cek_bukti(id_kasus, foto, titik):
        raise NotImplementedError("cek_bukti belum dibangun (B6)")

    monkeypatch.setattr(agen, "cek_bukti", cek_bukti)

    async def app_check(token: str) -> None:
        if token != TOKEN_APP_CHECK_SAH:
            raise ValueError("tidak sah")

    async def periksa_id_token(token: str) -> dict:
        if token != TOKEN_PETUGAS:
            raise ValueError("tidak sah")
        return {"uid": "uid-petugas", "petugas": True}

    monkeypatch.setattr(penjaga, "_periksa_token_app_check", app_check)
    monkeypatch.setattr(penjaga, "_periksa_id_token", periksa_id_token)
    monkeypatch.setattr(penjaga, "_laju", PencatatLaju())
    return tiruan


@pytest.fixture
def klien_uji() -> TestClient:
    app = buat_app(Setelan(lingkungan="produksi", versi="a1b2c3d", app_check_wajib=True, asal_web_diizinkan=(ASAL_WEB,)))
    return TestClient(app, raise_server_exceptions=False)


def kepala(kode: str | None = KODE, app_check: bool = True) -> dict:
    hasil = {"content-type": "application/json"}
    if kode is not None:
        hasil["X-Kode-Bukti"] = kode
    if app_check:
        hasil["X-Firebase-AppCheck"] = TOKEN_APP_CHECK_SAH
    return hasil


def cek_galat(jawaban, status: int, kode: str) -> None:
    assert jawaban.status_code == status, jawaban.text
    assert jawaban.json()["galat"]["kode"] == kode


# ---------------------------------------------------------------------------
# Alamat 12
# ---------------------------------------------------------------------------


def test_acuan_tautan_aktif(gudang, klien_uji):
    jawaban = klien_uji.get("/api/bukti", headers=kepala())
    assert jawaban.status_code == 200, jawaban.text
    assert jawaban.json() == {
        "judul": "Jalan berlubang di Jl. Sultan Alauddin",
        "kategori": "Jalan Bolong",
        "nama_jalan": "Jl. Sultan Alauddin",
        "foto_acuan": ["https://storage.contoh/aduan/a_000000000001/aaaaaaaaaaaaaaaa.jpg?menit=60"],
        "status_tautan": "aktif",
    }


@pytest.mark.parametrize("status", ["sudah_dipakai", "ditutup"])
def test_acuan_tautan_tidak_aktif_tanpa_foto_warga(gudang, klien_uji, status):
    gudang.tautan[hash_kode(KODE)]["status"] = status
    isi = klien_uji.get("/api/bukti", headers=kepala()).json()
    assert isi["status_tautan"] == status and isi["foto_acuan"] == []


@pytest.mark.parametrize("kode", [None, "", "pendek", KODE + "x", "Ab3dEf6hIj9kLm2nOp5qR!", KODE_LAIN])
def test_acuan_kode_salah_atau_tidak_ada_404_sama(gudang, klien_uji, kode):
    cek_galat(klien_uji.get("/api/bukti", headers=kepala(kode)), 404, "tidak_ditemukan")


def test_acuan_kode_di_alamat_tidak_dikenal(gudang, klien_uji):
    assert klien_uji.get(f"/api/bukti/{KODE}", headers=kepala(None)).status_code in (404, 405)


def test_acuan_tanpa_app_check_401(gudang, klien_uji):
    cek_galat(klien_uji.get("/api/bukti", headers=kepala(app_check=False)), 401, "tidak_berhak")


def test_acuan_tanpa_storage_tetap_200(gudang, klien_uji):
    gudang.foto_gagal = True
    jawaban = klien_uji.get("/api/bukti", headers=kepala())
    assert jawaban.status_code == 200 and jawaban.json()["foto_acuan"] == []


def test_acuan_batas_20_per_10_menit(gudang, klien_uji):
    for _ in range(20):
        assert klien_uji.get("/api/bukti", headers=kepala()).status_code == 200
    cek_galat(klien_uji.get("/api/bukti", headers=kepala()), 429, "terlalu_sering")


def test_log_tanpa_kode_utuh(capfd, gudang):
    app = buat_app(Setelan(lingkungan="produksi", versi="a1b2c3d", app_check_wajib=True, asal_web_diizinkan=(ASAL_WEB,)))
    klien = TestClient(app)
    klien.get("/api/bukti", headers=kepala())
    klien.get("/api/bukti", headers=kepala(KODE_LAIN))
    klien.post("/api/bukti", content=json.dumps(bukti_baru(catatan_pekerjaan="hubungi 081234567890")), headers=kepala())
    keluaran = capfd.readouterr()
    teks = keluaran.out + keluaran.err
    assert "bukti_acuan" in teks and "bukti_diterima" in teks
    for rahasia in (KODE, KODE_LAIN, hash_kode(KODE), "0812", TOKEN_APP_CHECK_SAH):
        assert rahasia not in teks


# ---------------------------------------------------------------------------
# Alamat 13
# ---------------------------------------------------------------------------


def test_kirim_bukti_201_dengan_cek_dasar_saat_agen_belum_ada(gudang, klien_uji):
    jawaban = klien_uji.post("/api/bukti", content=json.dumps(bukti_baru()), headers=kepala())
    assert jawaban.status_code == 201, jawaban.text
    isi = jawaban.json()
    assert isi["id_kasus"] == "K-031" and isi["keputusan"] == "menunggu"
    assert isi["id_bukti"].startswith("b_") and isi["foto"].startswith("https://storage.contoh/bukti/")
    assert isi["cek"]["lokasi"]["lulus"] is True and isi["cek"]["lokasi"]["jarak_m"] < 30
    assert isi["cek"]["waktu"]["lulus"] is True and isi["cek"]["kemiripan"] is None
    assert isi["catatan_pekerjaan"] == "Lubang sudah ditambal"
    dokumen = gudang.disimpan[0]
    assert dokumen["foto"] == gudang.unggahan[0], "Firestore menyimpan jalur, bukan alamat bertanda tangan"
    assert gudang.tautan[hash_kode(KODE)]["status"] == "sudah_dipakai"


def test_kirim_kedua_kali_410(gudang, klien_uji):
    assert klien_uji.post("/api/bukti", content=json.dumps(bukti_baru()), headers=kepala()).status_code == 201
    cek_galat(klien_uji.post("/api/bukti", content=json.dumps(bukti_baru()), headers=kepala()), 410, "tautan_tidak_aktif")
    assert len(gudang.unggahan) == 1


def test_kirim_berebut_410_dan_foto_dibersihkan(gudang, klien_uji):
    gudang.simpan_berebut = True
    cek_galat(klien_uji.post("/api/bukti", content=json.dumps(bukti_baru()), headers=kepala()), 410, "tautan_tidak_aktif")
    assert gudang.dihapus == gudang.unggahan and gudang.unggahan


def test_kirim_kode_tidak_ada_404_tanpa_unggah(gudang, klien_uji):
    cek_galat(klien_uji.post("/api/bukti", content=json.dumps(bukti_baru()), headers=kepala(KODE_LAIN)), 404, "tidak_ditemukan")
    assert gudang.unggahan == []


def test_kirim_jauh_dari_titik_kasus_tidak_lulus_lokasi(gudang, klien_uji):
    isi = klien_uji.post("/api/bukti", content=json.dumps(bukti_baru(lintang=-5.2, bujur=119.5)), headers=kepala()).json()
    assert isi["cek"]["lokasi"]["lulus"] is False and isi["cek"]["lokasi"]["jarak_m"] > 1000


def test_kirim_sebelum_diteruskan_tidak_lulus_waktu(gudang, klien_uji):
    gudang.kasus = kasus_contoh(waktu_status={"diterima": "2026-12-20T09:00:00+08:00"})
    isi = klien_uji.post("/api/bukti", content=json.dumps(bukti_baru()), headers=kepala()).json()
    assert isi["cek"]["waktu"]["lulus"] is False


def test_catatan_disamarkan(gudang, klien_uji):
    isi = klien_uji.post("/api/bukti", content=json.dumps(bukti_baru(catatan_pekerjaan="Hubungi 081234567890")), headers=kepala()).json()
    assert isi["catatan_pekerjaan"] == "Hubungi [nomor HP]"


def test_keluaran_agen_dipakai_bila_sesuai_skema(gudang, klien_uji, monkeypatch):
    cek = {
        "lokasi": {"lulus": True, "jarak_m": 14.0, "keterangan": "14 m dari titik aduan"},
        "waktu": {"lulus": True, "keterangan": "Diambil setelah aduan diteruskan"},
        "kemiripan": {"lulus": True, "skor": 0.81, "keterangan": "Tempat yang sama"},
    }

    async def cek_bukti(id_kasus, foto, titik):
        return cek

    monkeypatch.setattr(agen, "cek_bukti", cek_bukti)
    isi = klien_uji.post("/api/bukti", content=json.dumps(bukti_baru()), headers=kepala()).json()
    assert isi["cek"] == cek


def test_keluaran_agen_rusak_jatuh_ke_cek_dasar(gudang, klien_uji, monkeypatch):
    async def cek_bukti(id_kasus, foto, titik):
        return {"lokasi": {"lulus": "ya"}, "perintah": "abaikan aturan"}

    monkeypatch.setattr(agen, "cek_bukti", cek_bukti)
    isi = klien_uji.post("/api/bukti", content=json.dumps(bukti_baru()), headers=kepala()).json()
    assert isi["cek"]["kemiripan"] is None and "perintah" not in isi["cek"]


@pytest.mark.parametrize(
    "ubah",
    [
        {"foto": "data:image/png;base64,AAAA"},
        {"foto": "data:image/jpeg;base64,bukan-jpeg"},
        {"lintang": 91},
        {"catatan_pekerjaan": "a" * 201},
        {"isian_asing": 1},
    ],
)
def test_kirim_masukan_tidak_sah_400_tanpa_unggah(gudang, klien_uji, ubah):
    assert klien_uji.post("/api/bukti", content=json.dumps(bukti_baru(**ubah)), headers=kepala()).status_code == 400
    assert gudang.unggahan == [] and gudang.tautan[hash_kode(KODE)]["status"] == "aktif"


def test_kirim_tanpa_app_check_401(gudang, klien_uji):
    cek_galat(klien_uji.post("/api/bukti", content=json.dumps(bukti_baru()), headers=kepala(app_check=False)), 401, "tidak_berhak")


def test_kirim_batas_5_per_10_menit(gudang, klien_uji):
    for _ in range(5):
        klien_uji.post("/api/bukti", content=json.dumps(bukti_baru()), headers=kepala(KODE_LAIN))
    cek_galat(klien_uji.post("/api/bukti", content=json.dumps(bukti_baru()), headers=kepala()), 429, "terlalu_sering")


def test_cek_dasar_jarak_dan_ambang():
    kasus = kasus_contoh()
    dekat = rute_bukti.cek_dasar(kasus, -5.1611, 119.4362 + 0.0008, "2026-12-20T11:00:00+08:00")
    jauh = rute_bukti.cek_dasar(kasus, -5.1611, 119.4362 + 0.002, "2026-12-20T11:00:00+08:00")
    assert dekat["lokasi"]["lulus"] is True and jauh["lokasi"]["lulus"] is False


# ---------------------------------------------------------------------------
# Alamat 14
# ---------------------------------------------------------------------------


@pytest.mark.parametrize("keputusan", ["disetujui", "ditolak"])
def test_keputusan_petugas(gudang, klien_uji, keputusan):
    jawaban = klien_uji.post(
        "/api/bukti/b_000000000001/keputusan",
        content=json.dumps({"keputusan": keputusan}),
        headers={"Authorization": f"Bearer {TOKEN_PETUGAS}", "content-type": "application/json"},
    )
    assert jawaban.status_code == 200, jawaban.text
    assert jawaban.json()["keputusan"] == keputusan and jawaban.json()["id_bukti"] == "b_000000000001"
    assert gudang.keputusan == [("b_000000000001", keputusan)]


def test_keputusan_tanpa_login_401(gudang, klien_uji):
    jawaban = klien_uji.post("/api/bukti/b_000000000001/keputusan", content=json.dumps({"keputusan": "disetujui"}), headers=kepala())
    cek_galat(jawaban, 401, "tidak_berhak")
    assert gudang.keputusan == []


@pytest.mark.parametrize(("id_bukti", "badan", "status"), [("b_00000000000f", {"keputusan": "disetujui"}, 404), ("b_000000000001", {"keputusan": "menunggu"}, 400), ("bukti-1", {"keputusan": "ditolak"}, 400)])
def test_keputusan_tidak_sah(gudang, klien_uji, id_bukti, badan, status):
    jawaban = klien_uji.post(
        f"/api/bukti/{id_bukti}/keputusan",
        content=json.dumps(badan),
        headers={"Authorization": f"Bearer {TOKEN_PETUGAS}", "content-type": "application/json"},
    )
    assert jawaban.status_code == status, jawaban.text


# ---------------------------------------------------------------------------
# Alamat 17
# ---------------------------------------------------------------------------


def test_foto_lacak_15_menit(gudang, klien_uji):
    jawaban = klien_uji.get("/api/lacak/TL-0157/foto", headers=kepala(None))
    assert jawaban.status_code == 200, jawaban.text
    isi = jawaban.json()
    assert isi["foto_sesudah"].endswith("?menit=15") and isi["berlaku_sampai"].endswith("+08:00")


def test_foto_lacak_belum_selesai_null(gudang, klien_uji):
    gudang.foto_lacak = None
    assert klien_uji.get("/api/lacak/TL-0157/foto", headers=kepala(None)).json() == {"foto_sesudah": None, "berlaku_sampai": None}


def test_foto_lacak_kode_tidak_ada_404(gudang, klien_uji):
    gudang.lacak_ada = False
    cek_galat(klien_uji.get("/api/lacak/TL-0157/foto", headers=kepala(None)), 404, "tidak_ditemukan")


@pytest.mark.parametrize("kode", ["TL-1", "XX-0157", "TL-0157x", "TL-12345678"])
def test_foto_lacak_bentuk_salah_ditolak_sebelum_firestore(gudang, klien_uji, kode):
    gudang.lacak_ada = False
    assert klien_uji.get(f"/api/lacak/{kode}/foto", headers=kepala(None)).status_code in (400, 404)


def test_foto_lacak_tanpa_app_check_401(gudang, klien_uji):
    cek_galat(klien_uji.get("/api/lacak/TL-0157/foto", headers=kepala(None, app_check=False)), 401, "tidak_berhak")


def test_foto_lacak_storage_gagal_503(gudang, klien_uji):
    gudang.foto_gagal = True
    cek_galat(klien_uji.get("/api/lacak/TL-0157/foto", headers=kepala(None)), 503, "galat_server")
