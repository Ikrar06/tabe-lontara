"""Dua berkas sumber yang dibaca server saat menyala (keputusan Deryl 18 Des, catatan/j1.md).

- data/kategori-lontara.json: 47 kategori Lontara+, daftar kategori darurat, dan kebutuhan nomor HP
  per kelompok kategori (K-28).
- docs/INSTRUKSI-SISTEM-TABE.md: blok ```text di bawah "## Instruksi sistem" dan blok ```json di
  bawah "## Deklarasi fungsi".

Jalurnya relatif terhadap folder server/ (../data, ../docs), sama di laptop dan di image
(/app/server, /app/data, /app/docs). Bila salah satu tidak lengkap, server menolak menyala.
"""

import copy
import functools
import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal, get_args

from model import NamaFungsi

AKAR_REPO = Path(__file__).resolve().parent.parent
BERKAS_KATEGORI = AKAR_REPO / "data" / "kategori-lontara.json"
BERKAS_INSTRUKSI = AKAR_REPO / "docs" / "INSTRUKSI-SISTEM-TABE.md"

JUMLAH_KATEGORI = 47
NAMA_FUNGSI: frozenset[str] = frozenset(get_args(NamaFungsi))

KebutuhanKontak = Literal["tidak", "wajib", "opsional", "darurat"]
# Kelompok yang ditulis di berkas. Kategori yang tidak disebut berarti "tidak".
KELOMPOK_KONTAK: tuple[KebutuhanKontak, ...] = ("wajib", "opsional", "darurat")


class SumberTidakSah(Exception):
    """Berkas sumber tidak ada atau bentuknya tidak sesuai. Server tidak boleh menyala."""


@dataclass(frozen=True)
class Sumber:
    # Urutan sesuai form Lontara+.
    kategori: tuple[str, ...]
    darurat: frozenset[str]
    # Instruksi sistem sesi Live, sudah ditambah daftar kategori.
    instruksi_live: str
    # Deklarasi fungsi sesi Live; enum kategori isi_aduan sudah diisi 47 nama.
    deklarasi_fungsi: tuple[dict[str, Any], ...]
    # Kategori per kelompok nomor HP (K-28). Kategori lain tidak meminta nomor.
    kelompok_kontak: tuple[tuple[KebutuhanKontak, frozenset[str]], ...] = ()

    @property
    def kategori_sah(self) -> frozenset[str]:
        return frozenset(self.kategori)

    def kebutuhan_kontak(self, kategori: str) -> KebutuhanKontak:
        for kelompok, anggota in self.kelompok_kontak:
            if kategori in anggota:
                return kelompok
        return "tidak"


def _blok_di_bawah(teks: str, judul: str, bahasa: str) -> str:
    """Isi blok kode ```<bahasa> pertama setelah judul `## <judul>`, sebelum judul ## berikutnya."""
    cocok = re.search(rf"^## {re.escape(judul)}[ \t]*$", teks, flags=re.MULTILINE)
    if not cocok:
        raise SumberTidakSah(f'Judul "## {judul}" tidak ada di {BERKAS_INSTRUKSI.name}.')
    sisa = teks[cocok.end() :]
    berikut = re.search(r"^## ", sisa, flags=re.MULTILINE)
    bagian = sisa[: berikut.start()] if berikut else sisa
    blok = re.search(rf"^```{bahasa}[ \t]*\n(.*?)^```[ \t]*$", bagian, flags=re.MULTILINE | re.DOTALL)
    if not blok or not blok.group(1).strip():
        raise SumberTidakSah(f'Blok ```{bahasa} di bawah "## {judul}" tidak ada atau kosong.')
    return blok.group(1).strip()


def _baca_kebutuhan_kontak(
    data: dict, kategori: tuple[str, ...], darurat: frozenset[str], nama_berkas: str
) -> tuple[tuple[KebutuhanKontak, frozenset[str]], ...]:
    """Kelompok wajib, opsional, darurat: daftar nama kategori yang sah, tidak saling tumpang tindih.
    Kelompok darurat harus bagian dari darurat_arahkan_ke_112 supaya arahan 112 tetap satu sumber."""
    mentah = data.get("kebutuhan_kontak")
    salah = f'"kebutuhan_kontak" di {nama_berkas}'
    if not isinstance(mentah, dict) or set(mentah) != set(KELOMPOK_KONTAK):
        raise SumberTidakSah(f"{salah} harus objek dengan kunci {', '.join(KELOMPOK_KONTAK)}.")
    sah = set(kategori)
    sudah: set[str] = set()
    hasil: list[tuple[KebutuhanKontak, frozenset[str]]] = []
    for kelompok in KELOMPOK_KONTAK:
        anggota = mentah[kelompok]
        if not isinstance(anggota, list) or not all(isinstance(k, str) and k in sah for k in anggota):
            raise SumberTidakSah(f"{salah}.{kelompok} harus daftar nama dari \"kategori\".")
        if sudah & set(anggota) or len(set(anggota)) != len(anggota):
            raise SumberTidakSah(f"{salah}: satu kategori hanya boleh ada di satu kelompok.")
        sudah |= set(anggota)
        hasil.append((kelompok, frozenset(anggota)))
    if not dict(hasil)["darurat"] <= darurat:
        raise SumberTidakSah(f'{salah}.darurat harus bagian dari "darurat_arahkan_ke_112".')
    return tuple(hasil)


def _baca_kategori(
    berkas: Path,
) -> tuple[tuple[str, ...], frozenset[str], tuple[tuple[KebutuhanKontak, frozenset[str]], ...]]:
    try:
        data = json.loads(berkas.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise SumberTidakSah(f"{berkas.name} tidak bisa dibaca sebagai JSON ({type(exc).__name__}).") from None
    kategori = data.get("kategori") if isinstance(data, dict) else None
    if (
        not isinstance(kategori, list)
        or len(kategori) != JUMLAH_KATEGORI
        or not all(isinstance(k, str) and k.strip() == k and k for k in kategori)
        or len(set(kategori)) != JUMLAH_KATEGORI
    ):
        raise SumberTidakSah(f'"kategori" di {berkas.name} harus {JUMLAH_KATEGORI} nama berbeda yang tidak kosong.')
    darurat = data.get("darurat_arahkan_ke_112", [])
    if not isinstance(darurat, list) or not set(darurat) <= set(kategori):
        raise SumberTidakSah(f'"darurat_arahkan_ke_112" di {berkas.name} harus bagian dari "kategori".')
    kelompok = _baca_kebutuhan_kontak(data, tuple(kategori), frozenset(darurat), berkas.name)
    return tuple(kategori), frozenset(darurat), kelompok


def _baca_fungsi(teks_json: str, kategori: tuple[str, ...]) -> tuple[dict[str, Any], ...]:
    try:
        daftar = json.loads(teks_json)
    except ValueError:
        raise SumberTidakSah('Blok ```json di bawah "## Deklarasi fungsi" bukan JSON yang sah.') from None
    if not isinstance(daftar, list) or not all(isinstance(f, dict) and isinstance(f.get("name"), str) for f in daftar):
        raise SumberTidakSah("Deklarasi fungsi harus daftar objek yang masing-masing punya name.")
    nama = [f["name"] for f in daftar]
    if len(nama) != len(set(nama)) or set(nama) != NAMA_FUNGSI:
        raise SumberTidakSah(
            "Nama fungsi di deklarasi harus sama persis dengan NamaFungsi di kontrak: " + ", ".join(sorted(NAMA_FUNGSI)) + "."
        )
    hasil = copy.deepcopy(daftar)
    isi_aduan = next(f for f in hasil if f["name"] == "isi_aduan")
    try:
        isi_aduan["parameters"]["properties"]["kategori"]["enum"] = list(kategori)
    except (KeyError, TypeError):
        raise SumberTidakSah("isi_aduan harus punya parameters.properties.kategori.") from None
    return tuple(hasil)


def _susun_instruksi(
    instruksi: str,
    kategori: tuple[str, ...],
    darurat: frozenset[str],
    kelompok: tuple[tuple[KebutuhanKontak, frozenset[str]], ...] = (),
) -> str:
    daftar = "\n".join(f"- {k}" for k in kategori)

    def urut(anggota: frozenset[str]) -> str:
        return ", ".join(k for k in kategori if k in anggota) or "tidak ada"

    per_kelompok = dict(kelompok)
    return (
        f"{instruksi}\n\n"
        "DAFTAR KATEGORI RESMI\n"
        "Untuk isi_aduan, pilih tepat salah satu nama di bawah, ditulis persis sama.\n"
        f"{daftar}\n\n"
        f"Kategori yang termasuk darurat (arahkan ke Call Center 112): {urut(darurat)}.\n\n"
        "KELOMPOK NOMOR HP\n"
        f"Kategori yang perlu nomor HP (minta sekali, sebut alasannya): {urut(per_kelompok.get('wajib', frozenset()))}.\n"
        "Kategori sensitif (tawarkan nomor HP, boleh ditolak, nomor dirahasiakan): "
        f"{urut(per_kelompok.get('opsional', frozenset()))}.\n"
        "Kategori lain tidak memerlukan nomor HP."
    )


@functools.cache
def sumber_aktif() -> Sumber:
    """Sumber dari berkas di repo, dibaca sekali per proses (main.buat_app dan agen)."""
    return muat_sumber()


def muat_sumber(berkas_kategori: Path = BERKAS_KATEGORI, berkas_instruksi: Path = BERKAS_INSTRUKSI) -> Sumber:
    """Membaca dan memeriksa kedua berkas. Melempar SumberTidakSah bila tidak lengkap."""
    kategori, darurat, kelompok = _baca_kategori(berkas_kategori)
    try:
        teks = berkas_instruksi.read_text(encoding="utf-8")
    except OSError as exc:
        raise SumberTidakSah(f"{berkas_instruksi.name} tidak bisa dibaca ({type(exc).__name__}).") from None
    instruksi = _blok_di_bawah(teks, "Instruksi sistem", "text")
    fungsi = _baca_fungsi(_blok_di_bawah(teks, "Deklarasi fungsi", "json"), kategori)
    return Sumber(
        kategori=kategori,
        darurat=darurat,
        instruksi_live=_susun_instruksi(instruksi, kategori, darurat, kelompok),
        deklarasi_fungsi=fungsi,
        kelompok_kontak=kelompok,
    )
