"""Penjaga rute: batas laju (T35), App Check (T30), dan hak petugas (KM2, T5, T16, T17).

Pemeriksa token Firebase diganti tiruan; tidak ada jaringan. Rute /uji/* dibuat di berkas ini
saja dan tidak ada di main.py.
"""

import pytest
from fastapi import Depends
from fastapi.testclient import TestClient

import penjaga
from main import buat_app
from penjaga import PencatatLaju, alamat_ip, batas_laju, wajib_app_check, wajib_petugas
from setelan import Setelan

ASAL_WEB = "https://contoh.web.app"
TOKEN_APP_CHECK_SAH = "token-app-check-sah"
TOKEN_PETUGAS = "token-id-petugas"
TOKEN_WARGA = "token-id-tanpa-klaim"
TOKEN_KLAIM_TEKS = "token-id-klaim-teks"


class PemeriksaTiruan:
    """Mencatat panggilan dan menolak token yang tidak dikenal, seperti Admin SDK."""

    def __init__(self) -> None:
        self.app_check: list[str] = []
        self.id_token: list[str] = []

    async def periksa_app_check(self, token: str) -> None:
        self.app_check.append(token)
        if token != TOKEN_APP_CHECK_SAH:
            raise ValueError("token App Check tidak sah")

    async def periksa_id_token(self, token: str) -> dict:
        self.id_token.append(token)
        klaim = {
            TOKEN_PETUGAS: {"uid": "uid-petugas", "petugas": True},
            TOKEN_WARGA: {"uid": "uid-warga"},
            TOKEN_KLAIM_TEKS: {"uid": "uid-teks", "petugas": "true"},
        }
        if token not in klaim:
            raise ValueError("ID token tidak sah")
        return klaim[token]


@pytest.fixture
def pemeriksa(monkeypatch) -> PemeriksaTiruan:
    tiruan = PemeriksaTiruan()
    monkeypatch.setattr(penjaga, "_periksa_token_app_check", tiruan.periksa_app_check)
    monkeypatch.setattr(penjaga, "_periksa_id_token", tiruan.periksa_id_token)
    monkeypatch.setattr(penjaga, "_laju", PencatatLaju())
    return tiruan


def _klien(app_check_wajib: bool = True) -> TestClient:
    app = buat_app(
        Setelan(lingkungan="produksi", versi="a1b2c3d", app_check_wajib=app_check_wajib, asal_web_diizinkan=(ASAL_WEB,))
    )

    @app.post("/uji/warga", dependencies=[Depends(batas_laju("uji-warga", 6)), Depends(wajib_app_check)])
    async def warga() -> dict:
        return {"ok": True}

    @app.post("/uji/petugas")
    async def petugas(uid: str = Depends(wajib_petugas)) -> dict:
        return {"uid": uid}

    return TestClient(app, raise_server_exceptions=False)


def _cek_galat(jawaban, status: int, kode: str) -> None:
    assert jawaban.status_code == status, jawaban.text
    assert jawaban.json()["galat"]["kode"] == kode


def _app_check(token: str = TOKEN_APP_CHECK_SAH, xff: str | None = None) -> dict[str, str]:
    kepala = {"X-Firebase-AppCheck": token}
    if xff is not None:
        kepala["X-Forwarded-For"] = xff
    return kepala


# --- App Check -----------------------------------------------------------------


def test_app_check_tanpa_kepala_401(pemeriksa):
    _cek_galat(_klien().post("/uji/warga"), 401, "tidak_berhak")
    assert pemeriksa.app_check == []


def test_app_check_token_salah_401(pemeriksa):
    _cek_galat(_klien().post("/uji/warga", headers=_app_check("token-karangan")), 401, "tidak_berhak")
    assert pemeriksa.app_check == ["token-karangan"]


def test_app_check_token_terlalu_panjang_tidak_diperiksa(pemeriksa):
    _cek_galat(_klien().post("/uji/warga", headers=_app_check("x" * 5000)), 401, "tidak_berhak")
    assert pemeriksa.app_check == []


def test_app_check_sah(pemeriksa):
    jawaban = _klien().post("/uji/warga", headers=_app_check())
    assert jawaban.status_code == 200
    assert jawaban.json() == {"ok": True}


def test_app_check_mati_hanya_bila_setelan_mengizinkan(pemeriksa):
    assert _klien(app_check_wajib=False).post("/uji/warga").status_code == 200
    assert pemeriksa.app_check == []


def test_app_check_pemeriksa_meledak_berarti_menolak(monkeypatch, pemeriksa):
    async def meledak(token: str) -> None:
        raise RuntimeError("jaringan putus")

    monkeypatch.setattr(penjaga, "_periksa_token_app_check", meledak)
    _cek_galat(_klien().post("/uji/warga", headers=_app_check()), 401, "tidak_berhak")


# --- Batas laju ----------------------------------------------------------------


def test_permintaan_ketujuh_dari_satu_alamat_429(pemeriksa):
    klien = _klien()
    for _ in range(6):
        assert klien.post("/uji/warga", headers=_app_check()).status_code == 200
    _cek_galat(klien.post("/uji/warga", headers=_app_check()), 429, "terlalu_sering")


def test_batas_laju_sebelum_app_check(pemeriksa):
    klien = _klien()
    for _ in range(6):
        klien.post("/uji/warga", headers=_app_check("token-karangan"))
    _cek_galat(klien.post("/uji/warga", headers=_app_check()), 429, "terlalu_sering")
    assert len(pemeriksa.app_check) == 6


def test_warga_lain_lewat_hop_yang_sama_tidak_ikut_tertahan(pemeriksa):
    klien = _klien()
    for _ in range(6):
        assert klien.post("/uji/warga", headers=_app_check(xff="198.51.100.1, 203.0.113.9")).status_code == 200
    assert klien.post("/uji/warga", headers=_app_check(xff="198.51.100.1, 203.0.113.9")).status_code == 429
    assert klien.post("/uji/warga", headers=_app_check(xff="198.51.100.2, 203.0.113.9")).status_code == 200


def test_entri_kiri_palsu_tidak_membuka_batas(pemeriksa):
    klien = _klien()
    for i in range(6):
        kepala = _app_check(xff=f"10.0.0.{i}, 198.51.100.1, 203.0.113.9")
        assert klien.post("/uji/warga", headers=kepala).status_code == 200
    kepala = _app_check(xff="10.9.9.9, 198.51.100.1, 203.0.113.9")
    assert klien.post("/uji/warga", headers=kepala).status_code == 429


def test_hop_menahan_pemalsu_entri_kedua(pemeriksa):
    # Pemanggil run.app langsung bisa mengganti entri kedua dari kanan, tetapi tidak entri paling kanan.
    klien = _klien()
    diterima = 0
    for i in range(6 * penjaga.KELIPATAN_HOP + 5):
        jawaban = klien.post("/uji/warga", headers=_app_check(xff=f"10.1.{i // 250}.{i % 250}, 203.0.113.9"))
        diterima += jawaban.status_code == 200
    assert diterima == 6 * penjaga.KELIPATAN_HOP


def test_batas_laju_per_rute(pemeriksa):
    klien = _klien()
    for _ in range(6):
        klien.post("/uji/warga", headers=_app_check())
    assert klien.post("/uji/petugas", headers={"Authorization": f"Bearer {TOKEN_PETUGAS}"}).status_code == 200


# --- Hak petugas ---------------------------------------------------------------


@pytest.mark.parametrize(
    "kepala",
    [
        {},
        {"Authorization": ""},
        {"Authorization": "Bearer"},
        {"Authorization": "Bearer   "},
        {"Authorization": f"Basic {TOKEN_PETUGAS}"},
        {"Authorization": TOKEN_PETUGAS},
        {"Authorization": "Bearer token-karangan"},
        {"Authorization": "Bearer " + "x" * 5000},
    ],
)
def test_petugas_tanpa_token_sah_401(pemeriksa, kepala):
    _cek_galat(_klien().post("/uji/petugas", headers=kepala), 401, "tidak_berhak")


@pytest.mark.parametrize("token", [TOKEN_WARGA, TOKEN_KLAIM_TEKS])
def test_akun_tanpa_klaim_petugas_403(pemeriksa, token):
    _cek_galat(_klien().post("/uji/petugas", headers={"Authorization": f"Bearer {token}"}), 403, "tidak_berhak")


def test_petugas_sah(pemeriksa):
    jawaban = _klien().post("/uji/petugas", headers={"Authorization": f"bearer {TOKEN_PETUGAS}"})
    assert jawaban.status_code == 200
    assert jawaban.json() == {"uid": "uid-petugas"}


def test_petugas_tidak_butuh_app_check(pemeriksa):
    _klien().post("/uji/petugas", headers={"Authorization": f"Bearer {TOKEN_PETUGAS}"})
    assert pemeriksa.app_check == []


def test_pemeriksa_id_token_meledak_berarti_menolak(monkeypatch, pemeriksa):
    async def meledak(token: str) -> dict:
        raise RuntimeError("sertifikat tidak bisa diambil")

    monkeypatch.setattr(penjaga, "_periksa_id_token", meledak)
    _cek_galat(_klien().post("/uji/petugas", headers={"Authorization": f"Bearer {TOKEN_PETUGAS}"}), 401, "tidak_berhak")


def test_batas_per_alamat_sebelum_token_diperiksa(pemeriksa):
    klien = _klien()
    for _ in range(penjaga.BATAS_PETUGAS_PER_IP):
        klien.post("/uji/petugas", headers={"Authorization": "Bearer token-karangan"})
    _cek_galat(klien.post("/uji/petugas", headers={"Authorization": f"Bearer {TOKEN_PETUGAS}"}), 429, "terlalu_sering")
    assert len(pemeriksa.id_token) == penjaga.BATAS_PETUGAS_PER_IP


def test_batas_per_akun_sesudah_token_diperiksa(pemeriksa):
    klien = _klien()
    for i in range(penjaga.BATAS_PETUGAS_PER_AKUN):
        kepala = {"Authorization": f"Bearer {TOKEN_PETUGAS}", "X-Forwarded-For": f"198.51.100.{i}, 203.0.113.9"}
        assert klien.post("/uji/petugas", headers=kepala).status_code == 200
    kepala = {"Authorization": f"Bearer {TOKEN_PETUGAS}", "X-Forwarded-For": "198.51.100.250, 203.0.113.9"}
    _cek_galat(klien.post("/uji/petugas", headers=kepala), 429, "terlalu_sering")


def test_token_tidak_masuk_log(pemeriksa, capfd):
    klien = _klien()
    klien.post("/uji/petugas", headers={"Authorization": "Bearer token-karangan-rahasia"})
    klien.post("/uji/petugas", headers={"Authorization": f"Bearer {TOKEN_WARGA}"})
    klien.post("/uji/warga", headers=_app_check("app-check-karangan-rahasia"))
    keluaran = capfd.readouterr()
    semua = keluaran.out + keluaran.err
    assert "hak_ditolak" in semua and "app_check_gagal" in semua
    for rahasia in ("token-karangan-rahasia", TOKEN_WARGA, "app-check-karangan-rahasia"):
        assert rahasia not in semua


# --- Alamat IP -----------------------------------------------------------------


class _Permintaan:
    def __init__(self, xff: str | None, langsung: str | None = "192.0.2.7") -> None:
        self.headers = {"x-forwarded-for": xff} if xff is not None else {}
        self.client = type("Klien", (), {"host": langsung})() if langsung else None


@pytest.mark.parametrize(
    ("xff", "harapan"),
    [
        (None, ("192.0.2.7", "192.0.2.7")),
        ("", ("192.0.2.7", "192.0.2.7")),
        ("203.0.113.9", ("203.0.113.9", "203.0.113.9")),
        ("198.51.100.1, 203.0.113.9", ("198.51.100.1", "203.0.113.9")),
        ("palsu, 198.51.100.1,203.0.113.9", ("198.51.100.1", "203.0.113.9")),
        ("bukan-ip, 203.0.113.9", ("tidak-sah", "203.0.113.9")),
        ("198.51.100.1, bukan-ip", ("198.51.100.1", "tidak-sah")),
        ("2001:db8:1:2:3:4:5:6, 203.0.113.9", ("2001:db8:1:2::/64", "203.0.113.9")),
        ("2001:db8:1:2:aaaa::1, 203.0.113.9", ("2001:db8:1:2::/64", "203.0.113.9")),
        ("::ffff:198.51.100.1, 203.0.113.9", ("198.51.100.1", "203.0.113.9")),
    ],
)
def test_alamat_ip(xff, harapan):
    assert alamat_ip(_Permintaan(xff)) == harapan  # type: ignore[arg-type]


def test_alamat_ip_tanpa_klien():
    assert alamat_ip(_Permintaan(None, langsung=None)) == ("tanpa-alamat", "tanpa-alamat")  # type: ignore[arg-type]


# --- Pencatat laju -------------------------------------------------------------


class Jam:
    def __init__(self) -> None:
        self.kini = 1000.0

    def __call__(self) -> float:
        return self.kini


def test_jendela_geser():
    jam = Jam()
    laju = PencatatLaju(jendela=600, jam=jam)
    for _ in range(3):
        assert laju.izinkan([("a", 3)])
    assert not laju.izinkan([("a", 3)])
    jam.kini += 599
    assert not laju.izinkan([("a", 3)])
    jam.kini += 2
    assert laju.izinkan([("a", 3)])


def test_kedua_kunci_berlaku_bersamaan_dan_yang_ditolak_tidak_dihitung():
    laju = PencatatLaju(jam=Jam())
    assert laju.izinkan([("pengguna", 1), ("hop", 5)])
    assert not laju.izinkan([("pengguna", 1), ("hop", 5)])
    # Permintaan yang ditolak tidak mengisi kunci hop.
    for i in range(4):
        assert laju.izinkan([(f"lain-{i}", 1), ("hop", 5)])
    assert not laju.izinkan([("lain-baru", 1), ("hop", 5)])
    assert "lain-baru" not in laju._catatan


def test_ukuran_kamus_dibatasi():
    laju = PencatatLaju(maks_kunci=100, jam=Jam())
    for i in range(1000):
        assert laju.izinkan([(f"k{i}", 1)])
    assert len(laju) == 100


def test_kunci_kedaluwarsa_dibersihkan_berkala():
    jam = Jam()
    laju = PencatatLaju(jendela=600, sapu_tiap=60, jam=jam)
    for i in range(50):
        laju.izinkan([(f"k{i}", 1)])
    jam.kini += 601
    laju.izinkan([("baru", 1)])
    assert len(laju) == 1


# --- Batas laju bertingkat (token Live) -------------------------------------------


def _klien_bertingkat(app_check_wajib: bool = True) -> TestClient:
    app = buat_app(
        Setelan(lingkungan="produksi", versi="a1b2c3d", app_check_wajib=app_check_wajib, asal_web_diizinkan=(ASAL_WEB,))
    )

    @app.post("/uji/live", dependencies=[Depends(penjaga.batas_laju_app_check("uji-live", sah=20, gagal=3))])
    async def live() -> dict:
        return {"ok": True}

    return TestClient(app, raise_server_exceptions=False)


def test_bertingkat_permintaan_sah_dapat_batas_longgar(pemeriksa):
    klien = _klien_bertingkat()
    for _ in range(20):
        assert klien.post("/uji/live", headers=_app_check()).status_code == 200
    _cek_galat(klien.post("/uji/live", headers=_app_check()), 429, "terlalu_sering")


def test_bertingkat_tanpa_token_dan_token_palsu_dapat_batas_ketat(pemeriksa):
    klien = _klien_bertingkat()
    _cek_galat(klien.post("/uji/live"), 401, "tidak_berhak")
    _cek_galat(klien.post("/uji/live", headers=_app_check("token-karangan")), 401, "tidak_berhak")
    _cek_galat(klien.post("/uji/live", headers=_app_check("x" * 5000)), 401, "tidak_berhak")
    _cek_galat(klien.post("/uji/live"), 429, "terlalu_sering")
    _cek_galat(klien.post("/uji/live", headers=_app_check("token-karangan")), 429, "terlalu_sering")
    # Token tanpa kepala dan token kepanjangan tidak pernah diperiksa.
    assert pemeriksa.app_check == ["token-karangan", "token-karangan"]


def test_bertingkat_penyerbu_tanpa_app_check_tidak_menahan_hp_sah_di_wifi_yang_sama(pemeriksa):
    klien = _klien_bertingkat()
    wifi = "198.51.100.7, 203.0.113.9"
    for _ in range(10):
        klien.post("/uji/live", headers={"X-Forwarded-For": wifi})
    for _ in range(20):
        assert klien.post("/uji/live", headers=_app_check(xff=wifi)).status_code == 200


def test_bertingkat_pemeriksa_meledak_berarti_menolak(monkeypatch, pemeriksa):
    async def meledak(token: str) -> None:
        raise RuntimeError("jaringan putus")

    monkeypatch.setattr(penjaga, "_periksa_token_app_check", meledak)
    _cek_galat(_klien_bertingkat().post("/uji/live", headers=_app_check()), 401, "tidak_berhak")


def test_bertingkat_tanpa_app_check_di_pengembangan_tetap_berbatas(pemeriksa):
    klien = _klien_bertingkat(app_check_wajib=False)
    for _ in range(20):
        assert klien.post("/uji/live").status_code == 200
    assert klien.post("/uji/live").status_code == 429
    assert pemeriksa.app_check == []
