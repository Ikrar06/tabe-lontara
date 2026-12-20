

def test_dokumen_publik_hanya_isian_kontrak_dan_petak_150m():
    import model
    import simpan as s

    kasus = {"id_kasus": "K-001", "kategori": "Jalan Bolong", "geohash": "qqgu9x7abc", "titik": {"lintang": -5.1, "bujur": 119.4},
             "nama_jalan": "Jalan A", "kelurahan": "B", "status": "diperiksa", "jumlah_pelapor": 3, "foto": ["x"], "judul_usulan": "rahasia"}
    dok = s.dokumen_publik(kasus)
    assert dok == {"id_kasus": "K-001", "kategori": "Jalan Bolong", "petak": "qqgu9x7", "nama_jalan": "Jalan A",
                   "kelurahan": "B", "status": "diperiksa", "jumlah_pelapor": 3}
    model.KasusPublik.model_validate(dok)
