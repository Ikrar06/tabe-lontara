"""Uji pemeriksa keamanan tanpa jaringan: python skrip/uji_keamanan.py

Kunci palsu disusun saat uji berjalan, supaya berkas ini tidak berisi pola kunci
utuh dan tidak memicu pemindai rahasia GitHub atau periksa_histori().
"""

import os
import subprocess
import tempfile
import unittest
from pathlib import Path

import keamanan
from keamanan import GAGAL, LOLOS, PERLU_DICEK, cari_di_teks, gabung_status, nilai_npm_audit, nilai_pip_audit, samarkan

KUNCI_PALSU = "AI" + "za" + "Sy" + "X" * 33
BLOK_PRIVAT = "-" * 5 + "BEGIN PRIVATE " + "KEY" + "-" * 5 + "\nMIIabc\n" + "-" * 5 + "END PRIVATE KEY" + "-" * 5
AKUN_LAYANAN = '{"type": "service' + '_account", "private' + '_key": "x", "client_email": "a@b-c.iam.gservice' + 'account.com"}'


def _git(akar: Path, *argumen: str) -> None:
    env = dict(os.environ, GIT_AUTHOR_NAME="uji", GIT_AUTHOR_EMAIL="uji@contoh.invalid", GIT_COMMITTER_NAME="uji", GIT_COMMITTER_EMAIL="uji@contoh.invalid")
    subprocess.run(["git", "-c", "core.hooksPath=/dev/null", *argumen], cwd=akar, env=env, check=True, capture_output=True)


class UjiPola(unittest.TestCase):
    def test_kunci_google_dan_rahasia_tertangkap(self) -> None:
        gawat, kunci = cari_di_teks(f"const k = '{KUNCI_PALSU}';")
        self.assertEqual(gawat, [])
        self.assertEqual(kunci, {KUNCI_PALSU})
        gawat, _ = cari_di_teks(BLOK_PRIVAT + AKUN_LAYANAN)
        self.assertEqual(set(gawat), {"kunci privat", "isian private_key akun layanan", "berkas akun layanan", "email akun layanan"})

    def test_teks_biasa_tidak_tertangkap(self) -> None:
        teks = 'Cari kata AIza di histori. "private_key" tanpa titik dua. apiKey: import.meta.env.VITE_FIREBASE_API_KEY'
        self.assertEqual(cari_di_teks(teks), ([], set()))

    def test_berkas_pemeriksa_sendiri_tidak_tertangkap(self) -> None:
        for nama in ("keamanan.py", "uji_keamanan.py", "periksa-keamanan.py"):
            teks = (Path(__file__).parent / nama).read_text(encoding="utf-8")
            self.assertEqual(cari_di_teks(teks), ([], set()), nama)

    def test_samarkan_tidak_menampilkan_kunci_utuh(self) -> None:
        tampil = samarkan(KUNCI_PALSU)
        self.assertNotIn(KUNCI_PALSU, tampil)
        self.assertTrue(tampil.startswith(KUNCI_PALSU[:6]))

    def test_berkas_terlarang(self) -> None:
        p = keamanan.POLA_BERKAS_TERLARANG
        for nama in (".env", "server/.env", "web/.env.production", "x-firebase-adminsdk-ab12.json", "serviceAccountKey.json", "kunci.pem", "a/b.key"):
            self.assertTrue(p.search(nama), nama)
        for nama in (".env.example", "web/src/env.ts", "data/kategori-lontara.json", "skrip/keamanan.py"):
            self.assertFalse(p.search(nama), nama)

    def test_gabung_status(self) -> None:
        self.assertEqual(gabung_status(LOLOS, PERLU_DICEK, LOLOS), PERLU_DICEK)
        self.assertEqual(gabung_status(LOLOS, GAGAL, PERLU_DICEK), GAGAL)
        self.assertEqual(gabung_status(), LOLOS)


class UjiNilaiAudit(unittest.TestCase):
    def test_npm(self) -> None:
        self.assertEqual(nilai_npm_audit({"metadata": {"vulnerabilities": {"high": 0, "critical": 0}}})[0], LOLOS)
        sedang = {"metadata": {"vulnerabilities": {"moderate": 1}}, "vulnerabilities": {"x": {"severity": "moderate"}}}
        self.assertEqual(nilai_npm_audit(sedang)[0], PERLU_DICEK)
        tinggi = {"metadata": {"vulnerabilities": {"critical": 1}}, "vulnerabilities": {"y": {"severity": "critical"}}}
        status, rincian = nilai_npm_audit(tinggi)
        self.assertEqual(status, GAGAL)
        self.assertIn("y (critical)", rincian)

    def test_pip_dan_tanpa_ganda(self) -> None:
        bersih = {"dependencies": [{"name": "a", "version": "1", "vulns": []}]}
        self.assertEqual(nilai_pip_audit(bersih)[0], LOLOS)
        celah = {"id": "PYSEC-1", "fix_versions": ["2", "2"]}
        laporan = {"dependencies": [{"name": "a", "version": "1", "vulns": [celah, celah]}, {"name": "a", "version": "1", "vulns": [celah]}]}
        status, rincian = nilai_pip_audit(laporan)
        self.assertEqual(status, GAGAL)
        self.assertEqual(len(rincian), 2)
        self.assertIn("a 1: PYSEC-1 (perbaikan: 2)", rincian)


class UjiBuatanSementara(unittest.TestCase):
    """Hasil build dan histori git palsu di folder sementara."""

    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.akar = Path(self.tmp.name)
        self.akar_asli = keamanan.AKAR
        keamanan.AKAR = self.akar

    def tearDown(self) -> None:
        keamanan.AKAR = self.akar_asli
        self.tmp.cleanup()

    def tulis(self, jalur: str, isi: str) -> None:
        berkas = self.akar / jalur
        berkas.parent.mkdir(parents=True, exist_ok=True)
        berkas.write_text(isi, encoding="utf-8")

    def test_build_bersih_lolos_dan_tanpa_dist_perlu_dicek(self) -> None:
        self.assertEqual(keamanan.periksa_build("web").status, PERLU_DICEK)
        self.tulis("web/dist/assets/index.js", "console.log('halo')")
        self.assertEqual(keamanan.periksa_build("web").status, LOLOS)

    def test_build_dengan_kunci_google_perlu_dicek_tanpa_kunci_utuh(self) -> None:
        self.tulis("web/dist/assets/index.js", f"const k='{KUNCI_PALSU}'")
        h = keamanan.periksa_build("web")
        self.assertEqual(h.status, PERLU_DICEK)
        self.assertNotIn(KUNCI_PALSU, "\n".join(h.rincian))

    def test_build_dengan_akun_layanan_atau_peta_sumber_gagal(self) -> None:
        self.tulis("petugas/dist/a.js", AKUN_LAYANAN)
        self.assertEqual(keamanan.periksa_build("petugas").status, GAGAL)
        self.tulis("web/dist/a.js", "ok")
        self.tulis("web/dist/a.js.map", "{}")
        self.assertEqual(keamanan.periksa_build("web").status, GAGAL)

    def test_histori_dan_berkas_terlacak(self) -> None:
        _git(self.akar, "init", "-q")
        self.tulis("README.md", "halo")
        _git(self.akar, "add", ".")
        _git(self.akar, "commit", "-q", "-m", "feat(repo): awal")
        self.assertEqual(keamanan.periksa_histori().status, LOLOS)
        self.assertEqual(keamanan.periksa_berkas_terlacak().status, LOLOS)
        self.assertEqual(keamanan.periksa_atribusi().status, LOLOS)

        # Kunci yang di-commit lalu dihapus tetap tertangkap, karena masih ada di histori.
        self.tulis("config.js", f"k='{KUNCI_PALSU}'")
        self.tulis(".env", "X=1")
        _git(self.akar, "add", ".")
        _git(self.akar, "commit", "-q", "-m", "fix(web): setel kunci", "-m", "Co-Authored-By: Agen <a@b.c>")
        _git(self.akar, "rm", "-q", "config.js")
        _git(self.akar, "commit", "-q", "-m", "fix(web): hapus kunci")
        h = keamanan.periksa_histori()
        self.assertEqual(h.status, GAGAL)
        self.assertNotIn(KUNCI_PALSU, "\n".join(h.rincian))
        self.assertEqual(keamanan.periksa_berkas_terlacak().status, GAGAL)
        self.assertEqual(keamanan.periksa_atribusi().status, GAGAL)


def _muat_beri_peran():
    import importlib.util

    spek = importlib.util.spec_from_file_location("beri_peran_petugas", Path(__file__).parent / "beri-peran-petugas.py")
    modul = importlib.util.module_from_spec(spek)
    spek.loader.exec_module(modul)
    return modul


class UjiBeriPeran(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.m = _muat_beri_peran()

    def test_email(self) -> None:
        for sah in ("petugas@contoh.id", "a.b+demo@dinas.makassarkota.go.id"):
            self.assertTrue(self.m.email_sah(sah), sah)
        for salah in ("", "bukan-email", "a@b", "a b@contoh.id", "a@contoh.id\nb@contoh.id", "x" * 65 + "@contoh.id"):
            self.assertFalse(self.m.email_sah(salah), salah)

    def test_klaim_lain_tetap(self) -> None:
        self.assertEqual(self.m.klaim_baru(None, cabut=False), {"petugas": True})
        self.assertEqual(self.m.klaim_baru({"lain": 1}, cabut=False), {"lain": 1, "petugas": True})
        self.assertEqual(self.m.klaim_baru({"lain": 1, "petugas": True}, cabut=True), {"lain": 1})
        self.assertEqual(self.m.klaim_baru({"petugas": True}, cabut=True), {})
        lama = {"petugas": True}
        self.m.klaim_baru(lama, cabut=True)
        self.assertEqual(lama, {"petugas": True}, "klaim lama tidak boleh diubah di tempat")


if __name__ == "__main__":
    unittest.main()
