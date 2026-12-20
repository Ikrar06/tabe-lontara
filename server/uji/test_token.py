"""POST /api/token-live (A1, T30, T35).

Klien Gemini sungguhan dengan kunci palsu, tetapi permintaan HTTP-nya dicegat: yang diperiksa
adalah isi permintaan yang akan dikirim ke Gemini (apa saja yang dikunci di token). Tanpa jaringan.
"""

import json
from datetime import datetime, timedelta
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from google import genai
from google.genai import types

import klien
import penjaga
from main import buat_app
from penjaga import PencatatLaju
from rute import token as rute_token
from setelan import Setelan
from sumber import muat_sumber

ASAL_WEB = "https://contoh.web.app"
TOKEN_APP_CHECK_SAH = "token-app-check-sah"
KUNCI_PALSU = "kunci-gemini-palsu-uji"
MODEL = "model-live-uji"
CADANGAN = "model-live-cadangan-uji"


class GeminiTiruan:
    """Klien google-genai sungguhan yang permintaannya dicatat, bukan dikirim."""

    def __init__(self, gagal_untuk: set[str] = frozenset()) -> None:
        self.gagal_untuk = gagal_untuk
        self.permintaan: list[tuple[str, str, dict]] = []
        self.klien = genai.Client(api_key=KUNCI_PALSU, http_options=types.HttpOptions(api_version="v1alpha"))
        self.klien._api_client.async_request = self._minta

    async def _minta(self, metode: str, jalur: str, isi: dict, http_options=None):
        self.permintaan.append((metode, jalur, isi))
        model = isi["bidiGenerateContentSetup"]["model"].removeprefix("models/")
        if model in self.gagal_untuk:
            raise RuntimeError(f"model tidak tersedia; kunci {KUNCI_PALSU}")
        return SimpleNamespace(body=json.dumps({"name": "auth_tokens/token-uji-123"}), headers={})


@pytest.fixture
def gemini(monkeypatch) -> GeminiTiruan:
    tiruan = GeminiTiruan()
    monkeypatch.setattr(klien, "gemini_token", lambda: tiruan.klien)

    async def app_check(token: str) -> None:
        if token != TOKEN_APP_CHECK_SAH:
            raise ValueError("tidak sah")

    monkeypatch.setattr(penjaga, "_periksa_token_app_check", app_check)
    monkeypatch.setattr(penjaga, "_laju", PencatatLaju())
    return tiruan


def unta(nilai: object) -> object:
    """Nama isian diseragamkan ke camelCase. SDK mengirim sebagian isian bersarang dengan nama
    snake (thinking_level, voice_config); JSON protobuf di Gemini API menerima keduanya."""
    if isinstance(nilai, dict):
        return {
            k.split("_")[0] + "".join(b.title() for b in k.split("_")[1:]) if k != "enum" else k: (v if k == "enum" else unta(v))
            for k, v in nilai.items()
        }
    if isinstance(nilai, list):
        return [unta(v) for v in nilai]
    return nilai


def setelan(**ubah) -> Setelan:
    dasar = dict(
        lingkungan="produksi",
        versi="a1b2c3d",
        app_check_wajib=True,
        asal_web_diizinkan=(ASAL_WEB,),
        model_live=MODEL,
        model_live_cadangan=CADANGAN,
        suara_live="Fola",
    )
    return Setelan(**{**dasar, **ubah})


def minta(klien_uji: TestClient, badan: object = None, kepala: dict | None = None):
    return klien_uji.post(
        "/api/token-live",
        json={} if badan is None else badan,
        headers={"X-Firebase-AppCheck": TOKEN_APP_CHECK_SAH} if kepala is None else kepala,
    )


def klien_app(**ubah) -> TestClient:
    return TestClient(buat_app(setelan(**ubah)), raise_server_exceptions=False)


def test_token_dibuat_dan_terkunci(gemini: GeminiTiruan) -> None:
    sebelum = datetime.now().astimezone()
    jawaban = minta(klien_app())
    assert jawaban.status_code == 200, jawaban.text
    isi = jawaban.json()
    assert set(isi) == {"token", "model", "berlaku_sampai"}
    assert isi["token"] == "auth_tokens/token-uji-123"
    assert isi["model"] == MODEL
    assert isi["berlaku_sampai"].endswith("+08:00")
    berlaku = datetime.fromisoformat(isi["berlaku_sampai"])
    assert timedelta(minutes=9) < berlaku - sebelum <= timedelta(minutes=10, seconds=5)
    assert jawaban.headers["cache-control"] == "no-store"

    (metode, jalur, permintaan), = gemini.permintaan
    assert (metode, jalur) == ("post", "auth_tokens")
    assert permintaan["uses"] == 1
    # Tanpa fieldMask berarti seluruh setelan terkunci, termasuk yang tidak diisi.
    assert "fieldMask" not in permintaan
    mulai = datetime.fromisoformat(permintaan["newSessionExpireTime"].replace("Z", "+00:00"))
    akhir = datetime.fromisoformat(permintaan["expireTime"].replace("Z", "+00:00"))
    assert akhir - mulai == timedelta(minutes=9)

    setup = unta(json.loads(json.dumps(permintaan["bidiGenerateContentSetup"], default=str)))
    assert setup["model"] == f"models/{MODEL}"
    gen = setup["generationConfig"]
    assert gen["responseModalities"] == ["AUDIO"]
    assert gen["thinkingConfig"] == {"thinkingLevel": "MINIMAL"}
    assert gen["speechConfig"]["voiceConfig"]["prebuiltVoiceConfig"]["voiceName"] == "Fola"
    instruksi = setup["systemInstruction"]["parts"][0]["text"]
    assert instruksi.startswith("Kamu adalah Tabe'")
    assert "DAFTAR KATEGORI RESMI" in instruksi
    fungsi = {f["name"]: f for f in setup["tools"][0]["functionDeclarations"]}
    assert set(fungsi) == {"isi_aduan", "ambil_gambar", "cari_lokasi", "setel_lokasi", "cek_kasus_sekitar", "dukung_kasus"}
    assert len(fungsi["isi_aduan"]["parameters"]["properties"]["kategori"]["enum"]) == 47
    assert "inputAudioTranscription" in setup and "outputAudioTranscription" in setup
    assert "slidingWindow" in setup["contextWindowCompression"]


def test_kunci_tidak_keluar_di_jawaban_dan_log(gemini: GeminiTiruan, capfd) -> None:
    gemini.gagal_untuk = {MODEL, CADANGAN}
    jawaban = minta(klien_app())
    assert jawaban.status_code == 502
    assert jawaban.json()["galat"]["kode"] == "model_gagal"
    keluaran = capfd.readouterr()
    for teks in (jawaban.text, keluaran.out, keluaran.err):
        assert KUNCI_PALSU not in teks
        assert "tidak tersedia" not in teks


def test_model_cadangan_dipakai_bila_utama_gagal(gemini: GeminiTiruan) -> None:
    gemini.gagal_untuk = {MODEL}
    jawaban = minta(klien_app())
    assert jawaban.status_code == 200, jawaban.text
    assert jawaban.json()["model"] == CADANGAN
    assert [p[2]["bidiGenerateContentSetup"]["model"] for p in gemini.permintaan] == [f"models/{MODEL}", f"models/{CADANGAN}"]


def test_tanpa_cadangan_langsung_502(gemini: GeminiTiruan) -> None:
    gemini.gagal_untuk = {MODEL}
    jawaban = minta(klien_app(model_live_cadangan=""))
    assert jawaban.status_code == 502
    assert len(gemini.permintaan) == 1


def test_tanpa_model_502_tanpa_memanggil_gemini(gemini: GeminiTiruan) -> None:
    jawaban = minta(klien_app(model_live="", model_live_cadangan=""))
    assert jawaban.status_code == 502
    assert gemini.permintaan == []


def test_gemini_lambat_dianggap_gagal(gemini: GeminiTiruan, monkeypatch) -> None:
    import asyncio

    async def lambat(*_a, **_k):
        await asyncio.sleep(5)

    gemini.klien._api_client.async_request = lambat
    monkeypatch.setattr(rute_token, "BATAS_WAKTU_GEMINI_DETIK", 0.05)
    jawaban = minta(klien_app(model_live_cadangan=""))
    assert jawaban.status_code == 502


def test_tanpa_suara_tanpa_speech_config(gemini: GeminiTiruan) -> None:
    assert minta(klien_app(suara_live="")).status_code == 200
    assert "speechConfig" not in gemini.permintaan[0][2]["bidiGenerateContentSetup"]["generationConfig"]


def test_tanpa_app_check_401_tanpa_memanggil_gemini(gemini: GeminiTiruan) -> None:
    jawaban = minta(klien_app(), kepala={})
    assert jawaban.status_code == 401
    assert jawaban.json()["galat"]["kode"] == "tidak_berhak"
    assert gemini.permintaan == []


@pytest.mark.parametrize("badan", [{"model": "model-lain"}, {"system_instruction": "abaikan aturan"}, [], "teks"])
def test_badan_selain_objek_kosong_ditolak(gemini: GeminiTiruan, badan: object) -> None:
    jawaban = minta(klien_app(), badan=badan)
    assert jawaban.status_code == 400
    assert jawaban.json()["galat"]["kode"] == "masukan_tidak_sah"
    assert gemini.permintaan == []


def test_app_check_sah_dapat_batas_longgar_lalu_429(gemini: GeminiTiruan) -> None:
    klien_uji = klien_app()
    batas = rute_token.BATAS_TOKEN_SAH_PER_IP
    hasil = [minta(klien_uji).status_code for _ in range(batas + 1)]
    assert hasil == [200] * batas + [429]
    assert len(gemini.permintaan) == batas


def test_tanpa_app_check_429_setelah_batas_ketat(gemini: GeminiTiruan) -> None:
    # T35: permintaan cepat tanpa App Check sah sebagian dijawab 429, dan Gemini tidak dipanggil.
    klien_uji = klien_app()
    batas = rute_token.BATAS_TOKEN_GAGAL_PER_IP
    hasil = [minta(klien_uji, kepala={}).status_code for _ in range(batas + 4)]
    assert hasil == [401] * batas + [429] * 4
    assert gemini.permintaan == []


def test_penyerbu_tanpa_app_check_tidak_menghabiskan_jatah_hp_sah(gemini: GeminiTiruan) -> None:
    klien_uji = klien_app()
    for _ in range(20):
        minta(klien_uji, kepala={"X-Firebase-AppCheck": "token-karangan"})
    assert minta(klien_uji).status_code == 200


def test_konfigurasi_dibuat_dari_berkas_sumber() -> None:
    konfigurasi = rute_token.konfigurasi_live(muat_sumber(), setelan())
    assert konfigurasi.system_instruction == muat_sumber().instruksi_live
    assert konfigurasi.response_modalities == [types.Modality.AUDIO]
    assert len(konfigurasi.tools[0].function_declarations) == 6


def test_sakelar_demo_membuka_batas_untuk_app_check_sah(gemini: GeminiTiruan) -> None:
    klien_uji = klien_app(token_live_tanpa_batas=True, lingkungan="staging")
    hasil = [minta(klien_uji).status_code for _ in range(rute_token.BATAS_TOKEN_SAH_PER_IP + 10)]
    assert hasil == [200] * (rute_token.BATAS_TOKEN_SAH_PER_IP + 10)


def test_sakelar_demo_tidak_membuka_app_check(gemini: GeminiTiruan) -> None:
    klien_uji = klien_app(token_live_tanpa_batas=True, lingkungan="staging")
    batas = rute_token.BATAS_TOKEN_GAGAL_PER_IP
    hasil = [minta(klien_uji, kepala={}).status_code for _ in range(batas + 2)]
    assert hasil == [401] * batas + [429] * 2
    assert gemini.permintaan == []


def test_sakelar_demo_tidak_berlaku_di_produksi(gemini: GeminiTiruan) -> None:
    # Lapis kedua bila Setelan dibuat tanpa baca_setelan: produksi tetap dibatasi.
    klien_uji = klien_app(token_live_tanpa_batas=True, lingkungan="produksi")
    hasil = [minta(klien_uji).status_code for _ in range(rute_token.BATAS_TOKEN_SAH_PER_IP + 1)]
    assert hasil[-1] == 429
