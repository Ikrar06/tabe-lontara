# Glosarium

Istilah yang dipakai di kode, dokumen, dan layar Tabe' Lontara. Nama di kode memakai bahasa Indonesia mengikuti kontrak. Agen memakai istilah ini, tidak membuat padanan sendiri.

## Istilah produk

| Istilah | Arti |
| --- | --- |
| Tabe' | Nama asisten dan maskot. Ditulis dengan apostrof. "Tabe'" adalah sapaan permisi orang Bugis dan Makassar |
| Lontara+ | Super app layanan publik Pemerintah Kota Makassar, tempat tiket aduan resmi berada. Ditulis dengan tanda tambah |
| Aduan | Satu laporan dari satu warga. Punya kode lacak sendiri |
| Kasus | Satu masalah di lapangan. Berisi satu atau lebih aduan yang digabung. Yang diteruskan ke Lontara+ adalah kasus |
| Pelapor | Warga yang mengirim aduan. `jumlah_pelapor` adalah jumlah aduan dalam satu kasus |
| Kode lacak | Kode pendek seperti `TL-0157` untuk memantau aduan tanpa login |
| Kartu aduan | Ringkasan aduan di layar warga yang terisi selama mengobrol |
| Jejak agen | Catatan langkah agen pengolah pada satu kasus: alat, hasil, alasan, waktu |
| Paket Lontara+ | Isian form Buat Aduan yang disusun server untuk satu kasus |
| Adaptor | Skrip yang mengisi form Lontara+ di browser petugas dan berhenti di Simpan Draft |
| Salin paket | Jalan cadangan penerusan: menyalin tiap isian paket dengan tangan |
| Tautan bukti | Alamat `/bukti/<kode>` untuk petugas lapangan mengirim foto penanganan |
| Ringkasan dari Tabe' | Daftar paling banyak lima kasus yang paling perlu perhatian, beserta alasan |
| Perkiraan AI | Label wajib pada setiap taksiran agen di layar |
| Petugas | Petugas aduan yang memakai dashboard. Kata "dinas" tidak dipakai di layar |
| Petugas lapangan | Orang yang menangani masalah di tempat dan mengirim bukti |
| Darurat | Keadaan mengancam nyawa; warga diarahkan ke Call Center 112 |
| Kasus sekitar | Kasus aktif serupa di dekat titik warga, ditawarkan untuk didukung (Lapis C) |

## Status

Empat tahap, urut. Nilai di data huruf kecil, label layar huruf besar di awal.

| Nilai | Label | Arti | Siapa yang mengubah |
| --- | --- | --- | --- |
| `diterima` | Diterima | Aduan tersimpan dan mendapat kode lacak | Server, otomatis |
| `diperiksa` | Diperiksa | Petugas sedang memeriksa di dashboard | Petugas |
| `diteruskan` | Diteruskan | Draf tersimpan di Lontara+ | Petugas, lewat Teruskan |
| `selesai` | Selesai | Penanganan selesai, bukti disetujui | Petugas |

## Istilah kerja tim

| Istilah | Arti |
| --- | --- |
| Butir | Satu satuan kerja di `TASKS.md`, misalnya A2 |
| Lapis A, B, C | Tulang punggung demo, pembeda, tambahan bila sempat |
| Jalur (J0 sampai J7) | Wilayah folder yang dimiliki satu agen pada satu waktu |
| Kontrak | `kontrak/tipe.ts` dan `kontrak/api.md` |
| Titik temu | Berkas tempat dua jalur bertemu; pemiliknya satu |
| Mode tiruan | `VITE_API_TIRUAN`, `VITE_LIVE_TIRUAN`: layar jalan tanpa server atau Live |
| Salinan kerja | Folder hasil `git worktree add`, satu per agen |
| Blok 0 | Tiga puluh menit pertama sprint: kerangka dan kontrak |
| Titik periksa (TP) | Saat semua jalur berhenti dan mencoba alur bersama |
| Beku | Code freeze |
| Catatan jalur | `catatan/jN.md`, serah terima antar sesi agen |
| Uji asap | Sepuluh langkah S1 sampai S10 di `docs/UJI.md` |

## Padanan kata di kode

| Bahasa Indonesia di kode | Maksud |
| --- | --- |
| `lintang`, `bujur` | Latitude, longitude |
| `titik` | Pasangan lintang dan bujur |
| `petak` | Sel geohash |
| `galat` | Error |
| `kejadian` | Event |
| `penangan` | Handler |
| `tiruan` | Mock |
| `setelan` | Konfigurasi |
| `simpan` | Penyimpanan (Firestore, Storage, localStorage) |
| `periksa` | Validasi |
| `rute` | Route API |
| `layar` | Screen atau halaman |
| `alat` | Tool agen |
| `kanal` | Cara melapor: `suara` atau `ketik` |
| `tingkat_mendesak` | Urgensi: `rendah`, `sedang`, `tinggi` |
| `tingkat_kerusakan` | Keparahan dari foto: `rendah`, `sedang`, `tinggi` |

## Kode dokumen

| Kode | Arti |
| --- | --- |
| F-01 sampai F-16 | Kebutuhan fungsional (ringkasan di `docs/PRD.md`) |
| NF-01 sampai NF-16 | Kebutuhan non-fungsional |
| U-xx, N-xx, G1 sampai G10 | Kasus uji di rencana pengujian formal (TL-DOK-04) |
| S1 sampai S10, T1 sampai T15, R1 sampai R7 | Uji hari sprint di `docs/UJI.md` |
| K-01 dan seterusnya | Catatan keputusan di `docs/KEPUTUSAN.md` |
| W01 sampai W14, P01 sampai P04, L01 | Layar warga, layar petugas, layar petugas lapangan di Figma dan `docs/layar/` |
| TL-DOK-01 sampai 04, BRD Tim | Dokumen formal: kebutuhan bisnis, spesifikasi kebutuhan, perancangan, rencana pengujian |
