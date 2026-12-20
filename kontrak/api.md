# Kontrak API

Daftar alamat API server Tabe' Lontara dengan contoh masukan dan keluaran. Bentuk data ada di `kontrak/tipe.ts`; nama tipe disebut di tiap alamat. Hanya jalur J0 (Deryl) yang mengubah berkas ini, dengan commit berlingkup `kontrak`, misalnya `feat(kontrak): ...`.

Versi awal disepakati 18 Des 2026 (butir K0). Dokumen formal tidak menetapkan nama alamat. Perubahan berikutnya bersifat menambah bila mungkin dan dicatat di "Riwayat kontrak" di akhir berkas ini.

## Ketentuan umum

- Alamat dasar: `/api`. Di hosting, Firebase Hosting meneruskan `/api/**` ke Cloud Run. Di laptop, Vite meneruskan `/api` ke `http://localhost:8080`.
- Masukan dan keluaran JSON (`Content-Type: application/json`), UTF-8.
- Waktu ISO 8601 dengan zona WITA, misalnya `2026-12-20T14:05:00+08:00`.
- Foto dikirim sebagai data URL JPEG (`data:image/jpeg;base64,...`) yang sudah dikompres di HP sampai sekitar 200 sampai 300 KB, paling besar 400 KB per foto, paling banyak 3 foto per aduan.
- Rute bertanda **Petugas** wajib membawa `Authorization: Bearer <ID token Firebase Authentication>`. Server memeriksa token itu dan menuntut klaim `petugas: true`; akun tanpa klaim dijawab 403. Rute lain tanpa login.
- Rute tanpa login (kecuali `GET /api/sehat`) wajib membawa kepala `X-Firebase-AppCheck` berisi token App Check. Tanpa token yang sah dijawab 401 `tidak_berhak`. Di laptop dipakai token debug.
- Rute 12 dan 13 (Kirim bukti) membawa kode tautan bukti di kepala `X-Kode-Bukti`, tidak pernah di alamat. Log permintaan Cloud Run mencatat alamat utuh, sedangkan `docs/KEAMANAN.md` hanya membolehkan 4 karakter pertama kode bukti masuk log.
- Badan permintaan paling besar 2 MB. Isian yang tidak dikenal ditolak (400 `masukan_tidak_sah`).
- Batas laju per alamat IP dan rute ada di `docs/KEAMANAN.md`. Bila terlampaui dijawab 429 `terlalu_sering`.
- Server memeriksa ulang semua masukan. Kategori harus salah satu dari 47 nama di `data/kategori-lontara.json`.
- Batas panjang setiap teks dan daftar masukan ada di `BATAS` di `kontrak/tipe.ts`. Browser memotong atau menahan sebelum mengirim; server menolak yang melewati batas.
- Jawaban gagal selalu berbentuk di bawah, dengan status HTTP yang sesuai. `pesan` boleh ditampilkan di layar.

```json
{ "galat": { "kode": "kategori_tidak_dikenal", "pesan": "Kategori aduan tidak dikenali. Coba pilih ulang." } }
```

| Status | `kode` | Kapan |
| --- | --- | --- |
| 400 | `masukan_tidak_sah`, `kategori_tidak_dikenal`, `teks_terlalu_panjang` | Masukan ditolak pemeriksaan ulang. Lokasi di luar Makassar tidak ditolak |
| 401 | `tidak_berhak` | Token petugas atau token App Check tidak ada atau tidak sah |
| 403 | `tidak_berhak` | Token sah tetapi akun tidak berklaim `petugas` |
| 404 | `tidak_ditemukan` | Kasus, kode lacak, atau kode bukti tidak ada |
| 410 | `tautan_tidak_aktif` | Tautan bukti sudah dipakai atau ditutup |
| 413 | `foto_terlalu_besar` | Foto melewati batas |
| 429 | `terlalu_sering` | Batas sesi atau batas permintaan terlampaui |
| 502 | `model_gagal` | Panggilan ke Gemini atau Geocoding gagal |
| 500 | `galat_server` | Lainnya |

## Ringkasan alamat

| No | Metode dan alamat | Pemanggil | Butir | Jalur pembuat |
| --- | --- | --- | --- | --- |
| 1 | `POST /api/token-live` | Web warga | A1 | J1 |
| 2 | `POST /api/lokasi/balik` | Web warga | A3 | J1 |
| 3 | `POST /api/lokasi/cari` | Fungsi `cari_lokasi` | A3 | J1 |
| 4 | `POST /api/aduan` | Web warga | A1 | J1 |
| 5 | `POST /api/percakapan` | Web warga (jalur ketik) | A5 | J1, isi oleh J2 |
| 6 | `POST /api/foto/nilai` | Web warga | B2 | J1, isi oleh J2 |
| 7 | `POST /api/kasus-sekitar` | Fungsi `cek_kasus_sekitar` | C | J1 |
| 8 | `POST /api/kasus/{id}/status` | Dashboard, **Petugas** | A8 | J1 |
| 9 | `POST /api/kasus/{id}/teruskan` | Dashboard, **Petugas** | A9 | J1 |
| 10 | `POST /api/kasus/{id}/diteruskan` | Dashboard, **Petugas** | A9 | J1 |
| 11 | `POST /api/kasus/{id}/pisah` | Dashboard, **Petugas** | C | J1 |
| 12 | `GET /api/bukti` (kode di kepala `X-Kode-Bukti`) | HP petugas lapangan | B6 | J1 |
| 13 | `POST /api/bukti` (kode di kepala `X-Kode-Bukti`) | HP petugas lapangan | B6 | J1, cek oleh J2 |
| 14 | `POST /api/bukti/{id_bukti}/keputusan` | Dashboard, **Petugas** | B6 | J1 |
| 15 | `POST /api/ringkasan/perbarui` | Dashboard, **Petugas** | B5 | J1, isi oleh J2 |
| 16 | `GET /api/sehat` | Uji asap, deploy | A10 | J1 |
| 17 | `GET /api/lacak/{kode}/foto` | Web warga (Detail aduan) | B7 | J1 |

Yang dibaca langsung dari Firestore (tanpa API): `lacak/{kode_lacak}` oleh HP warga, tanpa foto dan alamat foto (foto sesudah lewat alamat 17); `kasus`, `kasus/{id}/jejak`, `aduan`, `bukti`, `ringkasan_pagi` oleh dashboard setelah login; `kasus_publik` oleh siapa pun (Lapis C).

## 1. POST /api/token-live

Membuat token sementara sekali pakai untuk sesi Gemini Live. Server mengunci model, instruksi sistem (dari `docs/INSTRUKSI-SISTEM-TABE.md` ditambah daftar 47 kategori), dan deklarasi fungsi di dalam token. Browser tidak pernah menerima kunci API.

Masukan: `{}`. Keluaran: `TokenLive`.

```json
{ "token": "auth_tokens/abc123...", "model": "gemini-4-live", "berlaku_sampai": "2026-12-20T14:35:00+08:00" }
```

Token berlaku 10 menit, harus dipakai membuka sesi dalam 1 menit, dan hanya untuk satu sesi. Browser menyimpannya di ingatan halaman saja.

Bila model utama gagal dibuatkan token, server mencoba `MODEL_LIVE_CADANGAN` dan mengembalikan nama model yang dipakai.

## 2. POST /api/lokasi/balik

Titik GPS menjadi nama tempat. Masukan: `Titik`. Keluaran: `HasilLokasi`.

```json
{ "lintang": -5.1611, "bujur": 119.4362 }
```

```json
{ "lintang": -5.1611, "bujur": 119.4362, "nama_jalan": "Jl. Sultan Alauddin", "kelurahan": "Gunung Sari", "kecamatan": "Rappocini", "di_makassar": true }
```

Titik di luar Makassar tetap dijawab 200 dengan `di_makassar: false`. Warga tidak ditolak karena lokasi, dan tanda itu tidak disebutkan kepada warga.

## 3. POST /api/lokasi/cari

Alamat atau patokan menjadi titik, diutamakan di Kota Makassar; hasil di luar Makassar tetap diberikan dengan `di_makassar: false`. Paling banyak tiga hasil. Masukan: `CariLokasi` (`alamat` paling banyak 200 karakter). Keluaran: `HasilCariLokasi`.

```json
{ "alamat": "Jalan Veteran Selatan dekat pasar" }
```

```json
{ "hasil": [ { "lintang": -5.1552, "bujur": 119.4188, "nama_jalan": "Jl. Veteran Selatan", "kelurahan": "Maricaya Selatan", "kecamatan": "Mamajang", "di_makassar": true } ] }
```

Tidak ada hasil: 200 dengan `"hasil": []`.

## 4. POST /api/aduan

Memeriksa ulang, menyimpan foto dan aduan, membuat kode lacak dan dokumen `lacak`, lalu menyerahkan ke agen pengolah di latar (`olah_aduan(id_aduan)`). Jawaban dikirim tanpa menunggu agen selesai.

Masukan: `AduanBaru`. Keluaran: `AduanDiterima` dengan status 201.

```json
{
  "judul": "Jalan berlubang di depan minimarket",
  "detail": "Ada lubang besar di jalan depan minimarket, tadi ada motor hampir jatuh.",
  "kategori": "Jalan Bolong",
  "detail_alamat": "Depan minimarket, sebelum lampu merah",
  "sejak": "Sepekan lalu",
  "lokasi": { "lintang": -5.1611, "bujur": 119.4362, "sumber": "gps", "nama_jalan": "Jl. Sultan Alauddin", "kelurahan": "Gunung Sari", "kecamatan": "Rappocini" },
  "foto": ["data:image/jpeg;base64,/9j/4AAQ..."],
  "sumber_foto": ["kamera"],
  "kanal": "suara"
}
```

```json
{ "id_aduan": "a_8f3k2", "kode_lacak": "TL-0157", "waktu": "2026-12-20T14:05:00+08:00" }
```

Data pribadi: sebelum disimpan, server menyamarkan pola data pribadi di `judul`, `detail`, `detail_alamat`, dan `sejak` (aturan di bagian "Penyamaran data pribadi"). `kontak_pelapor` bersifat pilihan, hanya nomor HP, dan disimpan di dokumen `aduan` saja. Menurut K-28, server menyimpannya hanya bila kategori termasuk kelompok `wajib` atau `opsional` di `data/kategori-lontara.json` (`kebutuhan_kontak`) dan `izin_kontak` bernilai `true`; selain itu nomor dibuang tanpa galat. Untuk kelompok `opsional` server menambah `kontak_rahasia: true` di dokumen `aduan`, dan dashboard menyamarkan nomornya sampai petugas membukanya.

`sejak` bersifat pilihan: sejak kapan masalahnya ada, dengan kata warga ("Sepekan lalu", "Sejak kemarin malam"). Diisi Tabe' lewat `isi_aduan` dan tampil di kartu aduan. Disimpan di dokumen `aduan`.

Pemeriksaan: `judul` 1 sampai 80 karakter, `detail` 1 sampai 1.000, `detail_alamat` paling banyak 200, `sejak` paling banyak 60, `kontak_pelapor` paling banyak 20 dan berbentuk nomor HP (diawali 08, 628, atau +628), `izin_kontak` boolean, kategori dalam daftar, titik masuk akal (bukan 0,0), foto 0 sampai 3. Lokasi di luar Makassar tetap diterima: server mengisi `di_luar_makassar: true` di dokumen `aduan` dan `kasus` untuk petugas, tidak menyalinnya ke `lacak` atau `kasus_publik`, dan tidak menyebutkannya kepada warga. `sumber_foto` bersifat pilihan; bila ada, panjangnya sama dengan `foto` dan tiap nilainya `kamera` atau `galeri`. Aduan tanpa foto tetap diterima; petugas melihatnya dari `foto` yang kosong. Bila `dukung_id_kasus` diisi dan kasus itu masih aktif, aduan langsung digabung ke kasus tersebut.

## 5. POST /api/percakapan

Jalur ketik tanpa streaming. Server memanggil `balas_percakapan(riwayat, kartu)`. Jawaban memuat teks Tabe' dan daftar panggilan fungsi yang dijalankan browser dengan penangan yang sama seperti sesi Live.

Masukan: `PermintaanPercakapan` (`riwayat` paling banyak 30 pesan, tiap `teks` paling banyak 1.000 karakter). Keluaran: `JawabanPercakapan`.

```json
{ "riwayat": [ { "peran": "warga", "teks": "lampu jalan mati sudah seminggu" } ], "kartu": { "foto": [] } }
```

```json
{
  "jawaban": "Baik, lampu jalan mati sudah seminggu. Saya catat lokasinya di Jl. Veteran Selatan, Mamajang. Benar di sini?",
  "panggilan": [ { "nama": "isi_aduan", "argumen": { "kategori": "Lampu Jalan", "judul": "Lampu jalan mati seminggu", "detail": "Lampu jalan mati sudah seminggu." } } ]
}
```

## 6. POST /api/foto/nilai

Foto menjadi usulan kategori dan tingkat kerusakan. Hasil adalah perkiraan AI. Masukan: `PermintaanNilaiFoto`. Keluaran: `NilaiFoto`.

```json
{ "foto": "data:image/jpeg;base64,/9j/4AAQ..." }
```

```json
{ "kategori": "Jalan Bolong", "tingkat_kerusakan": "sedang", "alasan": "Lubang selebar roda motor di tengah lajur." }
```

## 7. POST /api/kasus-sekitar

Paling banyak tiga kasus aktif berkategori sama dalam 100 m. Titik dan kategori dikirim browser dari kartu, bukan dari model. Masukan: `PermintaanKasusSekitar`. Keluaran: `HasilKasusSekitar`.

```json
{ "lintang": -5.1611, "bujur": 119.4362, "kategori": "Jalan Bolong" }
```

```json
{ "hasil": [ { "id_kasus": "K-031", "judul": "Jalan berlubang di Jl. Sultan Alauddin", "status": "diperiksa", "jumlah_pelapor": 3, "jarak_m": 42 } ] }
```

## 8. POST /api/kasus/{id}/status (Petugas)

Mengubah status kasus dan memperbarui semua dokumen `lacak` milik aduan di dalamnya dalam satu transaksi. Status `diteruskan` tidak boleh disetel lewat alamat ini; pakai alamat 10. Masukan: `UbahStatus`. Keluaran: `HasilStatus`.

```json
{ "status": "diperiksa" }
```

Untuk `selesai`, boleh menyertakan kabar ke pelapor:

```json
{ "status": "selesai", "pesan": "Lubang sudah ditambal petugas lapangan." }
```

`pesan` paling banyak 300 karakter dan disamarkan seperti teks aduan.

Keluaran: `{ "id_kasus": "K-031", "status": "diperiksa", "waktu": "2026-12-20T14:20:00+08:00" }`

Saat status menjadi `selesai`, server mengisi `kabar_selesai` di semua dokumen `lacak` kasus itu. `pesan` diambil dari masukan, atau kalimat bawaan "Aduan sudah selesai ditangani petugas." bila kosong. Bila kasus punya bukti yang sudah disetujui (alamat 14), `cek_bukti` disalin dari `cek` bukti itu untuk kartu "Diperiksa Tabe'" di Detail aduan dan `ada_foto_sesudah` menjadi `true`; bila tidak ada, keduanya dibiarkan kosong. `cek_bukti` tidak memuat koordinat. Server tidak menulis alamat foto apa pun ke `lacak` (`foto_sebelum` dan `kabar_selesai.foto_sesudah` tidak diisi); foto sesudah diambil layar lewat alamat 17.

## 9. POST /api/kasus/{id}/teruskan (Petugas)

Menyusun paket Lontara+ dan membuat tautan kirim bukti. Belum mengubah status. Masukan: `UbahanTeruskan`, boleh memuat judul (paling banyak 80 karakter) dan kategori yang sudah dibetulkan petugas, atau `{}`.

```json
{ "judul": "3 warga melapor: jalan berlubang di Jl. Sultan Alauddin", "kategori": "Jalan Bolong" }
```

Keluaran: `HasilTeruskan`.

```json
{
  "paket": {
    "judul": "3 warga melapor: jalan berlubang di Jl. Sultan Alauddin",
    "detail": "Mendesak karena lubang berada di lajur kendaraan dan sudah ada pengendara hampir jatuh. Tiga warga melaporkan lubang besar di depan minimarket ... Bukti penanganan: https://<hosting>/bukti/7Qm2xK",
    "kategori": "Jalan Bolong",
    "detail_alamat": "Jl. Sultan Alauddin, depan minimarket, Kel. Gunung Sari, Kec. Rappocini",
    "cari_alamat": "Jalan Sultan Alauddin Gunung Sari Makassar",
    "pilih_saran": "Jalan Sultan Alauddin",
    "titik": { "lintang": -5.1611, "bujur": 119.4362 },
    "foto": [ { "url": "https://firebasestorage.googleapis.com/...", "nama": "tl-0157-1.jpg" } ]
  },
  "tautan_bukti": "https://<hosting>/bukti/7Qm2xK"
}
```

Aturan paket: mengikuti isian form Buat Aduan Lontara+ persis, tanpa isian dinas. Form itu menentukan titik lewat pencarian alamat, jadi paket membawa `cari_alamat` dan `pilih_saran`; `titik` disertakan supaya petugas bisa mencocokkan pin. Alamat foto harus bisa diunduh dari tab Lontara+ (bucket mengizinkan CORS untuk asal itu, atau alamat bertanda tangan). Detail paling banyak 1.000 karakter dengan tautan bukti di akhir. Kasus gabungan: judul diawali "N warga melapor:", kalimat pertama detail berisi alasan urgensi, semua foto ikut, tetap satu tiket.

## 10. POST /api/kasus/{id}/diteruskan (Petugas)

Dipanggil dashboard setelah adaptor melaporkan draf tersimpan di Lontara+, atau setelah petugas memakai Salin paket dan menekan "Sudah saya teruskan". Status menjadi `diteruskan`.

```json
{ "cara": "adaptor", "nomor_tiket_lontara": null }
```

Masukan: `TandaiDiteruskan`. `cara` bernilai `adaptor` atau `salin`. `nomor_tiket_lontara` boleh `null` atau tidak ada, paling banyak 40 karakter. Keluaran: `HasilStatus`, sama dengan alamat 8.

## 11. POST /api/kasus/{id}/pisah (Petugas)

Memisahkan satu aduan dari kasus gabungan menjadi kasus sendiri. Masukan: `PisahAduan`. Keluaran: `HasilPisah`.

```json
{ "id_aduan": "a_8f3k2" }
```

Keluaran: `{ "id_kasus_baru": "K-044" }`

## 12. GET /api/bukti

Ringkasan kasus dan foto warga sebagai acuan untuk petugas lapangan. Tanpa login; kode di kepala `X-Kode-Bukti` adalah kuncinya. Halaman `/bukti/<kode>` mengambil kode dari alamat halamannya sendiri lalu mengirimnya di kepala itu; kode tidak pernah ditaruh di alamat API. Kepala yang tidak ada atau bentuknya salah dijawab sama seperti kode yang tidak ada: 404 `tidak_ditemukan`. Kode dibuat server, acak 22 karakter (128 bit); contoh pendek di berkas ini hanya bentuk. Server menyimpan hash kodenya. `foto_acuan` adalah alamat bertanda tangan yang berlaku paling lama 60 menit. Keluaran: `AcuanBukti`.

```json
{ "judul": "Jalan berlubang di Jl. Sultan Alauddin", "kategori": "Jalan Bolong", "nama_jalan": "Jl. Sultan Alauddin", "foto_acuan": ["https://firebasestorage.googleapis.com/..."], "status_tautan": "aktif" }
```

## 13. POST /api/bukti

Menerima foto bukti dari kamera langsung beserta lokasi dan waktu, lalu menjalankan pemeriksaan. Kode di kepala `X-Kode-Bukti`, sama seperti alamat 12. Masukan: `BuktiBaru`. Keluaran: `Bukti` (tanpa `id_kasus` tidak masalah untuk HP lapangan).

```json
{ "foto": "data:image/jpeg;base64,/9j/4AAQ...", "lintang": -5.1612, "bujur": 119.4361, "ketepatan_m": 12, "waktu_perangkat": "2026-12-20T15:40:00+08:00", "catatan_pekerjaan": "Lubang sudah ditambal" }
```

`catatan_pekerjaan` bersifat pilihan (isian "Catatan pekerjaan" di halaman Kirim bukti), paling banyak 200 karakter. Server menyamarkannya seperti teks aduan dan menyimpannya di dokumen `bukti` untuk dibaca petugas. Isian ini tidak disalin otomatis ke `lacak`.

```json
{
  "id_bukti": "b_22x",
  "id_kasus": "K-031",
  "foto": "https://firebasestorage.googleapis.com/...",
  "titik": { "lintang": -5.1612, "bujur": 119.4361 },
  "waktu": "2026-12-20T15:40:05+08:00",
  "cek": {
    "lokasi": { "lulus": true, "jarak_m": 14, "keterangan": "14 m dari titik aduan" },
    "waktu": { "lulus": true, "keterangan": "Diambil setelah aduan diteruskan" },
    "kemiripan": { "lulus": true, "skor": 0.81, "keterangan": "Tempat yang sama, lubang sudah tertutup" }
  },
  "catatan_pekerjaan": "Lubang sudah ditambal",
  "keputusan": "menunggu"
}
```

Waktu yang dicatat adalah waktu server; `waktu_perangkat` hanya pembanding. `kemiripan` boleh `null` bila cek itu belum dibangun.

## 14. POST /api/bukti/{id_bukti}/keputusan (Petugas)

Petugas menyetujui atau menolak bukti. Menyetujui tidak otomatis mengubah status kasus; dashboard memanggil alamat 8 dengan `selesai` setelahnya. Masukan: `PutuskanBukti`. Keluaran: `HasilKeputusanBukti`.

```json
{ "keputusan": "disetujui" }
```

```json
{ "id_bukti": "b_22x", "keputusan": "disetujui", "waktu": "2026-12-20T15:45:00+08:00" }
```

## 15. POST /api/ringkasan/perbarui (Petugas)

Menyusun ulang Ringkasan dari Tabe' (lima kasus yang paling perlu perhatian beserta alasan) dan menyimpannya di `ringkasan_pagi`. Masukan `{}`. Keluaran: `Ringkasan`.

```json
{ "diperbarui": "2026-12-20T14:00:00+08:00", "butir": [ { "id_kasus": "K-031", "judul": "Jalan berlubang di Jl. Sultan Alauddin", "alasan": "Tiga pelapor dalam dua jam dan ada pengendara hampir jatuh." } ] }
```

## 16. GET /api/sehat

Keluaran: `Sehat`. Tidak menyentuh Firestore atau model. Tanpa App Check, supaya uji asap dan deploy bisa memanggilnya.

```json
{ "sehat": true, "versi": "a1b2c3d", "lingkungan": "staging" }
```

`versi` adalah tujuh huruf pertama hash commit. `lingkungan` bernilai `pengembangan`, `staging`, atau `produksi` (`docs/LINGKUNGAN.md`).

## 17. GET /api/lacak/{kode}/foto

Alamat foto sesudah (foto pekerjaan petugas dari bukti yang sudah disetujui) untuk kotak "Sesudah" di Detail aduan. Tanpa login; App Check wajib dan ada batas laju seperti rute tanpa login lain. Keluaran: `FotoLacak`.

```json
{ "foto_sesudah": "https://storage.googleapis.com/...", "berlaku_sampai": "2026-12-20T16:15:00+08:00" }
```

Aturan:

- Hanya foto petugas. Foto warga tidak pernah diberikan lewat alamat ini atau lewat `lacak`, karena kode lacak pendek dan bisa ditebak berurutan (`docs/KEAMANAN.md` bagian "Kode lacak dan tautan bukti"). Foto warga hanya terlihat petugas di dashboard.
- `foto_sesudah` adalah alamat bertanda tangan yang berlaku 15 menit. Browser tidak menyimpannya; bila gambar gagal dimuat atau `berlaku_sampai` sudah lewat, minta lagi.
- Layar memanggil alamat ini hanya bila `lacak.kabar_selesai.ada_foto_sesudah` bernilai `true`.
- Kode lacak yang tidak ada dijawab 404 `tidak_ditemukan`. Kasus yang belum selesai atau tanpa bukti yang disetujui dijawab 200 dengan `{ "foto_sesudah": null, "berlaku_sampai": null }`.
- Server memeriksa bentuk kode (`TL-` diikuti angka) sebelum membaca Firestore.

## Penyamaran data pribadi

Berlaku di browser (tiap `isi_aduan`, juga di jalur ketik) dan diulang di server (`POST /api/aduan`, `POST /api/percakapan`). Teks yang disamarkan: `judul`, `detail`, `detail_alamat`, dan `sejak`; juga `pesan` di alamat 8 dan `catatan_pekerjaan` di alamat 13. Teks yang cocok diganti penanda, bukan ditolak, supaya aduan tetap terkirim.

| Jenis | Pola (usulan sprint, setel saat uji) | Penanda |
| --- | --- | --- |
| NIK atau nomor KK | 16 angka berurutan, boleh diselingi spasi atau tanda hubung | `[NIK]` |
| Nomor HP | Diawali `08`, `628`, atau `+628`, total 10 sampai 14 angka, boleh diselingi spasi atau tanda hubung | `[nomor HP]` |
| Email | Bentuk `nama@domain` | `[email]` |
| Nomor rekening | 10 sampai 16 angka yang didahului kata rekening, rek, atau nama bank | `[nomor rekening]` |
| Kata sandi atau kode | Kata yang mengikuti "password", "kata sandi", "sandi", "PIN", "OTP", "kode verifikasi" | `[kata sandi atau kode]` |

Ketentuan:

- Nomor rumah, nomor jalan, dan kode lacak (`TL-0157`) tidak boleh ikut tersamarkan. Uji dengan "Jl. Veteran Selatan No. 12".
- Nomor yang disamarkan tidak dipindahkan otomatis ke `kontak_pelapor`. Isian itu hanya terisi menurut kelompok kategori (K-28): diminta sekali untuk kelompok `wajib`, ditawarkan untuk kelompok `opsional`, tidak diminta untuk kategori lain, dan selalu dengan `izin_kontak: true`.
- `kontak_pelapor` hanya ada di dokumen `aduan`, terbaca petugas di rincian kasus. Tidak ikut ke `kasus`, `lacak`, `kasus_publik`, jejak agen, vektor kemiripan, log, maupun paket Lontara+.
- Kata sandi, kode OTP, dan nomor rekening tidak disimpan di mana pun.
- Riwayat percakapan jalur ketik yang dikirim ke `POST /api/percakapan` disamarkan browser lebih dulu. Server tidak menyimpan riwayat itu.
- Penyamaran pola tidak menangkap nama orang atau alamat rumah. Untuk itu yang bekerja adalah instruksi Tabe' dan pemeriksaan petugas sebelum meneruskan.

## Mode tiruan

`web/src/api.ts` dan `petugas/src/api.ts` menyediakan satu fungsi per alamat. Bila `VITE_API_TIRUAN=1`, fungsi mengembalikan contoh keluaran di atas setelah jeda 300 sampai 800 ms, tanpa jaringan. Contoh tiruan harus sama bentuknya dengan berkas ini.

| Alamat | Fungsi di `api.ts` |
| --- | --- |
| 1 | `mintaTokenLive()` |
| 2, 3 | `lokasiBalik(titik)`, `cariLokasi(alamat)` |
| 4 | `kirimAduan(aduan)` |
| 5 | `percakapan(permintaan)` |
| 6 | `nilaiFoto(foto)` |
| 7 | `kasusSekitar(titik, kategori)` |
| 8, 9, 10, 11 | `ubahStatus(id, status, pesan?)`, `teruskan(id, ubahan?)`, `tandaiDiteruskan(id, cara)`, `pisahAduan(id, idAduan)` |
| 12, 13, 14 | `acuanBukti(kode)`, `kirimBukti(kode, bukti)`, `putuskanBukti(idBukti, keputusan)` |
| 15 | `perbaruiRingkasan()` |
| 17 | `fotoLacak(kode)` |

## Riwayat kontrak

| Tanggal | Perubahan | Oleh |
| --- | --- | --- |
| 17 Des 2026 | Versi awal usulan pra-sprint | Disiapkan sebelum sprint, disepakati pada blok 0 |
| 17 Des 2026 | Tambah penyamaran data pribadi, isian `kontak_pelapor` dan `disamarkan` (arahan Ikrar) | Disiapkan sebelum sprint |
| 17 Des 2026 | Pengetatan untuk uji penetrasi: klaim `petugas`, kepala `X-Firebase-AppCheck`, batas badan 2 MB, masa token Live, kode bukti 128 bit, foto lewat alamat bertanda tangan. Bentuk data tidak berubah | Usulan, disepakati bersama kontrak |
| 18 Des 2026 | Versi awal disepakati (K0). Hanya menambah, tidak ada pemakai yang terputus: isian `sejak` di `KartuAduan`, `AduanBaru`, `Aduan` (PR #9); `catatan_pekerjaan` di `BuktiBaru` dan `Bukti` (PR #10); `kabar_selesai.cek_bukti` di `Lacak` untuk kartu "Diperiksa Tabe'" (PR #9); `lingkungan` di `GET /api/sehat` (`docs/LINGKUNGAN.md`); jawaban alamat 14; batas panjang semua teks dan daftar masukan di `BATAS`; nama tipe untuk tiap masukan dan keluaran (`CariLokasi`, `HasilCariLokasi`, `PermintaanNilaiFoto`, `PermintaanKasusSekitar`, `HasilKasusSekitar`, `UbahStatus`, `StatusManual`, `HasilStatus`, `UbahanTeruskan`, `CaraTeruskan`, `TandaiDiteruskan`, `PisahAduan`, `HasilPisah`, `PutuskanBukti`, `HasilKeputusanBukti`, `CekBukti`, `Sehat`, `Lingkungan`) | Deryl |
| 18 Des 2026 | Foto tidak lagi lewat `lacak`. Tambah alamat 17 `GET /api/lacak/{kode}/foto` (`FotoLacak`, hanya foto petugas, alamat bertanda tangan 15 menit) dan `kabar_selesai.ada_foto_sesudah` di `Lacak`. `Lacak.foto_sebelum` dan `kabar_selesai.foto_sesudah` ditandai usang: server tidak mengisinya, dan keduanya dihapus (perubahan memutus) setelah `web/` pindah. Alasan: kode lacak bisa ditebak sehingga foto warga di `lacak` bisa dipanen, dan `storage.rules` hanya mengizinkan petugas sehingga alamat foto di dokumen kedaluwarsa atau membuka lubang | Deryl |
| 19 Des 2026 | Keputusan 19 Des (#33): galat `lokasi_di_luar_makassar` dihapus karena lokasi di luar Makassar tidak ditolak; tambah `di_luar_makassar` di `Aduan` dan `Kasus` (diisi server, hanya untuk petugas, tidak masuk `lacak`); tambah tipe `SumberFoto` dan `sumber_foto` di `KartuAduan`, `AduanBaru`, `Aduan`, sejajar dengan `foto`. Tidak ada pemakai yang terputus: web dan dashboard tidak memakai galat itu, dan isian baru bersifat pilihan | Deryl |
| 20 Des 2026 | **Memutus pemakai.** Kode tautan bukti pindah dari alamat ke kepala `X-Kode-Bukti`: alamat 12 menjadi `GET /api/bukti`, alamat 13 menjadi `POST /api/bukti`. Bentuk badan dan jawaban tidak berubah; kepala tanpa kode atau kode berbentuk salah dijawab 404 `tidak_ditemukan`, sama dengan kode yang tidak ada. Halaman `/bukti/<kode>` dan `tautan_bukti` di paket tidak berubah. Alasan: log permintaan Cloud Run mencatat alamat utuh, sedangkan `docs/KEAMANAN.md` hanya membolehkan 4 karakter pertama kode bukti masuk log. Pemakai yang harus diubah: `acuanBukti(kode)` dan `kirimBukti(kode, bukti)` di `web/src/api.ts` (nama dan parameter fungsi tetap) | Deryl |
| 20 Des 2026 | K-28: tambah `izin_kontak` di `KartuAduan` dan `AduanBaru`, `kontak_rahasia` di `Aduan`, tipe `KebutuhanKontak`, dan `kebutuhan_kontak` di `data/kategori-lontara.json`. Hanya menambah; `kontak_pelapor` tanpa `izin_kontak` tidak lagi disimpan | Ikrar, ditinjau Deryl |
