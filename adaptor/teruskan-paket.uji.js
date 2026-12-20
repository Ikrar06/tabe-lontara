// Uji pembungkus adaptor tanpa browser: node --test adaptor/teruskan-paket.uji.js
// isiAduanLontara diganti tiruan; form Lontara+ asli diuji tangan (adaptor/README.md).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { teruskanPaket, periksaPaketLontara, petakanPaketLontara, langkahDariGalatLontara } = require('./teruskan-paket.js');

const FORM = 'https://lontaraplus.go.id/complaint/form';

function paketContoh(ubah) {
  return Object.assign(
    {
      judul: '3 warga melapor: jalan berlubang di Jl. Sultan Alauddin',
      detail: 'Mendesak karena lubang berada di lajur kendaraan. Bukti penanganan: https://contoh.web.app/bukti/7Qm2xK',
      kategori: 'Jalan Bolong',
      detail_alamat: 'Jl. Sultan Alauddin, depan minimarket, Kel. Gunung Sari, Kec. Rappocini',
      cari_alamat: 'Jalan Sultan Alauddin Gunung Sari Makassar',
      pilih_saran: 'Jalan Sultan Alauddin',
      titik: { lintang: -5.1611, bujur: 119.4362 },
      foto: [{ url: 'https://firebasestorage.googleapis.com/contoh/tl-0157-1.jpg', nama: 'tl-0157-1.jpg' }],
    },
    ubah || {},
  );
}

function alatUji(ubah) {
  const catatan = { panggilan: [] };
  const alat = Object.assign(
    {
      isi: async (masukan, pilihan) => {
        catatan.panggilan.push({ masukan, pilihan });
        return 'selesai: draft';
      },
      alamatHalaman: () => FORM,
      adaKonfirmasi: () => true,
      tutupDialogGagalMuat: () => {},
      tungguKonfirmasiMs: 50,
      punyaFokus: () => true,
      tungguFokusMs: 250,
      beriTahu: () => {},
      cetak: () => {},
    },
    ubah || {},
  );
  return { alat, catatan };
}

test('memetakan nama isian kontrak ke masukan isiAduanLontara', () => {
  const p = paketContoh();
  assert.deepEqual(petakanPaketLontara(p), {
    cariAlamat: p.cari_alamat,
    pilihSaran: p.pilih_saran,
    titik: { lintang: -5.1611, bujur: 119.4362 },
    detailAlamat: p.detail_alamat,
    detailAduan: p.detail,
    judul: p.judul,
    kategori: p.kategori,
    foto: [{ url: p.foto[0].url, nama: p.foto[0].nama }],
  });
});

test('berhasil: akhir selalu draft dan hasil berbentuk {berhasil, langkah, pesan}', async () => {
  const { alat, catatan } = alatUji();
  const hasil = await teruskanPaket(paketContoh(), alat);
  assert.equal(hasil.berhasil, true);
  assert.equal(hasil.langkah, 'draft');
  assert.match(hasil.pesan, /Draft aduan tersimpan/);
  assert.deepEqual(Object.keys(hasil).sort(), ['berhasil', 'langkah', 'pesan']);
  assert.equal(catatan.panggilan.length, 1);
  assert.equal(catatan.panggilan[0].pilihan.akhir, 'draft');
  assert.doesNotMatch(hasil.pesan, /PERIKSA LOKASI/);
});

test('saran pertama yang dipakai dilaporkan ke petugas', async () => {
  const { alat } = alatUji({
    isi: async (_masukan, pilihan) => pilihan.padaSaranPertama('Jalan Lain, Mangasa, Tamalate'),
  });
  const hasil = await teruskanPaket(paketContoh(), alat);
  assert.equal(hasil.berhasil, true);
  assert.match(hasil.pesan, /PERIKSA LOKASI.*Jalan Lain, Mangasa, Tamalate/);
});

test('menerima form dengan rute hash', async () => {
  const { alat } = alatUji({ alamatHalaman: () => 'https://lontaraplus.go.id/#/complaint/form' });
  assert.equal((await teruskanPaket(paketContoh(), alat)).berhasil, true);
});

test('menolak dijalankan di luar form Lontara+', async () => {
  const { alat, catatan } = alatUji({ alamatHalaman: () => 'https://lontaraplus.go.id.contoh-palsu.test/complaint/form' });
  const hasil = await teruskanPaket(paketContoh(), alat);
  assert.equal(hasil.berhasil, false);
  assert.equal(hasil.langkah, 'periksa');
  assert.equal(catatan.panggilan.length, 0);
});

test('menolak bila adaptor belum dimuat', async () => {
  const { alat } = alatUji({ isi: null });
  const hasil = await teruskanPaket(paketContoh(), alat);
  assert.equal(hasil.berhasil, false);
  assert.match(hasil.pesan, /belum dimuat/);
});

test('detail lebih dari 1000 karakter ditolak, tidak dipotong', async () => {
  const { alat, catatan } = alatUji();
  const hasil = await teruskanPaket(paketContoh({ detail: 'a'.repeat(1001) }), alat);
  assert.equal(hasil.berhasil, false);
  assert.equal(hasil.langkah, 'periksa');
  assert.match(hasil.pesan, /1001 karakter/);
  assert.equal(catatan.panggilan.length, 0);
});

test('detail tepat 1000 karakter diterima', () => {
  assert.equal(periksaPaketLontara(paketContoh({ detail: 'a'.repeat(1000) })), null);
});

test('detail alamat lebih dari 200 karakter ditolak', () => {
  assert.match(periksaPaketLontara(paketContoh({ detail_alamat: 'b'.repeat(201) })), /201 karakter/);
});

test('isian wajib kosong ditolak', () => {
  for (const isian of ['judul', 'detail', 'kategori', 'detail_alamat', 'cari_alamat', 'pilih_saran']) {
    assert.notEqual(periksaPaketLontara(paketContoh({ [isian]: '  ' })), null, isian);
  }
  assert.notEqual(periksaPaketLontara(null), null);
  assert.notEqual(periksaPaketLontara([]), null);
});

test('foto tanpa https ditolak, daftar foto kosong diterima', () => {
  assert.match(periksaPaketLontara(paketContoh({ foto: [{ url: 'http://localhost:5174/a.jpg', nama: 'a.jpg' }] })), /https/);
  assert.notEqual(periksaPaketLontara(paketContoh({ foto: 'bukan daftar' })), null);
  assert.equal(periksaPaketLontara(paketContoh({ foto: [] })), null);
});

test('galat skrip menjadi berhasil:false dengan langkah yang tepat', async () => {
  const kasus = [
    ["Tabe': lapisan aksesibilitas tidak aktif", 'persiapan'],
    ['Tabe\': tombol "Tap disini untuk unggah foto" tidak ditemukan', 'foto'],
    ['Failed to fetch', 'foto'],
    ['Tabe\': kolom "Cari alamat" tidak ditemukan', 'lokasi'],
    ['Tabe\': tombol "Jalan Sultan Alauddin" tidak ditemukan', 'lokasi'],
    ['Tabe\': kolom "Ceritakan aduan" tidak ditemukan', 'detail'],
    ['Tabe\': kolom "Cari" tidak ditemukan', 'kategori'],
    ['Tabe\': tombol "Jalan Bolong" tidak ditemukan', 'kategori'],
    ['Tabe\': tombol "Simpan Draft" tidak ditemukan', 'draft'],
    ['sesuatu yang lain', 'tidak diketahui'],
  ];
  for (const [pesan, langkah] of kasus) {
    assert.equal(langkahDariGalatLontara(pesan, paketContoh()), langkah, pesan);
    const { alat } = alatUji({
      isi: async () => {
        throw new Error(pesan);
      },
    });
    const hasil = await teruskanPaket(paketContoh(), alat);
    assert.equal(hasil.berhasil, false);
    assert.equal(hasil.langkah, langkah);
  }
});

test('konfirmasi draf tidak terlihat berarti berhasil:false', async () => {
  const { alat } = alatUji({ adaKonfirmasi: () => false });
  const hasil = await teruskanPaket(paketContoh(), alat);
  assert.equal(hasil.berhasil, false);
  assert.equal(hasil.langkah, 'draft');
  assert.match(hasil.pesan, /tidak terlihat/);
});

test('konfirmasi yang hanya muncul sekejap saat form diisi tetap tertangkap', async () => {
  let tampil = false;
  const { alat } = alatUji({
    adaKonfirmasi: () => tampil,
    isi: async () => {
      tampil = true;
      await new Promise((r) => setTimeout(r, 300));
      tampil = false;
      await new Promise((r) => setTimeout(r, 150));
    },
  });
  assert.equal((await teruskanPaket(paketContoh(), alat)).berhasil, true);
});

test('konfirmasi yang tertahan dialog gagal muat tertangkap setelah dialog ditutup', async () => {
  let ditutup = false;
  const { alat } = alatUji({
    adaKonfirmasi: () => ditutup,
    tungguKonfirmasiMs: 500,
    tutupDialogGagalMuat: () => {
      ditutup = true;
    },
  });
  assert.equal((await teruskanPaket(paketContoh(), alat)).berhasil, true);
});

test('menolak tempel ganda saat adaptor masih berjalan', async () => {
  let lepas;
  const { alat } = alatUji({ isi: () => new Promise((r) => (lepas = r)) });
  const pertama = teruskanPaket(paketContoh(), alat);
  const kedua = await teruskanPaket(paketContoh(), alat);
  assert.equal(kedua.berhasil, false);
  assert.match(kedua.pesan, /dua kali/);
  lepas('selesai: draft');
  assert.equal((await pertama).berhasil, true);
});

test('menunggu halaman diklik sebelum form disentuh', async () => {
  let fokus = false;
  const pesan = [];
  const { alat, catatan } = alatUji({ punyaFokus: () => fokus, tungguFokusMs: 2000, beriTahu: (t) => pesan.push(t) });
  const jalan = teruskanPaket(paketContoh(), alat);
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(catatan.panggilan.length, 0);
  assert.match(pesan[0], /KLIK SEKALI/);
  fokus = true;
  assert.equal((await jalan).berhasil, true);
  assert.equal(catatan.panggilan.length, 1);
});

test('halaman tidak pernah diklik: gagal tanpa menyentuh form, dan bisa dicoba lagi', async () => {
  const { alat, catatan } = alatUji({ punyaFokus: () => false });
  const hasil = await teruskanPaket(paketContoh(), alat);
  assert.equal(hasil.berhasil, false);
  assert.equal(hasil.langkah, 'persiapan');
  assert.equal(catatan.panggilan.length, 0);
  assert.equal((await teruskanPaket(paketContoh(), alatUji().alat)).berhasil, true);
});

test('isi paket tidak dicetak ke konsol', async () => {
  const tercetak = [];
  const { alat } = alatUji({ cetak: (h) => tercetak.push(JSON.stringify(h)) });
  const p = paketContoh({ detail: 'cerita rahasia warga. Bukti penanganan: https://contoh.web.app/bukti/x' });
  await teruskanPaket(p, alat);
  assert.ok(tercetak.every((t) => t.indexOf('cerita rahasia warga') === -1));
});

test('lokasi tidak ketemu: isian lain terisi, draf tidak disimpan, petugas diminta memilih lokasi', async () => {
  const { alat } = alatUji({ isi: async () => 'tanpa lokasi', adaKonfirmasi: () => false });
  const hasil = await teruskanPaket(paketContoh(), alat);
  assert.equal(hasil.berhasil, false);
  assert.equal(hasil.langkah, 'lokasi');
  assert.match(hasil.pesan, /sudah terisi/);
  assert.match(hasil.pesan, /Simpan Draft/);
  assert.match(hasil.pesan, /Jalan Sultan Alauddin/);
});
