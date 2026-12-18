# Tabe' Lontara

Lapor masalah kota Makassar cukup dengan bercerita. Tanpa download, tanpa login. Setiap aduan diteruskan ke Lontara+.

Tim Bersatu Berserikat, Makassar Hackathon 2026, tema Public Services.

<!--
CATATAN UNTUK TIM (hapus blok ini sebelum code freeze)
README ini kerangka yang disiapkan sebelum sprint. Yang mengisi: Irgi (jalur J6).
Aturan mengisi:
1. Tulis hanya yang benar-benar jalan saat beku. Hapus baris fitur yang belum jadi.
2. Ganti semua <...> dengan nilai sebenarnya.
3. Coba bagian "Menjalankan" di laptop yang bersih.
4. Lengkapi tabel deklarasi setiap ada pustaka atau alat baru.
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

<!-- Dua sampai tiga kalimat dari slide 02 sampai 04: siapa yang kesulitan melapor dan mengapa. Pakai angka yang sama dengan deck, jangan angka baru. -->

## Yang bisa dilakukan MVP ini

<!-- Hapus baris yang belum jadi saat beku. -->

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
| Percakapan suara dan kamera | Gemini Live API lewat `@google/genai`, token sementara dari server |
| Foto, teks, agen | Gemini Flash, Agent Development Kit |
| Kemiripan aduan | Gemini Embedding |
| Server | Cloud Run, Python, FastAPI |
| Data dan pembaruan seketika | Firestore (Jakarta), Cloud Storage for Firebase |
| Web warga | PWA, TypeScript, Vite |
| Dashboard | React, Maps JavaScript API |
| Hosting dan login petugas | Firebase Hosting, Firebase Authentication |
| Lokasi | Geocoding API |
| Alat bangun | Antigravity |

<!-- Tulis versi model dan paket yang benar-benar dipakai saat beku. -->

## Menjalankan

Prasyarat: Node.js LTS, Python 3.13, project Google Cloud dengan Gemini API, Firestore, Cloud Storage, dan Geocoding API aktif.

```bash
# sekali setelah clone
sh skrip/pasang.sh            # Windows: powershell -File skrip\pasang.ps1

# server
cd server
cp ../.env.example .env       # isi bagian Server
pip install -r requirements.txt
uvicorn main:app --reload --port 8080

# web warga
cd web
cp ../.env.example .env       # isi bagian Web
npm install
npm run dev                   # http://localhost:5173

# dashboard petugas
cd petugas
cp ../.env.example .env
npm install
npm run dev                   # http://localhost:5174/petugas/
```

Tanpa server dan tanpa kunci, web dan dashboard bisa dicoba dengan data tiruan: setel `VITE_API_TIRUAN=1` dan `VITE_LIVE_TIRUAN=1` di `.env`.

Deploy: lihat [docs/DEPLOY.md](docs/DEPLOY.md).

## Susunan repositori

| Folder | Isi |
| --- | --- |
| `web/` | PWA warga, sesi Live (`src/live/`), halaman kirim bukti (`src/bukti/`) |
| `petugas/` | Dashboard petugas |
| `server/` | API dan agen pengolah (`agen/`) |
| `adaptor/` | Pengisi form Lontara+ |
| `kontrak/` | Bentuk data dan daftar alamat API |
| `data/`, `skrip/` | Kategori resmi, data contoh, skrip pasang |
| `docs/` | Kebutuhan, lingkup, rencana sprint, keputusan, uji, deploy, tangkapan rancangan |

Dokumen untuk yang ingin membaca lebih jauh: [docs/PRD.md](docs/PRD.md), [ARCHITECTURE.md](ARCHITECTURE.md), [DESIGN.md](DESIGN.md), [TASKS.md](TASKS.md), [docs/KEPUTUSAN.md](docs/KEPUTUSAN.md).

## Deklarasi pihak ketiga, alat bantu AI, dan yang dibuat sebelum sprint

Sesuai ketentuan orisinalitas, berikut semua yang bukan kode tulisan tangan tim pada hari sprint.

| Bahan | Asal | Dipakai untuk |
| --- | --- | --- |
| Gemini API, Agent Development Kit, Firebase, Google Cloud, Maps Platform | Google | Lihat tabel arsitektur |
| `@google/genai`, `firebase`, `vite`, `vite-plugin-pwa`, `react`, `@vis.gl/react-google-maps`, `geofire-common`, `fastapi`, `uvicorn`, `pydantic`, `python-dotenv`, `google-adk`, `firebase-admin` | Sumber terbuka | Pustaka |
| `pytest`, `httpx2` | Sumber terbuka | Uji server di laptop, tidak masuk image produksi |
| Huruf Inter | Sumber terbuka (OFL) | Tipografi |
| Antigravity | Google | Lingkungan pengembangan dan agen pengembang. <!-- sebutkan bagian yang dikerjakan agen Antigravity, misalnya kerangka proyek dan sesi Live --> |
| <!-- Claude Code, bila dipakai --> | Anthropic | Agen pengembang untuk <!-- sebutkan jalurnya -->, atas arahan dan tinjauan tim |
| Rancangan UI, token desain, maskot, ikon | Dibuat tim selama rangkaian hackathon (4 sampai 19 Des) | Tampilan |
| Skrip pengisi form Lontara+ (`adaptor/isi-form-lontara.js`) | Dibuat dan diuji tim 13 Des | Penerusan aduan |
| Daftar 47 kategori (`data/kategori-lontara.json`) | Dibaca dari form Lontara+ 13 Des | Kategori aduan |
| Dokumen kebutuhan, rancangan, kontrak, dan panduan agen (`docs/`, `kontrak/`, `CONTRIBUTING.md`, `DESIGN.md`, `ARCHITECTURE.md`, `TASKS.md`) | Disiapkan tim sebelum sprint (16 sampai 19 Des) | Acuan kerja |
| <!-- kerangka dan kode yang dibuat 17 sampai 19 Des: tulis tanggal dan butirnya, sesuai histori commit --> | | |

Sebagian besar kode ditulis dengan bantuan agen pengembang AI atas arahan tim; setiap perubahan dibaca dan dicoba anggota tim sebelum masuk `main`. Riwayat commit hanya memuat anggota tim sebagai penulis; pemakaian alat bantu AI dinyatakan di tabel ini.

<!-- Tambahkan setiap pustaka baru yang masuk saat sprint, termasuk set ikon. -->

## Keamanan

Rancangan kendali, pemetaan ke OWASP Top 10:2025, dan lingkup untuk penguji ada di `docs/KEAMANAN.md`. Cara melapor celah ada di `SECURITY.md`.

<!-- Tulis hanya yang sudah diuji di alamat publik, dengan nomor uji dari docs/UJI.md. -->

## Batas yang kami ketahui

- Lontara+ belum punya API publik. Penerusan dilakukan dengan mengisi form aslinya dari browser petugas yang sudah login dan berhenti di draf tersimpan. Dengan API resmi, hanya bagian adaptor yang diganti dan aduan langsung menjadi tiket.
- Isi aduan saat demo hanya contoh.
- Usulan kategori, tingkat kerusakan, dan urgensi adalah perkiraan AI dan dipastikan petugas.
- Pemeriksaan bukti mencocokkan lokasi, waktu, dan adegan; bukan pendeteksi foto buatan AI.
- Tanpa login, daftar aduan tersimpan di HP itu. Dari HP lain, warga memakai kode lacak.
- Belum diuji dengan pembaca layar dan belum diuji luas pada HP kelas bawah.

<!-- Tambahkan fitur rancangan yang belum sempat dibangun, misalnya App Check, web push, Tanya layanan. -->

## Tim

| Nama | Peran |
| --- | --- |
| Muhammad Irgi Abayl Marzuku | Ketua, Hustler |
| Deryl Dionedith Tammu | Hacker |
| Ikrar Gempur Tirani | Hipster |
