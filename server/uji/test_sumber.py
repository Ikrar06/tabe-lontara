"""Berkas sumber yang dibaca server saat menyala (sumber.py, K-31).

Berkas sebenarnya dari repo dibaca langsung. Bentuk yang rusak diuji dengan salinan di tmp_path.
"""

import json
from pathlib import Path

import pytest

import sumber
from sumber import BERKAS_INSTRUKSI, BERKAS_KATEGORI, NAMA_FUNGSI, SumberTidakSah, muat_sumber

FUNGSI_SAH = [
    {
        "name": "isi_aduan",
        "parameters": {"type": "object", "properties": {"kategori": {"type": "string", "enum": ["lama"]}}},
    },
    *({"name": nama, "parameters": {"type": "object", "properties": {}}} for nama in sorted(NAMA_FUNGSI - {"isi_aduan"})),
]


def dokumen(
    *,
    pembuka: str = "",
    judul_instruksi: str = "## Instruksi sistem",
    instruksi: str = "Kamu adalah Tabe'.",
    judul_fungsi: str = "## Deklarasi fungsi",
    fungsi: str | None = None,
) -> str:
    isi_fungsi = json.dumps(FUNGSI_SAH, ensure_ascii=False) if fungsi is None else fungsi
    return (
        "# Instruksi sistem dan fungsi sesi Live\n\n"
        f"{pembuka}"
        f"{judul_instruksi}\n\n```text\n{instruksi}\n```\n\n"
        f"{judul_fungsi}\n\n```json\n{isi_fungsi}\n```\n\n"
        "## Kalimat uji cepat\n\n```text\nbukan instruksi\n```\n"
    )


def tulis(tmp_path: Path, teks: str) -> Path:
    berkas = tmp_path / "INSTRUKSI-SISTEM-TABE.md"
    berkas.write_bytes(teks.encode("utf-8"))
    return berkas


def kategori_dengan(tmp_path: Path, data: object) -> Path:
    berkas = tmp_path / "kategori-lontara.json"
    berkas.write_bytes(json.dumps(data, ensure_ascii=False).encode("utf-8"))
    return berkas


# ---------------------------------------------------------------------------
# Berkas sebenarnya
# ---------------------------------------------------------------------------


def test_berkas_repo_terbaca_lengkap() -> None:
    hasil = muat_sumber()
    assert len(hasil.kategori) == 47
    assert hasil.darurat <= hasil.kategori_sah
    assert {f["name"] for f in hasil.deklarasi_fungsi} == NAMA_FUNGSI
    isi_aduan = next(f for f in hasil.deklarasi_fungsi if f["name"] == "isi_aduan")
    assert isi_aduan["parameters"]["properties"]["kategori"]["enum"] == list(hasil.kategori)
    assert hasil.instruksi_live.startswith("Kamu adalah Tabe'")
    assert "DAFTAR KATEGORI RESMI" in hasil.instruksi_live
    assert all(f"- {k}" in hasil.instruksi_live for k in hasil.kategori)
    # Paragraf pengantar berkas (K-31) bukan bagian instruksi.
    assert "Berkas ini dibaca server" not in hasil.instruksi_live
    assert "```" not in hasil.instruksi_live


def test_jalur_berkas_relatif_dari_akar_repo() -> None:
    assert BERKAS_KATEGORI == sumber.AKAR_REPO / "data" / "kategori-lontara.json"
    assert BERKAS_INSTRUKSI == sumber.AKAR_REPO / "docs" / "INSTRUKSI-SISTEM-TABE.md"


def test_hasil_tidak_mengubah_satu_sama_lain() -> None:
    a = muat_sumber()
    b = muat_sumber()
    a.deklarasi_fungsi[0]["name"] = "diubah"
    assert b.deklarasi_fungsi[0]["name"] != "diubah"


# ---------------------------------------------------------------------------
# Judul bagian
# ---------------------------------------------------------------------------


def test_judul_disebut_di_tengah_kalimat_tidak_dihitung(tmp_path: Path) -> None:
    # Seperti paragraf K-31 di atas judul: menyebut kedua judul dan bahasa bloknya.
    pembuka = (
        '**Berkas ini dibaca server (K-31).** Server mengambil blok `text` di bawah "## Instruksi sistem" '
        'dan blok `json` di bawah "## Deklarasi fungsi". Jangan mengubah kedua judul.\n\n'
        "```text\nblok umpan sebelum judul\n```\n\n"
    )
    hasil = muat_sumber(BERKAS_KATEGORI, tulis(tmp_path, dokumen(pembuka=pembuka)))
    assert hasil.instruksi_live.startswith("Kamu adalah Tabe'.")
    assert "umpan" not in hasil.instruksi_live
    assert "Berkas ini dibaca server" not in hasil.instruksi_live


def test_judul_dengan_spasi_di_ujung_tetap_dikenali(tmp_path: Path) -> None:
    hasil = muat_sumber(BERKAS_KATEGORI, tulis(tmp_path, dokumen(judul_instruksi="## Instruksi sistem  ")))
    assert hasil.instruksi_live.startswith("Kamu adalah Tabe'.")


@pytest.mark.parametrize(
    "judul",
    ["## Instruksi sistem (lama)", "### Instruksi sistem", "##Instruksi sistem", " ## Instruksi sistem", "## instruksi sistem"],
)
def test_judul_yang_berubah_ditolak(tmp_path: Path, judul: str) -> None:
    with pytest.raises(SumberTidakSah, match="Instruksi sistem"):
        muat_sumber(BERKAS_KATEGORI, tulis(tmp_path, dokumen(judul_instruksi=judul)))


def test_judul_fungsi_hilang_ditolak(tmp_path: Path) -> None:
    with pytest.raises(SumberTidakSah, match="Deklarasi fungsi"):
        muat_sumber(BERKAS_KATEGORI, tulis(tmp_path, dokumen(judul_fungsi="## Fungsi")))


def test_blok_hanya_dicari_di_bagiannya_sendiri(tmp_path: Path) -> None:
    # Bagian instruksi tanpa blok text: blok text di bagian lain tidak boleh dipakai.
    teks = dokumen().replace("```text\nKamu adalah Tabe'.\n```", "Belum ada.")
    with pytest.raises(SumberTidakSah, match="```text"):
        muat_sumber(BERKAS_KATEGORI, tulis(tmp_path, teks))


def test_blok_kosong_ditolak(tmp_path: Path) -> None:
    with pytest.raises(SumberTidakSah, match="kosong"):
        muat_sumber(BERKAS_KATEGORI, tulis(tmp_path, dokumen(instruksi="   ")))


def test_akhir_baris_crlf_tetap_terbaca(tmp_path: Path) -> None:
    berkas = tmp_path / "INSTRUKSI-SISTEM-TABE.md"
    berkas.write_bytes(dokumen().replace("\n", "\r\n").encode("utf-8"))
    hasil = muat_sumber(BERKAS_KATEGORI, berkas)
    assert hasil.instruksi_live.startswith("Kamu adalah Tabe'.")


# ---------------------------------------------------------------------------
# Deklarasi fungsi
# ---------------------------------------------------------------------------


def test_json_rusak_ditolak(tmp_path: Path) -> None:
    with pytest.raises(SumberTidakSah, match="bukan JSON"):
        muat_sumber(BERKAS_KATEGORI, tulis(tmp_path, dokumen(fungsi="[{")))


def test_nama_fungsi_kurang_ditolak(tmp_path: Path) -> None:
    fungsi = json.dumps([f for f in FUNGSI_SAH if f["name"] != "dukung_kasus"])
    with pytest.raises(SumberTidakSah, match="NamaFungsi"):
        muat_sumber(BERKAS_KATEGORI, tulis(tmp_path, dokumen(fungsi=fungsi)))


def test_nama_fungsi_asing_ditolak(tmp_path: Path) -> None:
    fungsi = json.dumps([*FUNGSI_SAH, {"name": "hapus_kasus", "parameters": {}}])
    with pytest.raises(SumberTidakSah, match="NamaFungsi"):
        muat_sumber(BERKAS_KATEGORI, tulis(tmp_path, dokumen(fungsi=fungsi)))


def test_nama_fungsi_ganda_ditolak(tmp_path: Path) -> None:
    fungsi = json.dumps([*FUNGSI_SAH, FUNGSI_SAH[1]])
    with pytest.raises(SumberTidakSah, match="NamaFungsi"):
        muat_sumber(BERKAS_KATEGORI, tulis(tmp_path, dokumen(fungsi=fungsi)))


def test_isi_aduan_tanpa_kategori_ditolak(tmp_path: Path) -> None:
    fungsi = json.dumps([{"name": "isi_aduan", "parameters": {}}, *FUNGSI_SAH[1:]])
    with pytest.raises(SumberTidakSah, match="kategori"):
        muat_sumber(BERKAS_KATEGORI, tulis(tmp_path, dokumen(fungsi=fungsi)))


def test_enum_kategori_diganti_47_nama(tmp_path: Path) -> None:
    hasil = muat_sumber(BERKAS_KATEGORI, tulis(tmp_path, dokumen()))
    isi_aduan = next(f for f in hasil.deklarasi_fungsi if f["name"] == "isi_aduan")
    assert isi_aduan["parameters"]["properties"]["kategori"]["enum"] == list(hasil.kategori)


# ---------------------------------------------------------------------------
# Kategori
# ---------------------------------------------------------------------------


def _kategori_asli() -> dict:
    return json.loads(BERKAS_KATEGORI.read_text(encoding="utf-8"))


@pytest.mark.parametrize(
    "ubah",
    [
        lambda d: d["kategori"].pop(),
        lambda d: d["kategori"].append("Kategori Tambahan"),
        lambda d: d["kategori"].__setitem__(1, d["kategori"][0]),
        lambda d: d["kategori"].__setitem__(0, " " + d["kategori"][0]),
        lambda d: d["kategori"].__setitem__(0, ""),
        lambda d: d.pop("kategori"),
        lambda d: d.__setitem__("darurat_arahkan_ke_112", ["Bukan Kategori"]),
    ],
    ids=["kurang", "lebih", "ganda", "spasi", "kosong", "tidak-ada", "darurat-asing"],
)
def test_kategori_tidak_sah_ditolak(tmp_path: Path, ubah) -> None:
    data = _kategori_asli()
    ubah(data)
    with pytest.raises(SumberTidakSah):
        muat_sumber(kategori_dengan(tmp_path, data), BERKAS_INSTRUKSI)


def test_berkas_hilang_ditolak(tmp_path: Path) -> None:
    with pytest.raises(SumberTidakSah):
        muat_sumber(tmp_path / "tidak-ada.json", BERKAS_INSTRUKSI)
    with pytest.raises(SumberTidakSah):
        muat_sumber(BERKAS_KATEGORI, tmp_path / "tidak-ada.md")
