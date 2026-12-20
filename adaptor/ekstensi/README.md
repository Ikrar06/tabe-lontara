# Ekstensi Teruskan ke Lontara+

Ekstensi Chrome kecil yang membuat tombol **Teruskan ke Lontara+** di dasbor petugas langsung mengisi form Buat Aduan Lontara+ sampai **Simpan Draft**, tanpa salin perintah dan tanpa konsol. Kirim Aduan tidak pernah ditekan.

Isinya adaptor yang sama persis dengan `adaptor/isi-form-lontara.js` dan `adaptor/teruskan-paket.js` (salinan, lihat bawah), dijalankan di tab Lontara+ yang sudah login.

## Kenapa ekstensi

Dasbor dan `lontaraplus.go.id` beda situs, sehingga halaman dasbor tidak boleh menyentuh tab Lontara+. Login Lontara+ di dasbor atau robot di server berarti memegang sesi petugas dari luar browsernya, dan itu dilarang (aturan keras 6). Ekstensi dipasang sendiri oleh pemilik browser, jadi sah menjembatani keduanya.

## Yang dilakukan dan tidak dilakukan

- Hanya menerima pesan dari dasbor di `http://localhost:5174`, `http://127.0.0.1:5174`, dan `https://tabe-lontara.web.app`.
- Foto paket diunduh ekstensi dari Storage, karena bucket tidak membuka CORS untuk Lontara+. Selama pengisian, `fetch` di halaman Lontara+ dibungkus supaya alamat foto paket dijawab dengan bytes itu. Sesudahnya `fetch` asli dikembalikan.
- Tidak memanggil API Lontara+.
- Tidak membaca kuki, sesi, atau kata sandi.
- Tidak mencatat isi aduan.

## Pasang (sekali per laptop)

1. Buka `chrome://extensions`.
2. Nyalakan **Developer mode** (kanan atas).
3. Pilih **Load unpacked**, lalu pilih folder `adaptor/ekstensi/` di salinan repositori.
4. ID ekstensi harus `gbknbehkeegkocjedonfimhhhpccfpaj`. ID ini sama di semua laptop karena `key` di `manifest.json` dikunci. Dasbor membaca ID dari `VITE_ID_EKSTENSI`.

Sesudah `git pull` yang mengubah folder ini, tekan tombol muat ulang pada kartu ekstensi di `chrome://extensions`.

## Pakai

1. Login Lontara+ di satu jendela Chrome, lalu biarkan jendela itu terbuka. Untuk demo tiga layar, ini jendela kanan.
2. Di dasbor, buka kasus, lalu tekan **Teruskan ke Lontara+**.
3. Jangan klik apa pun selama sekitar 15 detik.
4. Jendela Lontara+ maju ke depan dan form terisi sendiri. Sesudah "Draft aduan tersimpan.", fokus kembali ke dasbor dan status kasus menjadi Diteruskan.
5. Bila gagal, dasbor menampilkan alasannya beserta tombol **Coba lagi** dan **Salin paket**.

Bila ekstensi tidak terpasang, dasbor memakai alur lama: salin perintah, lalu tempel di konsol (`adaptor/README.md`).

## Uji

```sh
node --test adaptor/ekstensi/pesan.uji.js
```

Uji ini memeriksa:
- asal yang boleh mengirim pesan;
- bentuk pesan dan alamat foto;
- manifest;
- bahwa salinan adaptor sama dengan aslinya.

Bila uji salinan gagal, jalankan `skrip/salin-adaptor-ekstensi.sh`.

Form Lontara+ asli diuji tangan dengan akun Ikrar. Hapus draf uji sesudahnya.

## Kunci `key`

`manifest.json` hanya memuat kunci publik, dan kunci itu tidak rahasia. Kunci privatnya tidak disimpan, karena hanya dibutuhkan untuk mengemas ke Chrome Web Store, dan ekstensi ini dipasang lewat Load unpacked.
