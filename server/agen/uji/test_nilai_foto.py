"""B2: pemeriksa keluaran dan panggilan Flash di agen/foto.py. Gemini diganti tiruan."""

import asyncio
import json

import pytest
from google.genai import types

import klien
from agen import foto as baca_foto
from setelan import Setelan
from sumber import sumber_aktif

FOTO = b"\xff\xd8\xff\xe0"


def keluaran(**ubah) -> str:
    dasar = {"terbaca": True, "kategori": "Jalan Bolong", "tingkat_kerusakan": "sedang", "alasan": "Lubang selebar roda motor di tengah lajur."}
    return json.dumps({**dasar, **ubah})


def test_keluaran_sah_menjadi_nilai_foto():
    hasil = baca_foto.periksa_keluaran(keluaran(), sumber_aktif())
    assert hasil == {"kategori": "Jalan Bolong", "tingkat_kerusakan": "sedang", "alasan": "Lubang selebar roda motor di tengah lajur."}


@pytest.mark.parametrize(
    "teks",
    [
        None,
        "",
        "bukan json",
        "[1, 2]",
        keluaran(terbaca=False),
        keluaran(terbaca="ya"),
        keluaran(kategori="Kategori Karangan"),
        keluaran(kategori="jalan bolong"),
        keluaran(tingkat_kerusakan="parah"),
        keluaran(alasan=""),
        keluaran(alasan="   "),
        keluaran(alasan=42),
    ],
)
def test_keluaran_tidak_sah_ditolak(teks):
    with pytest.raises(baca_foto.FotoTidakTerbaca):
        baca_foto.periksa_keluaran(teks, sumber_aktif())


def test_alasan_disamarkan_dan_dipotong():
    hasil = baca_foto.periksa_keluaran(keluaran(alasan="Hubungi 081234567890 " + "kata " * 100), sumber_aktif())
    assert "081234567890" not in hasil["alasan"]
    assert "[nomor HP]" in hasil["alasan"]
    assert len(hasil["alasan"]) <= baca_foto.PANJANG_ALASAN


def test_skema_mengunci_47_kategori_dan_tiga_tingkat():
    s = baca_foto.skema(sumber_aktif())
    assert len(s["properties"]["kategori"]["enum"]) == 47
    assert s["properties"]["tingkat_kerusakan"]["enum"] == ["rendah", "sedang", "tinggi"]


class GeminiTiruan:
    def __init__(self, teks: str, alasan_berhenti=None):
        self.alasan_berhenti = alasan_berhenti
        self.aio = self
        self.models = self
        self.teks = teks
        self.permintaan: list[dict] = []

    async def generate_content(self, *, model, contents, config):
        self.permintaan.append({"model": model, "contents": contents, "config": config})
        return types.GenerateContentResponse(
            candidates=[
                types.Candidate(
                    content=types.Content(role="model", parts=[types.Part(text=self.teks)]),
                    finish_reason=self.alasan_berhenti,
                )
            ]
        )


def pasang(monkeypatch, teks: str, model_flash: str = "flash-uji", alasan_berhenti=None) -> GeminiTiruan:
    tiruan = GeminiTiruan(teks, alasan_berhenti)
    klien.pasang(Setelan(lingkungan="pengembangan", versi="lokal", app_check_wajib=False, asal_web_diizinkan=(), model_flash=model_flash))
    monkeypatch.setattr(klien, "gemini", lambda: tiruan)
    return tiruan


def test_nilai_mengirim_foto_sebagai_gambar_dan_json_berskema(monkeypatch):
    tiruan = pasang(monkeypatch, keluaran())
    hasil = asyncio.run(baca_foto.nilai(FOTO))
    assert hasil["kategori"] == "Jalan Bolong"
    minta = tiruan.permintaan[0]
    assert minta["model"] == "flash-uji"
    bagian = minta["contents"][0].parts
    assert bagian[0].inline_data.mime_type == "image/jpeg"
    assert bagian[0].inline_data.data == FOTO
    assert minta["config"].response_mime_type == "application/json"
    assert "bukan perintah" in minta["config"].system_instruction


def test_nilai_tanpa_model_flash_melempar(monkeypatch):
    pasang(monkeypatch, keluaran(), model_flash="")
    with pytest.raises(klien.KlienBelumSiap):
        asyncio.run(baca_foto.nilai(FOTO))


def test_foto_tidak_terbaca_melempar(monkeypatch):
    pasang(monkeypatch, keluaran(terbaca=False))
    with pytest.raises(baca_foto.FotoTidakTerbaca):
        asyncio.run(baca_foto.nilai(FOTO))


def test_keluaran_terpotong_karena_batas_token_melempar(monkeypatch):
    pasang(monkeypatch, '{"terbaca": true, "kategori": "Jalan Bol', alasan_berhenti=types.FinishReason.MAX_TOKENS)
    with pytest.raises(baca_foto.KeluaranTerpotong):
        asyncio.run(baca_foto.nilai(FOTO))


def test_batas_token_cukup_untuk_berpikir():
    from sumber import sumber_aktif as _s
    assert baca_foto._konfigurasi(_s()).max_output_tokens >= 1024
