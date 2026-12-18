# Deploy

Langkah memasang Tabe' Lontara ke alamat publik. Ada dua tujuan pasang, staging dan produksi, masing-masing project tersendiri; pembagian dan alur rilisnya di `docs/LINGKUNGAN.md`. Deploy dilakukan Deryl dengan `sh skrip/deploy.sh staging` (dari `main`) atau `sh skrip/deploy.sh produksi` (dari tag rilis). Perintah satu per satu di bawah adalah isi skrip itu, untuk dipahami dan untuk mencari galat. Agen tidak menjalankan perintah deploy (ditolak lewat setelan agen di laptop tiap anggota).

Perintah di bawah adalah kerangka yang belum dijalankan pada project tim. Karena pengembangan sudah boleh dimulai, lakukan deploy percobaan secepatnya (halaman kosong dan `/api/sehat`), lalu betulkan berkas ini sesuai yang benar-benar jalan.

## Dipasang di mana

Semuanya produk Google, dan ini sekaligus memenuhi syarat teknologi Google.

| Bagian | Tempat | Mengapa |
| --- | --- | --- |
| Web warga dan dashboard petugas | Firebase Hosting | Berkas statis lewat CDN, HTTPS otomatis, satu perintah deploy, bisa mengembalikan versi, bisa saluran pratinjau |
| Server FastAPI dan agen | Cloud Run, wilayah `asia-southeast2` (Jakarta) | Menjalankan kontainer Python, HTTPS otomatis, skala ke nol, rahasia dari Secret Manager |
| Data dan foto | Firestore dan Cloud Storage for Firebase, `asia-southeast2` | Satu project dengan yang lain |

Firebase Hosting meneruskan `/api/**` ke Cloud Run, jadi warga hanya melihat satu alamat dan browser tidak butuh CORS lintas asal.

Yang tidak dipilih: Firebase App Hosting (ditujukan untuk kerangka seperti Next.js dan Angular, kita tidak memakainya), App Engine, dan Compute Engine (lebih banyak yang harus diurus tanpa manfaat untuk MVP ini).

## Alamat dan domain

Ada tiga pilihan, urut dari yang paling cepat.

1. **Alamat bawaan, gratis.** Begitu deploy, situs langsung punya `https://<id-situs>.web.app` dan `https://<id-situs>.firebaseapp.com` dengan sertifikat HTTPS. ID situs bawaan sama dengan ID project, jadi pilih ID project yang enak dibaca saat membuat project, misalnya `tabe-lontara`. ID project tidak bisa diganti setelah dibuat dan harus unik sedunia; bila sudah dipakai orang, coba `tabelontara` atau `tabe-lontara-mks`.
2. **Subdomain `web.app` tambahan, gratis.** Di konsol Firebase, Hosting, "Add another site", isi ID situs lain. Hasilnya `https://<id-situs-baru>.web.app`. Berguna bila ID project terlanjur jelek. `firebase.json` lalu perlu isian `"site"` atau sasaran deploy.
3. **Domain atau subdomain sendiri.** Bisa, misalnya `tabe.namadomain.id`. Syaratnya salah satu anggota punya domain dan bisa mengubah catatan DNS-nya. Langkah: konsol Firebase, Hosting, "Add custom domain", ketik subdomainnya, lalu pasang catatan DNS yang ditampilkan wisaya di penyedia domain (catatan TXT untuk bukti kepemilikan, lalu A atau CNAME). Sertifikat HTTPS dibuat otomatis setelah DNS menyebar; bisa beberapa menit sampai 24 jam, jadi jangan dilakukan pada hari sprint. Setelah itu tambahkan domainnya ke: Authentication (Authorized domains), pembatasan perujuk kunci web Firebase dan kunci Maps, domain reCAPTCHA untuk App Check, `ASAL_WEB_DIIZINKAN` di Cloud Run, dan CORS bucket.

Dipakai pilihan 1 untuk hackathon. Produksi di `tabe-lontara-main.web.app`, staging di `tabe-lontara.web.app`; keduanya gratis dan langsung HTTPS. ID project sudah terlanjur dibuat begitu (K-23), jadi alamat rapi `tabe-lontara.web.app` milik staging. Bila alamat produksi ingin lebih pendek, tambahkan situs kedua di Hosting project produksi dengan ID situs yang masih kosong. Domain sendiri hanya bila sudah ada yang punya domain dan DNS-nya selesai paling lambat 18 Des.

Subdomain milik pemerintah kota (`*.makassarkota.go.id`) hanya bisa dipasang oleh pengelola DNS Diskominfo. Itu cocok untuk tahap uji coba bersama, bukan untuk hackathon; jangan dijanjikan.

Alamat `*.run.app` milik Cloud Run tetap ada dan bisa dipanggil langsung. Karena itu semua kendali keamanan ada di server, tidak di Hosting (lihat `docs/KEAMANAN.md`).

## Sekali saja, untuk tiap project

Dikerjakan dua kali: untuk `tabe-lontara` (staging) dan `tabe-lontara-main` (produksi). Kunci, akun petugas, dan kata sandi dibuat terpisah.

- [ ] Project Google Cloud dan Firebase dibuat dengan ID yang enak dibaca. Penagihan, batas belanja, dan peringatan anggaran (50, 90, 100 persen) terpasang.
- [ ] API aktif: Gemini API, Cloud Run, Cloud Build, Artifact Registry, Firestore, Cloud Storage, Geocoding API, Maps JavaScript API, Secret Manager, Identity Toolkit, Firebase App Check, reCAPTCHA Enterprise.
- [ ] Firestore mode Native di `asia-southeast2`.
- [ ] Firebase Authentication: hanya penyedia email dan kata sandi. Di Settings, User actions: "Enable create (sign-up)" dan "Enable delete" dimatikan, "Email enumeration protection" dinyalakan. Authorized domains hanya domain hosting dan `localhost`.
- [ ] Satu akun petugas demo dibuat dari konsol dengan kata sandi acak paling sedikit 16 karakter, lalu diberi klaim `petugas` dengan `skrip/beri-peran-petugas`.
- [ ] Cloud Storage for Firebase aktif. CORS bucket mengizinkan `GET` dari asal hosting dan asal Lontara+ (supaya adaptor bisa mengunduh foto lewat alamat bertanda tangan).
- [ ] App Check: aplikasi web didaftarkan dengan reCAPTCHA Enterprise, domain hosting dan `localhost` dimasukkan, token debug dibuat untuk tiap laptop.
- [ ] Kunci dibuat dan dibatasi sesuai tabel di `docs/KEAMANAN.md` bagian "Kunci, rahasia, dan IAM".
- [ ] Rahasia disimpan di Secret Manager: `GEMINI_API_KEY`, `MAPS_API_KEY_SERVER`.
- [ ] Akun layanan `tabe-server` dibuat dengan hak sesedikit mungkin (daftar di `docs/KEAMANAN.md`).
- [ ] `gcloud` dan `firebase-tools` terpasang dan login di laptop Deryl.
- [ ] Di GitHub: Secret scanning, Push protection, dan Dependabot alerts dinyalakan.

## Susunan hosting

Satu situs, tiga alamat. `web/` dibangun ke `web/dist`, `petugas/` dibangun dengan `base: '/petugas/'` ke `petugas/dist`, lalu digabung ke `publik/` (diabaikan Git):

```bash
rm -rf publik && mkdir publik
(cd web && npm ci && npm run build) && cp -r web/dist/. publik/
(cd petugas && npm ci && npm run build) && mkdir -p publik/petugas && cp -r petugas/dist/. publik/petugas/
```

`firebase.json` di akar repositori sudah memuat rewrite, kepala keamanan, dan aturan cache. Yang perlu diketahui:

- Urutan `rewrites` penting: `/api/**` lebih dulu, lalu `/petugas/**`, baru sisanya. Alamat `/bukti/<kode>` dilayani `index.html` warga dan ditangani `web/src/router.ts`.
- Kepala CSP dipasang sebagai `Content-Security-Policy-Report-Only` lebih dulu. Setelah semua layar dibuka tanpa pelanggaran di konsol browser (termasuk peta, sesi suara, kamera, dan login petugas), ganti nama kepalanya menjadi `Content-Security-Policy` dan deploy ulang. Daftar asal di dalamnya adalah titik awal yang belum pernah dijalankan.
- Peta sumber (`*.map`) tidak ikut diunggah.
- `firestore.rules` dan `storage.rules` di akar repositori menuntut klaim `petugas`.

## Server ke Cloud Run

```bash
cd server
gcloud run deploy tabe-server \
  --source . \
  --region asia-southeast2 \
  --service-account tabe-server@<project>.iam.gserviceaccount.com \
  --allow-unauthenticated \
  --min-instances 1 \
  --max-instances 3 \
  --concurrency 40 \
  --memory 1Gi \
  --timeout 60 \
  --set-env-vars "LINGKUNGAN=produksi,APP_CHECK_WAJIB=1,WILAYAH=asia-southeast2,MODEL_LIVE=gemini-4-live,MODEL_LIVE_CADANGAN=gemini-3.8-live,MODEL_FLASH=gemini-3.8-flash,MODEL_EMBEDDING=gemini-embedding-2,DIMENSI_EMBEDDING=768,AMBANG_KEMIRIPAN=0.82,JARAK_GABUNG_METER=100,BUCKET_FOTO=<bucket>,ASAL_WEB_DIIZINKAN=https://<hosting>" \
  --set-secrets "GEMINI_API_KEY=GEMINI_API_KEY:latest,MAPS_API_KEY_SERVER=MAPS_API_KEY_SERVER:latest"
```

Catatan:

- `--allow-unauthenticated` memang perlu karena warga tanpa login; pemeriksaan hak dilakukan aplikasi. Jangan dibaca sebagai "tanpa pengaman".
- `--max-instances 3` membatasi biaya bila diserbu. `--min-instances 1` selama hari demo supaya tidak ada jeda mulai dingin; kembalikan ke 0 setelah penjurian.
- `LINGKUNGAN=produksi` mematikan `/docs`, `/redoc`, `/openapi.json`, dan pesan galat rinci.
- `ASAL_WEB_DIIZINKAN` di produksi hanya memuat domain hosting. Tanpa `localhost`.
- Tugas latar agen berjalan setelah jawaban dikirim. Di Cloud Run, CPU bisa dicekik setelah jawaban keluar; bila jejak agen sering terpotong, pasang `--no-cpu-throttling` atau jalankan agen sebelum menjawab dengan batas waktu.
- Firebase Hosting ke Cloud Run punya batas waktu permintaan 60 detik. Tidak ada rute yang boleh lebih lama dari itu.

## Hosting, aturan, indeks

```bash
firebase deploy --only firestore:rules,firestore:indexes,storage
firebase deploy --only hosting
```

Pembuatan indeks bisa makan beberapa menit; lakukan pada deploy percobaan pertama.

Saluran pratinjau untuk mencoba tanpa menyentuh alamat utama: `firebase hosting:channel:deploy coba --expires 2d`. Domain pratinjau perlu ditambahkan sementara ke Authorized domains dan App Check bila ingin mencoba login dan API.

## Urutan deploy

| Kapan | Apa | Tujuan |
| --- | --- | --- |
| 17 atau 18 Des | Staging: server dengan `/api/sehat`, hosting dengan halaman kosong, aturan Firestore dan Storage | Masalah izin, wilayah, rewrite, dan CSP ketahuan awal |
| Setiap butir Lapis A masuk `main` | Staging | Mencoba suara dari HP lewat `https` |
| 19 Des | Staging lengkap, daftar periksa keamanan, lalu rilis pertama ke produksi (tag `v0.x.0`) | Alur utuh di alamat produksi; video cadangan direkam |
| 20 Des | Staging dulu, lalu produksi hanya untuk yang sudah lolos | |
| Sebelum beku | Tag `v1.0.0` ke produksi, uji asap dari HP lain | |

## Periksa setelah deploy

- [ ] `https://<hosting>/api/sehat` menjawab dengan versi commit yang benar.
- [ ] `/`, `/petugas/`, dan `/bukti/uji` terbuka; muat ulang di alamat dalam tidak menjawab 404.
- [ ] Mikrofon, kamera, dan GPS diminta di HP (butuh `https`).
- [ ] Mode tiruan mati: `VITE_API_TIRUAN` dan `VITE_LIVE_TIRUAN` kosong di build produksi.
- [ ] Daftar periksa di `docs/KEAMANAN.md` bagian "Daftar periksa sebelum alamat publik dibagikan" dijalankan dan dicentang.
- [ ] Kepala keamanan terlihat: `curl -sI https://<hosting>/ | grep -i -E "strict-transport|content-security|x-frame|referrer"`.

## Mengembalikan versi

```bash
gcloud run services update-traffic tabe-server --region asia-southeast2 --to-revisions <revisi-sebelumnya>=100
firebase hosting:rollback
```

Periksa bentuk persis kedua perintah ini di dokumentasi sebelum hari H; di versi `firebase-tools` tertentu, mengembalikan versi hosting dilakukan lewat konsol Firebase.

## Data demo

- Sebelum penjurian: jalankan `skrip/bersihkan-data` lalu `skrip/isi-data-contoh` supaya dashboard berisi cerita yang konsisten dengan deck.
- Aduan yang dibuat saat demo boleh dibiarkan; itu bagian dari demo.
- Draf uji di akun Lontara+ dihapus setelah penjurian.

## Setelah penjurian

Kembalikan `--min-instances 0`, cabut atau batasi ulang kunci, turunkan batas belanja, ganti kata sandi atau hapus akun petugas demo.
