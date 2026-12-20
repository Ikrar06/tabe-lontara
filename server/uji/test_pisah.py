"""Alamat 11: pisah aduan dari kasus gabungan (C8).

`rencana_pisah` diuji sebagai fungsi murni; rutenya diuji dengan tiruan simpan_kasus.
Transaksinya diuji ke Firestore staging terpisah.
"""

import json

import pytest
from fastapi.testclient import TestClient

import penjaga
import simpan_kasus
from main import buat_app
from model import Kasus
from penjaga import PencatatLaju
from setelan import Setelan

TOKEN_PETUGAS = "token-id-petugas"
TOKEN_WARGA = "token-id-warga"
KEPALA = {"Authorization": f"Bearer {TOKEN_PETUGAS}", "content-type": "application/json"}
WAKTU = "2026-12-20T10:00:00+08:00"


def aduan(nomor: int, **ubah) -> dict:
    dasar = {
        "id_aduan": f"a_{nomor:012x}",
        "kode_lacak": f"TL-{nomor:04d}",
        "id_kasus": "K-031",
        "judul": f"Aduan nomor {nomor}",
        "detail": "Ada lubang besar",
        "kategori": "Jalan Bolong",
        "detail_alamat": "depan minimarket",
        "lokasi": {"lintang": -5.16 - nomor / 1000, "bujur": 119.43, "sumber": "gps"},
        "geohash": f"qqu5vk{nomor}",
        "foto": [f"aduan/a_{nomor:012x}/1.jpg"],
        "kontak_pelapor": "081234567890",
        "waktu": f"2026-12-20T09:0{nomor}:00+08:00",
    }
    return {**dasar, **ubah}


def kasus(**ubah) -> dict:
    daftar = [aduan(1), aduan(2), aduan(3)]
    dasar = {
        "id_kasus": "K-031",
        "status": "diteruskan",
        "kategori": "Jalan Bolong",
        "judul_usulan": "Aduan nomor 1",
        "kategori_usulan": "Jalan Bolong",
        "titik": {"lintang": -5.161, "bujur": 119.43},
        "geohash": "qqu5vk1",
        "nama_jalan": "Jl. Sultan Alauddin",
        "kelurahan": "Gunung Sari",
        "kecamatan": "Rappocini",
        "jumlah_pelapor": 3,
        "id_aduan": [a["id_aduan"] for a in daftar],
        "tingkat_mendesak": "tinggi",
        "alasan_mendesak": "Lubang di jalur ramai",
        "foto": [f for a in daftar for f in a["foto"]],
        "nomor_tiket_lontara": "LTR-1",
        "waktu_dibuat": "2026-12-20T09:01:00+08:00",
        "waktu_diubah": "2026-12-20T09:30:00+08:00",
        "waktu_status": {"diterima": "2026-12-20T09:01:00+08:00", "diteruskan": "2026-12-20T09:30:00+08:00"},
    }
    return {**dasar, **ubah}


def semua_aduan() -> list[dict]:
    return [aduan(1), aduan(2), aduan(3)]


# ---------------------------------------------------------------------------
# rencana_pisah (fungsi murni)
# ---------------------------------------------------------------------------


def test_kasus_baru_dari_aduan_yang_dipisah():
    r = simpan_kasus.rencana_pisah(kasus(), semua_aduan(), "a_000000000002", "K-032", WAKTU)

    baru = r.kasus_baru
    Kasus.model_validate(baru)
    assert baru["id_kasus"] == "K-032"
    assert baru["status"] == "diterima"
    assert baru["id_aduan"] == ["a_000000000002"]
    assert baru["jumlah_pelapor"] == 1
    assert baru["foto"] == ["aduan/a_000000000002/1.jpg"]
    assert baru["judul_usulan"] == "Aduan nomor 2"
    assert baru["titik"] == {"lintang": aduan(2)["lokasi"]["lintang"], "bujur": 119.43}
    assert baru["geohash"] == "qqu5vk2"
    assert baru["waktu_status"] == {"diterima": "2026-12-20T09:02:00+08:00"}
    assert baru["tanpa_saran_agen"] is True
    # Wilayah aduan kosong: pakai wilayah kasus lama (aduan digabung karena berdekatan).
    assert baru["nama_jalan"] == "Jl. Sultan Alauddin"
    for isian in ("nomor_tiket_lontara", "tingkat_mendesak", "alasan_mendesak", "kontak_pelapor"):
        assert isian not in baru


def test_wilayah_aduan_dipakai_bila_ada():
    daftar = semua_aduan()
    daftar[1]["lokasi"] |= {"nama_jalan": "Jl. Hertasning", "kelurahan": "Tidung", "kecamatan": "Rappocini"}
    r = simpan_kasus.rencana_pisah(kasus(), daftar, "a_000000000002", "K-032", WAKTU)
    assert (r.kasus_baru["nama_jalan"], r.kasus_baru["kelurahan"]) == ("Jl. Hertasning", "Tidung")


def test_kasus_lama_kehilangan_aduan_dan_fotonya():
    r = simpan_kasus.rencana_pisah(kasus(), semua_aduan(), "a_000000000002", "K-032", WAKTU)

    assert r.ubah_kasus_lama["id_aduan"] == ["a_000000000001", "a_000000000003"]
    assert r.ubah_kasus_lama["jumlah_pelapor"] == 2
    assert r.ubah_kasus_lama["foto"] == ["aduan/a_000000000001/1.jpg", "aduan/a_000000000003/1.jpg"]
    assert r.ubah_kasus_lama["waktu_diubah"] == WAKTU
    # Aduan pertama tetap: judul dan titik kasus lama tidak berubah.
    assert "judul_usulan" not in r.ubah_kasus_lama
    assert "titik" not in r.ubah_kasus_lama


def test_aduan_pertama_dipisah_judul_dan_titik_pindah_ke_aduan_berikutnya():
    r = simpan_kasus.rencana_pisah(kasus(), semua_aduan(), "a_000000000001", "K-032", WAKTU)

    assert r.ubah_kasus_lama["judul_usulan"] == "Aduan nomor 2"
    assert r.ubah_kasus_lama["titik"] == {"lintang": aduan(2)["lokasi"]["lintang"], "bujur": 119.43}
    assert r.ubah_kasus_lama["geohash"] == "qqu5vk2"


def test_lacak_pelapor_dipisah_dan_pelapor_lain():
    r = simpan_kasus.rencana_pisah(kasus(), semua_aduan(), "a_000000000002", "K-032", WAKTU)

    assert r.kode_dipisah == "TL-0002"
    assert r.ubah_lacak_dipisah == {
        "jumlah_pelapor": 1,
        "status": "diterima",
        "waktu_status": {"diterima": "2026-12-20T09:02:00+08:00"},
    }
    assert r.kode_lain == ["TL-0001", "TL-0003"]
    assert r.jumlah_lama == 2


def test_aduan_bukan_bagian_kasus_ditolak():
    with pytest.raises(simpan_kasus.PisahTidakBisa):
        simpan_kasus.rencana_pisah(kasus(), semua_aduan(), "a_0000000000ff", "K-032", WAKTU)


def test_kasus_satu_aduan_ditolak():
    satu = kasus(id_aduan=["a_000000000001"], jumlah_pelapor=1)
    with pytest.raises(simpan_kasus.PisahTidakBisa):
        simpan_kasus.rencana_pisah(satu, [aduan(1)], "a_000000000001", "K-032", WAKTU)


def test_kasus_selesai_ditolak():
    with pytest.raises(simpan_kasus.PisahTidakBisa):
        simpan_kasus.rencana_pisah(kasus(status="selesai"), semua_aduan(), "a_000000000002", "K-032", WAKTU)


def test_dokumen_aduan_hilang_ditolak():
    with pytest.raises(simpan_kasus.PisahTidakBisa):
        simpan_kasus.rencana_pisah(kasus(), [aduan(1), aduan(3)], "a_000000000002", "K-032", WAKTU)


def test_nomor_kasus_melewati_rentang_contoh():
    assert simpan_kasus.nomor_kasus_berikut(31) == 32
    assert simpan_kasus.nomor_kasus_berikut(8999) == 10000


# ---------------------------------------------------------------------------
# Rute
# ---------------------------------------------------------------------------


class Gudang:
    def __init__(self) -> None:
        self.panggilan: list[tuple] = []
        self.galat: Exception | None = None

    async def pisah_aduan(self, id_kasus: str, id_aduan: str, waktu: str) -> str:
        if self.galat:
            raise self.galat
        self.panggilan.append((id_kasus, id_aduan, waktu))
        return "K-032"


@pytest.fixture
def gudang(monkeypatch) -> Gudang:
    tiruan = Gudang()
    monkeypatch.setattr(simpan_kasus, "pisah_aduan", tiruan.pisah_aduan)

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
    app = buat_app(Setelan(lingkungan="produksi", versi="a1b2c3d", app_check_wajib=True, asal_web_diizinkan=("https://contoh.web.app",)))
    return TestClient(app, raise_server_exceptions=False)


def kirim(klien_uji, badan: object, kepala: dict | None = None, jalur: str = "/api/kasus/K-031/pisah"):
    return klien_uji.post(jalur, content=json.dumps(badan), headers=KEPALA if kepala is None else kepala)


def test_pisah_berhasil(gudang, klien_uji):
    jawaban = kirim(klien_uji, {"id_aduan": "a_000000000002"})
    assert jawaban.status_code == 200, jawaban.text
    assert jawaban.json() == {"id_kasus_baru": "K-032"}
    assert gudang.panggilan[0][:2] == ("K-031", "a_000000000002")
    assert gudang.panggilan[0][2].endswith("+08:00")


def test_tanpa_token_401(gudang, klien_uji):
    jawaban = kirim(klien_uji, {"id_aduan": "a_000000000002"}, {"content-type": "application/json"})
    assert jawaban.status_code == 401
    assert gudang.panggilan == []


def test_tanpa_klaim_petugas_403(gudang, klien_uji):
    kepala = {**KEPALA, "Authorization": f"Bearer {TOKEN_WARGA}"}
    assert kirim(klien_uji, {"id_aduan": "a_000000000002"}, kepala).status_code == 403
    assert gudang.panggilan == []


@pytest.mark.parametrize("badan", [{}, {"id_aduan": "bukan id"}, {"id_aduan": "a_000000000002", "lain": 1}])
def test_badan_tidak_sah_400(gudang, klien_uji, badan):
    jawaban = kirim(klien_uji, badan)
    assert jawaban.status_code == 400
    assert jawaban.json()["galat"]["kode"] == "masukan_tidak_sah"


def test_id_kasus_salah_bentuk_ditolak(gudang, klien_uji):
    assert kirim(klien_uji, {"id_aduan": "a_000000000002"}, jalur="/api/kasus/..%2Fx/pisah").status_code in (400, 404)
    assert gudang.panggilan == []


def test_kasus_tidak_ada_404(gudang, klien_uji):
    gudang.galat = simpan_kasus.KasusTidakAda("K-031")
    jawaban = kirim(klien_uji, {"id_aduan": "a_000000000002"})
    assert jawaban.status_code == 404
    assert jawaban.json()["galat"]["kode"] == "tidak_ditemukan"


def test_tidak_bisa_dipisah_400_dengan_pesan(gudang, klien_uji):
    gudang.galat = simpan_kasus.PisahTidakBisa("Kasus ini tinggal satu aduan.")
    jawaban = kirim(klien_uji, {"id_aduan": "a_000000000002"})
    assert jawaban.status_code == 400
    assert jawaban.json()["galat"] == {"kode": "masukan_tidak_sah", "pesan": "Kasus ini tinggal satu aduan."}
