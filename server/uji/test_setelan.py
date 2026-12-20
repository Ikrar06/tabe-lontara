"""Aturan menyala server (docs/LINGKUNGAN.md, "Aturan" butir 4)."""

import re
from pathlib import Path

import pytest

from setelan import SetelanTidakSah, baca_setelan

# Kunci hanya diperiksa keberadaannya; nilai di uji ini karangan.
KUNCI_PALSU = {"GEMINI_API_KEY": "kunci-palsu-uji", "MAPS_API_KEY_SERVER": "kunci-palsu-uji"}
STAGING_SAH = {
    "LINGKUNGAN": "staging",
    "APP_CHECK_WAJIB": "1",
    "ASAL_WEB_DIIZINKAN": "https://contoh-stg.web.app",
    "VERSI": "a1b2c3d",
    "GOOGLE_CLOUD_PROJECT": "contoh-stg",
    "BUCKET_FOTO": "contoh-stg.firebasestorage.app",
    "MODEL_LIVE": "model-live-uji",
    "MODEL_FLASH": "model-flash-uji",
    "MODEL_EMBEDDING": "model-embedding-uji",
    "DIMENSI_EMBEDDING": "768",
    "AMBANG_KEMIRIPAN": "0.82",
    "JARAK_GABUNG_METER": "100",
    **KUNCI_PALSU,
}
PRODUKSI_SAH = {**STAGING_SAH, "LINGKUNGAN": "produksi", "ASAL_WEB_DIIZINKAN": "https://contoh.web.app"}


WAJIB_STAGING = [
    "GOOGLE_CLOUD_PROJECT",
    "BUCKET_FOTO",
    "MODEL_LIVE",
    "MODEL_FLASH",
    "MODEL_EMBEDDING",
    "DIMENSI_EMBEDDING",
    "AMBANG_KEMIRIPAN",
    "JARAK_GABUNG_METER",
    "GEMINI_API_KEY",
    "MAPS_API_KEY_SERVER",
]


def test_pengembangan_paling_sedikit():
    s = baca_setelan({"LINGKUNGAN": "pengembangan"})
    assert s.lingkungan == "pengembangan"
    assert s.versi == "lokal"
    assert s.app_check_wajib is True
    assert s.asal_web_diizinkan == ()
    assert (s.project, s.bucket_foto, s.model_live, s.suara_live) == ("", "", "", "")
    assert (s.dimensi_embedding, s.ambang_kemiripan, s.jarak_gabung_meter) == (768, 0.82, 100.0)


def test_isian_baru_terbaca():
    s = baca_setelan({**STAGING_SAH, "MODEL_LIVE_CADANGAN": "model-cadangan-uji", "SUARA_LIVE": "Fola"})
    assert s.project == "contoh-stg"
    assert s.bucket_foto == "contoh-stg.firebasestorage.app"
    assert (s.model_live, s.model_live_cadangan, s.suara_live) == ("model-live-uji", "model-cadangan-uji", "Fola")
    assert (s.model_flash, s.model_embedding) == ("model-flash-uji", "model-embedding-uji")
    assert (s.dimensi_embedding, s.ambang_kemiripan, s.jarak_gabung_meter) == (768, 0.82, 100.0)


def test_kunci_tidak_disimpan_di_setelan():
    s = baca_setelan(STAGING_SAH)
    assert "kunci-palsu-uji" not in repr(s)


def test_pesan_menolak_tidak_memuat_nilai():
    with pytest.raises(SetelanTidakSah) as galat:
        baca_setelan({**STAGING_SAH, "MODEL_LIVE": "nilai rahasia"})
    assert "nilai rahasia" not in str(galat.value)


def test_pengembangan_dengan_localhost_dan_app_check_mati():
    s = baca_setelan(
        {
            "LINGKUNGAN": "pengembangan",
            "APP_CHECK_WAJIB": "0",
            "ASAL_WEB_DIIZINKAN": "http://localhost:5173, http://localhost:5174",
        }
    )
    assert s.app_check_wajib is False
    assert s.asal_web_diizinkan == ("http://localhost:5173", "http://localhost:5174")


@pytest.mark.parametrize("env", [STAGING_SAH, PRODUKSI_SAH])
def test_staging_dan_produksi_sah(env):
    s = baca_setelan(env)
    assert s.lingkungan == env["LINGKUNGAN"]
    assert s.versi == "a1b2c3d"
    assert s.app_check_wajib is True


@pytest.mark.parametrize(
    "env",
    [
        {},
        {"LINGKUNGAN": ""},
        {"LINGKUNGAN": "prod"},
        {"LINGKUNGAN": "Produksi"},
        {**STAGING_SAH, "APP_CHECK_WAJIB": "0"},
        {k: v for k, v in STAGING_SAH.items() if k != "APP_CHECK_WAJIB"},
        {**PRODUKSI_SAH, "APP_CHECK_WAJIB": "ya"},
        {**PRODUKSI_SAH, "ASAL_WEB_DIIZINKAN": "https://contoh.web.app,http://localhost:5173"},
        {**STAGING_SAH, "ASAL_WEB_DIIZINKAN": "http://127.0.0.1:5173"},
        {**STAGING_SAH, "ASAL_WEB_DIIZINKAN": "http://[::1]:5173"},
        {"LINGKUNGAN": "pengembangan", "ASAL_WEB_DIIZINKAN": "*"},
        {**PRODUKSI_SAH, "ASAL_WEB_DIIZINKAN": "https://*.web.app"},
        {**PRODUKSI_SAH, "ASAL_WEB_DIIZINKAN": "https://contoh.web.app/"},
        {**PRODUKSI_SAH, "ASAL_WEB_DIIZINKAN": "contoh.web.app"},
        {k: v for k, v in STAGING_SAH.items() if k != "VERSI"},
        {**PRODUKSI_SAH, "VERSI": "abc"},
        {**PRODUKSI_SAH, "VERSI": "A1B2C3D"},
        {"LINGKUNGAN": "pengembangan", "APP_CHECK_WAJIB": "tidak"},
        *[{k: v for k, v in STAGING_SAH.items() if k != hilang} for hilang in WAJIB_STAGING],
        {**PRODUKSI_SAH, "GEMINI_API_KEY": "  "},
        {**STAGING_SAH, "GOOGLE_CLOUD_PROJECT": "Project Saya"},
        {**STAGING_SAH, "BUCKET_FOTO": "gs://contoh"},
        {**STAGING_SAH, "MODEL_LIVE": "model live/../x"},
        {**STAGING_SAH, "SUARA_LIVE": "Fola; rm"},
        {**STAGING_SAH, "DIMENSI_EMBEDDING": "768.5"},
        {**STAGING_SAH, "AMBANG_KEMIRIPAN": "nan"},
        {**STAGING_SAH, "AMBANG_KEMIRIPAN": "1.5"},
        {**STAGING_SAH, "JARAK_GABUNG_METER": "0"},
        {"LINGKUNGAN": "pengembangan", "MODEL_LIVE": "ada spasi"},
        {"LINGKUNGAN": "pengembangan", "DIMENSI_EMBEDDING": "banyak"},
    ],
)
def test_menolak_menyala(env):
    with pytest.raises(SetelanTidakSah):
        baca_setelan(env)


def _baca_env_yaml(berkas: Path) -> dict[str, str]:
    # Berkas env.*.yaml hanya berisi baris KUNCI: "nilai", jadi cukup dibaca dengan pola.
    pola = re.compile(r'^([A-Z_]+):\s*"([^"]*)"\s*$')
    hasil = {}
    for baris in berkas.read_text(encoding="utf-8").splitlines():
        if cocok := pola.match(baris):
            hasil[cocok.group(1)] = cocok.group(2)
    return hasil


@pytest.mark.parametrize("nama", ["env.staging.yaml", "env.produksi.yaml"])
def test_berkas_env_cloud_run_lolos_aturan_menyala(nama):
    # skrip/deploy.sh menambahkan VERSI ke berkas ini sebelum memasang.
    # Kedua kunci diisi Secret Manager lewat --set-secrets, bukan lewat berkas ini.
    env = {**_baca_env_yaml(Path(__file__).parent.parent / nama), "VERSI": "a1b2c3d", **KUNCI_PALSU}
    s = baca_setelan(env)
    assert s.lingkungan in ("staging", "produksi")
    assert s.asal_web_diizinkan
    assert s.project and s.bucket_foto and s.model_live and s.model_flash and s.model_embedding


@pytest.mark.parametrize("nama", ["env.staging.yaml", "env.produksi.yaml"])
def test_berkas_env_cloud_run_tanpa_kunci(nama):
    berkas = (Path(__file__).parent.parent / nama).read_text(encoding="utf-8")
    assert "API_KEY" not in berkas


# --- Sakelar demo: token Live tanpa batas laju ---------------------------------------


def test_token_live_tanpa_batas_bawaan_mati():
    assert baca_setelan(STAGING_SAH).token_live_tanpa_batas is False


def test_token_live_tanpa_batas_boleh_di_staging():
    assert baca_setelan({**STAGING_SAH, "TOKEN_LIVE_TANPA_BATAS": "1"}).token_live_tanpa_batas is True


@pytest.mark.parametrize("nilai", ["ya", "true", "2"])
def test_token_live_tanpa_batas_nilai_aneh_ditolak(nilai):
    with pytest.raises(SetelanTidakSah):
        baca_setelan({**STAGING_SAH, "TOKEN_LIVE_TANPA_BATAS": nilai})


def test_token_live_tanpa_batas_ditolak_di_produksi():
    with pytest.raises(SetelanTidakSah, match="TOKEN_LIVE_TANPA_BATAS"):
        baca_setelan({**PRODUKSI_SAH, "TOKEN_LIVE_TANPA_BATAS": "1"})
