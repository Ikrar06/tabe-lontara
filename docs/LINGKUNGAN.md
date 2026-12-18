# Lingkungan: dev, staging, produksi

Tiga lingkungan yang terpisah, supaya yang dicoba-coba tidak pernah merusak yang dilihat juri dan penguji. Disusun 17 Desember 2026 atas arahan Ikrar. Nama project di bawah adalah usulan; ganti di `.firebaserc`, `server/env.*.yaml`, dan berkas ini bila ID-nya sudah dipakai orang lain.

## Ringkasan

| | Dev (lokal) | Staging | Produksi |
| --- | --- | --- | --- |
| Untuk apa | Menulis dan mencoba kode di laptop | Mencoba gabungan semua jalur di HP sungguhan, latihan uji keamanan, latihan demo | Yang dibuka juri, penguji penetrasi, dan warga |
| Alamat | `http://localhost:5173` (warga), `http://localhost:5174/petugas/` (dashboard), `http://localhost:8080` (server) | `https://tabe-lontara.web.app` | `https://tabe-lontara-main.web.app` |
| Project Google Cloud dan Firebase | Tidak punya sendiri. Memakai mode tiruan, atau menyambung ke project staging | `tabe-lontara` (nama tampilan "tabe-lontara-dev") | `tabe-lontara-main` |
| Layanan Cloud Run | `uvicorn` di laptop | `tabe-server` di project staging | `tabe-server` di project produksi |
| Nilai `LINGKUNGAN` (server) dan `VITE_LINGKUNGAN` (web) | `pengembangan` | `staging` | `produksi` |
| Data | Tiruan atau data staging | Data contoh dan data uji. Boleh dihapus kapan saja | Data demo yang bersih. Tidak ada data uji |
| Akun petugas | Akun staging | Akun uji, satu per anggota | Satu akun demo, kata sandi berbeda dari staging |
| Kunci dan rahasia | `.env` di laptop, memakai kunci staging | Secret Manager project staging | Secret Manager project produksi. Tidak pernah ada di laptop |
| App Check | Token debug | Wajib | Wajib |
| `/docs` FastAPI dan pesan galat rinci | Hidup | Mati | Mati |
| Mode tiruan | Boleh | Mati | Mati |
| Penanda di layar | Tidak ada | Pita kecil "Uji coba" di pojok layar | Tidak ada |
| Dipasang dari | Tidak dipasang | Cabang `main` | Tag rilis `v*` yang sudah lolos di staging |
| Siapa yang memasang | Tiap anggota menjalankan sendiri | Deryl, setiap ada butir baru di `main` | Deryl, setelah Irgi menyatakan lolos |
| Batas instans, anggaran | Tidak ada | `--max-instances 2`, `--min-instances 0`, anggaran kecil | `--max-instances 3`, `--min-instances 1` pada hari demo |

Mengapa dua project terpisah dan bukan dua situs di satu project: data, akun, aturan, kunci, kuota, dan tagihan ikut terpisah. Salah hapus data di staging tidak menyentuh produksi, dan kunci staging yang bocor tidak membuka produksi.

## Alur dari kode sampai produksi

```
cabang jalur (j4-layar, j1-server, ...)      dev di laptop, mode tiruan
        |  pull request: lolos typecheck dan build, ditinjau, Squash and merge
        v
      main  -------------------------------->  STAGING   skrip/deploy.sh staging
        |  uji asap dan uji keamanan lolos di staging (Irgi)
        v
   tag v0.3.0  ----------------------------->  PRODUKSI  skrip/deploy.sh produksi
```

- Model cabang: berbasis `main` (trunk-based). Cabang jalur berumur pendek, masuk `main` lewat pull request yang digabung dengan Squash and merge (`CONTRIBUTING.md` bagian "Pull request"). Tidak ada cabang `develop`; untuk tim tiga orang dalam empat hari, staging yang selalu mengikuti `main` sudah memberi fungsi yang sama dengan lebih sedikit bentrok.
- Yang masuk produksi selalu sudah pernah jalan di staging, dari commit yang sama persis. Tidak ada perbaikan langsung di produksi.
- Rilis ditandai dengan tag beranotasi: `git tag -a v0.3.0 -m "Lapis A utuh" && git push origin v0.3.0`. Angka tengah naik tiap lapis atau titik periksa, angka akhir naik untuk perbaikan. Tag terakhir sebelum beku kode adalah `v1.0.0`.
- Mengembalikan versi: pasang ulang tag sebelumnya (`git checkout v0.2.0 && sh skrip/deploy.sh produksi`), atau perintah di `docs/DEPLOY.md` bagian "Mengembalikan versi".

## Syarat naik ke produksi

Irgi yang memeriksa, Deryl yang memasang. Semua dicoba di alamat staging dengan HP.

- [ ] `npm run typecheck && npm run build` lolos di `web/` dan `petugas/`; server jalan.
- [ ] Uji asap di `docs/UJI.md` lolos di staging.
- [ ] Uji keamanan yang menyangkut butir yang berubah lolos di staging. Sebelum rilis pertama ke produksi: seluruh daftar periksa di `docs/KEAMANAN.md`.
- [ ] Tidak ada pelanggaran CSP di konsol browser.
- [ ] `git status` bersih, `HEAD` ada di `main`, dan tag dibuat pada commit yang dicoba itu.
- [ ] Catatan rilis satu sampai tiga baris ditulis di pesan tag.

Setelah dipasang: uji asap singkat di produksi dengan aduan karangan, lalu aduan itu dihapus dengan `skrip/bersihkan-data` (lihat peringatan di bawah).

## Berkas konfigurasi

| Berkas | Isi | Masuk Git |
| --- | --- | --- |
| `.firebaserc` | Alias `staging` dan `produksi` ke ID project | Ya |
| `firebase.json`, `firestore.rules`, `storage.rules` | Sama untuk kedua lingkungan | Ya |
| `server/env.staging.yaml`, `server/env.produksi.yaml` | Variabel lingkungan Cloud Run yang bukan rahasia (nama model, bucket, asal web) | Ya |
| Secret Manager di tiap project | `GEMINI_API_KEY`, `MAPS_API_KEY_SERVER` | Tidak |
| `server/.env` | Variabel server untuk dev | Tidak |
| `web/.env.development`, `petugas/.env.development` | Dev: mode tiruan hidup, konfigurasi Firebase staging | Tidak |
| `web/.env.staging`, `petugas/.env.staging` | Konfigurasi Firebase, kunci Maps, kunci reCAPTCHA milik staging | Tidak, hanya di laptop Deryl |
| `web/.env.production`, `petugas/.env.production` | Sama, milik produksi | Tidak, hanya di laptop Deryl |
| `.env.example` | Daftar nama variabel dan contoh bentuk | Ya |

Vite memilih berkas dari mode: `npm run dev` memakai `.env.development`, `npm run build -- --mode staging` memakai `.env.staging`, `npm run build` memakai `.env.production`. Di `package.json` web dan dashboard sediakan skrip `build:staging` dan `build:produksi`.

Konfigurasi Firebase web memang bukan rahasia, tetapi tetap tidak di-commit supaya build tidak tertukar lingkungan tanpa disadari.

## Aturan

1. Kunci, akun, dan kata sandi tidak pernah dipakai bersama antara staging dan produksi.
2. Laptop hanya memegang kunci staging. Kunci produksi hanya ada di Secret Manager produksi.
3. Skrip yang mengubah atau menghapus data (`skrip/bersihkan-data`, `skrip/isi-data-contoh`, `skrip/beri-peran-petugas`) wajib menerima nama lingkungan sebagai argumen, tidak punya nilai bawaan, dan untuk `produksi` meminta ID project diketik ulang.
4. Server menolak menyala bila `LINGKUNGAN` kosong atau tidak dikenal, dan bila `LINGKUNGAN` bukan `pengembangan` tetapi `APP_CHECK_WAJIB` bukan `1` atau `ASAL_WEB_DIIZINKAN` memuat `localhost`.
5. Build web menolak jalan untuk mode `staging` dan `production` bila `VITE_API_TIRUAN` atau `VITE_LIVE_TIRUAN` terisi.
6. `GET /api/sehat` menjawab `{ "sehat": true, "versi": "<7 huruf commit>", "lingkungan": "staging" }` supaya terlihat apa yang sedang jalan di mana.
7. Pita "Uji coba" hanya tampil bila `VITE_LINGKUNGAN=staging`. Tidak ada tulisan lingkungan di layar produksi.
8. Agen tidak memasang ke lingkungan mana pun. `skrip/deploy.sh`, `firebase deploy`, dan `gcloud run deploy` ditolak lewat setelan agen di laptop tiap anggota.
9. Akun Lontara+ untuk mencoba adaptor sama di semua lingkungan (akun anggota tim), dan selalu berhenti di Simpan Draft.

## Memasang

```bash
sh skrip/deploy.sh staging      # dari main yang bersih
sh skrip/deploy.sh produksi     # dari tag v*, meminta ID project diketik ulang
```

Skrip itu membangun web dan dashboard dengan mode yang sesuai, menggabungnya ke `publik/`, memasang server ke Cloud Run project yang dituju, lalu memasang aturan dan hosting. Skrip belum pernah dijalankan pada project tim; baca isinya dan coba di staging lebih dulu. Persiapan sekali saja per project ada di `docs/DEPLOY.md` dan dikerjakan dua kali, sekali untuk tiap project.

## Biaya dan kuota

- Dua project boleh memakai satu akun penagihan. Pasang anggaran terpisah: kecil untuk staging, lebih longgar untuk produksi.
- Kunci Gemini dibuat per project. Bila hanya satu project yang bisa berbayar, pilih produksi, dan staging memakai tingkat gratis dengan `thinkingLevel` MINIMAL serta model cadangan. Catat bedanya, karena perilaku fungsi Live bisa tidak sama.
- Staging `--min-instances 0`, jadi permintaan pertama lambat. Itu wajar dan bukan galat.

## Yang sengaja tidak dibuat

Pemasangan otomatis dari GitHub Actions, lingkungan pratinjau per cabang, dan emulator Firebase. Untuk empat hari, satu skrip yang dijalankan satu orang lebih mudah diawasi. Bila ada waktu, langkah berikutnya adalah GitHub Actions yang menjalankan `typecheck`, `build`, dan audit pustaka pada setiap dorongan ke `main`.
