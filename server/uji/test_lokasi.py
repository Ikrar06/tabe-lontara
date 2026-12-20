"""Alamat 2 dan 3 (A3, T30, T35) dan pembaca jawaban Geocoding di geokode.py.

Geocoding diganti tiruan lewat geokode._ambil; tidak ada panggilan jaringan.
"""

import asyncio
import json

import pytest
from fastapi.testclient import TestClient

import geokode
import penjaga
from main import buat_app
from penjaga import PencatatLaju
from setelan import Setelan

ASAL_WEB = "https://contoh.web.app"
TOKEN_APP_CHECK_SAH = "token-app-check-sah"
KEPALA = {"X-Firebase-AppCheck": TOKEN_APP_CHECK_SAH, "content-type": "application/json"}


def komponen(nama: str, jenis: str, pendek: str | None = None) -> dict:
    return {"long_name": nama, "short_name": pendek or nama, "types": [jenis, "political"]}


def hasil_geocoding(lintang: float, bujur: float, kota: str = "Kota Makassar", **ubah) -> dict:
    dasar = {
        "geometry": {"location": {"lat": lintang, "lng": bujur}},
        "address_components": [
            {"long_name": "Jalan Sultan Alauddin", "short_name": "Jl. Sultan Alauddin", "types": ["route"]},
            komponen("Gunung Sari", "administrative_area_level_4"),
            komponen("Kecamatan Rappocini", "administrative_area_level_3"),
            komponen(kota, "administrative_area_level_2"),
            komponen("Sulawesi Selatan", "administrative_area_level_1"),
        ],
    }
    return {**dasar, **ubah}


class Geocoding:
    def __init__(self) -> None:
        self.jawaban: object = {"status": "OK", "results": [hasil_geocoding(-5.1611, 119.4362)]}
        self.permintaan: list[dict] = []
        self.gagal: Exception | None = None

    async def ambil(self, parameter: dict) -> object:
        self.permintaan.append(parameter)
        if self.gagal is not None:
            raise self.gagal
        return self.jawaban


@pytest.fixture
def geocoding(monkeypatch) -> Geocoding:
    tiruan = Geocoding()
    monkeypatch.setattr(geokode, "_ambil", tiruan.ambil)
    monkeypatch.setattr(geokode, "_tembolok", geokode._Tembolok())

    async def app_check(token: str) -> None:
        if token != TOKEN_APP_CHECK_SAH:
            raise ValueError("tidak sah")

    monkeypatch.setattr(penjaga, "_periksa_token_app_check", app_check)
    monkeypatch.setattr(penjaga, "_laju", PencatatLaju())
    return tiruan


@pytest.fixture
def klien_uji() -> TestClient:
    app = buat_app(Setelan(lingkungan="produksi", versi="a1b2c3d", app_check_wajib=True, asal_web_diizinkan=(ASAL_WEB,)))
    return TestClient(app, raise_server_exceptions=False)


def kirim(klien_uji, jalur: str, badan: object, kepala: dict | None = None):
    return klien_uji.post(jalur, content=json.dumps(badan), headers=KEPALA if kepala is None else kepala)


def cek_galat(jawaban, status: int, kode: str) -> None:
    assert jawaban.status_code == status, jawaban.text
    assert jawaban.json()["galat"]["kode"] == kode


# ---------------------------------------------------------------------------
# Alamat 2
# ---------------------------------------------------------------------------


def test_balik_sesuai_contoh_kontrak(geocoding, klien_uji):
    jawaban = kirim(klien_uji, "/api/lokasi/balik", {"lintang": -5.1611, "bujur": 119.4362})
    assert jawaban.status_code == 200, jawaban.text
    assert jawaban.json() == {
        "lintang": -5.1611,
        "bujur": 119.4362,
        "nama_jalan": "Jl. Sultan Alauddin",
        "kelurahan": "Gunung Sari",
        "kecamatan": "Rappocini",
        "di_makassar": True,
    }
    assert geocoding.permintaan[0]["latlng"] == "-5.161100,119.436200"


def test_balik_luar_makassar_tetap_200(geocoding, klien_uji):
    geocoding.jawaban = {"status": "OK", "results": [hasil_geocoding(-5.2, 119.47, kota="Kabupaten Gowa")]}
    jawaban = kirim(klien_uji, "/api/lokasi/balik", {"lintang": -5.2, "bujur": 119.47})
    assert jawaban.status_code == 200 and jawaban.json()["di_makassar"] is False


def test_balik_menggabungkan_isian_dari_beberapa_hasil(geocoding, klien_uji):
    jalan_saja = {"geometry": {"location": {"lat": -5.1, "lng": 119.4}}, "address_components": [{"long_name": "Jalan A", "short_name": "Jl. A", "types": ["route"]}]}
    wilayah = hasil_geocoding(-5.1, 119.4, address_components=[komponen("Maricaya", "administrative_area_level_4"), komponen("Kota Makassar", "administrative_area_level_2")])
    geocoding.jawaban = {"status": "OK", "results": [jalan_saja, wilayah]}
    isi = kirim(klien_uji, "/api/lokasi/balik", {"lintang": -5.1, "bujur": 119.4}).json()
    assert (isi["nama_jalan"], isi["kelurahan"], isi["kecamatan"], isi["di_makassar"]) == ("Jl. A", "Maricaya", "", True)


def test_balik_titik_kosong_dijawab_tanpa_nama(geocoding, klien_uji):
    geocoding.jawaban = {"status": "ZERO_RESULTS", "results": []}
    isi = kirim(klien_uji, "/api/lokasi/balik", {"lintang": -5.0, "bujur": 119.2}).json()
    assert isi["nama_jalan"] == "" and isi["di_makassar"] is False


def test_balik_memakai_tembolok_untuk_titik_berdekatan(geocoding, klien_uji):
    kirim(klien_uji, "/api/lokasi/balik", {"lintang": -5.16110, "bujur": 119.43620})
    isi = kirim(klien_uji, "/api/lokasi/balik", {"lintang": -5.16112, "bujur": 119.43621}).json()
    assert len(geocoding.permintaan) == 1
    assert isi["lintang"] == -5.16112, "titik yang dikembalikan tetap titik permintaan"


def test_titik_nol_ditolak(geocoding, klien_uji):
    cek_galat(kirim(klien_uji, "/api/lokasi/balik", {"lintang": 0, "bujur": 0}), 400, "masukan_tidak_sah")
    assert geocoding.permintaan == []


@pytest.mark.parametrize("badan", [{"lintang": 91, "bujur": 0}, {"lintang": "a", "bujur": 1}, {"lintang": -5.1}, {"lintang": -5.1, "bujur": 119.4, "x": 1}])
def test_titik_tidak_sah_400(geocoding, klien_uji, badan):
    assert kirim(klien_uji, "/api/lokasi/balik", badan).status_code == 400
    assert geocoding.permintaan == []


@pytest.mark.parametrize(
    "gagal",
    [geokode.GeokodeGagal("status_REQUEST_DENIED"), geokode.GeokodeGagal("kunci_kosong"), geokode.GeokodeGagal("ReadTimeout")],
)
def test_geocoding_gagal_503(geocoding, klien_uji, gagal):
    geocoding.gagal = gagal
    cek_galat(kirim(klien_uji, "/api/lokasi/balik", {"lintang": -5.1611, "bujur": 119.4362}), 503, "galat_server")


# ---------------------------------------------------------------------------
# Alamat 3
# ---------------------------------------------------------------------------


def test_cari_mengutamakan_makassar_dan_paling_tiga(geocoding, klien_uji):
    geocoding.jawaban = {
        "status": "OK",
        "results": [
            hasil_geocoding(-5.3, 119.5, kota="Kabupaten Gowa"),
            hasil_geocoding(-5.1552, 119.4188),
            hasil_geocoding(-5.15, 119.41),
            hasil_geocoding(-5.14, 119.40),
            {"geometry": {"location": {"lat": "rusak"}}},
        ],
    }
    jawaban = kirim(klien_uji, "/api/lokasi/cari", {"alamat": "  Jalan Veteran   Selatan dekat pasar "})
    assert jawaban.status_code == 200, jawaban.text
    hasil = jawaban.json()["hasil"]
    assert len(hasil) == 3 and all(h["di_makassar"] for h in hasil)
    permintaan = geocoding.permintaan[0]
    assert permintaan["address"] == "Jalan Veteran Selatan dekat pasar"
    assert permintaan["components"] == "country:ID" and permintaan["bounds"] == geokode.KOTAK_MAKASSAR


def test_cari_hasil_luar_makassar_tetap_diberikan(geocoding, klien_uji):
    geocoding.jawaban = {"status": "OK", "results": [hasil_geocoding(-5.3, 119.5, kota="Kabupaten Gowa")]}
    hasil = kirim(klien_uji, "/api/lokasi/cari", {"alamat": "Sungguminasa"}).json()["hasil"]
    assert len(hasil) == 1 and hasil[0]["di_makassar"] is False


def test_cari_tanpa_hasil_200_kosong(geocoding, klien_uji):
    geocoding.jawaban = {"status": "ZERO_RESULTS", "results": []}
    assert kirim(klien_uji, "/api/lokasi/cari", {"alamat": "tidak ada"}).json() == {"hasil": []}


@pytest.mark.parametrize("alamat", ["", "   "])
def test_cari_kosong_400(geocoding, klien_uji, alamat):
    assert kirim(klien_uji, "/api/lokasi/cari", {"alamat": alamat}).status_code == 400
    assert geocoding.permintaan == []


def test_cari_terlalu_panjang_400(geocoding, klien_uji):
    cek_galat(kirim(klien_uji, "/api/lokasi/cari", {"alamat": "a" * 201}), 400, "teks_terlalu_panjang")


def test_cari_gagal_503(geocoding, klien_uji):
    geocoding.gagal = geokode.GeokodeGagal("status_OVER_QUERY_LIMIT")
    cek_galat(kirim(klien_uji, "/api/lokasi/cari", {"alamat": "Pasar Terong"}), 503, "galat_server")


# ---------------------------------------------------------------------------
# Penjaga
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(("jalur", "badan"), [("/api/lokasi/balik", {"lintang": -5.16, "bujur": 119.43}), ("/api/lokasi/cari", {"alamat": "Losari"})])
def test_tanpa_app_check_401_tanpa_memanggil_geocoding(geocoding, klien_uji, jalur, badan):
    cek_galat(kirim(klien_uji, jalur, badan, {"content-type": "application/json"}), 401, "tidak_berhak")
    assert geocoding.permintaan == []


def test_batas_laju_30_per_10_menit_dipakai_bersama(geocoding, klien_uji):
    for i in range(15):
        assert kirim(klien_uji, "/api/lokasi/balik", {"lintang": -5.1 - i / 100, "bujur": 119.4}).status_code == 200
        assert kirim(klien_uji, "/api/lokasi/cari", {"alamat": f"Jalan {i}"}).status_code == 200
    cek_galat(kirim(klien_uji, "/api/lokasi/cari", {"alamat": "lagi"}), 429, "terlalu_sering")


def test_log_tanpa_alamat_dan_koordinat(capfd, geocoding):
    app = buat_app(Setelan(lingkungan="produksi", versi="a1b2c3d", app_check_wajib=True, asal_web_diizinkan=(ASAL_WEB,)))
    klien = TestClient(app)
    klien.post("/api/lokasi/cari", content=json.dumps({"alamat": "Rumah Pak Budi dekat masjid"}), headers=KEPALA)
    klien.post("/api/lokasi/balik", content=json.dumps({"lintang": -5.161111, "bujur": 119.436222}), headers=KEPALA)
    keluaran = capfd.readouterr()
    teks = keluaran.out + keluaran.err
    assert "geokode_cari" in teks and "geokode_balik" in teks
    for rahasia in ("Budi", "masjid", "-5.161111", "119.436222", TOKEN_APP_CHECK_SAH):
        assert rahasia not in teks


# ---------------------------------------------------------------------------
# geokode.py
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("isi", "sebab"),
    [({"status": "REQUEST_DENIED", "error_message": "kunci"}, "status_REQUEST_DENIED"), ("bukan kamus", "jawaban_rusak"), ({"status": "OK"}, "status_OK")],
)
def test_baca_jawaban_menolak_status_selain_ok(isi, sebab):
    with pytest.raises(geokode.GeokodeGagal) as galat:
        geokode.baca_jawaban(isi)
    assert str(galat.value) == sebab


def test_awalan_wilayah_dibuang_dan_panjang_dibatasi():
    hasil = hasil_geocoding(-5.1, 119.4)
    hasil["address_components"][1] = komponen("Kelurahan " + "x" * 200, "administrative_area_level_4")
    tempat = geokode.tempat_dari([hasil], -5.1, 119.4)
    assert tempat.kecamatan == "Rappocini"
    assert not tempat.kelurahan.lower().startswith("kelurahan") and len(tempat.kelurahan) <= geokode.PANJANG_NAMA_TEMPAT


def test_kunci_kosong_gagal_tanpa_jaringan(monkeypatch):
    monkeypatch.delenv("MAPS_API_KEY_SERVER", raising=False)
    with pytest.raises(geokode.GeokodeGagal, match="kunci_kosong"):
        asyncio.run(geokode._ambil({"latlng": "1,1"}))


def _tanpa_wilayah(lintang: float, bujur: float) -> dict:
    """Hasil cari untuk patokan (mis. pusat belanja): Google sering tanpa kelurahan dan kecamatan."""
    return {
        "geometry": {"location": {"lat": lintang, "lng": bujur}},
        "address_components": [
            {"long_name": "Jalan A. P. Pettarani", "short_name": "Jl. A. P. Pettarani", "types": ["route"]},
            komponen("Kota Makassar", "administrative_area_level_2"),
        ],
    }


def test_cari_melengkapi_wilayah_lewat_balik(geocoding, klien_uji, monkeypatch):
    async def ambil(parameter: dict) -> object:
        geocoding.permintaan.append(parameter)
        if "address" in parameter:
            return {"status": "OK", "results": [_tanpa_wilayah(-5.1553, 119.4363)]}
        return {"status": "OK", "results": [hasil_geocoding(-5.1553, 119.4363)]}

    monkeypatch.setattr(geokode, "_ambil", ambil)
    hasil = kirim(klien_uji, "/api/lokasi/cari", {"alamat": "Ramayana Pettarani"}).json()["hasil"]
    assert hasil[0]["nama_jalan"] == "Jl. A. P. Pettarani"
    assert hasil[0]["kelurahan"] == "Gunung Sari" and hasil[0]["kecamatan"] == "Rappocini"
    assert hasil[0]["lintang"] == -5.1553 and hasil[0]["bujur"] == 119.4363


def test_cari_tetap_berhasil_bila_balik_gagal(geocoding, klien_uji, monkeypatch):
    async def ambil(parameter: dict) -> object:
        if "address" in parameter:
            return {"status": "OK", "results": [_tanpa_wilayah(-5.1553, 119.4363)]}
        raise geokode.GeokodeGagal("http_500")

    monkeypatch.setattr(geokode, "_ambil", ambil)
    hasil = kirim(klien_uji, "/api/lokasi/cari", {"alamat": "Ramayana Pettarani"}).json()["hasil"]
    assert hasil[0]["nama_jalan"] == "Jl. A. P. Pettarani" and hasil[0]["kelurahan"] == ""
