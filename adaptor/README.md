# Adaptor Lontara+

Meneruskan kasus dari dashboard petugas ke form **Buat Aduan** Lontara+ yang asli, lalu **berhenti di Simpan Draft**. Lontara+ belum punya API publik, jadi adaptor mengisi form di browser petugas yang sudah login, seperti orang mengisi form. Butir A9.

| Berkas | Isi |
| --- | --- |
| `isi-form-lontara.js` | Pengisi form (teruji 13 dan 18 Des 2026). Mencari kolom lewat label di lapisan aksesibilitas Flutter, mengunggah foto, menekan Simpan Draft. Jangan diubah kecuali label form terbukti berubah |
| `teruskan-paket.js` | Pembungkus untuk dashboard: `teruskanPaket(paket)` memeriksa `PaketLontara`, memetakannya ke masukan `isiAduanLontara()`, menjalankannya, dan melapor `{ berhasil, langkah, pesan }` |
| `teruskan-paket.uji.js` | Uji pembungkus tanpa browser: `node --test adaptor/teruskan-paket.uji.js` |
| `ekstensi/` | Ekstensi Chrome "Tabe' Teruskan": satu klik di dashboard langsung mengisi form Lontara+ (K-32). Cara pasang di `ekstensi/README.md` |

Yang tidak pernah dilakukan adaptor: menekan **Kirim Aduan**, memanggil API Lontara+, menyimpan kata sandi, kuki, atau token, dan mencetak isi aduan ke konsol.

## Cara serah paket

Cara utama sejak 20 Des 2026 adalah **ekstensi Chrome** di `ekstensi/` (`docs/KEPUTUSAN.md` K-32). Bila ekstensi terpasang, tombol **Teruskan ke Lontara+** di dashboard mengirim paket ke ekstensi; ekstensi membuka atau memakai tab form Lontara+, memuat kedua berkas di atas ke halaman itu, menjalankan `teruskanPaket`, dan mengirim hasilnya kembali ke dialog. Petugas tidak perlu membuka DevTools. Salinan berkas di `ekstensi/` diperbarui dengan `skrip/salin-adaptor-ekstensi.sh` setiap kali berkas adaptor berubah, dan ekstensinya dimuat ulang di `chrome://extensions`.

Bila ekstensi tidak terpasang, dashboard kembali ke cara konsol di bawah.

Cara konsol: dipakai cara (a) di `ARCHITECTURE.md` Alur 6 (`docs/KEPUTUSAN.md` K-17): dashboard menyalin satu perintah, petugas menempelkannya di konsol tab Lontara+ yang sudah memuat adaptor. Adaptor dimuat lewat **Snippet DevTools** supaya cukup satu kali Ctrl+Enter tiap form baru.

Mengapa cara konsol dibuat lebih dulu (sebelum ekstensi):

- Cara ini sudah cocok dengan dialog Teruskan di dashboard (`petugas/src/teruskan/perintah-adaptor.ts`), tanpa perubahan apa pun di J5.
- Bagian bergeraknya paling sedikit. Bookmarklet bergantung pada CSP Lontara+ dan izin papan klip yang belum diuji. Ekstensi butuh manifest, ID tetap, penyuntikan di dunia `MAIN` supaya pencegat unggah foto bekerja, dan dashboard harus diubah ke `chrome.runtime.sendMessage`.
- Kekurangannya: dashboard tidak bisa membaca hasil dari tab lain, jadi petugas yang menekan "Sudah saya teruskan" setelah melihat hasil di konsol. Bookmarklet pemuat bisa jadi peningkatan bila sempat.

## Memasang di laptop demo (sekali saja)

1. Buka Chrome, login ke https://lontaraplus.go.id.
2. Buka DevTools (F12) → tab **Sources** → panel kiri **Snippets** (bila tidak terlihat, klik `»`).
3. **+ New snippet**, beri nama `tabe-adaptor`.
4. Tempel **seluruh isi** `adaptor/isi-form-lontara.js`, lalu di bawahnya **seluruh isi** `adaptor/teruskan-paket.js`. Simpan (Ctrl+S).
5. Pertama kali menempel di tab **Console**, Chrome meminta mengetik `allow pasting`. Ketik itu sekali, lalu Enter.

Bila salah satu berkas berubah di `main`, ganti isi snippet dengan versi terbaru.

## Langkah petugas tiap meneruskan

1. Tab Lontara+: buka **form Buat Aduan baru yang masih kosong** (https://lontaraplus.go.id/complaint/form). Muat ulang bila form sudah pernah terisi.
2. DevTools → Sources → Snippets → klik kanan `tabe-adaptor` → **Run** (atau Ctrl+Enter saat snippet terbuka).
3. Dashboard: rincian kasus → **Teruskan ke Lontara+** → **Salin perintah**.
4. Tab Lontara+ → DevTools **Console** → tempel → Enter, lalu **klik sekali di bagian kosong halaman Lontara+** (area abu-abu di samping form) dalam 30 detik. Tanpa klik itu fokus masih di konsol dan form tidak menerima teks. Setelah itu jangan klik apa pun selama sekitar 15 detik.
5. Lihat baris terakhir di konsol:
   - `Tabe': BERHASIL di langkah draft.` → kembali ke dashboard, tekan **Sudah saya teruskan**.
   - `Tabe': GAGAL di langkah ...` → ikuti pesannya. Jalan cadangan selalu ada: **Salin paket** di dashboard, isi form sendiri, lalu **Sudah saya teruskan**.

## Bentuk perintah dan hasil

Perintah yang disalin dashboard (`susunPerintah` di `petugas/src/teruskan/perintah-adaptor.ts`):

```js
await teruskanPaket({ "judul": "...", "detail": "...", "kategori": "Jalan Bolong", "detail_alamat": "...",
  "cari_alamat": "...", "pilih_saran": "...", "titik": { "lintang": -5.16, "bujur": 119.43 }, "foto": [ ... ] });
```

Paket berbentuk `PaketLontara` di `kontrak/tipe.ts`, nama isian apa adanya. Pemetaannya:

| `PaketLontara` | `isiAduanLontara()` | Kolom form |
| --- | --- | --- |
| `cari_alamat` | `cariAlamat` | Cari alamat |
| `pilih_saran` | `pilihSaran` | Saran alamat yang ditekan |
| `detail_alamat` | `detailAlamat` | Masukkan detail lokasi |
| `detail` | `detailAduan` | Ceritakan aduan |
| `judul` | `judul` | Masukkan judul aduan |
| `kategori` | `kategori` | Pilih kategori aduan |
| `foto[]` (`url`, `nama`) | `foto[]` | Tap disini untuk unggah foto |
| `titik` | tidak dipakai | Untuk dicocokkan petugas dengan pin di form |

Hasil, juga dicetak satu baris di konsol:

```js
{ berhasil: true,  langkah: 'draft', pesan: 'Draft aduan tersimpan di Lontara+. ...' }
{ berhasil: false, langkah: 'lokasi', pesan: 'Lokasi gagal diisi. Saran alamat "..." mungkin tidak muncul. ...' }
```

| `langkah` | Artinya |
| --- | --- |
| `periksa` | Belum menyentuh form: tab bukan form Lontara+, adaptor belum dimuat, perintah ditempel dua kali, atau paket tidak sah (isian kosong, detail > 1.000, detail alamat > 200, foto tanpa `https`) |
| `persiapan` | Halaman belum diklik dalam 30 detik, atau lapisan aksesibilitas Flutter tidak aktif |
| `foto` | Foto gagal diunduh atau diunggah |
| `lokasi` | Cari alamat, saran, titik, atau detail lokasi gagal |
| `detail` | Cerita atau judul gagal diisi |
| `kategori` | Kategori gagal dipilih |
| `draft` | Simpan Draft tidak ditemukan, atau sudah ditekan tetapi tulisan "Draft aduan tersimpan." tidak terlihat dalam 6 detik |

Paket yang terlalu panjang **ditolak, tidak dipotong**, supaya tautan bukti di akhir `detail` tidak hilang. Pemotongan dilakukan server saat menyusun paket.

## Syarat foto

Foto diunduh oleh tab Lontara+, jadi alamatnya harus `https` dan mengizinkan diunduh dari asal `https://lontaraplus.go.id` (CORS bucket Storage, atau alamat bertanda tangan). Alamat foto dari dashboard tiruan (`http://localhost:5174/...`) sengaja ditolak di langkah `periksa`. Batas Lontara+: JPG/PNG, paling besar 10 MB per berkas.

## Menguji di form asli

Pakai akun Lontara+ uji. Hapus draf uji setelahnya. Jangan pernah menekan Kirim Aduan.

1. Muat adaptor (langkah petugas 1–2).
2. Paket uji tanpa foto, tempel di konsol:

```js
await teruskanPaket({ "judul": "UJI TABE jalan berlubang", "detail": "UJI TABE, abaikan. Ada lubang besar di depan minimarket. Bukti penanganan: https://contoh.web.app/bukti/UJI", "kategori": "Jalan Bolong", "detail_alamat": "Jl. Sultan Alauddin, depan minimarket, Kel. Gunung Sari, Kec. Rappocini", "cari_alamat": "Jalan Sultan Alauddin Gunung Sari Makassar", "pilih_saran": "Jalan Sultan Alauddin", "titik": { "lintang": -5.1611, "bujur": 119.4362 }, "foto": [] });
```

3. Harapan: form terisi sendiri, muncul "Draft aduan tersimpan.", konsol `BERHASIL di langkah draft`, tombol Kirim Aduan tidak tersentuh. Catat lama pengisian.
4. Ulangi dengan satu foto `https` yang mengizinkan CORS.
5. Dari dashboard tiruan: perintah dari **Salin perintah** harus ditolak di langkah `periksa` karena alamat foto `http`. Itu yang diharapkan; ganti `"foto": [...]` menjadi `"foto": []` untuk mencoba sisanya.
6. Uji saran pertama: `"pilih_saran": "Jalan Yang Tidak Ada"` → `BERHASIL` dengan `PERIKSA LOKASI`.
7. Uji gagal: `"cari_alamat": "zzqx tidak ada tempat"` dan `"pilih_saran": "zzqx"` → `GAGAL di langkah lokasi`, draf tidak tersimpan.

## Bila saran alamat tidak ada

Pencarian alamat Lontara+ memakai Nominatim (OpenStreetMap). Ia tidak mengerti singkatan "Jl." dan kata yang terpotong, jadi `cari_alamat` harus memakai "Jalan" dan kata utuh. Nominatim juga kadang lambat atau menolak dengan 429 bila terlalu sering dipanggil (teramati 20 Des 2026).

- Adaptor menunggu saran sampai 12 detik, lalu mengulang pencarian sekali.
- Bila saran yang diawali `pilih_saran` tidak ada tetapi saran lain muncul, adaptor memakai **saran pertama**, menyimpan draf, dan menulis `PERIKSA LOKASI` beserta alamat yang dipakai di `pesan`. Petugas wajib membuka draf itu dan mencocokkan pinnya.
- Bila tidak ada saran sama sekali, judul, cerita, kategori, dan detail alamat tetap diisi, tetapi draf **tidak** disimpan. Hasilnya gagal di langkah `lokasi` dengan pesan yang meminta petugas memilih lokasi di form, menekan **Titik Koordinat Sudah Sesuai** dan **Simpan Draft**, lalu kembali ke dashboard: **Salin paket** → **Sudah saya teruskan**.

Draf Lontara+ tersimpan di perangkat, jadi buka draf dari browser dan profil yang sama dengan yang mengisinya.
