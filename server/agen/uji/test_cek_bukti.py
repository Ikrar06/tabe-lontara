"""B6: cek_bukti di agen/bukti.py. Firestore, Storage, dan Gemini diganti tiruan."""

import asyncio
import json

import pytest
from google.genai import types

import klien
import simpan_kasus
from agen import bukti as cek_foto_bukti
from setelan import Setelan

ACUAN = b"\xff\xd8\xff\xe0acuan"
BUKTI = b"\xff\xd8\xff\xe0bukti"
TITIK_KASUS = {"lintang": -5.1611, "bujur": 119.4362}


def kasus(foto: list[str] | None = None, diteruskan: str | None = "2026-12-19T10:00:00+08:00") -> dict:
    waktu_status = {"diteruskan": diteruskan} if diteruskan else {}
    return {"titik": TITIK_KASUS, "waktu_status": waktu_status, "foto": foto if foto is not None else ["aduan/a_1/x.jpg"]}


def keluaran(**ubah) -> str:
    dasar = {"tempat_sama": True, "sudah_ditangani": True, "skor": 0.86, "keterangan": "Tempat yang sama, lubang sudah tertutup"}
    return json.dumps({**dasar, **ubah})


class GeminiTiruan:
    def __init__(self, teks: str, tunda: float = 0.0, alasan_berhenti=None):
        self.alasan_berhenti = alasan_berhenti
        self.aio = self
        self.models = self
        self.teks = teks
        self.tunda = tunda
        self.permintaan: list[dict] = []

    async def generate_content(self, *, model, contents, config):
        self.permintaan.append({"model": model, "contents": contents, "config": config})
        if self.tunda:
            await asyncio.sleep(self.tunda)
        return types.GenerateContentResponse(
            candidates=[
                types.Candidate(
                    content=types.Content(role="model", parts=[types.Part(text=self.teks)]),
                    finish_reason=self.alasan_berhenti,
                )
            ]
        )


@pytest.fixture
def pasang(monkeypatch):
    def _pasang(dok: dict, teks: str = keluaran(), tunda: float = 0.0, unduh_gagal: bool = False):
        tiruan = GeminiTiruan(teks, tunda)
        klien.pasang(Setelan(lingkungan="pengembangan", versi="lokal", app_check_wajib=False, asal_web_diizinkan=(), model_flash="flash-uji"))
        monkeypatch.setattr(klien, "gemini", lambda: tiruan)

        async def baca_kasus(id_kasus):
            return dok

        unduhan: list[str] = []

        async def unduh_foto(jalur):
            unduhan.append(jalur)
            if unduh_gagal:
                raise RuntimeError("storage mati")
            return ACUAN

        monkeypatch.setattr(simpan_kasus, "baca_kasus", baca_kasus)
        monkeypatch.setattr(simpan_kasus, "unduh_foto", unduh_foto)
        tiruan.unduhan = unduhan
        return tiruan

    return _pasang


def test_kemiripan_dari_model_dan_lokasi_waktu_tanpa_model(pasang):
    tiruan = pasang(kasus())
    hasil = asyncio.run(cek_foto_bukti.cek("K-0001", BUKTI, TITIK_KASUS))
    assert hasil["lokasi"]["lulus"] is True and hasil["lokasi"]["jarak_m"] == 0.0
    assert hasil["waktu"]["lulus"] is True
    assert hasil["kemiripan"] == {"lulus": True, "skor": 0.86, "keterangan": "Tempat yang sama, lubang sudah tertutup"}
    assert tiruan.unduhan == ["aduan/a_1/x.jpg"]
    bagian = tiruan.permintaan[0]["contents"][0].parts
    gambar = [b.inline_data.data for b in bagian if b.inline_data]
    assert gambar == [ACUAN, BUKTI]


def test_kasus_tanpa_foto_kemiripan_null_tanpa_model(pasang):
    tiruan = pasang(kasus(foto=[]))
    hasil = asyncio.run(cek_foto_bukti.cek("K-0001", BUKTI, TITIK_KASUS))
    assert hasil["kemiripan"] is None
    assert tiruan.permintaan == []


def test_jauh_dan_sebelum_diteruskan_tidak_lulus(pasang):
    pasang(kasus(diteruskan="2099-01-01T00:00:00+08:00"))
    hasil = asyncio.run(cek_foto_bukti.cek("K-0001", BUKTI, {"lintang": -5.1611, "bujur": 119.4462}))
    assert hasil["lokasi"]["lulus"] is False
    assert hasil["waktu"]["lulus"] is False


@pytest.mark.parametrize("ubah", [{"tempat_sama": False}, {"sudah_ditangani": False}])
def test_tempat_beda_atau_belum_ditangani_tidak_lulus(pasang, ubah):
    pasang(kasus(), teks=keluaran(**ubah))
    hasil = asyncio.run(cek_foto_bukti.cek("K-0001", BUKTI, TITIK_KASUS))
    assert hasil["kemiripan"]["lulus"] is False


@pytest.mark.parametrize("teks", ["bukan json", keluaran(skor="tinggi"), keluaran(tempat_sama="ya"), keluaran(keterangan="")])
def test_keluaran_rusak_kemiripan_null_cek_lain_tetap(pasang, teks):
    pasang(kasus(), teks=teks)
    hasil = asyncio.run(cek_foto_bukti.cek("K-0001", BUKTI, TITIK_KASUS))
    assert hasil["kemiripan"] is None
    assert hasil["lokasi"]["lulus"] is True


def test_storage_gagal_kemiripan_null(pasang):
    tiruan = pasang(kasus(), unduh_gagal=True)
    hasil = asyncio.run(cek_foto_bukti.cek("K-0001", BUKTI, TITIK_KASUS))
    assert hasil["kemiripan"] is None
    assert tiruan.permintaan == []


def test_model_lambat_kemiripan_null(pasang, monkeypatch):
    monkeypatch.setattr(cek_foto_bukti, "BATAS_WAKTU_KEMIRIPAN_DETIK", 0.01)
    pasang(kasus(), tunda=0.2)
    hasil = asyncio.run(cek_foto_bukti.cek("K-0001", BUKTI, TITIK_KASUS))
    assert hasil["kemiripan"] is None


def test_skor_dijepit_dan_keterangan_disamarkan():
    hasil = cek_foto_bukti.periksa_keluaran(keluaran(skor=3, keterangan="Hubungi 081234567890 " + "kata " * 60))
    assert hasil["skor"] == 1.0
    assert "081234567890" not in hasil["keterangan"]
    assert len(hasil["keterangan"]) <= cek_foto_bukti.PANJANG_KETERANGAN


def test_kasus_tidak_ada_melempar(monkeypatch):
    async def baca_kasus(id_kasus):
        raise simpan_kasus.KasusTidakAda(id_kasus)

    monkeypatch.setattr(simpan_kasus, "baca_kasus", baca_kasus)
    with pytest.raises(simpan_kasus.KasusTidakAda):
        asyncio.run(cek_foto_bukti.cek("K-0404", BUKTI, TITIK_KASUS))


@pytest.mark.parametrize("jalur", ["https://contoh.com/a.jpg", "data:image/jpeg;base64,AA", "/etc/passwd", ""])
def test_unduh_foto_menolak_jalur_luar(jalur):
    with pytest.raises(ValueError):
        asyncio.run(simpan_kasus.unduh_foto(jalur))


def test_bandingkan_terpotong_karena_batas_token_melempar(monkeypatch):
    tiruan = GeminiTiruan('{"tempat_sama": true, "sudah_', alasan_berhenti=types.FinishReason.MAX_TOKENS)
    klien.pasang(Setelan(lingkungan="pengembangan", versi="lokal", app_check_wajib=False, asal_web_diizinkan=(), model_flash="flash-uji"))
    monkeypatch.setattr(klien, "gemini", lambda: tiruan)
    with pytest.raises(cek_foto_bukti.KeluaranTerpotong):
        asyncio.run(cek_foto_bukti.bandingkan(ACUAN, BUKTI))
    assert tiruan.permintaan[0]["config"].max_output_tokens >= 1024
