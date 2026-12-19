# PRD: Tabe' Lontara

Ringkasan kebutuhan produk untuk agen pengembang dan anggota tim. Diringkas dari BRD Tim v19 dan TL-DOK-02 (Spesifikasi Kebutuhan) versi 2.6. Bila ada beda, dokumen formal yang berlaku, kecuali tim memutuskan lain dan mencatatnya di `docs/KEPUTUSAN.md`.

Berkas ini menjawab "apa dan untuk siapa". "Bagaimana" ada di `ARCHITECTURE.md`, "kapan dan oleh siapa" di `TASKS.md`.

## Satu kalimat

Tabe' Lontara adalah PWA tempat warga Makassar melapor masalah kota cukup dengan bercerita, tanpa download dan tanpa login, lalu aduannya diolah agen AI, diperiksa petugas, dan diteruskan ke Lontara+.

## Posisi

Pintu masuk yang mudah ke Lontara+, bukan sistem aduan baru. Tiket resmi tetap ada di Lontara+. Tabe' tidak terhubung ke dinas dan tidak memilih penangan; disposisi terjadi di dalam Lontara+.

## Masalah

Melapor lewat aplikasi Lontara+ mensyaratkan login dengan akun, lalu mengisi form bertahap: foto, titik, detail alamat, detail aduan, judul, dan satu dari 47 kategori. Bagi lansia dan warga yang baru pertama kali melapor, form panjang ini penghalang. Angka dan kutipan pendukung ada di deck (slide 02 sampai 04); pakai angka yang sama, jangan mengarang angka baru.

## Pengguna

| Pengguna | Kebutuhan | Permukaan |
| --- | --- | --- |
| Warga (lansia, pengguna baru, warga tanpa email) | Melapor dengan bicara atau mengetik, tahu aduannya ditangani | PWA di HP, dibuka dari tautan atau kode QR |
| Warga tuli atau yang tidak bisa bicara di tempat | Melapor dengan mengetik dan memotret | Jalur ketik |
| Petugas aduan | Melihat aduan yang sudah rapi dan digabung, meneruskan dengan satu tombol | Dashboard di laptop |
| Petugas lapangan | Mengirim bukti penanganan tanpa akun | Tautan `/bukti/<kode>` di HP |

Yang tidak diklaim: dukungan pembaca layar (belum diuji), pemahaman logat Makassar (belum diuji), HP kelas bawah (belum diuji luas).

## Alur utama

1. Warga membuka tautan, menekan Laporkan, mengizinkan mikrofon dan lokasi.
2. Tabe' menyapa dan mengonfirmasi lokasi secara lisan.
3. Warga bercerita. Kartu aduan terisi sendiri. Warga boleh menyalakan kamera; Tabe' melihat dan memotret.
4. Tabe' membacakan ringkasan dan bertanya "Sudah benar?". Warga menekan kirim dan menerima kode lacak.
5. Agen pengolah memastikan kategori, menentukan kelurahan, menggabung aduan serupa, mengusulkan judul, kategori, dan urgensi, dan mencatat jejak.
6. Petugas memeriksa di dashboard dan menekan Teruskan ke Lontara+. Form Lontara+ yang asli terisi dan tersimpan sebagai draf.
7. Petugas lapangan mengirim foto bukti lewat tautan. Tabe' memeriksa lokasi, waktu, dan kemiripan.
8. Petugas menandai Selesai. Semua pelapor melihat kabar dan foto sesudah di HP masing-masing.

## Kebutuhan fungsional

Lapis mengacu `docs/LINGKUP-MVP.md`. Butir mengacu `TASKS.md`.

| Kode | Kebutuhan | Inti | Butir | Lapis |
| --- | --- | --- | --- | --- |
| F-01 | Bicara langsung | Percakapan suara dua arah; kartu terisi lewat fungsi; lokasi dikonfirmasi lisan | A1, A2, A3 | A |
| F-02 | Kamera langsung | Tabe' melihat lewat kamera, memandu, memotret lewat `ambil_gambar` | B1 | B |
| F-03 | Foto ke kategori dan tingkat kerusakan | Usulan dari foto, berlabel perkiraan AI | B2 | B |
| F-04 | Gabung aduan serupa | Kategori sama, jarak di bawah 100 m, makna mirip; nomor aduan tiap warga tetap | A6 | A |
| F-05 | Peta kasus | Titik membesar sesuai jumlah pelapor | B4 | B |
| F-06 | Status seketika | Halaman lacak dan Aduan saya tanpa login; kabar selesai | A7, B7 | A, B |
| F-07 | Pemeriksaan bukti penanganan | Cek lokasi, waktu, kemiripan; petugas memutuskan | B6 | B |
| F-08 | Tanya layanan | Jawaban dari daftar layanan resmi yang disiapkan tim | C1 | C |
| F-09 | Lapor lewat teks dan pesan suara | Percakapan teks tanpa streaming | A5 | A |
| F-10 | Konfirmasi warga | Tidak ada yang tersimpan sebelum warga menjawab ya | A4 | A |
| F-11 | Arahan darurat | Keadaan mengancam nyawa diarahkan ke 112 | B3 | B |
| F-12 | Mode teks penuh | Seluruh alur bisa tanpa suara | A5 | A |
| F-13 | Dashboard petugas | Login, Aduan masuk, rincian, jejak agen, ubah status | A8 | A |
| F-14 | Teruskan ke Lontara+ | Satu tombol, form asli terisi sampai draf, Salin paket sebagai cadangan | A9 | A |
| F-15 | Tautan kirim bukti | Dibuat saat Teruskan, ikut di paket; kamera saja, lokasi dan waktu otomatis | B6 | B |
| F-16 | Agen pengolah aduan | Langkah otomatis dengan jejak; Ringkasan dari Tabe' | A6, B5 | A, B |

Tambahan di atas F-04 dan F-05 (bukan fitur tersendiri): transparansi kasus sekitar, yaitu menawarkan ikut mendukung kasus yang sudah ada dan peta sekitar yang disamarkan. Lapis C (C2, C3).

## Kebutuhan non-fungsional

| Kode | Kebutuhan | Cara dipenuhi di MVP |
| --- | --- | --- |
| NF-01 | Halaman warga di bawah 300 KB | Tanpa kerangka, tanpa pustaka UI; periksa ukuran build |
| NF-02 | Kamera sekitar 1 gambar per detik, lebar 640 px | Setelan di `web/src/live/kamera.ts` |
| NF-03 | Sambungan lemah: turun bertahap, isian tidak hilang | Kartu disimpan di memori layar; tombol beralih ke mengetik |
| NF-04 | Kunci tidak di kode web atau repositori | Token sementara; `.env` diabaikan Git; hook pre-commit |
| NF-05 | Semua penulisan lewat server setelah diperiksa ulang | Aturan Firestore menolak tulis; `server/periksa.py` |
| NF-06 | Dashboard hanya untuk petugas yang login | Firebase Authentication; rute memeriksa ID token |
| NF-07 | Tanpa NIK, KK, KTP; foto dan lokasi presisi tidak di halaman publik | Bentuk `Lacak` dan `KasusPublik` di kontrak. Data pribadi yang disebut warga diingatkan Tabe' dan disamarkan di teks aduan; kontak yang dibutuhkan di isian tersendiri (K-18) |
| NF-08 | Tanpa tulisan simulasi di layar; kejujuran di dokumen dan presentasi; label perkiraan AI | `DESIGN.md`; README bagian batas |
| NF-09 | Teks dan tombol besar, bahasa sehari-hari, tanpa tahapan form | `DESIGN.md` |
| NF-10 | Teknologi Google dan Antigravity; riwayat commit selama hackathon | README deklarasi; commit kecil sejak awal |
| NF-11 | Tautan bukti hanya untuk satu kasus, kode acak, disimpan sebagai hash | `tautan_bukti` |
| NF-12 | Setiap tindakan agen dicatat dan bisa ditinjau | `kasus/{id}/jejak` |
| NF-13 | Nama model lewat konfigurasi | Variabel lingkungan `MODEL_*` |
| NF-14 | Bisa dipasang; cangkang terbuka tanpa sinyal | Manifest sudah ada; service worker di C6 |
| NF-15 | Web push kabar selesai bagi yang mengizinkan | C4; halaman lacak tetap sumber utama |
| NF-16 | Data peta publik terpisah dan dibulatkan di server | `kasus_publik`, C3 |

## Ukuran berhasil pada hari sprint

Bukan ukuran bisnis. Ini yang harus terlihat saat penjurian.

1. Satu alur utuh berjalan langsung di depan juri: bicara di HP, kode lacak muncul, aduan tampil di dashboard dengan jejak agen, form Lontara+ asli terisi sampai draf, status di HP berubah sendiri.
2. Alur itu bisa diulang dua kali berturut-turut tanpa campur tangan pengembang.
3. Ada jalan cadangan untuk tiap titik rawan (Live, kamera, adaptor) dan video rekaman alur utuh.
4. Repositori punya histori commit yang wajar, README lengkap, dan deklarasi jujur.

Bobot juri: kualitas teknis 30, kesesuaian masalah 25, UI/UX 20, kelayakan 15, presentasi 10.

## Di luar lingkup

WhatsApp, aplikasi Android atau iOS asli, akun per dinas, pembaca layar, bahasa isyarat, pendeteksi foto buatan AI, sambungan API resmi Lontara+, menekan Kirim di Lontara+, pelatihan model, pengujian otomatis menyeluruh.

## Hal yang belum diputuskan

Dicatat supaya agen tidak mengarang jawabannya. Keputusan dicatat di `docs/KEPUTUSAN.md`.

| Hal | Keadaan |
| --- | --- |
| Penagihan Tier 1 untuk demo | Belum ada dana per 11 Des |
| Hasil uji G1 sampai G9 (Live, kamera, fungsi) | Uji awal di AI Studio 19 Des tercatat di `docs/UJI.md`: G2 sebagian, G4, G6, G7, G8 lolos satu percobaan. G1, G3, G5, G9, dan pemanggilan fungsi belum diuji |
| Daftar 20 sampai 30 layanan untuk Tanya layanan | Belum disusun |
| Pedoman urgensi | Usulan ada di `docs/INSTRUKSI-SISTEM-TABE.md`, belum disepakati |
| Ketepatan kelurahan dari Geocoding | Belum diuji |
| Daftar darurat dan daftar tersembunyi di `data/kategori-lontara.json` | Usulan tim, belum dipastikan |
| Apakah commit sebelum 20 Des diterima | Boleh mulai mengembangkan sejak 17 Des (kabar ke Ikrar, K-19). Simpan buktinya bila tertulis |
| Apakah agen lain boleh dipakai di samping Antigravity | Belum ditanyakan ke panitia |
| Identitas tiket untuk pemakaian sungguhan, masa berlaku tautan bukti | Terbuka; saat demo memakai akun Lontara+ Ikrar dan berhenti di draf |
