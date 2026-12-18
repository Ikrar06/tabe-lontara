"""Isi pemeriksaan skrip/periksa-keamanan.py (butir KM7). Lihat skrip itu untuk cara pakai.

Setiap pemeriksaan mengembalikan Hasil dengan status LOLOS, PERLU DICEK, atau GAGAL.
Kunci yang ditemukan tidak pernah ditampilkan utuh, hanya awalannya (samarkan()).

Pola di berkas ini sengaja ditulis tanpa urutan huruf yang dicarinya, supaya
berkas ini sendiri tidak terdeteksi saat histori git diperiksa.
"""

import json
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path

AKAR = Path(__file__).resolve().parent.parent

LOLOS, PERLU_DICEK, GAGAL = "LOLOS", "PERLU DICEK", "GAGAL"
_URUTAN = {LOLOS: 0, PERLU_DICEK: 1, GAGAL: 2}

# Pasti berbahaya bila ada di hasil build atau di repositori.
POLA_GAWAT = {
    "kunci privat": re.compile(r"-{5}BEGIN [A-Z ]*PRIVATE KEY-{5}"),
    "isian private_key akun layanan": re.compile(r"\"private_key\"\s*:"),
    "berkas akun layanan": re.compile(r"\"type\"\s*:\s*\"service_account\""),
    "email akun layanan": re.compile(r"[a-z0-9-]+@[a-z0-9-]+\.iam\.gserviceaccount\.com"),
}
# Kunci API Google. Di hasil build wajar untuk kunci web Firebase dan Maps browser,
# tetapi kunci Gemini berbentuk sama, jadi tiap kunci harus dicocokkan manusia.
POLA_KUNCI_GOOGLE = re.compile(r"AIza[0-9A-Za-z_\-]{35}")
# T12: tanpa atribusi agen di pesan commit.
POLA_ATRIBUSI = re.compile(r"co-authored-by|generated with|claude|anthropic", re.IGNORECASE)
# Berkas yang tidak boleh terlacak git.
POLA_BERKAS_TERLARANG = re.compile(
    r"(^|/)\.env(\.(?!example$)[^/]+)?$|adminsdk[^/]*\.json$|(^|/)serviceAccount[^/]*\.json$|\.pem$|\.key$",
    re.IGNORECASE,
)


@dataclass
class Hasil:
    nama: str
    status: str
    rincian: list[str] = field(default_factory=list)


def gabung_status(*status: str) -> str:
    return max(status, key=_URUTAN.__getitem__) if status else LOLOS


def samarkan(kunci: str) -> str:
    """Hanya enam huruf awal dan panjangnya, cukup untuk dicocokkan di console."""
    return f"{kunci[:6]}... ({len(kunci)} huruf)"


def cari_di_teks(teks: str) -> tuple[list[str], set[str]]:
    """Nama pola gawat yang cocok, dan kunci Google (utuh, untuk dihitung lalu disamarkan)."""
    gawat = [nama for nama, pola in POLA_GAWAT.items() if pola.search(teks)]
    return gawat, set(POLA_KUNCI_GOOGLE.findall(teks))


def _jalankan(perintah: list[str], cwd: Path) -> subprocess.CompletedProcess:
    # Perintah dan argumennya tetap di kode, tidak ada yang berasal dari masukan pengguna.
    return subprocess.run(perintah, cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace", check=False)


# ---------------------------------------------------------------------------
# Pustaka
# ---------------------------------------------------------------------------


def nilai_npm_audit(laporan: dict) -> tuple[str, list[str]]:
    jumlah = laporan.get("metadata", {}).get("vulnerabilities", {})
    tinggi = jumlah.get("high", 0) + jumlah.get("critical", 0)
    ringan = jumlah.get("moderate", 0) + jumlah.get("low", 0)
    rincian = [f"{nama} ({v.get('severity')})" for nama, v in sorted(laporan.get("vulnerabilities", {}).items())]
    if tinggi:
        return GAGAL, [f"{tinggi} temuan tinggi atau kritis"] + rincian
    if ringan:
        return PERLU_DICEK, [f"{ringan} temuan sedang atau rendah"] + rincian
    return LOLOS, ["0 temuan"]


def periksa_npm(folder: str) -> Hasil:
    nama = f"Pustaka {folder}/ (npm audit)"
    npm = shutil.which("npm")
    if not npm:
        return Hasil(nama, GAGAL, ["npm tidak ditemukan"])
    keluaran = _jalankan([npm, "audit", "--omit=dev", "--json"], AKAR / folder)
    try:
        status, rincian = nilai_npm_audit(json.loads(keluaran.stdout))
    except ValueError:
        return Hasil(nama, GAGAL, ["npm audit tidak memberi jawaban yang bisa dibaca (perlu internet)"])
    return Hasil(nama, status, rincian)


def nilai_pip_audit(laporan: dict) -> tuple[str, list[str]]:
    rincian: list[str] = []
    for paket in laporan.get("dependencies", []):
        for celah in paket.get("vulns", []):
            perbaikan = ", ".join(sorted(set(celah.get("fix_versions", [])))) or "belum ada"
            baris = f"{paket['name']} {paket.get('version', '')}: {celah.get('id')} (perbaikan: {perbaikan})"
            if baris not in rincian:
                rincian.append(baris)
    if rincian:
        # pip-audit tidak memberi tingkat keparahan; cek di osv.dev, lalu perbaiki atau catat alasannya.
        return GAGAL, [f"{len(rincian)} celah diketahui, cek tingkatnya di https://osv.dev"] + rincian
    return LOLOS, [f"0 celah pada {len(laporan.get('dependencies', []))} paket"]


def periksa_pip(nama: str, argumen: list[str]) -> Hasil:
    keluaran = _jalankan([sys.executable, "-m", "pip_audit", "--format", "json", "--progress-spinner", "off", *argumen], AKAR)
    if "No module named pip_audit" in keluaran.stderr:
        return Hasil(nama, GAGAL, ["pip-audit belum terpasang: python -m pip install -r skrip/requirements.txt"])
    try:
        status, rincian = nilai_pip_audit(json.loads(keluaran.stdout))
    except ValueError:
        return Hasil(nama, GAGAL, ["pip-audit tidak memberi jawaban yang bisa dibaca (perlu internet)"])
    return Hasil(nama, status, rincian)


# ---------------------------------------------------------------------------
# Hasil build (T6)
# ---------------------------------------------------------------------------


def bangun(folder: str) -> Hasil | None:
    npm = shutil.which("npm")
    keluaran = _jalankan([npm or "npm", "run", "build"], AKAR / folder)
    if keluaran.returncode != 0:
        return Hasil(f"Build {folder}/", GAGAL, ["npm run build gagal"] + keluaran.stderr.strip().splitlines()[-5:])
    return None


def periksa_build(folder: str) -> Hasil:
    nama = f"Hasil build {folder}/dist (T6)"
    dist = AKAR / folder / "dist"
    if not dist.is_dir():
        return Hasil(nama, PERLU_DICEK, ["Belum ada hasil build. Jalankan dengan --bangun, atau periksa build yang akan dipasang."])
    gawat: list[str] = []
    kunci: dict[str, set[str]] = {}
    peta_sumber = []
    for berkas in sorted(p for p in dist.rglob("*") if p.is_file()):
        relatif = berkas.relative_to(AKAR).as_posix()
        if berkas.suffix == ".map":
            peta_sumber.append(relatif)
            continue
        if berkas.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp", ".ico", ".woff", ".woff2", ".ttf"):
            continue
        g, k = cari_di_teks(berkas.read_text(encoding="utf-8", errors="replace"))
        gawat += [f"{n} di {relatif}" for n in g]
        for satu in k:
            kunci.setdefault(satu, set()).add(relatif)
    rincian = gawat + [f"peta sumber ikut di build: {p}" for p in peta_sumber]
    if rincian:
        return Hasil(nama, GAGAL, rincian)
    if kunci:
        return Hasil(
            nama,
            PERLU_DICEK,
            ["Kunci Google di hasil build. Pastikan tiap kunci adalah kunci web Firebase atau Maps browser yang dibatasi (T33), bukan kunci Gemini:"]
            + [f"{samarkan(k)} di {', '.join(sorted(b))}" for k, b in sorted(kunci.items())],
        )
    return Hasil(nama, LOLOS, ["Tanpa kunci, kunci akun layanan, atau peta sumber"])


# ---------------------------------------------------------------------------
# Repositori (T32, T12)
# ---------------------------------------------------------------------------


def periksa_berkas_terlacak() -> Hasil:
    nama = "Berkas rahasia terlacak git"
    daftar = _jalankan(["git", "ls-files"], AKAR).stdout.splitlines()
    temuan = [b for b in daftar if POLA_BERKAS_TERLARANG.search(b)]
    if temuan:
        return Hasil(nama, GAGAL, temuan)
    return Hasil(nama, LOLOS, [f"{len(daftar)} berkas terlacak, tanpa .env atau berkas kunci"])


def periksa_histori() -> Hasil:
    nama = "Kunci di histori git (T32)"
    # --all: semua cabang dan tag yang ada di laptop ini, termasuk origin/*. Tarik dulu supaya lengkap.
    teks = _jalankan(["git", "log", "--all", "-p", "--no-color", "--no-ext-diff", "--format=@@commit %h"], AKAR).stdout
    gawat, kunci = [], set()
    commit = "?"
    for baris in teks.splitlines():
        if baris.startswith("@@commit "):
            commit = baris.split(" ", 1)[1]
            continue
        if not baris.startswith("+") or baris.startswith("+++"):
            continue
        g, k = cari_di_teks(baris)
        gawat += [f"{n} di commit {commit}" for n in g]
        kunci |= {f"{samarkan(x)} di commit {commit}" for x in k}
    if gawat or kunci:
        return Hasil(nama, GAGAL, sorted(set(gawat)) + sorted(kunci) + ["Cabut kunci itu di console lebih dulu; histori main hanya ditulis ulang bersama Deryl."])
    return Hasil(nama, LOLOS, ["Tanpa kunci di semua commit yang ada di laptop ini"])


def periksa_atribusi() -> Hasil:
    nama = "Atribusi agen di commit (T12)"
    teks = _jalankan(["git", "log", "--format=@@commit %h%n%an <%ae>%n%B"], AKAR).stdout
    temuan, commit = [], "?"
    for baris in teks.splitlines():
        if baris.startswith("@@commit "):
            commit = baris.split(" ", 1)[1]
        elif POLA_ATRIBUSI.search(baris):
            temuan.append(f"{commit}: {baris.strip()[:100]}")
    if temuan:
        return Hasil(nama, GAGAL, temuan)
    return Hasil(nama, LOLOS, ["Tanpa atribusi agen di cabang ini"])
