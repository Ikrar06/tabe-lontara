# Lingkup MVP untuk sprint satu hari

Dokumen formal memuat 16 kebutuhan fungsional. Satu hari tidak cukup untuk semuanya, jadi lingkup dibagi tiga lapis. Pembagian ini usulan dan perlu disepakati tim sebelum sprint.

Prinsip: bobot terbesar juri (30%) ada di demo langsung yang andal. Satu alur utuh dari HP warga sampai form Lontara+ lebih bernilai daripada banyak fitur terpisah.

Rincian tiap butir (jalur, berkas, kriteria selesai, cara uji, jalan cadangan) ada di `TASKS.md`. Berkas ini menjelaskan alasan pembagiannya.

## Lapis A: tulang punggung demo (wajib jadi)

Tanpa salah satu butir ini, demo tidak utuh. Dikerjakan paling dulu, berurutan.

| No | Yang dibangun | Kebutuhan | Selesai bila |
| --- | --- | --- | --- |
| A1 | Server: buat token sementara Live, terima aduan, periksa ulang, simpan, buat kode lacak | F-01, F-10 | `POST /api/aduan` menolak kategori di luar 47 dan teks melewati batas; mengembalikan kode lacak |
| A2 | PWA warga: Beranda dengan satu tombol Laporkan, layar Bicara, kartu aduan yang terisi selama mengobrol | F-01 | Bicara bahasa Indonesia, Tabe' menjawab dengan suara dan teks, kartu terisi lewat `isi_aduan` |
| A3 | Lokasi: GPS dikonfirmasi lisan, `cari_lokasi` dan `setel_lokasi` | F-01 | Tabe' menyebut nama jalan dan kecamatan lalu meminta konfirmasi |
| A4 | Ringkasan "Sudah benar?" lalu kirim, layar Aduan terkirim dengan kode lacak | F-10 | Tidak ada yang tersimpan sebelum warga menjawab ya |
| A5 | Jalur ketik (percakapan teks tanpa streaming) | F-09, F-12 | Aduan yang sama bisa selesai tanpa suara. Ini juga cadangan bila Live bermasalah |
| A6 | Agen pengolah: pastikan kategori, tentukan wilayah, gabung kasus, usul judul dan kategori, nilai urgensi, catat jejak | F-16, F-04 | Jejak lengkap tampil di bawah 10 detik; dua aduan mirip di titik berdekatan menjadi satu kasus dengan 2 pelapor |
| A7 | Halaman lacak dan Aduan saya yang berubah seketika | F-06 | Status berubah di HP paling lama 2 detik setelah diubah di dashboard |
| A8 | Dashboard petugas: login, Aduan masuk, rincian kasus dengan jejak agen, ubah status | F-13 | Aduan baru muncul tanpa muat ulang |
| A9 | Teruskan ke Lontara+: tombol menjalankan skrip pengisi form, berhenti di Simpan Draft, status jadi Diteruskan, ada Salin paket | F-14 | Form Lontara+ asli terisi dan muncul "Draft aduan tersimpan." |
| A10 | Terpasang di Firebase Hosting dan Cloud Run, bisa dibuka dari kode QR | Luaran wajib | Alur A1 sampai A9 jalan di HP lewat alamat publik |

## Lapis B: pembeda (dikerjakan setelah A utuh, urut dari atas)

| No | Yang dibangun | Kebutuhan | Catatan |
| --- | --- | --- | --- |
| B1 | Kamera langsung, Tabe' menyebut yang dilihat dan memotret sendiri lewat `ambil_gambar` | F-02 | Pembeda utama di slide 05. Bila model tidak memanggil fungsi dengan andal, pakai tombol rana atas arahan Tabe' |
| B2 | Foto ke kategori dan tingkat kerusakan | F-03 | Satu panggilan gemini-3.8-flash dengan keluaran JSON |
| B3 | Arahan darurat ke 112 | F-11 | Murah dibangun: aturan dari daftar di `data/kategori-lontara.json` |
| B4 | Peta kasus, titik membesar sesuai jumlah pelapor | F-05 | Lapisan panas boleh ditinggal |
| B5 | Ringkasan dari Tabe' di Beranda dashboard, dipicu tombol Perbarui | F-16 | Cloud Scheduler boleh ditinggal, saat demo dipicu manual |
| B6 | Tautan bukti dan halaman Kirim bukti, tiga cek Tabe' | F-07 | Pembeda di slide 07. Paling sedikit cek lokasi dan waktu; cek kemiripan foto bila sempat |
| B7 | Kabar selesai ke semua pelapor di halaman lacak | F-06 | Tulisan di halaman lacak dulu, web push menyusul |

## Lapis C: hanya bila masih ada waktu

Tanya layanan (F-08), kasus sekitar dan peta sekitar, web push, App Check dengan reCAPTCHA, cangkang offline, layar Setelan, ekspor CSV, lapisan panas, voice note, layar keadaan sulit selain sinyal lemah.

Catatan: App Check kini butir keamanan KM3 di `TASKS.md` (bukan lagi Lapis C), bersama KM1 sampai KM7 yang wajib sebelum alamat publik dibagikan. App Check disebut di slide 08 sebagai pengaman. Bila tidak sempat dipasang, saat ditanya juri jawab terus terang bahwa itu ada di rancangan dan belum aktif di MVP.

## Urutan memotong bila waktu habis

1. Semua Lapis C.
2. B7, B5, B4.
3. B6 disederhanakan menjadi unggah foto dari tautan dengan cek lokasi saja.
4. B1 turun menjadi tombol rana biasa.
5. A6 disederhanakan: gabung kasus cukup dengan kategori sama dan jarak di bawah 100 m, tanpa kemiripan makna.

Yang tidak dipotong dalam keadaan apa pun: A2 (bicara), A4, A7, A8, A9, A10.

## Batas yang tetap berlaku

- Kunci API tidak pernah ada di kode web. Browser memakai token sementara dari server.
- Semua penulisan data lewat server. Aturan Firestore menolak tulis dari browser.
- Agen tidak punya alat untuk meneruskan, menutup, atau menghapus kasus.
- Tidak ada kata "dinas" di layar. Tidak ada tulisan "simulasi" di layar.
- Hasil taksiran agen berlabel "perkiraan AI".
- Tidak meminta NIK, KK, atau foto KTP.
