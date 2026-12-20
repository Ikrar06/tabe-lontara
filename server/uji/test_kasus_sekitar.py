"""Alamat 7: POST /api/kasus-sekitar (fungsi cek_kasus_sekitar, lapis C).

Pencarian Firestore (agen.alat.cari_kandidat) diganti tiruan; penyaringnya diuji di test_pengolah.
"""

import json

import pytest
from fastapi.testclient import TestClient

import penjaga
from main import buat_app
from penjaga import PencatatLaju
from rute import kasus_sekitar as rute
from setelan import Setelan

ASAL_WEB = "https://contoh.web.app"
TOKEN = "token-app-check-sah"
KEPALA = {"X-Firebase-AppCheck": TOKEN, "content-type": "application/json"}
BADAN = {"lintang": -5.1611, "bujur": 119.4362, "kategori": "Jalan Bolong"}


def kasus(nomor: int, **ubah) -> dict:
    dasar = {
        "id_kasus": f"K-{nomor:03d}",
        "judul": f"Jalan berlubang {nomor}",
        "status": "diperiksa",
        "kategori": "Jalan Bolong",
        "jumlah_pelapor": 3,
        "titik": {"lintang": -5.1612, "bujur": 119.4363},
        "id_aduan": ["a_1"],
        "ringkasan": "rahasia petugas",
    }
    return {**dasar, **ubah}


class Pencari:
    def __init__(self) -> None:
        self.hasil: list[tuple[dict, float]] = [(kasus(31), 42.4)]
        self.diminta: list[tuple] = []
        self.gagal = False

    async def cari(self, lintang: float, bujur: float, kategori: set[str]):
        self.diminta.append((lintang, bujur, kategori))
        if self.gagal:
            raise RuntimeError("firestore")
        return self.hasil


@pytest.fixture
def pencari(monkeypatch) -> Pencari:
    tiruan = Pencari()
    monkeypatch.setattr(rute, "cari_kandidat", tiruan.cari)

    async def app_check(token: str) -> None:
        if token != TOKEN:
            raise ValueError("tidak sah")

    monkeypatch.setattr(penjaga, "_periksa_token_app_check", app_check)
    monkeypatch.setattr(penjaga, "_laju", PencatatLaju())
    return tiruan


@pytest.fixture
def klien() -> TestClient:
    app = buat_app(Setelan(lingkungan="produksi", versi="a1b2c3d", app_check_wajib=True, asal_web_diizinkan=(ASAL_WEB,)))
    return TestClient(app, raise_server_exceptions=False)


def kirim(klien: TestClient, badan: object, kepala: dict | None = None):
    return klien.post("/api/kasus-sekitar", content=json.dumps(badan), headers=KEPALA if kepala is None else kepala)


def test_sesuai_contoh_kontrak_tanpa_isian_lain(pencari: Pencari, klien: TestClient) -> None:
    jawaban = kirim(klien, BADAN)
    assert jawaban.status_code == 200, jawaban.text
    assert jawaban.json() == {
        "hasil": [{"id_kasus": "K-031", "judul": "Jalan berlubang 31", "status": "diperiksa", "jumlah_pelapor": 3, "jarak_m": 50}]
    }
    # Titik dibulatkan ke kisi sekitar 110 m sebelum mencari, supaya jawaban tidak bisa dipakai
    # untuk mentrilaterasi lokasi kasus.
    assert pencari.diminta == [(-5.161, 119.436, {"Jalan Bolong"})]


def test_paling_banyak_tiga(pencari: Pencari, klien: TestClient) -> None:
    pencari.hasil = [(kasus(n), float(n)) for n in range(1, 6)]
    assert [k["id_kasus"] for k in kirim(klien, BADAN).json()["hasil"]] == ["K-001", "K-002", "K-003"]


def test_kasus_rusak_dilewati(pencari: Pencari, klien: TestClient) -> None:
    pencari.hasil = [(kasus(1, judul=None), 5.0), (kasus(2, status="selesai"), 6.0), (kasus(3), 7.0)]
    assert [k["id_kasus"] for k in kirim(klien, BADAN).json()["hasil"]] == ["K-003"]


def test_kategori_asing_400(pencari: Pencari, klien: TestClient) -> None:
    jawaban = kirim(klien, {**BADAN, "kategori": "Jalan Rusak Parah"})
    assert jawaban.status_code == 400
    assert jawaban.json()["galat"]["kode"] == "kategori_tidak_dikenal"
    assert pencari.diminta == []


@pytest.mark.parametrize("ubah", [{"lintang": 0, "bujur": 0}, {"lintang": 95}, {"isian_asing": 1}])
def test_masukan_tidak_sah_400(pencari: Pencari, klien: TestClient, ubah: dict) -> None:
    assert kirim(klien, {**BADAN, **ubah}).status_code == 400
    assert pencari.diminta == []


def test_tanpa_app_check_401(pencari: Pencari, klien: TestClient) -> None:
    assert kirim(klien, BADAN, {"content-type": "application/json"}).status_code == 401


def test_batas_laju(pencari: Pencari, klien: TestClient) -> None:
    kode = [kirim(klien, BADAN).status_code for _ in range(rute.BATAS_PER_IP + 1)]
    assert kode[-1] == 429 and set(kode[:-1]) == {200}


def test_firestore_gagal_503(pencari: Pencari, klien: TestClient) -> None:
    pencari.gagal = True
    assert kirim(klien, BADAN).status_code == 503


def test_jarak_dijawab_berpita(pencari: Pencari, klien: TestClient) -> None:
    pencari.hasil = [(kasus(1), 12.0), (kasus(2), 49.9), (kasus(3), 73.0)]
    assert [k["jarak_m"] for k in kirim(klien, BADAN).json()["hasil"]] == [50, 50, 100]


def test_geseran_kecil_titik_tidak_mengubah_permintaan(pencari: Pencari, klien: TestClient) -> None:
    kirim(klien, BADAN)
    kirim(klien, {**BADAN, "lintang": -5.16104, "bujur": 119.43618})
    assert pencari.diminta[0] == pencari.diminta[1]


def test_kategori_tersembunyi_tidak_dijawab(pencari: Pencari, klien: TestClient) -> None:
    jawaban = kirim(klien, {**BADAN, "kategori": "Kekerasan Perempuan/Anak/KDRT"})
    assert jawaban.status_code == 200
    assert jawaban.json() == {"hasil": []}
    assert pencari.diminta == []
