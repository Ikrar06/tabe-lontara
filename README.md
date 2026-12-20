# Tabe' Lontara

Lapor masalah kota Makassar cukup dengan bercerita. Tanpa download, tanpa login. Setiap aduan diteruskan ke Lontara+.

Tim Bersatu Berserikat, Makassar Hackathon 2026, tema Public Services.

<!--
CATATAN UNTUK TIM (hapus blok ini sebelum code freeze)
README ini terus diperbarui sepanjang sprint oleh jalur J6 (Irgi).
Aturan sebelum beku kode:
1. Tulis hanya yang benar-benar jalan saat beku pada bagian "Yang bisa dilakukan MVP ini". Hapus baris fitur yang belum jadi.
2. Ganti semua <...> dengan nilai sebenarnya dan tambahkan tangkapan layar atau GIF alur utuh.
3. Coba bagian "Menjalankan" di laptop yang bersih.
4. Lengkapi tabel deklarasi setiap ada pustaka, alat bantu AI, atau bahan baru yang masuk ke main.
5. Perbarui bagian "Keamanan" dengan nomor uji dari docs/UJI.md yang lolos di alamat publik.
-->

| | |
| --- | --- |
| Coba langsung | `<alamat hosting>` |
| Dashboard petugas | `<alamat hosting>/petugas` (akun demo diberikan saat penjurian) |
| Deck | `<tautan deck>` |
| Rancangan UI | https://www.figma.com/design/BykMT0dto5AtJjRVE6LxZW/Tabe-Lontara |
| Video alur utuh | `<tautan video>` |

<!-- Tangkapan layar atau GIF alur utuh di sini -->

## Masalah

Melapor masalah kota lewat aplikasi Lontara+ mensyaratkan login dengan akun, lalu mengisi form bertahap mulai dari foto, titik lokasi, detail alamat, detail aduan, judul, hingga memilih satu dari 47 kategori. Bagi lansia dan warga yang baru pertama kali melapor, form panjang ini menjadi penghalang. Tabe' Lontara hadir sebagai pintu masuk yang sederhana: warga cukup bercerita tanpa mengunduh aplikasi dan tanpa login, lalu aduan dirapikan dan diperiksa petugas sebelum diteruskan ke Lontara+.

<!-- Samakan angka dan kutipan pendukung dengan deck (slide 02 sampai 04) bila perlu ditambahkan sebelum beku kode; jangan mengarang angka baru. -->

## Yang bisa dilakukan MVP ini

<!-- Hapus baris yang belum jadi saat beku. Bagian ini diisi final saat beku kode. -->

- Warga menekan Laporkan lalu bercerita. Tabe' menjawab dengan suara dan mengisi aduan selama mengobrol.
- Lokasi diambil dari GPS dan dikonfirmasi lisan.
- Kamera langsung: Tabe' melihat, memandu arah, dan memotret sendiri.
- Aduan diolah agen: kategori dari 47 kategori resmi Lontara+, kelurahan, penggabungan aduan serupa, usulan urgensi, dengan jejak yang bisa dibaca.
- Status berubah seketika di HP warga, tanpa login.
- Petugas memeriksa di dashboard lalu meneruskan: form Buat Aduan Lontara+ yang asli terisi sendiri dan tersimpan sebagai draf.
- Bukti penanganan lewat tautan: foto dari kamera, lokasi dan waktu dicatat otomatis, dicocokkan dengan foto warga.

## Arsitektur

```
HP warga (PWA) ---> Gemini Live (suara, kamera)
     |
     '---> Cloud Run (FastAPI + agen ADK) ---> Firestore ---> Dashboard petugas ---> form Lontara+
```

Penjelasan lengkap: [ARCHITECTURE.md](ARCHITECTURE.md).

| Lapisan | Teknologi |
| --- | --- |
| Percakapan suara dan kamera | Gemini Live API dengan token sementara dari server (`POST /api/token-live` di `main`); sambungan di browser lewat `@google/genai` belum masuk `main` |
| Foto, teks, agen | Gemini Flash, Agent Development Kit (kerangka `server/agen/` di `main`; isi agen belum masuk) |
| Kemiripan aduan | Gemini Embedding (rencana pada agen pengolah) |
| Server | Cloud Run, Python 3.13, FastAPI 0.165.2, Starlette 1.10.0, Pydantic 2.14.4, Uvicorn 0.56.0, google-genai 3.9.0, firebase-admin 7.8.0, Pillow 13.0.0 |
| Data dan pembaruan seketika | Firestore (Jakarta, `asia-southeast2`), Cloud Storage for Firebase, `firebase` 13.5.1 |
| Web warga | PWA, TypeScript 7.0.2, Vite 8.4.4 |
| Dashboard | React 19.3.1, TypeScript 7.0.2, Vite 8.4.4, `@vis.gl/react-google-maps` 1.10.2 |
| Hosting dan login petugas | Firebase Hosting, Firebase Authentication (klaim `petugas`) |
| Lokasi | Geocoding API (rencana di rute lokasi server) |
| Alat bangun | Antigravity, Claude Code |

<!-- Perbarui versi paket dan hapus catatan "belum masuk" saat fitur yang bersangkutan sudah digabung ke main sebelum beku kode. -->

## Menjalankan

Prasyarat: Node.js LTS, Python 3.13, project Google Cloud dengan Gemini API, Firestore, Cloud Storage, dan Geocoding API aktif.

```bash
# sekali setelah clone (dari akar repo, memasang git hook)
sh skrip/pasang.sh            # Windows: powershell -File skrip\pasang.ps1

# server (dari akar repo)
cd server
cp ../.env.example .env       # isi bagian Server
pip install -r requirements.txt
uvicorn main:app --reload --port 8080

# uji server (opsional, dari folder server/)
pip install -r requirements-dev.txt
pytest -q
cd ..

# web warga (dari akar repo)
cd web
cp ../.env.example .env       # isi bagian Web
npm install
npm run dev                   # http://localhost:5173
npm run uji                   # uji unit web
cd ..

# dashboard petugas (dari akar repo)
cd petugas
cp ../.env.example .env
npm install
npm run dev                   # http://localhost:5174/petugas/
cd ..

# uji adaptor Lontara+ (dari akar repo)
node --test adaptor/teruskan-paket.uji.js

# skrip data contoh dan pemeriksaan keamanan (opsional, dari akar repo)
pip install -r skrip/requirements.txt
python skrip/uji_data_contoh.py
python skrip/uji_keamanan.py
```

Tanpa server dan tanpa kunci, web dan dashboard bisa dicoba dengan data tiruan: setel `VITE_API_TIRUAN=1` dan `VITE_LIVE_TIRUAN=1` di `.env`.

Deploy: lihat [docs/DEPLOY.md](docs/DEPLOY.md).

## Susunan repositori

| Folder | Isi |
| --- | --- |
| `web/` | PWA warga, antarmuka bicara/ketik/lacak, halaman kirim bukti (`src/bukti/`), dan rencana sesi Live (`src/live/`) |
| `petugas/` | Dashboard petugas (beranda, aduan masuk, rincian kasus, peta kasus, bukti penanganan, penerusan) |
| `server/` | API FastAPI, pagar keamanan (KM1), dan kerangka agen pengolah (`agen/`) |
| `adaptor/` | Pengisi form Lontara+ (`isi-form-lontara.js`, `teruskan-paket.js`) dan ujinya |
| `kontrak/` | Bentuk data (`tipe.ts`) dan daftar alamat API (`api.md`) |
| `data/`, `skrip/` | 47 kategori resmi, data contoh (`data/contoh/`), skrip pasang, isi/bersihkan data contoh, peran petugas, dan pemeriksaan keamanan |
| `docs/` | Kebutuhan, lingkup, rencana sprint, keputusan, keamanan, lingkungan, uji, deploy, tangkapan rancangan |

Dokumen untuk yang ingin membaca lebih jauh: [docs/PRD.md](docs/PRD.md), [ARCHITECTURE.md](ARCHITECTURE.md), [DESIGN.md](DESIGN.md), [TASKS.md](TASKS.md), [docs/KEPUTUSAN.md](docs/KEPUTUSAN.md).

## Deklarasi pihak ketiga, alat bantu AI, dan yang dibuat sebelum sprint

Sesuai ketentuan orisinalitas, berikut semua yang bukan kode tulisan tangan tim pada hari sprint.

| Bahan | Asal | Dipakai untuk |
| --- | --- | --- |
| Gemini API, Agent Development Kit, Firebase, Google Cloud, Maps Platform | Google | Layanan AI, basis data, hosting, autentikasi, dan peta (lihat tabel arsitektur) |
| `@google/genai` (`^3.9.0`), `firebase` (`^13.5.1`), `vite` (`^8.4.4`), `typescript` (`^7.0.2`), `@types/node` (`^24.0.0`) | Sumber terbuka | Pustaka dan alat bangun `web/`. `@google/genai` membuka sesi Gemini Live dari browser dengan token sementara buatan server |
| `react` (`19.3.1`), `react-dom` (`19.3.1`), `@vis.gl/react-google-maps` (`1.10.2`), `firebase` (`13.5.1`), `@vitejs/plugin-react` (`6.3.1`), `vite` (`8.4.4`), `typescript` (`7.0.2`), `@types/react` (`19.3.4`), `@types/react-dom` (`^19.3.0`) | Sumber terbuka | Pustaka dan alat bangun `petugas/` |
| `fastapi` (`0.165.2`), `starlette` (`1.10.0`), `pydantic` (`2.14.4`), `uvicorn` (`0.56.0`), `python-dotenv` (`1.2.4`), `opentelemetry-api` (`1.45.2`) | Sumber terbuka | Pustaka `server/` untuk produksi (beserta pustaka turunannya yang dikunci di `server/requirements.txt`) |
| `firebase-admin` (`7.8.0`), `google-cloud-firestore` (`2.34.3`), `google-cloud-storage` (`3.18.2`) | Sumber terbuka (Google) | Server produksi: Firestore, Storage, pemeriksaan token petugas dan App Check |
| `google-genai` (`3.9.0`), `httpx2` (`2.18.1`) | Sumber terbuka (Google) | Server produksi: token sementara Gemini Live, Gemini Flash, dan embedding. `httpx2` dipakai `google-genai` |
| `pillow` (`13.0.0`) | Sumber terbuka | Server produksi: menyandi ulang foto dan membuang EXIF (KM6) |
| `google-adk` (`2.16.1`) | Sumber terbuka (Google) | Server produksi: agen pengolah aduan dan agen ringkasan di `server/agen/` |
| `pytest` (`9.2.0`) | Sumber terbuka | Uji `server/` di laptop (`server/requirements-dev.txt`), tidak masuk image produksi |
| `firebase-admin` (`7.8.0`), `pip-audit` (`2.10.1`) | Sumber terbuka | Skrip data contoh, peran petugas, dan audit keamanan di `skrip/` (`skrip/requirements.txt`). `pip-audit` tidak masuk image produksi; `firebase-admin` juga dipakai server |
| Huruf Inter | Sumber terbuka (OFL) | Tipografi antarmuka |
| Set ikon Lucide (`lucide-static` `1.94.0`) | Sumber terbuka (ISC) | Ikon bergaris antarmuka (jalur SVG disalin ke `web/src/komponen/ikon.ts` dan `petugas/src/komponen/Ikon.tsx` tanpa dependensi tambahan) |
| Antigravity | Google | Lingkungan pengembangan dan agen pengembang atas arahan dan tinjauan tim: penyusunan dokumentasi dan deklarasi README D1 (Irgi); IDE tempat Ikrar menjalankan Claude Code selama sprint 20 Des |
| Claude Code | Anthropic | Agen pengembang atas arahan dan tinjauan anggota tim: jalur J4 layar warga, J5 dashboard petugas, dan J7 kirim bukti (Ikrar); jalur J6 adaptor penerusan Lontara+ A9, data contoh dan skrip D2, skrip pemeriksaan keamanan dan peran petugas KM7, serta dokumen dan catatan uji (Irgi); pada sprint 20 Des juga rute server J1b (kasus, bukti, lokasi, lacak, geokode, nilai foto), ekstensi Chrome penerusan, peta sekitar C3, dan instruksi sistem Tabe' (Ikrar); slide pitch beranimasi di luar repositori ini (Ikrar) |
| Rancangan UI, token desain, maskot, ikon | Dibuat tim selama rangkaian hackathon (4 sampai 19 Des) | Tampilan |
| Skrip pengisi form Lontara+ (`adaptor/isi-form-lontara.js`) | Dibuat dan diuji tim 13 Des | Penerusan aduan |
| Ekstensi Chrome Tabe' Teruskan (`adaptor/ekstensi/`) | Dibuat tim 20 Des (K-32) | Menjalankan adaptor di tab Lontara+ dari tombol Teruskan di dasbor |
| Daftar 47 kategori (`data/kategori-lontara.json`) | Dibaca dari form Lontara+ 13 Des | Kategori aduan |
| Dokumen kebutuhan, rancangan, kontrak, dan panduan agen (`docs/`, `kontrak/`, `CONTRIBUTING.md`, `DESIGN.md`, `ARCHITECTURE.md`, `TASKS.md`) | Disiapkan tim sebelum sprint (16 sampai 19 Des) | Acuan kerja |
| Kerangka dan kode 17 sampai 19 Des (`web/`, `petugas/`, pagar server KM1, kerangka `server/agen/`, adaptor A9, data contoh D2, skrip keamanan KM7) | Dibuat tim sesuai histori commit (ketentuan K-19) | Fondasi dan komponen MVP sebelum sprint 20 Des |

Sebagian besar kode ditulis dengan bantuan agen pengembang AI atas arahan tim; setiap perubahan dibaca dan dicoba anggota tim sebelum masuk `main`. Riwayat commit hanya memuat anggota tim sebagai penulis; pemakaian alat bantu AI dinyatakan di tabel ini.

<!-- Tambahkan setiap pustaka baru dan jalur agen AI lain yang masuk ke main sampai beku kode. -->

## Keamanan

Rancangan kendali, pemetaan ke OWASP Top 10:2025, dan lingkup untuk penguji ada di [docs/KEAMANAN.md](docs/KEAMANAN.md). Cara melapor celah ada di [SECURITY.md](SECURITY.md).

<!-- Tulis hanya yang sudah diuji di alamat publik, dengan nomor uji dari docs/UJI.md. -->

## Batas yang kami ketahui

- Lontara+ belum punya API publik. Penerusan dilakukan dengan mengisi form aslinya dari browser petugas yang sudah login dan berhenti di draf tersimpan. Dengan API resmi, hanya bagian adaptor yang diganti dan aduan langsung menjadi tiket.
- Isi aduan saat demo hanya contoh.
- Usulan kategori, tingkat kerusakan, dan urgensi adalah perkiraan AI dan dipastikan petugas.
- Pemeriksaan bukti mencocokkan lokasi, waktu, dan adegan; bukan pendeteksi foto buatan AI.
- Tanpa login, daftar aduan tersimpan di HP itu. Dari HP lain, warga memakai kode lacak.
- Belum diuji dengan pembaca layar dan belum diuji luas pada HP kelas bawah.
- Status di `main` per 20 Des dini hari: server sudah punya `POST /api/token-live` dan `POST /api/aduan`. Sambungan Live di browser (`web/src/live/`), isi agen pengolah (`server/agen/`), dan rute server lainnya masih dalam pengerjaan jalur terkait.

<!-- Perbarui sebelum beku kode: hapus poin yang sudah selesai dan tambahkan fitur rancangan yang belum sempat dibangun, misalnya App Check, web push, Tanya layanan, atau cangkang offline. -->

## Rencana lanjutan

- Sambungan langsung ke Lontara+ lewat API resmi, dikerjakan sesudah lomba bersama pengelolanya. Yang diganti hanya adaptor penerusan: aduan langsung menjadi tiket tanpa mengisi form dari browser petugas, dan petugas tetap memeriksa aduan sebelum diteruskan.

## Tim

| Nama | Peran |
| --- | --- |
| Muhammad Irgi Abayl Marzuku | Ketua, Hustler |
| Deryl Dionedith Tammu | Hacker |
| Ikrar Gempur Tirani | Hipster |
