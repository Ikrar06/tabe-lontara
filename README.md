<div align="center">

# Tabe' Lontara

**Lapor masalah kota Makassar cukup dengan bercerita.**<br>
Tanpa unduh aplikasi, tanpa login. Tabe' menyusun aduannya, petugas memeriksa, lalu aduan diteruskan ke Lontara+.

[Coba di HP](https://tabe-lontara.web.app)&emsp;[Rancangan UI di Figma](https://www.figma.com/design/BykMT0dto5AtJjRVE6LxZW/Tabe-Lontara)&emsp;[Arsitektur](ARCHITECTURE.md)&emsp;[Keamanan](docs/KEAMANAN.md)

Tim Bersatu Berserikat, Makassar Hackathon 2026, tema Public Services

</div>

<table>
  <tr>
    <td align="center"><img src="docs/tangkapan/warga-beranda.png" width="200" alt="Beranda warga dengan tombol Laporkan masalah dan aduan yang sedang diproses"><br><sub>Beranda</sub></td>
    <td align="center"><img src="docs/tangkapan/warga-bicara.png" width="200" alt="Warga bercerita lewat suara, kartu aduan terisi selama mengobrol"><br><sub>Bercerita lewat suara</sub></td>
    <td align="center"><img src="docs/tangkapan/warga-periksa.png" width="200" alt="Layar Sudah benar dengan kategori perkiraan AI dan laporan serupa di dekat lokasi"><br><sub>Periksa sebelum kirim</sub></td>
    <td align="center"><img src="docs/tangkapan/warga-terkirim.png" width="200" alt="Aduan terkirim dengan nomor lacak dan langkah yang dikerjakan Tabe'"><br><sub>Terkirim, dengan kode lacak</sub></td>
  </tr>
</table>

<sub>Tangkapan layar dari aplikasi dengan data contoh (mode tiruan), 20 Des 2026.</sub>

| | |
| --- | --- |
| Coba langsung | https://tabe-lontara.web.app (buka di HP; izinkan mikrofon, kamera, dan lokasi) |
| Dashboard petugas | https://tabe-lontara.web.app/petugas/ (akun demo diberikan saat penjurian) |
| Rancangan UI | https://www.figma.com/design/BykMT0dto5AtJjRVE6LxZW/Tabe-Lontara |

<!-- Tambahkan baris Deck dan Video alur utuh begitu tautannya ada. -->

## Masalah

Melapor masalah kota lewat aplikasi Lontara+ mensyaratkan login dengan akun, lalu mengisi form bertahap mulai dari foto, titik lokasi, detail alamat, detail aduan, judul, hingga memilih satu dari 47 kategori. Bagi lansia dan warga yang baru pertama kali melapor, form panjang ini menjadi penghalang.

Tabe' Lontara adalah pintu masuk yang sederhana: warga cukup bercerita tanpa mengunduh aplikasi dan tanpa login, lalu aduan dirapikan agen AI dan diperiksa petugas sebelum diteruskan ke Lontara+.

## Cara kerjanya

1. **Warga bercerita.** Tekan Laporkan, lalu ceritakan masalahnya lewat suara atau ketik. Tabe' bertanya balik bila ada yang kurang, mengambil lokasi dari GPS, dan bisa memotret sendiri lewat kamera.
2. **Warga memeriksa.** Kategori, cerita, dan alamat ditampilkan sekali lagi. Bila sudah ada laporan serupa di dekat situ, warga bisa bergabung ke laporan itu.
3. **Agen merapikan.** Server memilih kategori dari 47 kategori resmi Lontara+, mengisi kelurahan, menggabungkan aduan yang sama, dan mengusulkan urgensi. Setiap langkah dicatat dan bisa dibaca petugas.
4. **Petugas memeriksa dan meneruskan.** Di dashboard, petugas melihat aduan di daftar dan peta, lalu menekan Teruskan. Form Buat Aduan Lontara+ yang asli terisi sendiri dan berhenti di draf tersimpan.
5. **Warga melihat kabarnya.** Status berubah seketika di HP warga, sampai foto bukti penanganan dari petugas.

## Fitur

**Untuk warga** (PWA, tanpa login)

- Bercerita lewat suara dengan Gemini Live. Kartu aduan terisi selama mengobrol.
- Jalur ketik untuk yang tidak bisa bersuara, dengan alur yang sama.
- Kamera langsung: Tabe' menyebut yang dilihat, memandu arah, dan memotret sendiri.
- Kalimat darurat (kebakaran, kecelakaan, dan sejenisnya) langsung diarahkan ke 112.
- Lacak aduan dengan kode `TL-xxxx`, juga dari HP lain.
- Peta masalah di sekitar: aduan warga lain dalam 1 km, lokasinya dibulatkan sekitar 150 m.
- Data pribadi yang tidak perlu (NIK, nomor HP di cerita, email, rekening) disamarkan di browser dan di server.

**Untuk petugas** (dashboard, login dengan klaim `petugas`)

- Aduan masuk, rincian kasus dengan jejak kerja agen, dan semua pelapor dalam satu kasus.
- Peta kasus, ringkasan harian dari Tabe', dan penanda lokasi yang bukan dari GPS atau di luar Makassar.
- Teruskan ke Lontara+ lewat ekstensi Chrome Tabe' Teruskan: form asli terisi sendiri sampai draf.
- Tautan bukti penanganan: foto dari kamera, lokasi dan waktu dicatat otomatis, dicocokkan dengan foto warga.

<table>
  <tr>
    <td align="center"><img src="docs/tangkapan/warga-ketik.png" width="200" alt="Jalur ketik: Tabe' membalas dan mencatat lokasi"><br><sub>Jalur ketik</sub></td>
    <td align="center"><img src="docs/tangkapan/warga-darurat.png" width="200" alt="Layar darurat dengan tombol telepon 112"><br><sub>Arahan darurat 112</sub></td>
  </tr>
</table>

**Dashboard petugas**

<img src="docs/tangkapan/petugas-beranda.png" alt="Beranda dashboard petugas: jumlah aduan per tahap dan ringkasan kasus paling mendesak dari Tabe'">

<img src="docs/tangkapan/petugas-peta.png" alt="Peta kasus di dashboard petugas dengan titik kasus dan jumlah pelapor">

<sub>Dashboard staging dengan data contoh, 20 Des 2026.</sub>

## Arsitektur

```mermaid
flowchart LR
  W["HP warga<br>PWA"] -- suara dan kamera --> L["Gemini Live"]
  W -- aduan --> S["Cloud Run<br>FastAPI + agen ADK"]
  S --> G["Gemini Flash<br>dan Embedding"]
  S --> F[("Firestore<br>dan Storage")]
  F -- status seketika --> W
  F --> P["Dashboard petugas"]
  P -- ekstensi Chrome --> X["Form Lontara+<br>berhenti di draf"]
```

Browser warga tidak pernah memegang kunci API. Server membuat token sementara sekali pakai untuk sesi Live, semua penulisan data lewat server, dan aturan Firestore menutup akses langsung. Penjelasan lengkap ada di [ARCHITECTURE.md](ARCHITECTURE.md).

| Lapisan | Teknologi |
| --- | --- |
| Percakapan suara dan kamera | Gemini Live API lewat `@google/genai` di browser, dengan token sementara dari `POST /api/token-live` |
| Foto, teks, agen | Gemini Flash, Agent Development Kit (`google-adk`) di `server/agen/` |
| Kemiripan aduan | Gemini Embedding, untuk menggabungkan aduan yang sama |
| Server | Cloud Run, Python 3.13, FastAPI, Pydantic, firebase-admin, Pillow |
| Data dan pembaruan seketika | Firestore (Jakarta, `asia-southeast2`), Cloud Storage for Firebase |
| Web warga | PWA, TypeScript tanpa kerangka, Vite |
| Dashboard | React 19, `@vis.gl/react-google-maps` |
| Lokasi | Geocoding API di server, geohash untuk aduan di sekitar |
| Hosting dan pengaman | Firebase Hosting, Firebase Authentication (klaim `petugas`), App Check (reCAPTCHA) |
| Penerusan | Ekstensi Chrome Tabe' Teruskan dan `adaptor/isi-form-lontara.js` |
| Alat bangun | Antigravity, Claude Code (lihat tabel deklarasi) |

## Menjalankan di laptop

Prasyarat: Node.js LTS, Python 3.13, dan project Google Cloud dengan Gemini API, Firestore, Cloud Storage, serta Geocoding API aktif.

```bash
# sekali setelah clone (dari akar repo, memasang git hook)
sh skrip/pasang.sh            # Windows: powershell -File skrip\pasang.ps1

# server
cd server
cp ../.env.example .env       # isi bagian Server
pip install -r requirements.txt
uvicorn main:app --reload --port 8080
cd ..

# web warga
cd web
cp ../.env.example .env       # isi bagian Web
npm install
npm run dev                   # http://localhost:5173
cd ..

# dashboard petugas
cd petugas
cp ../.env.example .env
npm install
npm run dev                   # http://localhost:5174/petugas/
cd ..
```

Tanpa server dan tanpa kunci, web warga bisa dicoba dengan data tiruan: setel `VITE_API_TIRUAN=1` dan `VITE_LIVE_TIRUAN=1` di `web/.env`.

**Ekstensi Teruskan ke Lontara+.** Buka `chrome://extensions`, nyalakan Developer mode, pilih Load unpacked, lalu arahkan ke folder `adaptor/ekstensi/`. Petugas login ke Lontara+ sendiri di Chrome yang sama. Rinciannya ada di [adaptor/README.md](adaptor/README.md).

**Uji.**

```bash
cd server && pip install -r requirements-dev.txt && pytest -q && cd ..
cd web && npm run uji && cd ..
cd petugas && npm run uji && cd ..
node --test adaptor/teruskan-paket.uji.js adaptor/ekstensi/pesan.uji.js
python skrip/periksa-keamanan.py --bangun     # pemeriksaan sebelum alamat dibagikan (KM7)
```

Deploy hanya dilakukan satu anggota tim; langkahnya di [docs/DEPLOY.md](docs/DEPLOY.md).

## Susunan repositori

| Folder | Isi |
| --- | --- |
| `web/` | PWA warga: bicara, ketik, kamera, lacak, peta sekitar, halaman kirim bukti (`src/bukti/`), dan sesi Live (`src/live/`) |
| `petugas/` | Dashboard petugas: beranda, aduan masuk, rincian kasus, peta kasus, bukti penanganan, penerusan |
| `server/` | API FastAPI, pagar keamanan, dan agen pengolah (`agen/`) |
| `adaptor/` | Pengisi form Lontara+ dan ekstensi Chrome Tabe' Teruskan (`ekstensi/`) |
| `kontrak/` | Bentuk data (`tipe.ts`) dan daftar alamat API (`api.md`) |
| `data/`, `skrip/` | 47 kategori resmi, data contoh, skrip pasang, isi dan bersihkan data contoh, peran petugas, pemeriksaan keamanan |
| `docs/` | Kebutuhan, keputusan, keamanan, lingkungan, uji, deploy, tangkapan rancangan (`layar/`) dan tangkapan aplikasi (`tangkapan/`) |

Bacaan lanjutan: [docs/PRD.md](docs/PRD.md), [ARCHITECTURE.md](ARCHITECTURE.md), [DESIGN.md](DESIGN.md), [docs/KEPUTUSAN.md](docs/KEPUTUSAN.md), [TASKS.md](TASKS.md).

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

Produk ini dipasang di alamat publik, jadi pengaman dirancang sejak awal:

- Kunci API hanya ada di server. Browser memegang token sementara sekali pakai.
- Rute petugas menuntut ID token dengan klaim `petugas`. Rute warga memeriksa App Check dan punya batas laju.
- Aturan Firestore dan Storage tertutup; browser tidak menulis langsung ke basis data.
- Foto disandi ulang tanpa EXIF dan GPS. Keluaran model diperiksa ulang sebelum disimpan.
- Halaman publik dan peta warga tidak memuat foto, cerita, nama, nomor HP, atau koordinat presisi.

Pemetaan ke OWASP Top 10:2025 dan lingkup untuk penguji ada di [docs/KEAMANAN.md](docs/KEAMANAN.md), hasil uji di [docs/UJI.md](docs/UJI.md). Cara melapor celah ada di [SECURITY.md](SECURITY.md).

## Batas yang kami ketahui

- Lontara+ belum punya API publik. Penerusan dilakukan dengan mengisi form aslinya dari browser petugas yang sudah login dan berhenti di draf tersimpan. Dengan API resmi, hanya bagian adaptor yang diganti dan aduan langsung menjadi tiket.
- Isi aduan saat demo hanya contoh.
- Usulan kategori, tingkat kerusakan, dan urgensi adalah perkiraan AI dan dipastikan petugas.
- Pemeriksaan bukti mencocokkan lokasi, waktu, dan adegan; bukan pendeteksi foto buatan AI.
- Tanpa login, daftar aduan tersimpan di HP itu. Dari HP lain, warga memakai kode lacak.
- Tanya layanan (C1) belum berisi data, karena isinya harus dari sumber resmi Pemkot. Kabar lewat web push (C4) belum dibuat.
- Belum diuji dengan pembaca layar dan belum diuji luas pada HP kelas bawah.

## Rencana lanjutan

- Sambungan langsung ke Lontara+ lewat API resmi, dikerjakan sesudah lomba bersama pengelolanya. Yang diganti hanya adaptor penerusan: aduan langsung menjadi tiket tanpa mengisi form dari browser petugas, dan petugas tetap memeriksa aduan sebelum diteruskan.

## Tim

| Nama | Peran |
| --- | --- |
| Muhammad Irgi Abayl Marzuku | Ketua, Hustler |
| Deryl Dionedith Tammu | Hacker |
| Ikrar Gempur Tirani | Hipster |
