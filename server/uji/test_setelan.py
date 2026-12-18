"""Aturan menyala server (docs/LINGKUNGAN.md, "Aturan" butir 4)."""

import re
from pathlib import Path

import pytest

from setelan import SetelanTidakSah, baca_setelan

STAGING_SAH = {
    "LINGKUNGAN": "staging",
    "APP_CHECK_WAJIB": "1",
    "ASAL_WEB_DIIZINKAN": "https://contoh-stg.web.app",
    "VERSI": "a1b2c3d",
}
PRODUKSI_SAH = {**STAGING_SAH, "LINGKUNGAN": "produksi", "ASAL_WEB_DIIZINKAN": "https://contoh.web.app"}


def test_pengembangan_paling_sedikit():
    s = baca_setelan({"LINGKUNGAN": "pengembangan"})
    assert s.lingkungan == "pengembangan"
    assert s.versi == "lokal"
    assert s.app_check_wajib is True
    assert s.asal_web_diizinkan == ()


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
    env = {**_baca_env_yaml(Path(__file__).parent.parent / nama), "VERSI": "a1b2c3d"}
    s = baca_setelan(env)
    assert s.lingkungan in ("staging", "produksi")
    assert s.asal_web_diizinkan
