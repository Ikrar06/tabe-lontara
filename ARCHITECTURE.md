# ARCHITECTURE.md

Peta sistem Tabe' Lontara untuk agen pengembang dan anggota tim: apa saja bagiannya, di mana letaknya, bagaimana data mengalir, dan batas yang tidak boleh dilanggar. Diringkas dari TL-DOK-03 (Dokumen Perancangan) versi 2.6. Yang bertanda "usulan sprint" tidak ditetapkan dokumen formal dan disepakati tim pada blok 0.

Baca berkas ini sebelum membuat berkas baru atau alur baru. Bentuk data dan alamat API ada di `kontrak/`.

## Gambaran

```
HP warga (PWA)  --- suara, bingkai kamera --->  Gemini Live      (langsung, dengan token sementara)
     |
     |--- POST /api/... --->  Cloud Run (FastAPI + agen ADK)  --->  Firestore, Cloud Storage
     |                               |
     '--- baca seketika  <-----------'---------------------------  Firestore (lacak)

Dashboard petugas (React)  --- baca seketika dari Firestore, tulis lewat /api
     '--- tombol Teruskan --->  skrip pengisi form di tab Lontara+ yang sudah login (berhenti di Simpan Draft)

HP petugas lapangan  --- /bukti/<kode> --->  /api/bukti  --->  cek lokasi, waktu, kemiripan foto
```

Tiga prinsip yang menentukan semua keputusan lain:

1. **HP warga hanya kamera, mikrofon, dan layar.** Tidak ada kunci, tidak ada penulisan data langsung, tidak ada keputusan di browser yang dipercaya server.
2. **Agen bertindak, petugas memutuskan.** Agen mengolah dan mengusulkan. Meneruskan, menyelesaikan, dan menyetujui bukti selalu lewat tombol petugas.
3. **Lontara+ tetap pintu resminya.** Tabe' tidak menggantikan Lontara+ dan tidak terhubung ke dinas. Aduan berakhir sebagai draf di form Lontara+ yang asli.

## Bagian sistem

| Bagian | Folder | Teknologi | Jalur |
| --- | --- | --- | --- |
| PWA warga | `web/` | TypeScript tanpa kerangka, Vite 8, vite-plugin-pwa 2.0 | J4 |
| Sesi Live | `web/src/live/` | `@google/genai` 3.9, Web Audio, getUserMedia | J3 |
| Halaman kirim bukti | `web/src/bukti/` | TypeScript, kamera langsung | J7 |
| Dashboard petugas | `petugas/` | React 19, `@vis.gl/react-google-maps` 1.10 | J5 |
| Server | `server/` | Python 3.13, FastAPI, firebase-admin, di Cloud Run | J1 |
| Agen pengolah | `server/agen/` | google-adk 2.16, google-genai 3.9 | J2 |
| Adaptor Lontara+ | `adaptor/` | JavaScript yang dijalankan di tab Lontara+ | J6 |
| Data awal dan skrip | `data/`, `skrip/` | JSON, skrip isi dan bersihkan data contoh | J6 |
| Kontrak | `kontrak/` | TypeScript dan Markdown | J0 |

Layanan Google yang dipakai: Gemini API (Live, Flash, Embedding), Agent Development Kit, Cloud Run, Firestore, Cloud Storage for Firebase, Firebase Hosting, Firebase Authentication, Geocoding API, Maps JavaScript API. Antigravity dipakai sebagai alat bangun.

## Susunan repositori

```
tabe-lontara/
|-- DESIGN.md              aturan tampilan dan token
|-- ARCHITECTURE.md        berkas ini
|-- TASKS.md               daftar butir kerja, status, kriteria selesai
|-- README.md              untuk juri: apa, cara menjalankan, deklarasi
|-- CONTRIBUTING.md        panduan kerja tim: jalur, aturan keras, Git
|-- .githooks/             commit-msg, pre-commit
|-- kontrak/               tipe.ts, api.md (titik temu semua jalur)
|-- catatan/               j1.md sampai j7.md, serah terima antar sesi agen
|-- docs/                  PRD, LINGKUP-MVP, RENCANA-SPRINT, ALUR-KERJA-AGEN,
|                          INSTRUKSI-SISTEM-TABE, KEPUTUSAN, UJI, DEPLOY, GLOSARIUM, layar/
|-- data/
|   |-- kategori-lontara.json     47 kategori, daftar darurat, daftar tersembunyi
|   '-- layanan.contoh.json       contoh bentuk daftar layanan (Lapis C)
|-- skrip/                 pasang.sh, pasang.ps1, isi dan bersihkan data contoh
|-- web/                   PWA warga
|   |-- index.html
|   |-- public/            ikon/, manifest.webmanifest
|   '-- src/
|       |-- main.ts        titik masuk
|       |-- router.ts      penjelajah layar berbasis hash; alamat /bukti/<kode> langsung ke bukti/
|       |-- api.ts         satu fungsi per alamat API, punya mode tiruan
|       |-- keadaan/       kartu.ts: kartu aduan yang sedang disusun, satu tempat
|       |-- gaya/          tabe-token.css, tabe-komponen.css (jangan diubah tangan)
|       |-- maskot/        SVG maskot
|       |-- layar/         beranda, bicara, ketik, periksa, terkirim, aduan-saya, detail, darurat
|       |-- komponen/      kartu-aduan, maskot, progres-tahap, dok
|       |-- simpan/        aduan-saya di localStorage
|       |-- live/          sesi.ts (antarmuka), audio, kamera, penangan fungsi   [J3]
|       '-- bukti/         halaman /bukti/<kode>                                 [J7]
|-- petugas/               dashboard React
|   '-- src/               api.ts, masuk, beranda, aduan-masuk, rincian-kasus, peta, bukti, teruskan
|-- server/
|   |-- main.py            aplikasi FastAPI, pagar (kepala keamanan, batas badan, galat seragam), CORS, rute
|   |-- setelan.py         membaca dan memeriksa variabel lingkungan, menolak menyala bila tidak sah
|   |-- klien.py           klien Gemini, Firestore, Storage, Firebase Admin (dibuat sekali)
|   |-- model.py           model Pydantic, cermin kontrak/tipe.ts termasuk BATAS
|   |-- galat.py           GalatApi dan jawaban { "galat": Galat }
|   |-- penjaga.py         dependensi rute: batas_laju, wajib_app_check, wajib_petugas
|   |-- kode_bukti.py      kode tautan bukti acak dan hash SHA-256-nya
|   |-- waktu.py           sekarang_wita(), satu sumber waktu server
|   |-- catat.py           log terstruktur tanpa isi aduan, kontak, atau token
|   |-- sumber.py          membaca data/kategori-lontara.json dan docs/INSTRUKSI-SISTEM-TABE.md saat menyala
|   |-- periksa.py         pemeriksaan ulang masukan: kategori, data pribadi, nomor HP, titik, foto
|   |-- geo.py             geohash dan jarak dua titik
|   |-- simpan.py          akses Firestore dan Storage untuk aduan baru (pencacah kode lacak, dokumen aduan dan lacak, foto)
|   |-- rute/              sehat, token, lokasi, aduan, percakapan, foto, kasus, bukti, ringkasan, lacak
|   |-- agen/              __init__.py (antarmuka), percakapan (jalur ketik), pengolah, alat, instruksi   [J2]
|   |-- uji/               uji pytest (conftest.py di server/ menyetel lingkungan uji)
|   |-- requirements.txt         pustaka produksi, semua versi dikunci
|   '-- requirements-dev.txt     ditambah pustaka uji, tidak masuk image
|-- adaptor/
|   |-- isi-form-lontara.js      pengisi form, teruji 13 Des
|   '-- teruskan-paket.js        pembungkus: PaketLontara masuk, {berhasil, langkah, pesan} keluar
|-- Dockerfile             image server Cloud Run dari akar repositori, berjalan sebagai uid 10001
|-- .dockerignore, .gcloudignore   daftar izin: hanya server/, data/kategori-lontara.json, dan
|                          docs/INSTRUKSI-SISTEM-TABE.md yang masuk image dan unggahan
|-- firebase.json          hosting dan rewrite /api/**
|-- firestore.rules
|-- firestore.indexes.json
'-- storage.rules
```

Satu situs Firebase Hosting melayani tiga alamat: `/` untuk warga, `/petugas` untuk dashboard, `/bukti/<kode>` untuk petugas lapangan. `web/` dan `petugas/` dibangun terpisah lalu digabung ke satu folder keluaran (`petugas/` dibangun dengan `base: '/petugas/'`). Cara penggabungan ada di `docs/DEPLOY.md`.

## Alur 1: melapor dengan suara (A1 sampai A4)

```
Warga        Layar (J4)         sesi.ts (J3)        Server (J1)            Gemini Live
  | tekan Laporkan |                  |                   |                      |
  |--------------->| minta izin mik, GPS                  |                      |
  |                | lokasiBalik(titik) ----------------->| Geocoding            |
  |                | mulai({lokasi_awal}) -->| mintaTokenLive() --> buat token   |
  |                |                  | <----- token ------|                      |
  |                |                  | buka sesi dengan token ---------------->|
  | bicara ------------------------->| audio PCM 16 kHz ----------------------->|
  |                |                  | <----- audio 24 kHz, teks, panggilan fungsi
  |                | <- kejadian teks, tingkatSuara       |                      |
  |                |                  | jalankan isi_aduan, periksa ulang        |
  |                | <- kartuBerubah  | kirim hasil fungsi --------------------->|
  | "ya, benar"    | layar Sudah benar?                   |                      |
  | tekan Kirim -->| kirimAduan(kartu) ------------------>| periksa, simpan, kode lacak
  |                | <------------- kode_lacak -----------| olah_aduan() di latar
  |                | simpan kode di localStorage, layar Terkirim
```

Ketentuan:

- Token Live sekali pakai dan berumur pendek. Model, instruksi sistem, dan deklarasi fungsi dikunci server di dalam token (lihat dokumentasi token sementara Gemini API untuk versi yang terpasang). Instruksi ada di `docs/INSTRUKSI-SISTEM-TABE.md`.
- `thinkingLevel` disetel `MINIMAL` untuk sesi Live. Ada laporan pemanggilan fungsi macet bila tidak (lihat `docs/KEPUTUSAN.md`).
- Semua fungsi Live dijalankan di browser oleh `web/src/live/`. Browser memeriksa ulang tiap panggilan: kategori di luar daftar ditolak, teks dipotong sesuai batas. Server memeriksa lagi saat aduan dikirim.
- Tidak ada yang tersimpan di server sebelum warga menekan Kirim. Model tidak punya fungsi untuk mengirim.
- Layar tidak berbicara langsung dengan SDK. Layar hanya memakai antarmuka `SesiTabe` di `kontrak/tipe.ts`. Mode tiruan (`VITE_LIVE_TIRUAN=1`) memutar percakapan contoh lewat antarmuka yang sama.
- Bila sesi terputus, layar menawarkan sambung ulang atau lanjut dengan mengetik; kartu yang sudah terisi tidak hilang.

## Alur 2: melapor dengan mengetik (A5)

Layar Ketik mengirim `riwayat` dan `kartu` ke `POST /api/percakapan`. Server memanggil `balas_percakapan` (model Flash, keluaran JSON). Jawaban berisi teks dan daftar panggilan fungsi yang dijalankan browser dengan penangan yang sama seperti sesi Live. Dari layar Periksa ke bawah, alurnya sama dengan suara. Jalur ini juga cadangan bila Live bermasalah saat demo.

## Alur 3: agen pengolah (A6)

Dipicu `POST /api/aduan` lewat `olah_aduan(id_aduan)` sebagai tugas latar. Urutan langkah dan alatnya:

| Urutan | Alat | Kerja |
| --- | --- | --- |
| 1 | `periksa_kategori` | Memastikan kategori dari cerita dan foto; mengusulkan kategori lain bila tidak cocok |
| 2 | `tentukan_wilayah` | Titik menjadi kelurahan dan kecamatan (Geocoding) |
| 3 | `cari_kasus_serupa` | Kasus aktif berkategori sama dalam 100 m (geohash) dengan kemiripan makna di atas ambang |
| 4 | `gabung_ke_kasus` | Menggabung ke kasus yang ada atau membuat kasus baru; memperbarui `jumlah_pelapor` |
| 5 | `usulkan_kategori` | Menyusun judul dan kategori usulan untuk paket Lontara+ |
| 6 | `nilai_urgensi` | Tingkat mendesak dan alasan satu kalimat (pedoman di `docs/INSTRUKSI-SISTEM-TABE.md`) |
| Tiap langkah | `catat_jejak` | Menulis `kasus/{id}/jejak` |
| Saat status berubah | `kabari_pelapor` | Menulis kabar ke dokumen `lacak` semua pelapor |
| Atas permintaan | `susun_ringkasan_pagi` | Lima kasus yang paling perlu perhatian |

Ketentuan:

- Agen hanya punya alat di tabel ini. Tidak ada alat untuk meneruskan, menutup, atau menghapus kasus.
- Sasaran waktu: jejak lengkap di bawah 10 detik. Batas waktu keras 20 detik (usulan sprint). Bila agen gagal atau melewati batas, kasus tetap dibuat dengan `tanpa_saran_agen: true` dan tampil di dashboard.
- Vektor kemiripan: `gemini-embedding-2` dimensi 768 dari judul dan detail. Ambang awal 0,82 (`AMBANG_KEMIRIPAN`), disetel saat uji.
- Jalan cadangan bila ADK bermasalah: urutan langkah yang sama ditulis sebagai fungsi Python biasa dengan panggilan Flash di langkah 1, 5, dan 6. Jejak tetap dicatat. Antarmuka `olah_aduan` tidak berubah.
- Semua hasil taksiran berlabel "perkiraan AI" di layar.

Antarmuka `server/agen/__init__.py` (pemilik J2, pemakai J1):

```python
async def olah_aduan(id_aduan: str) -> None: ...
async def balas_percakapan(riwayat: list[dict], kartu: dict, lokasi_awal: dict | None = None) -> dict: ...
async def nilai_foto(foto: bytes) -> dict: ...
async def cek_bukti(id_kasus: str, foto: bytes, titik: dict) -> dict: ...
async def susun_ringkasan() -> dict: ...
```

## Alur 4: lacak tanpa login (A7)

- Saat aduan diterima, server membuat `lacak/{kode_lacak}`. HP menyimpan kode dan waktu di `localStorage` (kunci `tabe.aduan_saya`), tanpa data pribadi.
- Layar Aduan saya dan Detail aduan berlangganan dokumen `lacak` lewat `onSnapshot`. Perubahan status dari dashboard sampai ke HP dalam sekitar 2 detik.
- Aturan Firestore mengizinkan `get` satu dokumen `lacak` bagi siapa pun, menolak `list`. Jadi hanya pemegang kode yang bisa membaca.
- Dokumen `lacak` tidak memuat cerita lengkap, nama, koordinat, foto, atau alamat foto, karena kode lacak pendek dan bisa ditebak. Foto warga hanya terlihat petugas. Foto sesudah (foto pekerjaan petugas) diminta Detail aduan lewat `GET /api/lacak/{kode}/foto` (App Check, batas laju) sebagai alamat bertanda tangan 15 menit, hanya bila `kabar_selesai.ada_foto_sesudah` bernilai `true`.
- Dari HP lain, warga memasukkan kode lacak. Bila data browser dihapus, daftar di HP itu hilang; ini batasan yang dicatat.

## Alur 5: dashboard petugas (A8)

- Login Firebase Authentication dengan email dan kata sandi. Akun demo dibuat tangan di konsol.
- Dashboard membaca `kasus`, `kasus/{id}/jejak`, `aduan`, `bukti`, `ringkasan_pagi` langsung dari Firestore (seketika). Semua penulisan lewat `/api` dengan ID token di kepala `Authorization`.
- Menu samping: Beranda (Ringkasan dari Tabe'), Aduan masuk, Peta kasus, Bukti penanganan.
- Rincian kasus menampilkan semua pelapor, foto, jejak agen, usulan judul dan kategori yang bisa dibetulkan, dan tombol ubah status.

## Alur 6: meneruskan ke Lontara+ (A9)

```
Petugas menekan "Teruskan ke Lontara+"
  -> dashboard memanggil POST /api/kasus/{id}/teruskan  -> paket + tautan bukti
  -> dashboard menyerahkan paket ke adaptor
  -> adaptor mengisi form Buat Aduan di tab Lontara+ yang sudah login, berhenti di Simpan Draft
  -> adaptor melapor "draf tersimpan"
  -> dashboard memanggil POST /api/kasus/{id}/diteruskan -> status Diteruskan, lacak semua pelapor ikut berubah
```

Ketentuan:

- Tabe' tidak memanggil API internal Lontara+ dan tidak mengisi form dari server. Yang bekerja adalah `adaptor/isi-form-lontara.js` di browser petugas yang sudah login ke Lontara+.
- Paket memakai nama isian kontrak (`PaketLontara`). Pembungkus `teruskanPaket(paket)` di `adaptor/` memetakannya ke bentuk yang diterima `isiAduanLontara()` (`cariAlamat`, `pilihSaran`, `detailAlamat`, `detailAduan`, `judul`, `kategori`, `foto`). Form Lontara+ menentukan titik lewat pencarian alamat, bukan koordinat.
- Adaptor dipanggil dengan pilihan bawaan `akhir: 'draft'`. Pilihan `'kirim'` yang ada di skrip tidak dipakai.
- Adaptor bekerja pada form baru yang kosong, mencari kolom lewat label (lapisan aksesibilitas Flutter web), mengunggah semua foto, dan **berhenti di Simpan Draft**. Uji tim 13 Des: sampai draf tersimpan dalam sekitar 15,5 detik. Tombol Kirim tidak ditekan.
- Cara dashboard menyerahkan paket ke tab Lontara+ diputuskan pada blok 0 (usulan sprint, urut dari yang paling sederhana): (a) dashboard menyalin perintah berisi paket ke papan klip dan petugas menempelkannya di konsol tab Lontara+, (b) bookmarklet yang membaca paket dari papan klip, (c) ekstensi kecil. Mulai dari (a); naik ke (b) hanya bila sempat.
- Jalan cadangan selalu ada: tombol **Salin paket** yang menyalin tiap isian, lalu petugas menekan "Sudah saya teruskan".
- Dokumen, README, dan presentasi menulis "diteruskan ke Lontara+ dan tersimpan sebagai draf". Tidak ada klaim tiket terkirim.

## Alur 7: bukti penanganan (B6)

- Tautan `/bukti/<kode>` dibuat server saat Teruskan dan ikut di akhir detail aduan. Server hanya menyimpan hash kode di `tautan_bukti`.
- Halaman tanpa login, kamera langsung saja (`getUserMedia`, tidak ada pilih dari galeri), lokasi dan waktu diambil otomatis.
- Tiga cek: lokasi (jarak ke titik kasus, usulan ambang 100 m), waktu (setelah kasus diteruskan, waktu server), kemiripan adegan (Flash membandingkan dengan foto warga). Hasil cek adalah perkiraan AI; petugas yang menyetujui.
- Ini bukan pendeteksi foto buatan AI dan tidak diklaim demikian.

## Data

Firestore mode Native di `asia-southeast2`. Foto di Cloud Storage for Firebase (usulan sprint), dokumen menyimpan alamatnya.

| Koleksi | Isi utama | Tulis | Baca |
| --- | --- | --- | --- |
| `aduan` | Isian aduan, asal titik, geohash, vektor kemiripan, `id_kasus`, `kanal`, `kode_lacak` | Server | Petugas |
| `kasus` | Kategori, titik, `jumlah_pelapor`, usulan judul dan kategori, tingkat mendesak dan alasan, status, `nomor_tiket_lontara` | Server | Petugas |
| `kasus/{id}/jejak` | Langkah agen: alat, ringkasan masukan, hasil, alasan, waktu | Server | Petugas |
| `lacak` | Status, kategori, judul, nama jalan, waktu tiap tahap, ringkasan jejak, kabar selesai (tanpa foto dan alamat foto) | Server | Pemegang kode (`get` saja) |
| `kasus_publik` (Lapis C) | Kategori, petak geohash presisi 7, nama jalan, status, jumlah pelapor | Server | Siapa pun |
| `bukti` | Foto petugas lapangan, titik, waktu, hasil cek, keputusan | Server | Petugas |
| `tautan_bukti` | Hash kode, `id_kasus`, status | Server | Tidak ada |
| `ringkasan_pagi` | Waktu pembaruan, lima kasus terurut, alasan | Server | Petugas |
| `layanan` (Lapis C) | Nama layanan, uraian, tautan sumber, tanggal cek | Tim | Server |

Bentuk dokumen persisnya ada di `kontrak/tipe.ts`.

Waktu: string ISO 8601 berzona WITA (`+08:00`), dibuat server, sama di Firestore dan di API.

Penomoran (usulan sprint): kode lacak `TL-` diikuti empat angka dari pencacah di Firestore (transaksi); id kasus `K-` diikuti tiga angka. Kode bukti: 22 karakter acak dari `secrets.token_urlsafe(16)` (128 bit), hanya hash SHA-256 yang disimpan (`docs/KEAMANAN.md`).

Indeks yang dibutuhkan (`firestore.indexes.json`): `kasus` menurut `status` dan `waktu_diubah` menurun; `kasus` menurut `kategori`, `status`, `geohash`; indeks vektor pada `aduan.vektor` (768, kosinus) bila pencarian vektor Firestore dipakai. Bila indeks vektor belum siap, kemiripan dihitung di server atas kandidat hasil saringan geohash (jumlahnya kecil).

`firestore.rules` dan `storage.rules` ada di akar repositori. Intinya:

```
function petugas() { return request.auth != null && request.auth.token.petugas == true; }

match /lacak/{kode}            { allow get: if true; allow list, write: if false; }
match /kasus_publik/{id}       { allow read: if true; allow write: if false; }
match /kasus/{id}              { allow read: if petugas(); allow write: if false; }
match /kasus/{id}/jejak/{j}    { allow read: if petugas(); allow write: if false; }
match /aduan/{id}              { allow read: if petugas(); allow write: if false; }
match /bukti/{id}              { allow read: if petugas(); allow write: if false; }
match /ringkasan_pagi/{id}     { allow read: if petugas(); allow write: if false; }
```

Login saja tidak cukup: konfigurasi Firebase web terbuka, sehingga siapa pun bisa mencoba membuat akun lewat API. Karena itu pendaftaran akun dimatikan di konsol dan aturan menuntut klaim `petugas` yang hanya bisa diberi lewat Admin SDK (`skrip/beri-peran-petugas`).

Koleksi yang tidak disebut (termasuk `tautan_bukti` dan pencacah nomor) tertutup dengan sendirinya. Jangan memakai pola pencocok semua koleksi; aturan Firestore bersifat "boleh bila salah satu cocok", jadi pola lebar akan membuka koleksi yang seharusnya tertutup. Semua penulisan dilakukan server dengan Admin SDK, yang tidak terkena aturan ini. Aturan ditulis J0 dan diuji dengan mencoba menulis dari konsol browser (harus ditolak).

## Keamanan dan privasi

Ringkasan. Rancangan lengkap, pemetaan ke OWASP, dan daftar periksa sebelum alamat publik dibagikan ada di `docs/KEAMANAN.md`.

| Hal | Ketentuan |
| --- | --- |
| Kunci | `GEMINI_API_KEY` dan `MAPS_API_KEY_SERVER` hanya di variabel lingkungan Cloud Run atau Secret Manager. Tidak di repositori, tidak di kode web |
| Browser | Hanya memegang token Live sementara, konfigurasi Firebase (bukan rahasia), dan kunci Maps JavaScript yang dibatasi domain |
| Penulisan | Browser tidak menulis Firestore. Aturan menolak semua tulis |
| Masukan | Server memeriksa ulang kategori, panjang teks, titik, ukuran foto. Badan permintaan paling besar 2 MB |
| Suntikan perintah | Ucapan, teks, dan gambar warga diperlakukan sebagai data. Instruksi sistem menyatakannya; alat agen tidak bisa meneruskan atau menghapus |
| Petugas | Rute Petugas memeriksa ID token Firebase dan klaim `petugas: true` lewat satu pemeriksa bersama. Pendaftaran akun dimatikan di konsol |
| Data pribadi | Tidak meminta NIK, KK, KTP, nomor HP. `lacak` dan `kasus_publik` tanpa cerita, nama, atau koordinat presisi |
| Data pribadi yang disebut warga | Tabe' langsung mengingatkan bahwa itu tidak perlu dan tidak mengulanginya. Browser dan server menyamarkan pola NIK, nomor HP, email, rekening, kata sandi di teks aduan menjadi penanda (`kontrak/api.md`). Yang dibutuhkan untuk dihubungi disimpan di `aduan.kontak_pelapor` saja, tidak ikut ke `lacak`, jejak, log, atau paket Lontara+. Transkrip mentah tidak disimpan |
| Penyalahgunaan | App Check (kepala `X-Firebase-AppCheck`) pada rute tanpa login, batas laju per alamat IP dan rute, `--max-instances 3`, batas belanja (butir KM1, KM3) |
| Token Live | Sekali pakai, berlaku 10 menit, mengunci model, instruksi sistem, dan fungsi. Fungsi Live hanya mengubah layar, tidak menulis ke server |
| Foto | Hanya JPEG, paling besar 400 KB, disandi ulang di server (EXIF terbuang), nama acak, tanpa akses publik. Dibagikan lewat alamat bertanda tangan berumur pendek |
| Tautan bukti | Kode acak 128 bit, disimpan sebagai hash, sekali pakai |
| Kepala keamanan | HSTS, CSP, `nosniff`, `X-Frame-Options`, `Referrer-Policy: no-referrer`, `Permissions-Policy` di `firebase.json` dan di middleware server |
| Galat dan log | Jawaban gagal berbentuk `{ "galat": Galat }` tanpa jejak tumpukan. Log tanpa isi aduan, kontak, atau token. `/docs` hanya hidup di pengembangan |
| CORS | Hanya asal di `ASAL_WEB_DIIZINKAN` |
| Lokasi | Titik di luar Makassar ditandai untuk petugas, tidak ditolak diam-diam |

## Variabel lingkungan

Daftar lengkap dan contoh bentuk ada di `.env.example`. Nama model selalu dibaca dari variabel, tidak ditulis di kode.

Di staging dan produksi server menolak menyala bila `GOOGLE_CLOUD_PROJECT`, `BUCKET_FOTO`, `MODEL_LIVE`, `MODEL_FLASH`, `MODEL_EMBEDDING`, `DIMENSI_EMBEDDING`, `AMBANG_KEMIRIPAN`, atau `JARAK_GABUNG_METER` kosong, atau bila `GEMINI_API_KEY` atau `MAPS_API_KEY_SERVER` tidak ada. Kedua kunci hanya diperiksa keberadaannya. Di laptop semuanya boleh kosong; rute yang membutuhkannya akan gagal sendiri (`server/setelan.py`).

| Nama | Dipakai | Isi |
| --- | --- | --- |
| `LINGKUNGAN` | Server | `pengembangan`, `staging`, atau `produksi`. Server menolak menyala bila kosong atau tidak dikenal (`docs/LINGKUNGAN.md`) |
| `VITE_LINGKUNGAN` | Web | Sama dengan `LINGKUNGAN`. Pita "Uji coba" hanya tampil di `staging` |
| `APP_CHECK_WAJIB` | Server | `1` di staging dan produksi; server menolak menyala bila bukan. Di laptop boleh `0` |
| `VERSI` | Server | Tujuh huruf pertama hash commit, diisi `skrip/deploy.sh` dan dijawab `/api/sehat`. Di laptop `lokal` |
| `PORT` | Server | Diisi Cloud Run. Bawaan image 8080 |
| `GEMINI_API_KEY` | Server | Kunci Gemini API |
| `MODEL_LIVE`, `MODEL_LIVE_CADANGAN` | Server | `gemini-4-live`, `gemini-3.8-live`. Cadangan boleh kosong |
| `SUARA_LIVE` | Server | Nama suara sesi Live yang dikunci di token, misalnya `Fola`. Boleh kosong (suara bawaan model) |
| `MODEL_FLASH`, `MODEL_EMBEDDING`, `DIMENSI_EMBEDDING` | Server | `gemini-3.8-flash`, `gemini-embedding-2`, 768 |
| `MAPS_API_KEY_SERVER` | Server | Kunci Geocoding API, dibatasi ke API itu |
| `GOOGLE_CLOUD_PROJECT`, `WILAYAH`, `BUCKET_FOTO` | Server | Project, `asia-southeast2`, nama bucket |
| `AMBANG_KEMIRIPAN`, `JARAK_GABUNG_METER` | Server | 0,82 dan 100 |
| `ASAL_WEB_DIIZINKAN` | Server | Daftar asal untuk CORS, dipisah koma, tanpa `*`. `localhost` hanya di pengembangan |
| `VITE_FIREBASE_*` | Web, dashboard | Konfigurasi Firebase |
| `VITE_MAPS_API_KEY_BROWSER`, `VITE_MAPS_MAP_ID` | Dashboard | Kunci Maps JavaScript dibatasi domain |
| `VITE_ALAMAT_API` | Web, dashboard | `/api` |
| `VITE_API_TIRUAN`, `VITE_LIVE_TIRUAN` | Web, dashboard | `1` untuk mode tiruan |

## Pengembangan lokal

| Layanan | Alamat | Catatan |
| --- | --- | --- |
| Web warga | `http://localhost:5173` | Vite meneruskan `/api` ke 8080 |
| Dashboard | `http://localhost:5174/petugas/` | Sama |
| Server | `http://localhost:8080` | Dari `server/` dengan Python di `server/.venv`: `python -m uvicorn main:app --reload --port 8080`. Butuh `server/.env` berisi `LINGKUNGAN=pengembangan` |
| Firestore | Project cloud tim | Emulator tidak dipakai supaya sedikit bagian bergerak (usulan sprint). Data contoh diisi dan dibersihkan dengan `skrip/` |

Mikrofon, kamera, dan GPS di browser hanya jalan di `https` atau `localhost`. Untuk mencoba dari HP sebelum deploy, pakai alamat hosting pratinjau, bukan alamat IP laptop.

## Titik temu antar jalur

| Titik temu | Berkas | Pemilik | Pemakai |
| --- | --- | --- | --- |
| Bentuk data dan alamat API | `kontrak/tipe.ts`, `kontrak/api.md` | J0 | Semua |
| Server ke agen | `server/agen/__init__.py` | J2 | J1 |
| Layar ke Live | `web/src/live/sesi.ts` (antarmuka `SesiTabe`) | J3 | J4 |
| Web ke server | `web/src/api.ts`, `petugas/src/api.ts` | J4, J5 | J3, J7 |
| Dashboard ke adaptor | Paket `PaketLontara` | J0 (bentuk), J6 (adaptor) | J5 |
| Gaya | `web/src/gaya/` | J4 | J5, J7 |

Dashboard memakai gaya yang sama dengan mengimpor `web/src/gaya/*.css` lewat alias Vite, tidak menyalin berkasnya.

## Batas yang diketahui

- Lontara+ belum punya API publik. Penerusan bergantung pada susunan form mereka; bila label berubah, adaptor perlu disesuaikan. Dengan API resmi, hanya adaptor yang diganti.
- Uji tombol Kirim di Lontara+ pada 13 Des gagal di sisi server mereka (CORS). Demo berhenti di draf.
- Di iPhone, web push hanya jalan bila PWA dipasang ke layar utama. Status selalu bisa dilihat di halaman lacak.
- Pemahaman logat Makassar, HP kelas bawah, dan pembaca layar belum diuji. Tidak diklaim.
- Pengambilan gambar oleh model lewat `ambil_gambar` belum diuji tim; ada jalan cadangan tombol rana.
- Kode lacak tersimpan per browser. Menghapus data browser menghilangkan daftar Aduan saya di HP itu.
