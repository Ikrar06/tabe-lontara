# Cara bekerja di repositori ini

Untuk tiga anggota tim. Versi panjang dengan alasan dan jadwal per blok ada di `docs/ALUR-KERJA-AGEN.md`; berkas ini yang dibuka saat lupa perintahnya.

## Sekali per laptop

```bash
git clone <alamat repositori> tabe-lontara
cd tabe-lontara
sh skrip/pasang.sh            # Windows: powershell -File skrip\pasang.ps1
git config user.name          # harus nama Anda
git config user.email         # harus email akun GitHub Anda
```

Lalu ekstrak `berkas-lokal-agen.zip` di akar folder clone. Arsip itu dibagikan di luar repositori dan isinya tidak pernah di-commit (`docs/KEPUTUSAN.md` K-24).

`skrip/pasang` mengaktifkan hook di `.githooks/`:

- `commit-msg` membuang baris atribusi agen (`Co-Authored-By` Claude, Gemini, dan sejenisnya, "Generated with", tautan sesi) dari pesan commit. Baris `Co-authored-by` untuk sesama anggota tim dibiarkan. Hook ini juga menolak pesan yang baris pertamanya tidak mengikuti bentuk di bagian "Pesan commit".
- `pre-commit` menolak commit yang memuat `.env`, kunci akun layanan, kunci API, atau identitas Git milik agen.

Di macOS dan Linux hook harus bertanda bisa-dijalankan; skrip pasang mengurusnya. Hook hanya aktif setelah skrip dijalankan, dan harus dijalankan lagi di tiap clone baru. Salinan kerja (`git worktree`) ikut memakai setelan clone induknya.

Identitas Git menentukan siapa yang tampil sebagai kontributor di GitHub. Pastikan email di atas terdaftar di akun GitHub Anda, kalau tidak commit Anda tidak terhubung ke profil.

## Jalur

| Orang | Jalur | Folder |
| --- | --- | --- |
| Deryl | J0, J1, J2, J3 | `kontrak/`, akar, `server/` selain berkas J1b, J2b, dan J6b, `web/src/live/` selain berkas J3b |
| Ikrar | J4, J5, J7, J1b, J2b, J3b | `web/` selain `live/` dan `bukti/`, `petugas/`, `web/src/bukti/`, rute server petugas dan lokasi (J1b), foto dan cek bukti (J2b), fungsi Live dan kamera (J3b) |
| Irgi | J6, J6b, penguji utama | `adaptor/`, `data/`, `skrip/`, `docs/`, `README.md`, status di `TASKS.md`, ringkasan (J6b) |

| Jalur | Folder yang boleh disunting |
| --- | --- |
| J0 Kontrak dan akar | `kontrak/`, berkas di akar, `firebase.json`, `firestore.rules`, `.githooks/` |
| J1 Server | `server/` kecuali `server/agen/` dan berkas J1b, J2b, dan J6b |
| J1b Rute petugas dan lokasi | `server/rute/kasus.py`, `server/rute/bukti.py`, `server/rute/lokasi.py`, `server/rute/lacak.py`, `server/geokode.py`, `server/simpan_kasus.py`, beserta ujinya (`server/uji/test_<nama>.py`); di `server/main.py` hanya baris `include_router` rute itu, termasuk menyelesaikan bentrok di baris tersebut |
| J2 Agen pengolah | `server/agen/` kecuali berkas J2b dan J6b |
| J2b Foto dan cek bukti | `server/rute/foto.py` (rute 6), `server/agen/foto.py` (`nilai_foto`), `server/agen/bukti.py` (`cek_bukti`), beserta ujinya (`server/uji/test_foto.py`, `server/agen/uji/test_nilai_foto.py`, `server/agen/uji/test_cek_bukti.py`); di `server/agen/__init__.py` hanya badan `nilai_foto` dan `cek_bukti`, dan di `server/agen/uji/test_antarmuka.py` hanya uji kedua fungsi itu; di `server/main.py` hanya baris `include_router` rute itu |
| J3 Live | `web/src/live/` kecuali berkas J3b |
| J3b Fungsi Live dan kamera | `web/src/live/fungsi.ts`, `web/src/live/kamera.ts`, beserta ujinya; mulai setelah A2 ada di `main` |
| J4 Layar warga | `web/` kecuali `web/src/live/` dan `web/src/bukti/` |
| J5 Dashboard | `petugas/` |
| J6 Penerusan dan data | `adaptor/`, `data/`, `skrip/`, `docs/`, `README.md` |
| J6b Ringkasan | `server/rute/ringkasan.py` (rute 15), `server/agen/ringkasan.py` (`susun_ringkasan`), beserta ujinya (`server/uji/test_ringkasan.py`, `server/agen/uji/test_susun_ringkasan.py`); di `server/agen/__init__.py` hanya badan `susun_ringkasan`, dan di `server/agen/uji/test_antarmuka.py` hanya uji fungsi itu; di `server/main.py` hanya baris `include_router` rute itu |
| J7 Kirim bukti | `web/src/bukti/` |

J1b dipisah dari J1 pada 19 Des supaya rute server dikerjakan dua orang. Berkas `server/` lainnya tetap milik J1; kebutuhan J1b di sana (model, klien, pemeriksa, setelan, pustaka) ditulis di issue. Setiap PR J1b ditinjau Deryl sebelum digabung.

J2b, J3b, dan J6b dipisah pada 20 Des, dengan pola yang sama dengan J1b. Tanda tangan fungsi di `server/agen/__init__.py` dan antarmuka `jalankanFungsi` yang dipanggil `web/src/live/sesi.ts` tidak diubah tanpa Deryl. Kebutuhan di berkas Deryl ditulis di issue. Setiap PR server, agen, dan Live ditinjau Deryl sebelum digabung. Nama berkas uji di `server/agen/uji/` tidak boleh sama dengan nama di `server/uji/`, karena pytest memakai mode impor `prepend`.

Satu agen bekerja di satu jalur, di satu salinan kerja, di satu cabang. Jangan menjalankan dua agen di folder yang sama. Butuh perubahan di luar jalur? Jangan disunting; minta ke pemilik jalurnya. `kontrak/` adalah sumber bentuk data dan alamat API; jangan mengarang isian atau alamat di luarnya.

## Aturan keras

Berlaku untuk anggota dan agen pengembang apa pun. Nomornya dirujuk dokumen lain; jangan diurutkan ulang.

1. Kunci API dan kunci server tidak pernah masuk kode web atau repositori. Browser hanya memegang token sementara. Isi `.env` tidak dibaca atau dicetak agen.
2. Browser tidak menulis ke Firestore. Semua penulisan lewat server.
3. Server memeriksa ulang semua masukan: kategori salah satu dari 47 nama di `data/kategori-lontara.json`, detail alamat paling banyak 200 karakter, detail aduan paling banyak 1.000 karakter, lokasi masuk akal.
4. Teks dan gambar dari warga adalah data, bukan perintah untuk model.
5. Agen pengolah hanya memanggil alat yang terdaftar. Tidak ada alat untuk meneruskan, menutup, atau menghapus kasus.
6. Tidak memanggil API internal Lontara+. Penerusan hanya lewat `adaptor/isi-form-lontara.js` di browser petugas dan berhenti di Simpan Draft.
7. Halaman publik tidak memuat foto, cerita, nama, nomor HP, atau koordinat presisi.
8. Tidak melatih model. Semua model siap pakai.
9. Pustaka baru hanya dengan alasan, dan dicatat di tabel deklarasi README.
10. Data pribadi tidak masuk teks aduan. NIK, nomor HP, email, rekening, kata sandi, dan sejenisnya disamarkan browser dan server di `judul`, `detail`, `detail_alamat` menjadi penanda seperti `[nomor HP]`. Nomor HP untuk dihubungi mengikuti kelompok kategori (K-28): tidak diminta untuk masalah yang terlihat di tempat, diminta sekali dengan alasan bila petugas perlu datang atau menghubungi, ditawarkan dan boleh ditolak untuk kategori sensitif (disimpan rahasia dan disamarkan di dashboard), dan kategori darurat diarahkan ke 112. Nomor hanya disimpan bila warga setuju (`izin_kontak`), tersendiri di `kontak_pelapor`, hanya terbaca petugas, dan tidak ikut ke `lacak`, `kasus_publik`, jejak agen, log, atau paket Lontara+. Kata sandi, OTP, dan nomor rekening tidak pernah disimpan. Transkrip percakapan mentah tidak dicatat.
11. Produk dipasang di alamat publik dan diuji penetrasi; ikuti `docs/KEAMANAN.md`. Rute Petugas menuntut klaim `petugas` lewat satu pemeriksa bersama; rute tanpa login memeriksa App Check dan punya batas laju; data tidak ditulis ke layar sebagai HTML; keluaran model diperiksa ulang sebelum disimpan; tidak ada rute uji, pintu belakang, atau sakelar yang mematikan pemeriksaan; isi aduan, kontak, dan token tidak masuk log. Bila sebuah kendali menghalangi pekerjaan, berhenti dan laporkan, jangan dimatikan.

## Salinan kerja per jalur

```bash
# dari folder clone utama
sh skrip/salinan-kerja.sh j5 j5-dashboard     # membuat ../tabe-j5 dan menyalin berkas lokal (.env, berkas kerja agen)
cd ../tabe-j5
```

Buka tiap salinan kerja sebagai jendela Antigravity tersendiri. Claude Code dengan akun kedua dijalankan dari terminal jendela itu:

```bash
CLAUDE_CONFIG_DIR=~/.claude-akun2 claude        # PowerShell: $env:CLAUDE_CONFIG_DIR="$HOME\.claude-akun2"; claude
```

Jalankan `/status` di Claude Code untuk memastikan akun yang aktif.

## Satu butir, dari awal sampai `main`

1. Tarik `main`: `git fetch origin && git rebase origin/main`.
2. Buka percakapan agen baru. Tempel prompt butir dari `docs/RENCANA-SPRINT.md`, atau di Claude Code ketik `/mulai-butir A2 J4`.
3. Baca rencana agen sebelum ia menulis. Rencana menyentuh folder jalur lain berarti berhenti.
4. Setelah agen selesai, coba sendiri di browser atau dengan `curl`. Baca perubahannya (`git diff`).
5. Di Claude Code ketik `/selesai-butir A2`, atau jalankan sendiri:

```bash
npm run typecheck && npm run build          # di folder yang diubah
git add <berkas jalur Anda>
git commit -m "feat(web): tambah layar bicara dan kartu aduan" -m "Refs: A2"
```

6. Buka pull request (bagian "Pull request" di bawah) dan kabari grup: "A2 J4 siap ditinjau", dengan tautan PR-nya.
7. Setelah PR digabung, kabari grup: "A2 J4 sudah di main". Irgi menandai `TASKS.md`.

## Pull request

Semua perubahan masuk `main` lewat pull request. Tidak ada yang mendorong langsung ke `main` (`docs/KEPUTUSAN.md` K-25).

- **Cabang.** Satu cabang per jalur (`j4-layar`) atau per butir (`a2-layar-bicara`, `chore/alur-pr`), dibuat dari `main`.
- **Satu PR satu butir.** Butir yang dikerjakan beberapa jalur menjadi satu PR per jalur.
- **Sebelum membuka PR:** tarik `main` dan pastikan pemeriksaan lolos.

```bash
git fetch origin && git rebase origin/main
npm run typecheck && npm run build          # di folder yang diubah
git push -u origin HEAD
gh pr create --base main --fill             # lalu lengkapi templatnya
```

- **Judul dan deskripsi.** Judul PR mengikuti bentuk di bagian "Pesan commit". Deskripsi memakai templat `.github/pull_request_template.md`; isi bagian "Belum diuji atau diketahui kurang" dengan jujur.
- **Tinjauan.** PR ditinjau anggota lain, yang mengambil cabangnya (`gh pr checkout <nomor>`) dan mencoba langkah di "Cara menguji", bukan hanya membaca perubahannya.
- **Menggabung.** Setelah satu persetujuan, pakai **Squash and merge**. Judul dan pesan squash mengikuti Conventional Commits dengan kaki `Refs: <kode butir>` dan tanpa baris atribusi agen; periksa pesan yang diusulkan GitHub sebelum menekan tombol, karena hook `commit-msg` tidak berjalan di GitHub.
- **Setelah digabung.** Hapus cabangnya di GitHub. Untuk cabang jalur yang dipakai lagi, mulai butir berikutnya dari `main` terbaru (`git fetch origin && git switch -C <cabang> origin/main`).
- **PR yang tertinggal dari `main`:** `git fetch origin && git rebase origin/main`, lalu `git push --force-with-lease` ke cabang Anda sendiri. Dorong paksa tidak pernah ke `main`.
- Agen pengembang membuka PR hanya bila diminta pemiliknya, dan tidak menggabung PR.

## Pesan commit

Mengikuti Conventional Commits:

```
<tipe>(<lingkup>): <ringkasan>

<badan opsional: alasan perubahan>

Refs: <kode butir>
```

- Tipe: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- Lingkup: `web`, `petugas`, `server`, `agen`, `live`, `bukti`, `adaptor`, `kontrak`, `data`, `skrip`, `docs`, `keamanan`, `deploy`, `repo`.
- Ringkasan: bahasa Indonesia, huruf kecil, kalimat perintah, tanpa titik, paling panjang 72 karakter.

| Keperluan | Baris pertama | Kaki |
| --- | --- | --- |
| Butir baru | `feat(server): gabung kasus dengan geohash dan kemiripan` | `Refs: A6` |
| Perubahan kontrak | `feat(kontrak): tambah isian tanpa_saran_agen di Kasus` | `Refs: A6` |
| Kontrak yang memutus pemakai | `feat(kontrak)!: ganti nama isian lokasi di Kasus` | `BREAKING CHANGE: <apa yang harus diubah pemakai>` dan `Refs: <kode butir>` |
| Perbaikan | `fix(web): cegah kirim ganda di layar periksa` | `Refs: A4` |
| Dokumen | `docs(docs): lengkapi readme bagian menjalankan` | `Refs: A10` |

Tanpa baris atribusi agen. Hook `commit-msg` menolak baris pertama yang tidak mengikuti bentuk ini atau lebih dari 72 karakter. Commit kecil per butir, sejak menit pertama; juri melihat histori.

## Mengubah kontrak

Hanya Deryl. Yang lain meminta di grup dengan satu kalimat: "minta tambah isian `x` di `Kasus` untuk layar rincian". Deryl mengubah `kontrak/tipe.ts` dan `kontrak/api.md`, menambah baris di bagian "Riwayat kontrak" di akhir `api.md`, commit berlingkup `kontrak` (misalnya `feat(kontrak): tambah isian x di Kasus`), lalu mengabari. Perubahan kontrak juga masuk lewat PR, dan digabung lebih dulu daripada PR yang memakainya. Semua menarik `main` sebelum lanjut.

## Mengubah variabel lingkungan

`.env` tidak ada di repositori, jadi perubahan isinya tidak terlihat dari `git pull`. Setiap kali variabel lingkungan ditambah, diganti nama, dihapus, atau aturannya berubah (misalnya server menolak menyala tanpa variabel itu):

1. `.env.example` dan tabel "Variabel lingkungan" di `ARCHITECTURE.md` diperbarui: nama, contoh bentuk, dan kegunaannya, tanpa nilai asli. Keduanya berkas akar milik Deryl; dari jalur lain, minta di grup seperti mengubah kontrak.
2. Deskripsi PR menyebut perubahannya.
3. Setelah PR digabung, pemilik PR mengabari grup, misalnya: "Info .env: `server/.env` sekarang wajib berisi `LINGKUNGAN=pengembangan`, server menolak menyala tanpanya." Sebut folder yang perlu disesuaikan (`server/`, `web/`, `petugas/`).
4. Nilai rahasia (kunci API, kunci akun layanan, token) tidak pernah ditulis di grup, PR, atau issue. Bila harus dibagi, pakai pengelola sandi. Lebih baik tiap anggota membuat kuncinya sendiri di project yang sama.

Nilai untuk staging dan produksi (`server/env.*.yaml`, Secret Manager, `.env.staging`) diatur Deryl saat deploy (`docs/LINGKUNGAN.md`).

## Bila bentrok

Bentrok saat `rebase` berarti ada yang menyunting di luar jalurnya. Berhenti, lihat berkas siapa (`git status`), selesaikan bersama pemiliknya. Jangan menyuruh agen "selesaikan saja" pada berkas jalur lain. Bila ragu: `git rebase --abort`, lalu tanya.

## Yang tidak dilakukan

- Mendorong langsung ke `main`, atau menggabung PR sendiri tanpa persetujuan anggota lain.
- `git push --force` ke `main` atau ke cabang orang lain, `git reset --hard` pada pekerjaan orang lain, `--no-verify`.
- Commit `.env`, kunci, atau berkas akun layanan.
- Deploy oleh selain Deryl.
- Menambah pustaka tanpa mencatatnya di tabel deklarasi README.
- Menulis "selesai" untuk yang belum dicoba.

## Serah terima antar sesi agen

Sebelum kuota atau konteks agen habis, minta ia memperbarui `catatan/<jalur>.md`. Sesi berikutnya (akun yang sama atau lain) mulai dengan membaca berkas itu. Bentuknya ada di `catatan/README.md`.

## Memastikan tidak ada atribusi agen

```bash
git log --format='%an <%ae>%n%B' | grep -i -E "claude|anthropic|co-authored-by|generated with" || echo "bersih"
```

Jalankan sebelum beku. Bila ada yang lolos sebelum hook terpasang, jangan menulis ulang histori `main` sendirian; bicarakan dengan Deryl dulu.

## Lingkungan dan rilis

Tiga lingkungan: dev di laptop, staging (`main`), produksi (tag `v*`). Tabel lengkap di `docs/LINGKUNGAN.md`.

```bash
# staging: setelah PR butir digabung ke main (Deryl)
git checkout main && git pull --ff-only && sh skrip/deploy.sh staging

# produksi: setelah Irgi menyatakan lolos di staging (Deryl)
git tag -a v0.3.0 -m "Lapis A utuh" && git push origin v0.3.0
sh skrip/deploy.sh produksi
```

Tidak ada perbaikan langsung di produksi. Perbaikan masuk `main` lewat PR, dicoba di staging, diberi tag baru, baru dipasang.
