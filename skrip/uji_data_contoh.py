"""Uji data contoh tanpa jaringan: python skrip/uji_data_contoh.py"""

import copy
import json
import re
import unittest
from datetime import datetime

from data_contoh import (
    BATAS,
    ISIAN_LACAK,
    POLA_HP,
    STATUS,
    WITA,
    DataContohTidakSah,
    daftar_id,
    geohash,
    muat_contoh,
    muat_kategori,
    periksa_contoh,
    susun_dokumen,
)

SEKARANG = datetime(2026, 12, 20, 14, 0, tzinfo=WITA)
POLA_WAKTU = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+08:00$")

# Isian yang ada di kontrak/tipe.ts. Dokumen tidak boleh membawa isian di luar ini.
ISIAN_KASUS = {
    "id_kasus", "status", "kategori", "judul_usulan", "kategori_usulan", "titik", "geohash", "nama_jalan",
    "kelurahan", "kecamatan", "jumlah_pelapor", "id_aduan", "tingkat_mendesak", "alasan_mendesak",
    "tingkat_kerusakan", "foto", "nomor_tiket_lontara", "tanpa_saran_agen", "waktu_dibuat", "waktu_diubah", "waktu_status",
}
ISIAN_ADUAN = {
    "id_aduan", "kode_lacak", "id_kasus", "judul", "detail", "kategori", "detail_alamat", "sejak", "lokasi",
    "geohash", "foto", "kanal", "tingkat_kerusakan", "kontak_pelapor", "disamarkan", "waktu",
}
ISIAN_JEJAK = {"urutan", "alat", "langkah", "ringkasan_masukan", "hasil", "alasan", "waktu", "lama_ms"}
ALAT_AGEN = {"periksa_kategori", "tentukan_wilayah", "cari_kasus_serupa", "gabung_ke_kasus", "usulkan_kategori", "nilai_urgensi"}


class UjiDataContoh(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.kasus = muat_contoh()
        cls.dok = susun_dokumen(cls.kasus, SEKARANG)

    def jenis(self, awalan: str) -> list[dict]:
        return [d for j, d in self.dok.items() if j.startswith(awalan) and "/jejak/" not in j]

    def test_isi_sesuai_butir_d2(self) -> None:
        self.assertGreaterEqual(len(self.kasus), 10)
        self.assertEqual({k["status"] for k in self.kasus}, set(STATUS))
        self.assertGreaterEqual(len({k["kecamatan"] for k in self.kasus}), 8)
        self.assertTrue(any(len(k["aduan"]) >= 3 for k in self.kasus), "perlu kasus gabungan 3 pelapor atau lebih")
        jalan = {k["nama_jalan"]: k for k in self.kasus}
        self.assertEqual(jalan["Jl. Sultan Alauddin"]["kategori"], "Jalan Bolong")
        self.assertIn("minimarket", jalan["Jl. Sultan Alauddin"]["aduan"][0]["detail"])
        self.assertEqual(jalan["Jl. Veteran Selatan"]["kategori"], "Lampu Jalan")

    def test_isian_hanya_dari_kontrak(self) -> None:
        for d in self.jenis("kasus/"):
            self.assertLessEqual(set(d), ISIAN_KASUS, d["id_kasus"])
        for d in self.jenis("aduan/"):
            self.assertLessEqual(set(d), ISIAN_ADUAN, d["id_aduan"])
        for j, d in self.dok.items():
            if "/jejak/" in j:
                self.assertEqual(set(d), ISIAN_JEJAK, j)
                self.assertIn(d["alat"], ALAT_AGEN)

    def test_lacak_tanpa_data_pribadi(self) -> None:
        kontak = [a["kontak_pelapor"] for k in self.kasus for a in k["aduan"] if "kontak_pelapor" in a]
        self.assertTrue(kontak, "perlu satu contoh kontak_pelapor")
        for d in self.jenis("lacak/"):
            self.assertLessEqual(set(d), ISIAN_LACAK)
            teks = json.dumps(d, ensure_ascii=False)
            for nomor in kontak:
                self.assertNotIn(nomor, teks)
            self.assertNotIn("lintang", teks)
            self.assertNotIn("foto_sebelum", d)
            self.assertNotIn("foto_sesudah", d.get("kabar_selesai", {}))
        for j, d in self.dok.items():
            if not j.startswith("aduan/"):
                for nomor in kontak:
                    self.assertNotIn(nomor, json.dumps(d, ensure_ascii=False), j)

    def test_batas_dan_kategori(self) -> None:
        kategori = muat_kategori()
        for d in self.jenis("kasus/"):
            self.assertIn(d["kategori"], kategori)
            self.assertLessEqual(len(d["judul_usulan"]), BATAS["judul"])
        for d in self.jenis("aduan/"):
            self.assertLessEqual(len(d["judul"]), BATAS["judul"])
            self.assertLessEqual(len(d["detail"]), BATAS["detail"])
            self.assertLessEqual(len(d["detail_alamat"]), BATAS["detail_alamat"])
            if "kontak_pelapor" in d:
                self.assertRegex(d["kontak_pelapor"], POLA_HP)

    def test_rujukan_saling_cocok(self) -> None:
        kasus = {d["id_kasus"]: d for d in self.jenis("kasus/")}
        aduan = {d["id_aduan"]: d for d in self.jenis("aduan/")}
        for ik, k in kasus.items():
            self.assertEqual(k["jumlah_pelapor"], len(k["id_aduan"]))
            for ia in k["id_aduan"]:
                self.assertEqual(aduan[ia]["id_kasus"], ik)
                lacak = self.dok[f"lacak/{aduan[ia]['kode_lacak']}"]
                self.assertEqual(lacak["status"], k["status"])
                self.assertEqual(lacak["jumlah_pelapor"], k["jumlah_pelapor"])
                self.assertEqual(lacak["waktu_status"], k["waktu_status"])

    def test_waktu_wita_dan_urut(self) -> None:
        for j, d in self.dok.items():
            for isian in ("waktu", "waktu_dibuat", "waktu_diubah"):
                if isian in d:
                    self.assertRegex(d[isian], POLA_WAKTU, j)
        for d in self.jenis("kasus/"):
            ws = d["waktu_status"]
            self.assertEqual(list(ws), list(STATUS[: STATUS.index(d["status"]) + 1]))
            self.assertEqual(list(ws.values()), sorted(ws.values()))
            self.assertLessEqual(max(ws.values()), "2026-12-20T14:00:00+08:00")
        for d in self.jenis("lacak/"):
            if d["status"] == "selesai":
                self.assertEqual(d["kabar_selesai"]["waktu"], d["waktu_status"]["selesai"])
                self.assertFalse(d["kabar_selesai"]["ada_foto_sesudah"])
            self.assertLessEqual(len(d["ringkasan_jejak"]), 5)

    def test_tanpa_saran_agen(self) -> None:
        tanpa = [d for d in self.jenis("kasus/") if d.get("tanpa_saran_agen")]
        self.assertEqual(len(tanpa), 1)
        self.assertNotIn("tingkat_mendesak", tanpa[0])
        self.assertFalse([j for j in self.dok if j.startswith(f"kasus/{tanpa[0]['id_kasus']}/jejak/")])

    def test_titik_pelapor_dalam_100_m(self) -> None:
        kasus = {d["id_kasus"]: d for d in self.jenis("kasus/")}
        for d in self.jenis("aduan/"):
            t = kasus[d["id_kasus"]]["titik"]
            jarak_m = (((d["lokasi"]["lintang"] - t["lintang"]) ** 2 + (d["lokasi"]["bujur"] - t["bujur"]) ** 2) ** 0.5) * 111_000
            self.assertLess(jarak_m, 100, d["id_aduan"])

    def test_geohash(self) -> None:
        self.assertEqual(geohash(57.64911, 10.40744), "u4pruydqqv")
        self.assertEqual(self.dok["kasus/K-9001"]["geohash"][:5], geohash(-5.1611, 119.4362, 5))

    def test_id_di_rentang_contoh(self) -> None:
        id_kasus, id_aduan, kode = daftar_id(self.kasus)
        self.assertTrue(all(re.fullmatch(r"K-9\d{3}", i) for i in id_kasus))
        self.assertTrue(all(re.fullmatch(r"a_9\d{3}", i) for i in id_aduan))
        self.assertTrue(all(re.fullmatch(r"TL-9\d{3}", k) for k in kode))
        self.assertEqual(len(self.dok), len(id_kasus) + len(id_aduan) + len(kode) + sum(1 for j in self.dok if "/jejak/" in j))

    def test_pemeriksa_menolak_data_salah(self) -> None:
        kategori = muat_kategori()
        salah = [
            ("id_kasus", "K-031"),
            ("kategori", "Lainnya"),
            ("status", "ditutup"),
        ]
        for isian, nilai in salah:
            k = copy.deepcopy(self.kasus)
            k[0][isian] = nilai
            with self.assertRaises(DataContohTidakSah, msg=isian):
                periksa_contoh(k, kategori)
        k = copy.deepcopy(self.kasus)
        k[0]["aduan"][0]["detail"] = "Hubungi 0800 0000 0101 ya"
        k[0]["aduan"][0]["kontak_pelapor"] = "0800 0000 0101"
        with self.assertRaises(DataContohTidakSah):
            periksa_contoh(k, kategori)
        k = copy.deepcopy(self.kasus)
        k[0]["aduan"][0]["detail"] = "x" * 1001
        with self.assertRaises(DataContohTidakSah):
            periksa_contoh(k, kategori)
        k = copy.deepcopy(self.kasus)
        k[0]["aduan"][1]["kode_lacak"] = k[0]["aduan"][0]["kode_lacak"]
        with self.assertRaises(DataContohTidakSah):
            periksa_contoh(k, kategori)


if __name__ == "__main__":
    unittest.main()
