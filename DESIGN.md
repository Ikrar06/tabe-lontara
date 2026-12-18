---
version: alpha
name: Tabe' Lontara
description: Sistem desain PWA warga dan dashboard petugas Tabe' Lontara. Hangat, lapang, mudah dibaca warga yang baru pertama kali memakai aplikasi. Oranye sebagai suasana, hitam hangat sebagai aksi.
colors:
  oranye-900: "#7A1606"
  oranye-700: "#B83A0E"
  oranye-500: "#E8541C"
  oranye-300: "#F5A25D"
  oranye-50: "#FFF1E8"
  hitam-hangat: "#17110E"
  putih: "#FFFFFF"
  latar-hangat: "#F7F5F3"
  abu-600: "#6B5E57"
  abu-300: "#D9CFC8"
  abu-100: "#EFE9E4"
  hijau-600: "#1E7A50"
  hijau-50: "#E7F4EC"
  merah-600: "#D7261E"
  merah-50: "#FDECEA"
  kuning-500: "#E0A100"
  latar: "{colors.latar-hangat}"
  kartu: "{colors.putih}"
  teks-utama: "{colors.hitam-hangat}"
  teks-sekunder: "{colors.abu-600}"
  garis: "{colors.abu-100}"
  tombol-utama: "{colors.hitam-hangat}"
  tombol-teks: "{colors.putih}"
  aksen: "{colors.oranye-500}"
  aksen-teks-kecil: "{colors.oranye-700}"
  aksen-lembut: "{colors.oranye-50}"
  status-selesai: "{colors.hijau-600}"
  status-selesai-lembut: "{colors.hijau-50}"
  status-perlu-dijawab: "{colors.kuning-500}"
  darurat: "{colors.merah-600}"
  darurat-lembut: "{colors.merah-50}"
typography:
  angka-besar: { fontFamily: Inter, fontSize: 48px, fontWeight: 700, lineHeight: 52px, letterSpacing: -1.5px }
  display: { fontFamily: Inter, fontSize: 36px, fontWeight: 700, lineHeight: 44px, letterSpacing: -1px }
  judul-1: { fontFamily: Inter, fontSize: 28px, fontWeight: 700, lineHeight: 36px, letterSpacing: -0.5px }
  judul-2: { fontFamily: Inter, fontSize: 22px, fontWeight: 600, lineHeight: 30px, letterSpacing: -0.3px }
  judul-3: { fontFamily: Inter, fontSize: 20px, fontWeight: 600, lineHeight: 28px, letterSpacing: -0.2px }
  judul-4: { fontFamily: Inter, fontSize: 18px, fontWeight: 600, lineHeight: 26px }
  tabe-bicara: { fontFamily: Inter, fontSize: 19px, fontWeight: 700, lineHeight: 27px }
  isi-besar: { fontFamily: Inter, fontSize: 17px, fontWeight: 400, lineHeight: 26px }
  isi-sedang: { fontFamily: Inter, fontSize: 16px, fontWeight: 400, lineHeight: 24px }
  tombol: { fontFamily: Inter, fontSize: 16px, fontWeight: 600, lineHeight: 20px }
  isi: { fontFamily: Inter, fontSize: 15px, fontWeight: 400, lineHeight: 22px }
  label: { fontFamily: Inter, fontSize: 13px, fontWeight: 500, lineHeight: 18px }
  keterangan: { fontFamily: Inter, fontSize: 12px, fontWeight: 500, lineHeight: 16px, letterSpacing: 0.1px }
  label-kapital: { fontFamily: Inter, fontSize: 11px, fontWeight: 700, lineHeight: 14px, letterSpacing: 0.8px }
rounded:
  kecil: 8px
  sedang: 12px
  kartu: 20px
  besar: 28px
  layar: 35px
  pil: 999px
spacing:
  "4": 4px
  "8": 8px
  "12": 12px
  "16": 16px
  "20": 20px
  "24": 24px
  "32": 32px
  "40": 40px
  "48": 48px
  "64": 64px
  tepi-layar: 16px
  tepi-hero: 24px
  sentuh-min: 44px
motion:
  tekan: { duration: 120ms, timingFunction: ease }
  pindah-layar: { duration: 200ms, timingFunction: ease-out }
  isian-masuk: { duration: 200ms, timingFunction: ease-out }
components:
  tombol-utama:
    backgroundColor: "{colors.tombol-utama}"
    textColor: "{colors.tombol-teks}"
    typography: "{typography.tombol}"
    rounded: "{rounded.pil}"
    height: 56px
  tombol-kedua:
    backgroundColor: "{colors.kartu}"
    textColor: "{colors.teks-utama}"
    rounded: "{rounded.pil}"
    height: 56px
  tombol-darurat:
    backgroundColor: "{colors.darurat}"
    textColor: "{colors.putih}"
    rounded: "{rounded.pil}"
    height: 56px
  kartu:
    backgroundColor: "{colors.kartu}"
    textColor: "{colors.teks-utama}"
    rounded: "{rounded.kartu}"
    padding: 20px
  chip-diproses:
    backgroundColor: "{colors.garis}"
    textColor: "{colors.teks-utama}"
    rounded: "{rounded.pil}"
  chip-selesai:
    backgroundColor: "{colors.status-selesai}"
    textColor: "{colors.putih}"
    rounded: "{rounded.pil}"
  chip-darurat:
    backgroundColor: "{colors.darurat-lembut}"
    textColor: "{colors.darurat}"
    rounded: "{rounded.pil}"
  dok-navigasi:
    backgroundColor: "rgba(255,255,255,0.82)"
    rounded: "{rounded.pil}"
    height: 72px
---

# DESIGN.md

Aturan tampilan Tabe' Lontara untuk agen pengembang dan anggota tim. Susunan berkas mengikuti format DESIGN.md (token di bagian atas, alasan dan cara pakai di bawah). Nilai token di atas disalin dari berkas Figma tim; sumber yang dipakai kode adalah `web/src/gaya/tabe-token.css`. Bila keduanya berbeda, berkas CSS yang berlaku dan bagian atas ini yang dibetulkan.

Acuan visual tiap layar ada di `docs/layar/`. Tugas agen adalah menyusun layar seperti acuan itu dengan token dan komponen yang sudah ada, bukan merancang ulang.

## Overview

Tabe' Lontara dipakai warga Makassar untuk melapor masalah kota dengan bercerita. Banyak pemakainya lansia, tidak punya email, dan baru pertama kali memakai aplikasi semacam ini. Karena itu:

- **Satu hal per layar.** Beranda punya satu tombol besar, Laporkan. Layar Bicara hanya berisi Tabe', kalimatnya, dan kartu aduan yang terisi sendiri.
- **Hangat, tidak resmi.** Oranye senja khas Makassar menjadi suasana, bukan warna tombol. Bahasa di layar adalah bahasa sehari-hari.
- **Lapang dan besar.** Teks isi paling kecil 15 px, sasaran sentuh paling kecil 44 px, tombol utama 56 px.
- **Jujur.** Taksiran AI selalu berlabel "perkiraan AI". Tidak ada angka atau status yang dikarang.
- **Tenang.** Gerak sedikit dan pelan. Tidak ada konfeti, tidak ada pendar radial, tidak ada bayangan tebal.

Ada tiga permukaan dengan satu bahasa visual:

| Permukaan | Alamat | Ukuran acuan | Pemakai |
| --- | --- | --- | --- |
| PWA warga | `/` | 402 x 874 px | Warga, di HP |
| Dashboard petugas | `/petugas` | 1440 px, menu samping 248 px, isi 1144 px | Petugas, di laptop |
| Kirim bukti | `/bukti/<kode>` | 402 x 874 px | Petugas lapangan, di HP |

## Colors

Pakai warna peran, bukan warna primitif. Di kode selalu lewat variabel `--tl-*`, tidak pernah heksa langsung di komponen.

| Peran | Variabel | Nilai | Dipakai untuk |
| --- | --- | --- | --- |
| Latar | `--tl-latar` | #F7F5F3 | Latar halaman |
| Kartu | `--tl-kartu` | #FFFFFF | Kartu, lembar, dok navigasi |
| Teks utama | `--tl-teks-utama` | #17110E | Judul dan isi |
| Teks sekunder | `--tl-teks-sekunder` | #6B5E57 | Keterangan, label |
| Garis | `--tl-garis` | #EFE9E4 | Pembatas, latar chip netral |
| Tombol utama | `--tl-tombol-utama` | #17110E | Semua tombol aksi dan navigasi |
| Aksen | `--tl-aksen` | #E8541C | Ikon aktif, titik status, garis fokus, tombol Lapor di dok |
| Aksen teks kecil | `--tl-aksen-teks-kecil` | #B83A0E | Teks oranye di bawah 18 px (kontras cukup di atas putih) |
| Aksen lembut | `--tl-aksen-lembut` | #FFF1E8 | Latar sorotan, label "perkiraan AI" |
| Selesai | `--tl-status-selesai` | #1E7A50 | Chip dan tanda Selesai, cek bukti lulus |
| Perlu dijawab | `--tl-status-perlu-dijawab` | #E0A100 | Tanda perlu perhatian petugas |
| Darurat | `--tl-darurat` | #D7261E | Hanya layar dan tombol darurat 112 |
| Darurat lembut | `--tl-darurat-lembut` | #FDECEA | Latar pesan galat, chip darurat |

Gradasi: `--tl-gradasi-hero` (kepala Beranda dan dashboard), `--tl-gradasi-hero-vertikal` (layar Bicara penuh), `--tl-gradasi-ikon`, `--tl-gradasi-darurat`. Semua gradasi linear. Di atas gradasi, pakai warna "kaca" (`--tl-kaca-*`) untuk pil dan kartu tembus.

Aturan warna:

- Tombol aksi selalu hitam hangat. Oranye bukan warna tombol, kecuali tombol Lapor bulat di tengah dok.
- Merah penuh hanya untuk darurat. Galat biasa memakai `--tl-darurat-lembut` dengan teks `--tl-darurat`.
- Teks oranye berukuran kecil memakai `--tl-aksen-teks-kecil`, bukan `--tl-aksen`.
- Di atas gradasi oranye, teks putih; teks sekunder `--tl-kaca-teks-redup`.

## Typography

Satu keluarga huruf: Inter, dengan cadangan huruf sistem. Di kode pakai kelas `.tl-teks-*` (23 kelas di `tabe-token.css`), jangan menulis `font-size` lepas.

| Kelas | Ukuran dan tebal | Dipakai untuk |
| --- | --- | --- |
| `.tl-teks-angka-besar`, `.tl-teks-angka-sedang` | 48 dan 32, tebal 700 | Angka di dashboard dan hitungan aduan |
| `.tl-teks-display` | 36/44, 700 | Sapaan di kepala Beranda |
| `.tl-teks-judul-1` sampai `-4` | 28, 22, 20, 18 | Judul layar, judul bagian, judul kartu |
| `.tl-teks-tabe-bicara` | 19/27, 700 | Kalimat yang sedang diucapkan Tabe' |
| `.tl-teks-isi-besar`, `.tl-teks-isi-sedang`, `.tl-teks-isi` | 17, 16, 15 | Isi. 15 adalah batas bawah untuk teks yang harus dibaca warga |
| `.tl-teks-tombol` | 16/20, 600 | Label tombol |
| `.tl-teks-label`, `.tl-teks-keterangan` | 13 dan 12 | Label isian, waktu, keterangan kecil |
| `.tl-teks-label-kapital` | 11/14, 700, kapital | Judul kelompok kecil di dashboard |

Layar Setelan menyediakan ukuran huruf lebih besar (Lapis C). Bangun tata letak yang tidak pecah bila teks membesar sampai 130%: jangan mengunci tinggi kartu, biarkan teks turun baris.

## Layout

- Kisi 4 px. Semua jarak memakai `--tl-spasi-*` (4 sampai 64).
- PWA warga: tepi layar 16 px, tepi di dalam hero 24 px, area aman atas 62 px dan bawah 34 px (pakai juga `env(safe-area-inset-*)`). Lebar isi mengikuti layar; di layar lebih lebar dari 480 px, isi dipusatkan dengan lebar paling besar 480 px.
- Dok navigasi melayang di bawah (tinggi 72 px, 16 px dari tepi kiri dan kanan, 24 px dari bawah, latar kaca terang): Beranda, Lapor (bulat oranye di tengah), Aduan saya. Dok disembunyikan selama alur lapor dan di layar darurat.
- Dashboard: menu samping 248 px (ringkas 88 px), tepi 16 px, isi 1144 px. Menu: Beranda, Aduan masuk, Peta kasus, Bukti penanganan.
- Satu aksi utama per layar, diletakkan di bawah dan selebar layar (`.tl-tombol--penuh`).
- Sasaran sentuh paling kecil 44 x 44 px, jarak antar sasaran paling sedikit 8 px.

## Elevation & Depth

Kedalaman dibuat dengan kartu putih di atas latar hangat dan bayangan tipis berwarna cokelat, bukan hitam.

| Tingkat | Variabel | Dipakai untuk |
| --- | --- | --- |
| Datar | tanpa bayangan | Isi di dalam kartu |
| Kartu | `--tl-bayangan-kartu` | Kartu biasa (isi dalam 20 px) |
| Melayang | `--tl-bayangan-melayang` | Kartu yang menimpa hero, lembar bawah, dialog |
| Dok | `--tl-bayangan-dok` dengan blur latar 24 px | Dok navigasi |
| Pendar | `--tl-bayangan-pendar-oranye` | Hanya tombol Lapor di dok |

Jangan menumpuk lebih dari dua tingkat dalam satu layar.

## Shapes

Sudut membulat besar dan konsisten: 8 px untuk elemen kecil, 12 px untuk isian, 20 px untuk kartu, 28 px untuk kartu besar dan lembar bawah, 35 px untuk bingkai layar, pil penuh untuk tombol dan chip. Tidak ada sudut tajam. Garis tepi dipakai seperlunya (1 px `--tl-garis`); pemisahan utama dilakukan dengan jarak dan kartu.

Ikon bergaris 1,5 sampai 2 px dengan ujung bulat, ukuran 20 atau 24 px. Pakai satu set ikon saja di seluruh aplikasi dan catat set itu di deklarasi README.

## Motion & Micro-interaction

- Lama gerak 120 sampai 250 ms, kurva `ease-out`. Perpindahan layar: geser pendek dan pudar.
- Tombol ditekan: mengecil ke 0,98 (sudah ada di `.tl-tombol:active`).
- Kartu aduan terisi: isian baru muncul dengan pudar 200 ms dan sorotan `--tl-aksen-lembut` yang hilang dalam 1 detik, supaya warga melihat Tabe' sedang mencatat.
- Maskot: hidup tetapi tenang (lihat Components). Gerak berulang hanya yang halus dan pelan: napas (skala paling banyak 1,2 persen tiap 4 detik), kedip acak, ayunan passapu sesekali saat diam, dan denyut saat mendengar yang menguat mengikuti suara warga. Saat bicara, mulut berganti bentuk mengikuti tingkat suara. Lompat hanya sekali saat menjadi senang. Pindah keadaan sekitar 200 ms. Gerak berhenti saat tab tersembunyi atau maskot di luar layar. Dengan `prefers-reduced-motion`, napas, ayunan, dan lompat dimatikan; hanya mulut dan mata yang berganti.
- Kerangka muat (`.tl-kerangka`) dipakai saat menunggu data, bukan pemutar.
- Hormati `prefers-reduced-motion`: matikan geser dan kilau, sisakan pudar.

## Voice & Content Strategy

Semua teks layar berbahasa Indonesia sehari-hari yang sopan. Tabe' berbicara seperti tetangga yang membantu, bukan seperti formulir.

| Lakukan | Jangan |
| --- | --- |
| "Ceritakan saja masalahnya." | "Silakan isi formulir pengaduan." |
| "Aduan Anda sudah kami terima." | "Submit berhasil." |
| "Petugas sedang memeriksa." | "Sedang diproses dinas terkait." |
| "Sambungan terputus. Coba lagi?" | "Error 503." |
| "Perkiraan AI: kerusakan sedang." | "Kerusakan: sedang." (tanpa label) |

Ketentuan tetap:

- Nama aplikasi ditulis Tabe' (dengan apostrof). Nama sistem tujuan ditulis Lontara+.
- Tahap status, persis: Diterima, Diperiksa, Diteruskan, Selesai.
- Sebut "petugas" atau "petugas lapangan". Kata "dinas" tidak boleh muncul di layar. Kata "simulasi" tidak boleh muncul di layar.
- Jangan memakai titik tengah di antara kata sebagai pemisah. Pakai koma, baris baru, atau chip terpisah.
- Jangan menjanjikan waktu penyelesaian.
- Jangan meminta NIK, KK, foto KTP, atau nomor HP. Bila warga menyebutnya sendiri, layar tidak menampilkannya: di kartu dan gelembung percakapan tampil penanda seperti `[nomor HP]`.
- Waktu ditulis dalam WITA, bentuk "20 Des, 14.05". Jarak waktu dekat ditulis "5 menit lalu".
- Kode lacak ditulis seperti `TL-0157`, huruf tebal, mudah disalin.
- Pesan galat menyebut apa yang terjadi dan apa yang bisa dilakukan, dalam satu atau dua kalimat, tanpa kode teknis.
- Keadaan kosong punya kalimat dan satu aksi, misalnya "Belum ada aduan dari HP ini." dengan tombol Laporkan.

## Components

Kelas siap pakai ada di `web/src/gaya/tabe-komponen.css`. Pakai kelas ini dulu; buat kelas baru hanya bila tidak ada yang cocok, dan tetap dari token.

| Komponen | Kelas | Catatan |
| --- | --- | --- |
| Tombol | `.tl-tombol`, `--sedang`, `--kedua`, `--darurat`, `--di-oranye`, `--penuh` | Tinggi 56 px, `--sedang` 44 px. Garis fokus 3 px oranye |
| Tombol ikon | `.tl-tombol-ikon`, `--kaca` | 44 x 44 px, wajib punya `aria-label` |
| Kartu | `.tl-kartu`, `--besar`, `--kaca` | `--kaca` hanya di atas gradasi |
| Chip status | `.tl-chip`, `--diproses`, `--selesai`, `--darurat` | Satu chip per status |
| Hero | `.tl-hero`, `--dasbor` | Kepala bergradasi di Beranda dan dashboard |
| Dok navigasi | `.tl-dok`, `__item`, `__lapor` | Tiga isi, tombol Lapor di tengah. Isi aktif ditandai `aria-current="page"` |
| Kerangka muat | `.tl-kerangka` | Pengganti isi saat menunggu |
| Keadaan | `.tl-keadaan`, `__ikon`, `__judul`, `__isi` | Kosong, galat, sinyal lemah: ikon bulat, judul, kalimat, satu aksi |
| Pita | `.tl-pita`, `__judul`, `__ikon` | Galat yang tidak menghentikan layar: gagal kirim, sambungan terputus. Merah lembut |

Komponen yang dibangun saat sprint (belum ada kelasnya, susun dari token):

- **Maskot Tabe'.** Kepala tanpa tangan dari satu berkas, `web/src/maskot/maskot.svg`, yang disisipkan inline dan digerakkan `web/src/maskot/maskot.ts` (pose di `gerak.ts`). Layar memakai `maskotLayar(keadaan, kelas)` dari `web/src/komponen/maskot.ts` dengan kelas `.tl-maskot` dan ukuran `--kecil`, `--sedang`, `--besar`, `--bicara`. Lima keadaan: diam, mendengar, bicara, berpikir (menyambung atau menunggu giliran), senang (setelah aduan terkirim). Saat bicara, satu dari lima grup mulut (`mulut-0-tutup`, `mulut-1-kecil`, `mulut-2-sedang`, `mulut-3-lebar`, `mulut-4-bulat`) tampil sesuai tingkat suara keluaran 0 sampai 4 dari kejadian `tingkatSuara` sesi; saat senang tampil `mulut-senyum` dan `mata-senang`. Tulisan Tabe' di kepala Beranda memakai `wordmark-gelap.svg` atau `wordmark-terang.svg`, bukan teks. Ikon aplikasi ada di `web/public/ikon/`. Berkas lama `maskot-idle.svg`, `maskot-mendengar.svg`, `maskot-bicara.svg`, `maskot-senang.svg`, dan `maskot-logo-ikon.svg` tidak dipakai lagi.
- **Kartu aduan.** Menampilkan foto (bila ada), lokasi, kategori, judul, cerita. Isian yang belum ada tampil sebagai baris kerangka, bukan kotak kosong berlabel. Acuan: `docs/layar/w01-kartu-aduan-tahapan.png`.
- **Progres empat tahap.** Empat titik bersambung garis: Diterima, Diperiksa, Diteruskan, Selesai. Tahap yang sudah lewat berwarna aksen, tahap Selesai hijau. Selalu disertai teks tahap, tidak hanya warna.
- **Label perkiraan AI.** Chip kecil berlatar `--tl-aksen-lembut`, teks `--tl-aksen-teks-kecil`, bertulis "perkiraan AI". Wajib di samping tingkat kerusakan, tingkat mendesak, usulan kategori, dan hasil cek bukti.
- **Jejak agen.** Daftar langkah berurutan di rincian kasus dashboard: nama langkah dalam bahasa biasa, hasil, alasan satu kalimat, waktu.
- **Dialog meneruskan.** Daftar langkah yang dicentang satu per satu saat form Lontara+ diisi. Acuan: `docs/layar/p02-dialog-meneruskan.png` dan `p02-dialog-aduan-diteruskan.png`.

Peta layar ke acuan:

| Layar | Acuan di `docs/layar/` | Butir |
| --- | --- | --- |
| W01 Beranda | `w01-beranda.png` (bagian atas layar; kartu Tanya layanan dan Darurat ada di bawah gulungan, lihat Figma), `w01-kartu-aduan-tahapan.png` | A2 |
| W02 Bicara | `w02-bicara.png` | A2, A3 |
| W03 Kamera, W05 Hasil foto | `w03-kamera.png`, `w05-hasil-foto.png` | B1, B2 |
| W04 Ketik | `w04-ketik.png` | A5 |
| W06 Periksa ("Sudah benar?") | `w06-periksa.png` | A4 |
| W07 Aduan terkirim | `w07-terkirim.png` | A4 |
| W08 Aduan saya, W13 Detail aduan | `w08-aduan-saya.png`, `w13-detail-aduan.png` | A7, B7 |
| W09 Tanya layanan | `w09-tanya-layanan.png` | C |
| W10 Darurat | `w10-darurat.png` | B3 |
| W11 Izin, W12 Sinyal lemah | `w11-izin.png`, `w12-sinyal-lemah.png` | A2 |
| W14 Setelan | `w14-setelan.png` | C |
| Keadaan sulit warga | `warga-keadaan-sulit.png` | C |
| P01 Beranda dashboard | `p01-beranda.png` | B5 |
| P02 Aduan masuk dan rincian | `p02-aduan-masuk.png`, `p02-panel-semua-pelapor.png`, `p02-teruskan-lontara.png` | A8, A9 |
| P03 Peta kasus | `p03-peta-kasus.png` | B4 |
| P04 Bukti penanganan | `p04-bukti-penanganan.png` | B6 |
| L01 Kirim bukti | `l01-kirim-bukti.png` | B6 |
| Ringkasan token dan komponen | `spesifikasi-developer.png`, `komponen-*.png` | Semua |

## Do's and Don'ts

Lakukan:

- Pakai variabel `--tl-*` dan kelas `.tl-*` untuk semua warna, jarak, sudut, bayangan, dan teks.
- Ikuti susunan di `docs/layar/`. Bila acuan dan aturan ini berbeda, tanyakan ke Ikrar.
- Beri setiap layar keadaan memuat, kosong, dan galat.
- Beri `aria-label` pada tombol ikon, `alt` pada foto, dan pastikan urutan fokus masuk akal. Garis fokus harus terlihat.
- Uji di lebar 360 px dan 402 px, dan dengan huruf diperbesar.
- Sertakan teks di samping setiap tanda warna (status, lulus atau tidak).

Jangan:

- Menulis warna heksa, ukuran huruf, atau jarak lepas di luar `web/src/gaya/`.
- Memakai oranye untuk tombol aksi, atau merah penuh untuk galat biasa.
- Menambah pustaka komponen atau kerangka CSS (Tailwind, Bootstrap, Material, dan sejenisnya).
- Menampilkan kata "dinas", "simulasi", atau titik tengah di antara kata.
- Menampilkan taksiran AI tanpa label "perkiraan AI".
- Menampilkan foto, cerita, nama, atau koordinat presisi di halaman publik.
- Mengubah `tabe-token.css` dengan tangan. Berkas itu dibangkitkan dari Figma; minta perubahan ke Ikrar.
- Mengklaim dukungan pembaca layar. Aplikasi belum diuji dengan pembaca layar.
