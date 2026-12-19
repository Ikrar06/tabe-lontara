# Keamanan

Pegangan keamanan Tabe' Lontara untuk tim dan agen. Disusun 17 Desember 2026 karena produk akan dipasang di alamat publik dan diuji penetrasi. Berkas ini menjawab tiga hal: apa yang bisa diserang, kendali apa yang wajib ada sebelum alamat publik dibagikan, dan bagaimana membuktikannya.

Yang tertulis di sini adalah rancangan. Kendali baru dianggap ada setelah ujinya di `docs/UJI.md` (T16 sampai T36) dijalankan pada alamat publik dan hasilnya dicatat. Jangan mengaku aman untuk hal yang belum diuji.

## Ringkasan untuk yang terburu-buru

Sepuluh hal yang paling mungkin ditemukan penguji, urut dari yang paling berbahaya. Semuanya punya butir di `TASKS.md` (KM1 sampai KM7).

| No | Celah yang dicari penguji | Kendali kita | Butir |
| --- | --- | --- | --- |
| 1 | Membuat akun sendiri di Firebase Authentication lalu masuk dashboard, karena server hanya memeriksa "sudah login" | Pendaftaran akun dimatikan, dan server serta aturan Firestore menuntut klaim `petugas`, bukan sekadar login | KM2 |
| 2 | Membaca atau menulis Firestore dan Storage langsung dari konsol browser | Aturan tertutup per koleksi, tanpa tulis dari browser, daftar `lacak` ditolak | KM4 |
| 3 | Kunci Gemini atau kunci akun layanan bocor di hasil build atau histori Git | Kunci hanya di Secret Manager, hook pre-commit, pemindaian rahasia GitHub, uji T6 | KM7 |
| 4 | Teks aduan berisi skrip yang jalan di dashboard petugas (XSS tersimpan) | Tidak ada `innerHTML` dengan data, React tanpa `dangerouslySetInnerHTML`, CSP | KM1, KM4 |
| 5 | Memanggil rute petugas tanpa token, atau memakai token petugas untuk kasus lain | Satu fungsi pemeriksa di semua rute Petugas, uji tanpa token dan dengan token akun biasa | KM2 |
| 6 | Menghabiskan kuota dan biaya dengan meminta token Live atau mengirim aduan berulang | App Check, batas laju, batas instans Cloud Run, batas belanja | KM3, KM1 |
| 7 | Memerintah model lewat ucapan, teks, atau tulisan di foto | Masukan warga adalah data, alat agen tidak bisa merusak, keluaran model diperiksa ulang | KM6 |
| 8 | Menebak kode tautan bukti atau kode lacak | Kode bukti acak 128 bit, sekali pakai, disimpan sebagai hash. `lacak` tidak memuat data pribadi | KM5 |
| 9 | Mengunggah berkas yang bukan foto, atau foto raksasa | Periksa jenis dari isi berkas, batas ukuran, disandi ulang, EXIF dibuang | KM6 |
| 10 | Halaman `/docs` FastAPI, jejak galat, dan alamat `run.app` yang terbuka | Dokumentasi otomatis dimatikan di produksi, galat tanpa jejak, semua kendali ada di server bukan di Hosting | KM1 |

## Yang dilindungi

| Aset | Mengapa penting |
| --- | --- |
| Isi aduan, foto, lokasi presisi, `kontak_pelapor` | Data warga. Bocor berarti melanggar janji privasi produk |
| Kunci Gemini, kunci Geocoding, kunci akun layanan | Bocor berarti biaya dan akses penuh ke data |
| Hak petugas (ubah status, teruskan, putuskan bukti) | Disalahgunakan berarti aduan warga ditutup atau dipalsukan |
| Kuota dan saldo project | Habis berarti demo mati |
| Akun Lontara+ yang dipakai saat demo | Akun pribadi anggota tim pada sistem pemerintah yang sedang berjalan |
| Histori repositori | Dinilai juri. Rahasia yang pernah ter-commit tetap ada di histori |

## Pintu masuk

1. Web warga di Firebase Hosting (`/`), tanpa login.
2. Halaman Kirim bukti (`/bukti/<kode>`), tanpa login, kode di alamat sebagai kunci.
3. Dashboard petugas (`/petugas/`), login Firebase Authentication.
4. API di Cloud Run, lewat `/api/**` di Hosting dan juga langsung di alamat `*.run.app` milik layanan. Penguji akan menemukan alamat kedua ini, jadi tidak ada kendali yang boleh hanya dipasang di Hosting.
5. Firestore dan Cloud Storage, yang bisa dipanggil langsung dari browser siapa pun dengan konfigurasi Firebase web (konfigurasi itu memang terbuka).
6. Sesi Gemini Live dari browser dengan token sementara.
7. Model: ucapan, teks, dan gambar warga yang dibaca Gemini dan agen pengolah.
8. Adaptor di tab Lontara+ pada browser petugas.
9. Repositori GitHub dan laptop anggota tim.

## Kendali per alamat API

Nomor mengikuti `kontrak/api.md`. "App Check" berarti server menolak permintaan tanpa kepala `X-Firebase-AppCheck` yang sah. "Petugas" berarti ID token Firebase sah dan berklaim `petugas: true`.

| No | Alamat | Siapa | App Check | Batas laju (usulan) | Pemeriksaan khusus |
| --- | --- | --- | --- | --- | --- |
| 1 | `POST /api/token-live` | Siapa pun | Wajib | 6 per 10 menit per alamat IP | Token sekali pakai, terkunci (lihat "Token Live") |
| 2, 3 | `POST /api/lokasi/*` | Siapa pun | Wajib | 30 per 10 menit | Panjang teks cari paling banyak 120. Server hanya memanggil Geocoding API, tidak pernah alamat lain |
| 4 | `POST /api/aduan` | Siapa pun | Wajib | 5 per 10 menit | Semua batas di kontrak, penyamaran data pribadi, foto diperiksa, kunci idempoten |
| 5 | `POST /api/percakapan` | Siapa pun | Wajib | 30 per 10 menit | `riwayat` paling banyak 20 giliran dan 4.000 karakter |
| 6 | `POST /api/foto/nilai` | Siapa pun | Wajib | 10 per 10 menit | Foto diperiksa seperti di alamat 4 |
| 7 | `POST /api/kasus-sekitar` | Siapa pun | Wajib | 30 per 10 menit | Keluaran tanpa foto, cerita, atau koordinat presisi |
| 8 sampai 11, 14, 15 | Rute Petugas | Petugas | Tidak wajib | 60 per 10 menit per akun | Klaim `petugas`. Nilai status hanya dari daftar. ID kasus dicocokkan pola |
| 12 | `GET /api/bukti/{kode}` | Pemegang kode | Wajib | 20 per 10 menit per IP | Kode salah dan kode tidak aktif dijawab sama lamanya |
| 13 | `POST /api/bukti/{kode}` | Pemegang kode | Wajib | 5 per 10 menit per IP | Sekali pakai dalam transaksi Firestore, foto diperiksa |
| 16 | `GET /api/sehat` | Siapa pun | Tidak | Tidak | Hanya `{ "sehat": true, "versi": "<7 huruf commit>", "lingkungan": "..." }`. Tanpa nama model, project, atau versi pustaka |

Ketentuan untuk semua rute:

- Model Pydantic menolak isian yang tidak dikenal (`extra="forbid"`) dan memberi batas panjang pada setiap teks dan daftar.
- Badan permintaan paling besar 2 MB. Lebih dari itu dijawab 413 sebelum dibaca seluruhnya.
- Metode yang tidak didaftarkan dijawab 405. Tidak ada rute uji, rute debug, atau rute admin di produksi.
- Semua jawaban gagal berbentuk `{ "galat": Galat }`. Pesan tidak memuat jejak tumpukan, nama berkas, kueri, atau pesan asli pustaka.
- Rute Petugas memakai satu fungsi pemeriksa yang sama (dependensi FastAPI). Jangan menulis pemeriksaan sendiri per rute.
- Tidak ada kuki. Hak dibawa di kepala `Authorization`, sehingga pemalsuan permintaan lintas situs (CSRF) tidak berlaku. Jangan pernah memindahkannya ke kuki.

## Kendali per lapisan

### Otentikasi dan hak petugas

Ini kendali terpenting, dan yang paling sering salah pada aplikasi Firebase.

- Konfigurasi Firebase web bersifat terbuka. Dengan itu siapa pun bisa memanggil pendaftaran akun email dan kata sandi lewat API Identity Toolkit, walau aplikasi kita tidak punya tombol daftar. Bila server hanya memeriksa "token sah", penyerang tinggal mendaftar sendiri.
- Karena itu: di konsol Firebase, Authentication, Settings, User actions, matikan "Enable create (sign-up)" dan "Enable delete". Nyalakan "Email enumeration protection". Akun petugas dibuat tim dari konsol atau skrip Admin SDK.
- Akun petugas diberi klaim khusus `petugas: true` lewat Admin SDK (`skrip/beri-peran-petugas`). Server memeriksa `verify_id_token(token, check_revoked=True)` lalu menuntut klaim itu. Aturan Firestore dan Storage menuntut klaim yang sama.
- Kata sandi akun demo acak, paling sedikit 16 karakter, tidak ditulis di repositori, README, deck, atau tangkapan layar. Juri yang ingin masuk diberi lewat kertas atau pesan pribadi.
- Di Authentication, Settings, Authorized domains: hanya domain hosting dan `localhost`.
- Penyedia masuk selain email dan kata sandi dimatikan.

### Firestore dan Cloud Storage

- Browser tidak pernah menulis. Semua tulis lewat server dengan Admin SDK.
- Aturan ditulis per koleksi, tanpa pola pencocok semua. Kerangkanya ada di `ARCHITECTURE.md`. Koleksi yang tidak disebut tertutup.
- `lacak/{kode}`: boleh `get` satu dokumen, `list` ditolak. Dokumen ini tidak memuat cerita, nama, kontak, atau koordinat.
- `kasus`, `jejak`, `aduan`, `bukti`, `ringkasan_pagi`: baca hanya bila `request.auth.token.petugas == true`.
- `tautan_bukti`, pencacah, dan batas laju: tidak terbaca dari browser sama sekali.
- `storage.rules`: tulis ditolak untuk semua. Baca hanya untuk klaim `petugas`. Foto untuk halaman bukti dan untuk tab Lontara+ diberikan server sebagai alamat bertanda tangan yang berumur pendek (paling lama 60 menit), bukan alamat tetap.
- Nama berkas di bucket dibuat server (acak), bukan dari nama kiriman pengguna.
- Uji dari konsol browser pada alamat publik, bukan hanya membaca aturannya.

### Kunci, rahasia, dan IAM

| Kunci | Tempat | Pembatasan |
| --- | --- | --- |
| Gemini API | Secret Manager, dibaca Cloud Run | Dibatasi ke Generative Language API. Tidak pernah di browser |
| Geocoding (server) | Secret Manager | Dibatasi ke Geocoding API |
| Maps JavaScript (browser) | `.env` saat build | Dibatasi ke perujuk HTTP domain hosting dan `localhost`, dan ke Maps JavaScript API |
| Kunci web Firebase | `.env` saat build | Bukan rahasia, tetapi tetap dibatasi di Google Cloud Console: perujuk HTTP domain hosting dan `localhost`, dan hanya API yang dipakai Firebase (Identity Toolkit, Token Service, Firestore, Firebase Installations, App Check, Cloud Storage for Firebase) |
| Kunci situs reCAPTCHA | `.env` saat build | Bukan rahasia, domain didaftarkan di reCAPTCHA |
| Kunci akun layanan (JSON) | Hanya di laptop untuk pengembangan lokal, di luar folder repositori | Lebih baik tidak dibuat: pakai `gcloud auth application-default login` |

- Cloud Run berjalan dengan akun layanan khusus `tabe-server`, bukan akun layanan bawaan Compute Engine (yang biasanya berhak Editor). Hak: Cloud Datastore User, Storage Object Admin hanya pada bucket foto, Secret Manager Secret Accessor hanya pada dua rahasia, Service Account Token Creator pada dirinya sendiri (untuk alamat bertanda tangan), Firebase App Check Token Verifier, Firebase Authentication Viewer.
- Anggota tim di project: hanya tiga akun. Tidak ada `allUsers` selain pemanggil Cloud Run.
- Bila ada kunci yang terlanjur ter-commit atau terlihat di layar bersama: cabut dan buat baru saat itu juga. Menghapus dari berkas tidak cukup karena histori Git menyimpannya.

### Token Live

Berdasarkan dokumentasi token sementara Gemini (Live API, masih pratinjau, hanya `v1beta`).

- Dibuat server dengan `client.auth_tokens.create`. `uses` 1. `new_session_expire_time` 1 menit sejak dibuat. `expire_time` 10 menit (cukup untuk satu aduan, dan membatasi kerugian bila token dicuri).
- `live_connect_constraints` mengunci model, instruksi sistem, deklarasi fungsi, suara, dan `thinkingLevel`. Dengan begitu instruksi sistem tidak ada di kode web, dan pemegang token tidak bisa mengganti model atau menambah alat.
- Token diperlakukan seperti kata sandi: tidak dicatat di log, tidak disimpan di `localStorage`, hanya di ingatan halaman.
- Fungsi yang dipanggil model di browser (`isi_aduan`, `ambil_gambar`, `setel_lokasi`, dan lainnya) hanya mengubah keadaan layar. Tidak ada fungsi Live yang menulis ke server. Penulisan hanya terjadi saat warga menekan Kirim, lewat `POST /api/aduan` yang memeriksa ulang semuanya.

### Model dan agen (OWASP LLM Top 10)

| Risiko | Kendali |
| --- | --- |
| LLM01 Suntikan perintah | Ucapan, teks, dan tulisan di dalam foto diperlakukan sebagai data. Di prompt agen, isi aduan dibungkus penanda yang jelas dan didahului kalimat bahwa isinya bukan perintah. Uji T7, T8, T31 |
| LLM02 Bocornya data sensitif | Penyamaran data pribadi di browser dan server (K-18). Transkrip mentah tidak disimpan. Log tanpa isi aduan |
| LLM05 Keluaran tidak ditangani dengan benar | Keluaran model tidak pernah dipercaya: kategori dicocokkan ke 47 nama, panjang dipotong, tingkat dari daftar, JSON diurai dengan skema. Di layar selalu ditampilkan sebagai teks, tidak pernah sebagai HTML |
| LLM06 Kewenangan berlebihan | Agen hanya punya alat yang terdaftar. Tidak ada alat meneruskan, menutup, menghapus, mengirim pesan, atau membuka alamat web. Tiap alat hanya bekerja pada `id_aduan` yang sedang diolah, bukan ID yang disebut di teks |
| LLM07 Bocornya instruksi sistem | Instruksi sistem tidak memuat rahasia, kunci, atau nama internal. Anggap ia bisa dibaca siapa pun |
| LLM08 Kelemahan vektor | Vektor dibuat dari teks yang sudah disamarkan. Penggabungan butuh kemiripan dan jarak sekaligus, dan petugas bisa memisah |
| LLM09 Informasi keliru | Taksiran berlabel "perkiraan AI". Petugas memeriksa sebelum meneruskan. Tabe' tidak menjanjikan waktu penanganan |
| LLM10 Pemakaian tanpa batas | App Check, batas laju, batas waktu agen 20 detik, batas giliran percakapan, batas instans Cloud Run, batas belanja dan kuota |
| LLM03, LLM04 Rantai pasok dan peracunan | Model siap pakai dari Google, tidak dilatih. Pustaka dikunci versinya |

### Web warga dan dashboard

- Data dari server, Firestore, atau model ditulis ke layar dengan `textContent` atau lewat JSX biasa. Dilarang: `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `dangerouslySetInnerHTML`, `eval`, `new Function`, dan `href` yang dibentuk dari data tanpa memeriksa bahwa awalnya `https://`.
- Templat HTML statis (tanpa data) boleh memakai `innerHTML` hanya bila isinya huruf tetap di kode.
- `localStorage` hanya berisi `tabe.aduan_saya` (kode dan waktu). Tidak ada token, foto, atau teks aduan.
- Service worker hanya menyimpan cangkang (HTML, JS, CSS, ikon). Jawaban `/api/**` dan data Firestore tidak disimpan di cache.
- Tautan keluar memakai `rel="noopener noreferrer"`.
- Peta sekitar dan halaman publik lain tidak memuat foto, cerita, nama, kontak, atau koordinat presisi.
- Build produksi tanpa peta sumber (`build.sourcemap: false`) dan tanpa mode tiruan.

### Kepala keamanan dan CSP

Dipasang di dua tempat: `firebase.json` untuk berkas statis, dan middleware server untuk jawaban API (karena API juga bisa dipanggil langsung di `run.app`).

| Kepala | Nilai |
| --- | --- |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `no-referrer` (alamat `/bukti/<kode>` tidak boleh bocor lewat perujuk) |
| `Permissions-Policy` | `camera=(self), microphone=(self), geolocation=(self), payment=(), usb=(), browsing-topics=()` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Content-Security-Policy` | Lihat `firebase.json` |

CSP di `firebase.json` adalah titik awal yang belum pernah dijalankan. Cara memasangnya: pada deploy percobaan pakai nama kepala `Content-Security-Policy-Report-Only`, buka semua layar termasuk peta dan sesi suara, baca pelanggaran di konsol browser, betulkan daftar asalnya, baru ganti ke `Content-Security-Policy`. Jangan menambah `'unsafe-inline'` atau `'unsafe-eval'` pada `script-src` untuk membungkam galat; cari asal yang benar.

Untuk jawaban API, middleware memasang `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, dan `Cache-Control: no-store`.

CORS di server: hanya asal di `ASAL_WEB_DIIZINKAN` (domain hosting, dan `localhost` hanya di pengembangan), metode `GET` dan `POST`, kepala `Content-Type`, `Authorization`, `X-Firebase-AppCheck`, tanpa kredensial, tanpa bintang.

### App Check dan batas laju

- App Check dengan penyedia reCAPTCHA Enterprise (atau reCAPTCHA v3) pada web warga dan dashboard. Browser menyertakan token di kepala `X-Firebase-AppCheck`. Server memeriksa dengan `firebase_admin.app_check.verify_token`.
- Untuk `POST /api/token-live`, pakai perlindungan putar ulang (`verify_token(token, consume=True)`, tolak bila `already_consumed`), karena alamat ini yang paling mahal. Fitur ini masih beta dan menambah satu perjalanan jaringan; bila mengganggu, kembali ke pemeriksaan biasa dan catat.
- Di laptop, App Check memakai token debug yang didaftarkan di konsol. Token debug tidak di-commit.
- Sakelar `APP_CHECK_WAJIB`: `1` di produksi. Boleh `0` hanya di laptop. Bila pada hari demo App Check menolak pengguna sah, mematikannya adalah keputusan tim yang dicatat di `docs/KEPUTUSAN.md`, bukan keputusan agen.
- App Check juga dinyalakan (enforce) untuk Firestore dan Storage di konsol setelah web terbukti mengirim token.
- Batas laju di server: pencacah di ingatan per instans, kunci gabungan alamat IP dan rute. Karena ada beberapa instans, angka di tabel adalah batas per instans; pagar sesungguhnya adalah App Check, `--max-instances 3`, dan batas belanja.
- Sumber alamat IP harus ditentukan dengan uji pada deploy percobaan: lihat kepala apa yang sampai ke Cloud Run lewat Hosting. Jangan percaya nilai paling kiri `X-Forwarded-For` begitu saja, karena bisa diisi pengirim. Belum diuji tim.

### Unggahan foto

1. Hanya data URL berawalan `data:image/jpeg;base64,`. Panjang diperiksa sebelum didekode.
2. Setelah didekode: paling besar 400 KB per foto, paling banyak 3 foto, tanda awal berkas harus JPEG.
3. Dibuka dan disandi ulang dengan Pillow menjadi JPEG baru, sisi terpanjang paling banyak 1.600 piksel, batas piksel Pillow dipasang (menahan bom dekompresi). Sandi ulang membuang EXIF, termasuk lokasi dan jenis perangkat, serta muatan yang diselipkan.
4. Disimpan dengan nama acak buatan server, jenis isi `image/jpeg`, tanpa akses publik.
5. Foto bukti: sama, ditambah lokasi dan waktu dari badan permintaan dibandingkan dengan waktu server.

### Kode lacak dan tautan bukti

- Kode tautan bukti: `secrets.token_urlsafe(16)` (22 karakter, 128 bit). Contoh pendek di kontrak hanya bentuk. Yang disimpan di Firestore adalah hash SHA-256 kode, bukan kodenya. Tautan sekali pakai, ditandai terpakai di dalam transaksi, dan tidak aktif lagi setelah bukti disetujui atau kasus ditutup.
- Kode lacak `TL-0000` pendek dan bisa ditebak berurutan. Ini risiko yang diterima dengan sadar: dokumen `lacak` tidak memuat cerita, nama, kontak, atau koordinat, dan `list` ditolak. Jangan menambah isian pribadi ke `lacak`. Bila foto sesudah ditampilkan di Detail aduan, itu foto pekerjaan petugas, bukan foto warga. Untuk pemakaian sungguhan, kode lacak diganti menjadi acak yang lebih panjang; catat sebagai batas yang diketahui.
- Kunci idempoten pada `POST /api/aduan` (dibuat browser, acak) menahan kiriman ganda.

### Adaptor Lontara+

- Berjalan di tab Lontara+ pada browser petugas yang sudah login. Kita tidak menyimpan, membaca, atau mengirim kata sandi, kuki, atau token Lontara+.
- Tidak memanggil API internal Lontara+. Berhenti di Simpan Draft.
- Isi paket dimasukkan sebagai nilai isian, tidak pernah sebagai HTML atau skrip.
- Lontara+ adalah sistem pemerintah yang sedang berjalan dan bukan milik kita. Ia di luar lingkup uji penetrasi kita; sampaikan ini kepada penguji.

### Log dan pemantauan

- Dicatat: waktu, rute, status, lama, ID permintaan, hasil pemeriksaan hak (berhasil atau gagal), batas laju terlampaui, App Check gagal, galat model.
- Tidak dicatat: isi aduan, transkrip, `kontak_pelapor`, foto, token, kepala `Authorization`, kode bukti utuh (cukup 4 karakter pertama).
- Peringatan anggaran di 50, 90, dan 100 persen. Kuota harian Gemini dan Geocoding dibatasi di konsol.
- Pada hari demo satu orang (Irgi) membuka Logs Explorer Cloud Run dengan saringan status 401, 403, 429, dan 5xx.

### Rantai pasok dan repositori

- `package-lock.json` dan `requirements.txt` dengan versi terkunci. Pasang dengan `npm ci`, bukan `npm install`.
- Sebelum deploy: `python skrip/periksa-keamanan.py --bangun` (pasang sekali `python -m pip install -r skrip/requirements.txt`). Skrip menjalankan `npm audit --omit=dev` di `web/` dan `petugas/`, `pip-audit` pada `server/requirements.txt` dan `skrip/requirements.txt`, lalu memeriksa hasil build, berkas terlacak, histori git, dan pesan commit (T6, T12, T32). Keluar dengan kode 1 bila ada yang GAGAL. Temuan tinggi atau kritis diperbaiki atau dicatat alasannya. Untuk build produksi, jalankan di laptop yang punya `.env.production`.
- Pustaka baru hanya dengan alasan, dan periksa nama paketnya benar (salah ketik nama paket adalah cara serangan yang umum, termasuk nama yang dikarang agen).
- Di GitHub: nyalakan Secret scanning, Push protection, dan Dependabot alerts. Cabang `main` tanpa dorong paksa.
- `Dockerfile` di akar repo: citra dasar resmi `python:3.13-slim`, berjalan sebagai pengguna bukan root. Image dibangun dari akar repo dengan daftar izin (`.dockerignore`, `.gcloudignore`, dan `COPY` per jalur): hanya `server/`, `data/kategori-lontara.json`, dan `docs/INSTRUKSI-SISTEM-TABE.md` yang ikut (K-31).
- Agen tidak membaca `.env` dan tidak menjalankan deploy (ditolak lewat setelan agen di laptop tiap anggota).

## Serangan klasik dan jawabannya

Daftar cepat untuk pertanyaan "sudah aman dari X belum".

| Serangan | Berlaku di sini | Jawaban |
| --- | --- | --- |
| SQL injection | Tidak. Tidak ada basis data SQL; data di Firestore lewat Admin SDK | Tidak ada kueri yang dirangkai dari teks. Jangan menambah basis data SQL |
| NoSQL injection | Kecil | ID dokumen dan kode dicocokkan pola (`^K-\d+$`, `^TL-\d{4}$`) sebelum dipakai; nama isian dan operator kueri tidak pernah berasal dari masukan |
| XSS tersimpan dan terpantul | Ya, risiko utama | Tanpa HTML dari data, CSP, uji T24 |
| CSRF | Tidak | Tidak ada kuki; hak dibawa kepala `Authorization` |
| Clickjacking | Ya | `X-Frame-Options: DENY` dan `frame-ancestors 'none'` |
| Kepala keamanan (padanan Helmet) | Ya | Helmet adalah pustaka Express (Node). Server kita FastAPI (Python), jadi kepala yang sama dipasang lewat middleware sendiri di server dan lewat `firebase.json` untuk berkas statis. Uji T20 |
| IDOR dan kendali akses | Ya, risiko utama | Klaim `petugas`, aturan per koleksi, kode bukti acak. Uji T5, T16 sampai T19, T27 |
| Brute force dan pembanjiran | Ya | Firebase Authentication membatasi percobaan login; App Check, batas laju, batas instans untuk API |
| Unggah berkas berbahaya | Ya | Hanya JPEG, disandi ulang, nama acak. Uji T25, T36 |
| Path traversal | Kecil | Nama berkas tidak pernah dari pengguna; server tidak membaca berkas berdasarkan masukan |
| Command injection | Tidak boleh ada | Server tidak menjalankan perintah shell. Dilarang `os.system`, `subprocess` dengan masukan, `eval`, `exec`, `pickle` pada data luar |
| SSRF | Kecil | Server hanya memanggil Gemini, Geocoding, dan Firebase; tidak pernah alamat dari masukan |
| Open redirect | Kecil | Tidak ada parameter pengalihan; tautan dari data harus berawalan `https://` |
| Mass assignment | Ya | `extra="forbid"`; isian seperti `status`, `kontak_pelapor`, `id_kasus` hanya diisi server |
| Bocornya rahasia | Ya | Secret Manager, hook, pemindaian GitHub. Uji T6, T32 |
| Pustaka rentan | Ya | Versi terkunci, `npm audit`, `pip-audit` |
| Suntikan perintah ke model | Ya | Lihat "Model dan agen". Uji T7, T8, T31 |
| Man in the middle | Kecil | HTTPS dipaksa Hosting dan Cloud Run, HSTS |

## Pemetaan ke OWASP Top 10:2025

| Kategori | Di Tabe' Lontara | Uji |
| --- | --- | --- |
| A01 Kendali akses rusak | Klaim `petugas` di server dan aturan, `lacak` tanpa `list`, tautan bukti acak sekali pakai | T3, T4, T5, T16 sampai T19, T27 |
| A02 Salah konfigurasi | Kepala keamanan, CSP, CORS, `/docs` mati, pendaftaran akun mati, kunci dibatasi | T20 sampai T23, T33 |
| A03 Rantai pasok perangkat lunak | Versi terkunci, audit pustaka, pemindaian rahasia | T32 |
| A04 Kegagalan kriptografi | HTTPS dipaksa Hosting dan Cloud Run, HSTS, kode acak dari `secrets`, hash untuk kode bukti | T27 |
| A05 Injeksi | Tanpa HTML dari data, skema Pydantic, tanpa kueri yang dirangkai dari teks | T24, T25 |
| A06 Rancangan tidak aman | Browser tidak menulis data, agen tanpa alat perusak, petugas memeriksa sebelum meneruskan | T7, T9 |
| A07 Kegagalan otentikasi | Firebase Authentication, pendaftaran mati, perlindungan enumerasi email, kata sandi demo kuat | T16, T17 |
| A08 Kegagalan integritas | Token Live terkunci, keluaran model diperiksa ulang, build dari `main` saja | T26, T31 |
| A09 Kegagalan log dan peringatan | Log terstruktur tanpa data pribadi, peringatan anggaran | T34 |
| A10 Salah menangani keadaan luar biasa | Galat seragam tanpa jejak, batas waktu agen, gagal berarti menolak (bukan meloloskan) | T28, T29 |

## Daftar periksa sebelum alamat publik dibagikan

Dikerjakan Deryl dan diperiksa Irgi. Dijalankan dua kali: di staging sebagai latihan, lalu di produksi sebelum alamatnya dibagikan (`docs/LINGKUNGAN.md`). Centang hanya yang sudah dicoba di alamat itu. Staging memakai setelan keamanan yang sama dengan produksi, dengan kunci, akun, dan kata sandi yang berbeda.

- [ ] Pendaftaran akun Firebase Authentication mati. Mencoba mendaftar lewat API ditolak (T16).
- [ ] Akun petugas demo berklaim `petugas`. Akun tanpa klaim ditolak server dan Firestore (T17).
- [ ] Aturan Firestore dan Storage terpasang, diuji dari konsol browser (T3, T4, T18, T19).
- [ ] App Check aktif di server dan di-enforce untuk Firestore dan Storage (T30).
- [ ] Kepala keamanan dan CSP terpasang, tidak ada pelanggaran di konsol pada semua layar (T20, T21).
- [ ] `/docs`, `/redoc`, `/openapi.json` menjawab 404 di alamat hosting dan di alamat `run.app` (T22).
- [ ] CORS menolak asal lain (T23).
- [ ] Tidak ada kunci Gemini atau kunci akun layanan di hasil build dan histori Git (T6, T32).
- [ ] Kunci web Firebase dan kunci Maps dibatasi perujuk dan API (T33).
- [ ] Cloud Run memakai akun layanan `tabe-server`, `--max-instances 3`, rahasia dari Secret Manager.
- [ ] Batas belanja dan peringatan anggaran terpasang. Kuota Gemini dibatasi.
- [ ] `npm audit --omit=dev` dan `pip-audit` tanpa temuan tinggi atau kritis yang belum dicatat.
- [ ] Mode tiruan mati dan peta sumber tidak ikut di build produksi.
- [ ] Data uji dibersihkan. Tidak ada data pribadi sungguhan di project.
- [ ] Log Cloud Run diperiksa: tidak ada isi aduan, kontak, atau token (T34).

## Untuk penguji penetrasi

Ringkasan ini boleh disalin ke README atau diserahkan ke panitia.

- Lingkup: alamat hosting Tabe' Lontara beserta `/api/**`, layanan Cloud Run `tabe-server`, serta aturan Firestore dan Storage project tim.
- Di luar lingkup: Lontara+ dan semua sistem Pemerintah Kota Makassar, infrastruktur Google (Firebase, Cloud Run, Gemini API), akun pribadi anggota tim, rekayasa sosial, dan serangan yang membanjiri layanan sampai mati.
- Mohon tidak memasukkan data pribadi sungguhan milik siapa pun, dan tidak menekan tombol yang mengirim ke Lontara+.
- Akun petugas untuk uji diberikan langsung oleh tim bila diminta.
- Temuan dilaporkan ke ketua tim. Cara melapor ada di `SECURITY.md`.
- Kebijakan Google Cloud: menguji penetrasi project milik sendiri tidak perlu memberi tahu Google, selama mematuhi Acceptable Use Policy dan hanya menyentuh project sendiri. Baca ulang halaman resminya sebelum hari H (tautan di bawah).

## Bila ada temuan saat diuji

1. Jangan panik dan jangan membantah. Catat langkah mengulanginya.
2. Kunci bocor: cabut dan ganti saat itu juga, lalu deploy ulang.
3. Akses tanpa hak: bila perbaikannya lebih dari 15 menit, matikan rute itu (jawab 503) dan sampaikan ke juri apa adanya.
4. Biaya melonjak: turunkan `--max-instances` ke 1 dan batasi kuota Gemini.
5. Tulis temuan dan perbaikannya di `catatan/` dan di README bagian batas yang diketahui. Temuan yang diakui dan diperbaiki lebih baik daripada yang disangkal.

## Batas yang diketahui

Katakan terus terang bila ditanya.

- Kode lacak pendek dan bisa ditebak; isinya sengaja tidak pribadi.
- Batas laju per instans, bukan menyeluruh.
- App Check menahan skrip sederhana, bukan penyerang yang gigih dengan browser sungguhan.
- Penyamaran data pribadi berbasis pola; bentuk yang tidak lazim bisa lolos, dan petugas masih melihat teks sebelum meneruskan.
- Web warga dan dashboard berada di satu asal (`/` dan `/petugas/`). XSS di salah satunya berdampak ke yang lain. Pemisahan ke dua situs Hosting adalah langkah berikutnya.
- Tidak ada pemindai berkas berbahaya; foto hanya disandi ulang.
- Tidak ada uji penetrasi oleh pihak ketiga sebelum hackathon.
- Akun petugas tunggal untuk demo, tanpa verifikasi dua langkah.

## Sumber

Dibaca 17 Desember 2026. Periksa ulang bila ada yang tidak cocok dengan versi pustaka terpasang.

- OWASP Top 10:2025: https://owasp.org/Top10/2025/
- OWASP Top 10 for LLM Applications 2025: https://genai.owasp.org/llm-top-10/
- Token sementara Gemini Live: https://ai.google.dev/gemini-api/docs/live-api/ephemeral-tokens
- App Check untuk backend sendiri: https://firebase.google.com/docs/app-check/custom-resource-backend
- Konfigurasi Firebase Hosting (kepala, rewrite): https://firebase.google.com/docs/hosting/full-config
- Domain khusus Firebase Hosting: https://firebase.google.com/docs/hosting/custom-domain
- Daftar periksa keamanan Firebase: https://firebase.google.com/support/guides/security-checklist
- Kunci API Firebase: https://firebase.google.com/docs/projects/api-keys
- Uji penetrasi di Google Cloud: https://support.google.com/cloud/answer/6262505
