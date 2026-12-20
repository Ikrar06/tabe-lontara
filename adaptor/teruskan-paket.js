/*
 * Tabe': pembungkus adaptor Lontara+ untuk dashboard petugas (butir A9)
 *
 * Dipakai bersama isi-form-lontara.js di tab form Buat Aduan Lontara+
 * (https://lontaraplus.go.id/complaint/form) yang sudah login. Muat kedua
 * berkas lebih dulu (cara di adaptor/README.md), lalu tempel perintah dari
 * tombol "Salin perintah" di dashboard:
 *
 *   await teruskanPaket({ judul, detail, kategori, detail_alamat,
 *                         cari_alamat, pilih_saran, titik, foto });
 *
 * - Paket berbentuk PaketLontara (kontrak/tipe.ts), nama isian apa adanya.
 * - Hasil selalu { berhasil, langkah, pesan }. Galat tidak dilempar ke luar.
 * - Akhir selalu Simpan Draft. Tombol Kirim Aduan tidak pernah ditekan.
 * - Tidak memanggil API Lontara+, tidak menyimpan apa pun, tidak mencetak
 *   isi paket ke konsol.
 *
 * Berkas ini sengaja hanya berisi deklarasi fungsi (tanpa const atau let di
 * tingkat atas) supaya bisa dimuat ulang di tab yang sama tanpa galat
 * "Identifier has already been declared".
 */

/** Batas isian form Lontara+ yang juga dipotong oleh isi-form-lontara.js. */
function batasPaketLontara() {
  return { detail: 1000, detail_alamat: 200 };
}

/**
 * Memeriksa paket sebelum form disentuh. Mengembalikan null bila sah, atau
 * pesan untuk petugas bila tidak. Paket yang terlalu panjang ditolak, tidak
 * dipotong, supaya tautan bukti di akhir detail tidak hilang.
 */
function periksaPaketLontara(paket) {
  if (!paket || typeof paket !== 'object' || Array.isArray(paket)) {
    return 'Paket kosong atau bentuknya salah. Salin ulang perintah dari dashboard.';
  }
  const wajib = [
    ['judul', 'Judul'],
    ['detail', 'Detail aduan'],
    ['kategori', 'Kategori'],
    ['detail_alamat', 'Detail alamat'],
    ['cari_alamat', 'Teks pencarian alamat'],
    ['pilih_saran', 'Saran alamat'],
  ];
  for (const [isian, nama] of wajib) {
    if (typeof paket[isian] !== 'string' || paket[isian].trim() === '') {
      return nama + ' kosong. Salin ulang perintah dari dashboard.';
    }
  }
  const batas = batasPaketLontara();
  if (paket.detail.length > batas.detail) {
    return (
      'Detail aduan ' + paket.detail.length + ' karakter, paling banyak ' + batas.detail +
      '. Adaptor tidak memotongnya supaya tautan bukti di akhir tidak hilang. Pakai Salin paket dan laporkan ke tim.'
    );
  }
  if (paket.detail_alamat.length > batas.detail_alamat) {
    return (
      'Detail alamat ' + paket.detail_alamat.length + ' karakter, paling banyak ' + batas.detail_alamat +
      '. Pakai Salin paket dan laporkan ke tim.'
    );
  }
  if (!Array.isArray(paket.foto)) {
    return 'Daftar foto di paket rusak. Salin ulang perintah dari dashboard.';
  }
  for (let i = 0; i < paket.foto.length; i++) {
    const f = paket.foto[i];
    if (!f || typeof f.url !== 'string' || typeof f.nama !== 'string') {
      return 'Foto ke-' + (i + 1) + ' di paket rusak. Salin ulang perintah dari dashboard.';
    }
    if (!/^https:\/\//.test(f.url)) {
      return (
        'Foto ke-' + (i + 1) + ' tidak beralamat https, jadi tidak bisa diunduh dari tab Lontara+. ' +
        'Unggah foto sendiri di form, atau pakai Salin paket.'
      );
    }
  }
  return null;
}

/** Memetakan PaketLontara ke masukan isiAduanLontara(). */
function petakanPaketLontara(paket) {
  return {
    cariAlamat: paket.cari_alamat,
    pilihSaran: paket.pilih_saran,
    titik: paket.titik && typeof paket.titik === 'object' ? { lintang: paket.titik.lintang, bujur: paket.titik.bujur } : null,
    detailAlamat: paket.detail_alamat,
    detailAduan: paket.detail,
    judul: paket.judul,
    kategori: paket.kategori,
    foto: paket.foto.map((f) => ({ url: f.url, nama: f.nama })),
  };
}

/**
 * Menebak langkah yang gagal dari pesan galat isi-form-lontara.js, yang
 * menyebut label kolom atau tombol yang tidak ditemukan.
 */
function langkahDariGalatLontara(pesan, paket) {
  const sebut = (label) => pesan.indexOf('"' + label + '"') !== -1;
  if (pesan.indexOf('lapisan aksesibilitas') !== -1) return 'persiapan';
  if (sebut('Tap disini untuk unggah foto') || pesan.indexOf('unggah foto') !== -1) return 'foto';
  if (/failed to fetch|networkerror|load failed/i.test(pesan)) return 'foto';
  if (
    sebut('Cari alamat') ||
    sebut(paket.pilih_saran) ||
    sebut('Titik Koordinat Sudah Sesuai') ||
    sebut('Masukkan detail lokasi')
  ) {
    return 'lokasi';
  }
  if (sebut('Ceritakan aduan') || sebut('Masukkan judul aduan')) return 'detail';
  if (sebut('Pilih kategori aduan') || sebut('Cari') || sebut(paket.kategori) || sebut('Terapkan')) {
    return 'kategori';
  }
  if (sebut('Simpan Draft')) return 'draft';
  return 'tidak diketahui';
}

/** Kalimat untuk petugas per langkah yang gagal. */
function pesanGagalLontara(langkah, paket) {
  const salin = ' Bila tetap gagal, pakai Salin paket.';
  switch (langkah) {
    case 'persiapan':
      return 'Form Lontara+ belum siap. Pastikan tab ini membuka form Buat Aduan yang masih kosong dan sudah login, muat ulang halaman, muat adaptor, lalu tempel perintah lagi.';
    case 'foto':
      return 'Foto gagal diunggah. Biasanya karena alamat foto tidak mengizinkan diunduh dari Lontara+. Muat ulang form dan coba lagi, atau unggah foto sendiri.' + salin;
    case 'lokasi':
      return 'Lokasi gagal diisi. Saran alamat "' + paket.pilih_saran + '" mungkin tidak muncul. Pilih lokasi sendiri di form, lalu lanjutkan dengan Salin paket.';
    case 'detail':
      return 'Detail atau judul aduan gagal diisi. Muat ulang form dan coba lagi.' + salin;
    case 'kategori':
      return 'Kategori "' + paket.kategori + '" gagal dipilih. Pilih kategori sendiri di form, lalu tekan Simpan Draft.';
    case 'draft':
      return 'Tombol Simpan Draft tidak ditemukan. Periksa form, lalu tekan Simpan Draft sendiri.';
    default:
      return 'Pengisian form berhenti di tengah. Muat ulang form dan coba lagi.' + salin;
  }
}

/** Mencari tulisan "Draft aduan tersimpan." di lapisan aksesibilitas Flutter. */
function adaKonfirmasiDraftLontara() {
  const pola = /draft aduan tersimpan/i;
  return [...document.querySelectorAll('flt-semantics, [aria-live]')].some((n) =>
    pola.test(n.getAttribute('aria-label') || n.textContent || ''),
  );
}

/**
 * Bila form dibuka lewat menu Aduan Masyarakat, Lontara+ memuat ulang daftar
 * aduannya setelah draf disimpan. Permintaan itu bisa gagal di server mereka,
 * dan dialognya menahan tulisan konfirmasi. Hanya dialog itu yang ditutup;
 * berhasil tetap ditentukan oleh tulisan konfirmasi.
 */
function tutupDialogGagalMuatLontara() {
  const simpul = [...document.querySelectorAll('flt-semantics')];
  const teks = (n) => (n.getAttribute('aria-label') || n.textContent || '').trim();
  if (!simpul.some((n) => /tidak dapat mengambil data/i.test(teks(n)))) return;
  const tombol = simpul.find((n) => n.getAttribute('role') === 'button' && teks(n) === 'Mengerti');
  if (tombol) tombol.click();
}

/**
 * Menunggu halaman Lontara+ punya fokus. Saat perintah ditempel, fokus ada di
 * konsol DevTools; browser lalu tidak mengirim event fokus ke kolom, Flutter
 * tidak membuka kolomnya, dan teks yang diisikan tidak pernah diterima
 * (terbukti di form asli 18 Des 2026). Mengembalikan false bila waktu habis.
 */
async function tungguFokusLontara(punyaFokus, beriTahu, batasMs) {
  if (punyaFokus()) return true;
  beriTahu("Tabe': KLIK SEKALI di bagian kosong halaman Lontara+ untuk memulai. Setelah itu jangan klik apa pun sampai selesai.");
  const mulai = Date.now();
  while (Date.now() - mulai < batasMs) {
    await new Promise((r) => setTimeout(r, 100));
    if (punyaFokus()) return true;
  }
  return false;
}

/**
 * Meneruskan satu paket ke form Lontara+ sampai draf tersimpan.
 * `alat` hanya untuk uji; dashboard memanggil teruskanPaket(paket) saja.
 */
async function teruskanPaket(paket, alat) {
  const a = Object.assign(
    {
      isi: typeof isiAduanLontara === 'function' ? isiAduanLontara : null,
      alamatHalaman: () => (typeof location !== 'undefined' ? location.href : ''),
      adaKonfirmasi: adaKonfirmasiDraftLontara,
      tutupDialogGagalMuat: tutupDialogGagalMuatLontara,
      tungguKonfirmasiMs: 6000,
      punyaFokus: () => document.hasFocus(),
      tungguFokusMs: 30000,
      beriTahu: (teks) => console.log(teks),
      cetak: (hasil) => console.log("Tabe': " + (hasil.berhasil ? 'BERHASIL' : 'GAGAL') + ' di langkah ' + hasil.langkah + '. ' + hasil.pesan),
    },
    alat || {},
  );
  const selesai = (berhasil, langkah, pesan) => {
    const hasil = { berhasil, langkah, pesan };
    a.cetak(hasil);
    return hasil;
  };

  if (teruskanPaket.sedangBerjalan) {
    return selesai(false, 'periksa', 'Adaptor masih mengisi form. Tunggu sampai selesai; jangan tempel perintah dua kali.');
  }
  if (!/^https:\/\/(www\.)?lontaraplus\.go\.id\/(#\/)?complaint\/form/.test(a.alamatHalaman())) {
    return selesai(false, 'periksa', 'Tab ini bukan form Buat Aduan Lontara+. Buka https://lontaraplus.go.id/complaint/form, muat adaptor, lalu tempel perintah di sana.');
  }
  if (!a.isi) {
    return selesai(false, 'periksa', 'Adaptor belum dimuat di tab ini. Jalankan snippet adaptor lebih dulu (lihat adaptor/README.md), lalu tempel perintah lagi.');
  }
  const salah = periksaPaketLontara(paket);
  if (salah) return selesai(false, 'periksa', salah);

  teruskanPaket.sedangBerjalan = true;
  // Tulisan konfirmasi hanya muncul sekejap, jadi dipantau sejak form mulai diisi.
  let konfirmasi = false;
  let pantau = null;
  let saranPertama = '';
  let keluaran = '';
  try {
    if (!(await tungguFokusLontara(a.punyaFokus, a.beriTahu, a.tungguFokusMs))) {
      return selesai(false, 'persiapan', 'Halaman Lontara+ belum diklik, jadi form belum disentuh. Tempel perintah lagi, lalu klik sekali di bagian kosong halaman.');
    }
    pantau = setInterval(() => {
      if (!konfirmasi) konfirmasi = a.adaKonfirmasi();
    }, 50);
    keluaran = await a.isi(petakanPaketLontara(paket), {
      akhir: 'draft',
      padaSaranPertama: (teks) => {
        saranPertama = teks;
      },
    });
  } catch (galat) {
    const mentah = String((galat && galat.message) || galat);
    const langkah = langkahDariGalatLontara(mentah, paket);
    const fokus = a.punyaFokus() ? '' : ' Halaman Lontara+ kehilangan fokus saat form diisi; jangan klik konsol atau jendela lain sebelum selesai.';
    return selesai(false, langkah, pesanGagalLontara(langkah, paket) + fokus + ' (' + mentah + ')');
  } finally {
    clearInterval(pantau);
    teruskanPaket.sedangBerjalan = false;
  }

  if (keluaran === 'tanpa lokasi') {
    return selesai(
      false,
      'lokasi',
      'Judul, cerita, kategori, dan detail alamat sudah terisi, tetapi saran alamat "' + paket.pilih_saran +
        '" tidak muncul (pencarian alamat Lontara+ sedang lambat). Di tab Lontara+, cari dan pilih lokasinya, tekan "Titik Koordinat Sudah Sesuai", lalu tekan Simpan Draft. Setelah itu kembali ke dashboard, tekan Salin paket, lalu "Sudah saya teruskan".',
    );
  }

  const mulai = Date.now();
  while (Date.now() - mulai < a.tungguKonfirmasiMs) {
    if (konfirmasi || a.adaKonfirmasi()) {
      const periksaPin = saranPertama
        ? ' PERIKSA LOKASI: saran "' + paket.pilih_saran + '" tidak ada, jadi dipakai saran pertama, "' + saranPertama + '". Buka draf itu dan cocokkan pinnya.'
        : '';
      return selesai(true, 'draft', 'Draft aduan tersimpan di Lontara+.' + periksaPin + ' Kembali ke dashboard dan tekan "Sudah saya teruskan".');
    }
    a.tutupDialogGagalMuat();
    await new Promise((r) => setTimeout(r, 50));
  }
  return selesai(
    false,
    'draft',
    'Simpan Draft sudah ditekan, tetapi tulisan "Draft aduan tersimpan." tidak terlihat. Periksa daftar draf di Lontara+ sebelum menekan "Sudah saya teruskan".',
  );
}

// Untuk uji di Node (node --test). Di konsol browser `module` tidak ada.
if (typeof module === 'object' && module && module.exports) {
  module.exports = {
    teruskanPaket,
    periksaPaketLontara,
    petakanPaketLontara,
    langkahDariGalatLontara,
  };
}
