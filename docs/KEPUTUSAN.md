# Catatan keputusan

Keputusan teknis dan produk yang sudah diambil, dengan alasannya. Agen membaca berkas ini sebelum mengusulkan mengganti pustaka atau pendekatan. Keputusan baru saat sprint ditambahkan di bawah oleh Irgi (J6) atau siapa pun yang memutuskan, dalam tiga sampai lima baris.

Status: **Tetap** (sudah diputuskan tim atau tertulis di dokumen formal), **Usulan** (disiapkan pra-sprint, disepakati atau diubah pada blok 0), **Diganti** (tidak berlaku lagi, sebut penggantinya).

## Cara menambah

```
## K-NN Judul singkat
- Tanggal, oleh siapa. Status.
- Keputusan: satu kalimat.
- Alasan: satu sampai tiga kalimat.
- Akibat: apa yang berubah di kode atau dokumen.
```

---

## K-01 Lontara+ tetap pintu resmi; Tabe' berhenti di draf
- 13 Des 2026, Ikrar. Tetap.
- Keputusan: aduan diteruskan dengan mengisi form Buat Aduan Lontara+ yang asli dari browser petugas, dan berhenti di Simpan Draft.
- Alasan: Lontara+ belum punya API publik. Uji tombol Kirim 13 Des gagal di sisi server mereka (CORS), jadi yang terbukti adalah sampai draf tersimpan. Mengirim aduan uji ke sistem aktif juga tidak pantas.
- Akibat: semua dokumen dan layar menulis "diteruskan ke Lontara+ dan tersimpan sebagai draf". Tidak ada klaim tiket terkirim. Tidak memanggil API internal Lontara+.

## K-02 Tanpa saran dinas tujuan
- 13 Des 2026, Ikrar. Tetap.
- Keputusan: Tabe' tidak memilih atau menyarankan dinas. Kata "dinas" tidak tampil di layar.
- Alasan: form Lontara+ tidak punya isian dinas; penangan ditentukan di dalam Lontara+.
- Akibat: agen mengusulkan judul dan kategori saja. Layar memakai "petugas" dan "petugas lapangan".

## K-03 Live dari browser dengan token sementara
- 12 Des 2026, tim. Tetap.
- Keputusan: browser membuka sesi Gemini Live langsung dengan `@google/genai` memakai token sementara buatan server. Tidak memakai Firebase AI Logic, tidak mem-proksi audio lewat server.
- Alasan: latensi paling rendah dan kunci tidak pernah sampai ke browser. Server mengunci model, instruksi, dan fungsi di token.
- Akibat: `POST /api/token-live`; semua fungsi Live dijalankan browser dan diperiksa ulang.

## K-04 Model dan cadangannya
- 12 Des 2026, tim. Tetap.
- Keputusan: Live `gemini-4-live` (preview) dengan cadangan `gemini-3.8-live`; foto, teks, agen `gemini-3.8-flash`; kemiripan `gemini-embedding-2` dimensi 768. Nama model dari variabel lingkungan.
- Alasan: model pratinjau bisa berubah atau tidak stabil pada hari H.
- Akibat: mengganti model cukup mengubah variabel dan deploy ulang. Periksa nama model di dokumentasi resmi sebelum sprint; jangan menebak dari ingatan.

## K-05 thinkingLevel MINIMAL dan Tier 1 untuk demo
- 12 Des 2026, tim. Tetap untuk setelan; penagihan masih terbuka.
- Keputusan: sesi Live memakai `thinkingLevel` MINIMAL. Demo memakai project Tier 1 dengan batas belanja.
- Alasan: ada laporan di forum pengembang Google bahwa pemanggilan fungsi tak-menghalangi pada `gemini-4-live` macet di paket gratis bila tingkat berpikir bukan MINIMAL, dan sesekali ada giliran kosong.
- Akibat: bila penagihan Tier 1 tidak tersedia, uji ulang di paket gratis dengan MINIMAL dan siapkan jalur ketik sebagai utama.

## K-06 PWA warga tanpa kerangka
- 12 Des 2026, tim. Tetap.
- Keputusan: `web/` memakai TypeScript tanpa kerangka dengan Vite 8 dan vite-plugin-pwa 2.0 (injectManifest). Dashboard memakai React 19.
- Alasan: sasaran ukuran halaman warga di bawah 300 KB (NF-01) dan layar warga sedikit. Dashboard lebih banyak keadaan, React mempercepat.
- Akibat: tidak menambah React, Tailwind, atau pustaka UI ke `web/`.

## K-07 Server Python dengan ADK di Cloud Run
- 12 Des 2026, tim. Tetap.
- Keputusan: Python 3.13, FastAPI, google-adk 2.16, di Cloud Run. Firestore mode Native di `asia-southeast2`.
- Alasan: ADK untuk agen pengolah dengan jejak; wilayah Jakarta paling dekat.
- Akibat: bila ADK menghambat pada hari H, langkah agen ditulis sebagai fungsi Python biasa di balik antarmuka yang sama (lihat `ARCHITECTURE.md` Alur 3).

## K-08 Agen bertindak, petugas memutuskan
- 12 Des 2026, tim. Tetap.
- Keputusan: agen pengolah tidak punya alat untuk meneruskan, menutup, atau menghapus kasus.
- Alasan: keputusan yang berakibat ke warga dan ke sistem resmi harus dipegang manusia; ini juga membatasi akibat suntikan perintah.
- Akibat: daftar alat tetap di `ARCHITECTURE.md`. Menambah alat perlu keputusan tim.

## K-09 Tanpa login untuk warga
- 12 Des 2026, tim. Tetap.
- Keputusan: warga tidak login. Kode lacak disimpan di `localStorage` HP itu; dokumen `lacak` bisa dibaca pemegang kode.
- Alasan: akun dan email adalah penghalang utama yang ingin dihilangkan.
- Akibat: daftar Aduan saya hilang bila data browser dihapus; dari HP lain memakai kode lacak. Batasan ini ditulis di README.

## K-10 Satu tiket per kasus gabungan
- 13 Des 2026, Ikrar. Tetap.
- Keputusan: kasus gabungan diteruskan sebagai satu paket. Judul diawali "N warga melapor:", kalimat pertama detail berisi alasan urgensi, semua foto ikut.
- Alasan: petugas Lontara+ melihat besarnya masalah tanpa menerima tiket ganda.
- Akibat: aturan paket di `kontrak/api.md`.

## K-11 Tautan bukti berlaku sampai disetujui atau kasus ditutup
- 13 Des 2026, usulan saat penulisan dokumen. Usulan (menunggu konfirmasi tim).
- Keputusan: tautan bukti tidak berbatas jam; berlaku sampai bukti disetujui atau kasus ditutup.
- Alasan: penanganan lapangan bisa lebih lama dari dua hari.
- Akibat: `tautan_bukti.status`.

## K-12 Kerja per jalur dengan kontrak lebih dulu
- 16 Des 2026, Ikrar meminta pembagian yang tidak bertabrakan. Usulan.
- Keputusan: delapan jalur berdasar folder, satu agen satu salinan kerja dan cabang, kontrak di `kontrak/` diisi pada blok 0, mode tiruan untuk API dan Live.
- Alasan: tiga orang dengan beberapa agen sekaligus akan saling menimpa tanpa batas folder.
- Akibat: `docs/ALUR-KERJA-AGEN.md`, tabel Jalur di `CONTRIBUTING.md`.

## K-13 Claude Code di dalam Antigravity, agen Antigravity tetap dipakai
- 16 Des 2026, Ikrar. Usulan.
- Keputusan: Antigravity menjadi IDE semua anggota. Pekerjaan agen sebagian besar memakai Claude Code dengan akun masing-masing; agen bawaan Antigravity tetap dipakai untuk kerangka (K0) dan jalur Live (J3).
- Alasan: panduan lomba mewajibkan Antigravity sebagai platform pengembangan berbasis agen. Bila hanya menjadi editor, syarat itu bisa dinilai tidak terpenuhi.
- Akibat: simpan tangkapan layar sesi agen Antigravity; deklarasikan kedua alat di README; tanyakan ke panitia.

## K-14 Commit tanpa atribusi agen, pemakaian AI dideklarasikan di README
- 17 Des 2026, Ikrar. Tetap.
- Keputusan: pesan commit dan PR tidak memuat `Co-Authored-By` agen, "Generated with", atau tautan sesi. Kontributor repositori hanya tiga anggota tim.
- Alasan: permintaan tim. Kejujuran soal alat bantu AI dipenuhi lewat tabel deklarasi README, sesuai ketentuan orisinalitas panduan.
- Akibat: setelan agen di laptop tiap anggota (atribusi dikosongkan), aturan di `CONTRIBUTING.md`, hook `.githooks/commit-msg` yang membuang baris semacam itu. Tiap anggota menjalankan `skrip/pasang` sekali per clone.

## K-15 Nama alamat API, foto di Cloud Storage, bentuk kontrak
- 16 dan 17 Des 2026, disiapkan pra-sprint. Usulan.
- Keputusan: nama alamat dan bentuk data seperti di `kontrak/`. Foto dikirim sebagai data URL dalam JSON dan disimpan di Cloud Storage for Firebase.
- Alasan: dokumen formal tidak menetapkan nama alamat. JSON tunggal paling sedikit bagian bergeraknya untuk foto 200 sampai 300 KB.
- Akibat: disepakati atau diubah pada blok 0 dengan commit berlingkup `kontrak`, misalnya `feat(kontrak): ...`.

## K-16 Tanpa emulator Firestore
- 17 Des 2026, disiapkan pra-sprint. Usulan.
- Keputusan: pengembangan memakai project Firebase tim langsung, dengan data contoh yang bisa diisi dan dibersihkan lewat `skrip/`.
- Alasan: satu hari; emulator menambah pemasangan (Java) di tiga laptop.
- Akibat: data uji diberi tanda contoh supaya mudah dibersihkan sebelum demo.

## K-17 Cara menyerahkan paket ke tab Lontara+
- Belum diputuskan. Diputuskan pada blok 0.
- Pilihan, urut dari yang paling sederhana: salin perintah ke papan klip lalu tempel di konsol tab Lontara+; bookmarklet; ekstensi kecil.
- Usulan: mulai dari yang pertama. Salin paket selalu ada sebagai cadangan.

## K-18 Data pribadi yang disebut warga
- 17 Des 2026, Ikrar. Tetap untuk arahnya; rincian pola dan isian adalah usulan.
- Keputusan: bila warga menyebut data pribadi atau rahasia, Tabe' langsung menjawab bahwa data itu tidak perlu dimasukkan. Yang memang dibutuhkan, seperti nomor HP, dipetakan ke isian tersendiri, tidak dibiarkan di teks aduan.
- Tafsir yang dipakai di paket ini: teks aduan (`judul`, `detail`, `detail_alamat`) disamarkan menjadi penanda seperti `[nomor HP]` oleh browser dan server; nomor HP hanya disimpan di `aduan.kontak_pelapor` bila warga sendiri meminta dihubungi; kata sandi, OTP, dan nomor rekening tidak disimpan sama sekali.
- Alasan: model bisa lalai, jadi penjagaan tidak hanya di instruksi. Teks aduan mengalir ke jejak agen, vektor kemiripan, dan paket Lontara+, sehingga harus bersih sejak awal.
- Akibat: bagian DATA PRIBADI di `docs/INSTRUKSI-SISTEM-TABE.md`, aturan keras nomor 10 di `CONTRIBUTING.md`, bagian "Penyamaran data pribadi" di `kontrak/api.md`, isian `kontak_pelapor` dan `disamarkan` di `kontrak/tipe.ts`, uji T13 sampai T15.

## K-19 Pengembangan dimulai sebelum hari sprint
- 17 Des 2026, Ikrar. Tetap.
- Keputusan: pengembangan boleh dimulai sejak 17 Des, tidak menunggu 20 Des. Sumbernya kabar yang diterima Ikrar; bila ada pernyataan tertulis panitia, simpan tangkapannya di luar repositori dan sebut di README.
- Akibat: K0 dan Lapis A dikerjakan mulai sekarang; 20 Des dipakai untuk Lapis B, perbaikan, dan latihan. Semua yang dibuat tetap tercatat di histori commit dan di tabel deklarasi README.

## K-20 Tempat deploy dan alamat
- 17 Des 2026. Usulan, menunggu Deryl.
- Keputusan: web warga dan dashboard di Firebase Hosting, server di Cloud Run `asia-southeast2`. Alamat memakai domain bawaan `<id-project>.web.app`, jadi ID project dipilih yang enak dibaca. Domain sendiri hanya bila sudah ada yang punya dan DNS selesai paling lambat 18 Des.
- Alasan: gratis, HTTPS otomatis, tidak ada waktu tunggu DNS, dan seluruhnya produk Google.
- Akibat: `docs/DEPLOY.md` bagian "Alamat dan domain".

## K-21 Kendali keamanan wajib sebelum alamat dibagikan
- 17 Des 2026, arahan Ikrar (produk akan diuji penetrasi). Rincian adalah usulan.
- Keputusan: alamat publik tidak dibagikan ke luar tim sebelum KM1, KM2, KM4, KM5, dan KM7 lolos. App Check (KM3) naik dari Lapis C menjadi butir keamanan. Hak petugas memakai klaim `petugas`, bukan sekadar login, dan pendaftaran akun Firebase Authentication dimatikan.
- Alasan: celah yang paling sering ditemukan pada aplikasi Firebase adalah akun yang bisa dibuat sendiri dan aturan yang terlalu longgar.
- Akibat: `docs/KEAMANAN.md`, `SECURITY.md`, aturan keras nomor 11 di `CONTRIBUTING.md`, `firebase.json`, `firestore.rules`, `storage.rules`, uji T16 sampai T36.

## K-22 Web warga dan dashboard tetap satu situs
- 17 Des 2026. Usulan.
- Keputusan: `/` dan `/petugas/` tetap di satu situs Hosting. Risiko berbagi asal ditahan dengan CSP dan larangan HTML dari data, dan dicatat sebagai batas yang diketahui.
- Alasan: memisah menjadi dua situs menambah pekerjaan deploy dan CORS pada minggu yang sama.
- Ditinjau ulang bila: ada waktu luang setelah Lapis A, atau penguji menemukan XSS.

## K-23 Tiga lingkungan: dev, staging, produksi
- 17 Des 2026, arahan Ikrar (bekerja seperti tim perangkat lunak profesional). Rincian adalah usulan, menunggu Deryl.
- Keputusan: dev di laptop, staging dan produksi di dua project Firebase terpisah (`tabe-lontara-stg`, `tabe-lontara`). Staging mengikuti `main`. Produksi hanya dipasang dari tag rilis `v*` yang sudah lolos di staging. Model cabang tetap berbasis `main`, tanpa cabang `develop`.
- Alasan: data, akun, kunci, dan kuota terpisah, sehingga percobaan dan latihan uji keamanan tidak menyentuh yang dilihat juri.
- Akibat: `docs/LINGKUNGAN.md`, `.firebaserc`, `server/env.staging.yaml`, `server/env.produksi.yaml`, `skrip/deploy.sh`. K-16 disesuaikan: pengembangan di laptop menyambung ke project staging, bukan ke produksi.
- Ditinjau ulang bila: project kedua tidak bisa dibuat atau tidak bisa dibiayai. Cadangannya satu project dengan saluran pratinjau Hosting sebagai staging, dengan catatan data dan akun tidak terpisah.
- 18 Des 2026, Irgi dan Deryl: ID project yang dibuat berbeda dari usulan. Staging = `tabe-lontara` (nama tampilan "tabe-lontara-dev", alamat `tabe-lontara.web.app`), produksi = `tabe-lontara-main` (`tabe-lontara-main.web.app`). `tabe-lontara-stg` tidak pernah dibuat. `.firebaserc` dan `server/env.*.yaml` disesuaikan di #21, lalu dokumen J6 (`docs/LINGKUNGAN.md`, `docs/DEPLOY.md`).

## K-24 Berkas kerja agen tidak masuk repositori
- 17 Des 2026, Ikrar. Tetap.
- Keputusan: `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.worktreeinclude`, `catatan/`, `docs/PROMPT-PEMBUKA.md`, `docs/RENCANA-SPRINT.md`, dan `docs/ALUR-KERJA-AGEN.md` hanya ada di laptop anggota. Semuanya diabaikan lewat `.gitignore` dan ditolak hook `pre-commit`. Tidak ada agen yang tercatat sebagai penulis atau rekan penulis commit.
- Akibat: anggota lain mengekstrak `berkas-lokal-agen.zip` di akar folder clone setelah clone; arsip itu dibagikan di luar repositori. Salinan kerja dibuat dengan `skrip/salinan-kerja.sh` supaya berkas lokal ikut tersalin. Aturan yang berlaku bagi semua anggota (format commit, aturan keras, jalur) tertulis di `CONTRIBUTING.md`.
- Tidak berubah: pemakaian alat bantu AI tetap dideklarasikan di README, sesuai ketentuan deklarasi di panduan hackathon.

## K-25 Semua perubahan masuk `main` lewat pull request
- 17 Des 2026, Ikrar. Tetap.
- Keputusan: tidak ada yang mendorong langsung ke `main`. Tiap butir dikerjakan di cabang jalur atau cabang butir, dibuka sebagai satu pull request memakai templat `.github/pull_request_template.md`, ditinjau anggota lain yang mencoba langkah ujinya, lalu digabung dengan Squash and merge setelah satu persetujuan. Judul dan pesan squash mengikuti Conventional Commits dengan kaki `Refs` dan tanpa atribusi agen. Cabang dihapus setelah digabung.
- Alasan: tiap perubahan dicoba orang kedua sebelum sampai ke staging, yang belum diuji tertulis di PR, dan histori `main` tetap satu commit per butir.
- Akibat: `CONTRIBUTING.md` bagian "Pull request", `docs/LINGKUNGAN.md`, `.github/pull_request_template.md`. Menggantikan alur lama `rebase` lalu dorong ke `main`. K-23 tidak berubah: model cabang tetap berbasis `main`.
- Ditinjau ulang bila: pada hari sprint tinjauan menjadi penghambat. Cadangannya tetap PR, dengan tinjauan singkat lewat grup.

## K-26 Aduan tanpa login, tetapi tidak anonim
- 19 Des 2026, Ikrar (issue #33). Tetap.
- Keputusan: warga melapor tanpa login. Aduan tetap bisa dipertanggungjawabkan: tiap aduan punya kode lacak, foto dengan lokasi dan waktu, dan diperiksa petugas sebelum diteruskan.
- Akibat: tidak ada perubahan kode; sudah sesuai dengan A1, A4, A7.

## K-27 Tidak ada warga yang ditolak karena lokasi
- 19 Des 2026, Ikrar (issue #33). Tetap.
- Keputusan: lokasi GPS diambil otomatis. Lokasi yang bukan dari GPS diberi tanda "Lokasi dari warga" di dashboard. Lokasi di luar Makassar diterima dan ditandai untuk petugas, tidak ditolak. Kedua tanda tidak disebutkan kepada warga.
- Akibat: instruksi sistem bagian LOKASI (#37), web (#31), dashboard (#32), kontrak (#40: tanda luar Makassar, galat `lokasi_di_luar_makassar` dihapus), `docs/UJI.md` R6, `TASKS.md` A3.

## K-28 Nomor HP menurut kelompok kategori
- 19 Des 2026, Ikrar (issue #33). Disepakati 20 Des 2026.
- Keputusan: kebutuhan nomor HP mengikuti kelompok kategori di `kebutuhan_kontak` pada `data/kategori-lontara.json`.
  - Terlihat di tempat (kategori yang tidak disebut): tanpa nomor HP.
  - `wajib` (petugas perlu datang atau menghubungi): diminta sekali dengan alasan.
  - `opsional` (sensitif): ditawarkan, boleh ditolak, disimpan dengan `kontak_rahasia` dan disamarkan di dashboard sampai petugas membukanya.
  - `darurat`: arahkan ke Call Center 112.
  - Nomor hanya disimpan bila warga setuju (`izin_kontak: true`) dan berbentuk 08 atau +62. Server memeriksa ulang; nomor di luar aturan dibuang tanpa galat.
  - GPS dan login tidak berubah: tetap tanpa login, GPS tidak pernah jadi syarat.
  - Arahan 112 tetap mengikuti `darurat_arahkan_ke_112` (8 kategori). Ambulans dan KDRT tetap memunculkan tombol 112; bila warga memilih lanjut melapor, aturan nomor kelompoknya berlaku.
- Belum ditinjau tim (sementara "tidak"): Bencana Alam, Kerusuhan/Tawuran, Balap Liar, Isap/Hirup Lem, Keamanan dan Ketertiban, Keamanan & ketertiban, Masalah Hewan Ternak, RSUD, Pelayanan publik, Pertanahan, Sosial, Perizinan, Pajak Daerah.
- Batas: penyamaran hanya di tampilan dashboard. Dokumen `aduan` tetap terbaca petugas lewat Firestore; rahasia sungguhan butuh koleksi terpisah dan ditunda sesudah lomba.
- Akibat: aturan keras nomor 10 di `CONTRIBUTING.md`, bagian NOMOR HP di `docs/INSTRUKSI-SISTEM-TABE.md`, `kontrak/tipe.ts`, `kontrak/api.md`, `server/sumber.py`, `server/rute/aduan.py`, jalur ketik, kartu web, dan rincian kasus di dashboard.

## K-29 Sambungan API resmi Lontara+ sesudah lomba
- 19 Des 2026, Ikrar (issue #33). Tetap.
- Keputusan: selama sprint penerusan tetap lewat adaptor di browser petugas dan berhenti di Simpan Draft. Sambungan API resmi dikerjakan sesudah lomba. Di Lontara+ terbaru, email dan nomor terisi otomatis sesudah login, dan aduan juga bisa dikirim lewat WhatsApp; dokumen dan layar tidak boleh menyatakan sebaliknya.
- Akibat: README bagian "Masalah" dan "Rencana lanjutan", `docs/PRD.md` (#37). Cabang `akhir === 'kirim'` di `adaptor/isi-form-lontara.js` tidak dipakai dashboard dan tidak diubah saat sprint; dihapus atau diberi catatan sesudah lomba.

## K-30 Ikrar mengerjakan sebagian rute server
- 19 Des 2026, Deryl dan Ikrar. Tetap.
- Keputusan: rute 2, 3 (dengan `server/geokode.py`), 8, 9, 10, 11, 12, 13, 14, dan 17 di `kontrak/api.md`, beserta kabar selesai, dikerjakan Ikrar. Deryl tetap memegang rute 1, 4, 5, 6, 7, 15, bagian server KM1, KM2, KM3, KM5, KM6, agen pengolah, sambungan Live di web, dan deploy. Tiap PR server ditinjau Deryl sebelum digabung.
- Alasan: semua butir yang tidak boleh dipotong bergantung pada server, dan satu orang tidak cukup untuk menyelesaikannya sebelum beku kode.
- Akibat: `TASKS.md` bagian "Pembagian rute server". Baris jalur ada di `CONTRIBUTING.md` (#42). `AGENTS.md` hanya ada di laptop (K-24), jadi tiap anggota menyalin baris jalurnya sendiri.

## K-31 Server membaca instruksi sistem dari `docs/INSTRUKSI-SISTEM-TABE.md`
- 19 Des 2026, Deryl. Tetap, berlaku mulai PR kedua A1.
- Keputusan: saat menyala, server mengambil blok `text` di bawah "## Instruksi sistem" dan blok `json` di bawah "## Deklarasi fungsi" dari berkas itu, tanpa salinan di kode. Server menolak menyala bila blok hilang, JSON rusak, atau nama fungsi tidak cocok dengan `NamaFungsi` di `kontrak/tipe.ts`. Image Cloud Run dibangun dari akar repo dengan daftar izin: `server/`, `data/kategori-lontara.json`, dan `docs/INSTRUKSI-SISTEM-TABE.md`.
- Alasan: instruksi yang diuji tim sama persis dengan yang dikirim ke model, dan perubahan isi ikut deploy berikutnya tanpa langkah salin.
- Akibat: judul bagian dan pagar blok di berkas itu tidak boleh diubah, dan JSON-nya harus sah. Isinya tetap disetel J6, dan Deryl dikabari tiap kali berubah supaya diuji sebelum deploy. `docs/KEAMANAN.md` dan `skrip/deploy.sh` disesuaikan bersama PR kedua A1.

## K-32 Teruskan ke Lontara+ lewat ekstensi Chrome
- 20 Des 2026, Ikrar. Tetap; menggantikan cara konsol K-17 sebagai cara utama, cara konsol tetap jadi cadangan.
- Keputusan: ekstensi MV3 di `adaptor/ekstensi/` dengan ID tetap (kunci publik di `manifest.json`). Dashboard memanggilnya lewat `externally_connectable` hanya dari asal dashboard (localhost:5174, 127.0.0.1:5174, tabe-lontara.web.app). Ekstensi menyuntikkan `isi-form-lontara.js` dan `teruskan-paket.js` di dunia `MAIN` tab form Lontara+, mengunduh foto sendiri (izin host Storage), dan mengembalikan `{ berhasil, langkah, pesan }` ke dialog. Akhir tetap Simpan Draft; Kirim Aduan tidak pernah ditekan.
- Alasan: saat demo petugas cukup satu klik, tanpa DevTools atau menempel perintah, dan dashboard bisa membaca hasilnya sendiri.
- Akibat: ekstensi dipasang lewat "Load unpacked" di tiap laptop demo. Salinan adaptor di `adaptor/ekstensi/` diperbarui dengan `skrip/salin-adaptor-ekstensi.sh`, dan uji `adaptor/ekstensi/pesan.uji.js` gagal bila salinannya berbeda. Tidak ada API Lontara+ yang dipanggil.
