// Uji fungsi murni ekstensi tanpa browser: node --test adaptor/ekstensi/pesan.uji.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { asalSah, periksaPesan, alamatFotoSah, diFormLontara, tabLontara, ALAMAT_FORM, BATAS_FOTO } from './pesan.js';

const paket = (ubah = {}) => ({ judul: 'Lampu jalan mati', kategori: 'Lampu Jalan', foto: [], ...ubah });

test('asal dasbor yang terdaftar saja yang diterima', () => {
  assert.equal(asalSah('https://tabe-lontara.web.app'), true);
  assert.equal(asalSah('http://localhost:5174'), true);
  assert.equal(asalSah('http://127.0.0.1:5174'), true);
  for (const asal of ['https://tabe-lontara.web.app.jahat.com', 'https://jahat.com', 'http://localhost:5173', '', undefined, null]) {
    assert.equal(asalSah(asal), false, String(asal));
  }
});

test('ping dan teruskan dikenali, bentuk lain ditolak', () => {
  assert.deepEqual(periksaPesan({ jenis: 'ping' }), { jenis: 'ping' });
  const p = paket();
  assert.deepEqual(periksaPesan({ jenis: 'teruskan', paket: p }), { jenis: 'teruskan', paket: p });
  for (const salah of [null, 'ping', {}, { jenis: 'hapus' }, { jenis: 'teruskan' }, { jenis: 'teruskan', paket: [] }, { jenis: 'teruskan', paket: { foto: 'x' } }]) {
    assert.equal(periksaPesan(salah), null, JSON.stringify(salah));
  }
});

test('foto hanya dari Storage lewat https dan paling banyak tiga', () => {
  assert.equal(alamatFotoSah('https://storage.googleapis.com/tabe-lontara.firebasestorage.app/aduan/a/b.jpg?X-Goog-Signature=1'), true);
  assert.equal(alamatFotoSah('https://firebasestorage.googleapis.com/v0/b/x/o/y.jpg'), true);
  for (const salah of ['http://storage.googleapis.com/a.jpg', 'https://jahat.com/a.jpg', 'https://storage.googleapis.com.jahat.com/a.jpg', 'javascript:alert(1)', 'bukan alamat']) {
    assert.equal(alamatFotoSah(salah), false, salah);
  }
  const foto = (url) => ({ url, nama: 'a.jpg' });
  const sah = 'https://storage.googleapis.com/b/a.jpg';
  assert.equal(periksaPesan({ jenis: 'teruskan', paket: paket({ foto: [foto('https://jahat.com/a.jpg')] }) }), null);
  assert.equal(periksaPesan({ jenis: 'teruskan', paket: paket({ foto: Array(BATAS_FOTO + 1).fill(foto(sah)) }) }), null);
  assert.ok(periksaPesan({ jenis: 'teruskan', paket: paket({ foto: Array(BATAS_FOTO).fill(foto(sah)) }) }));
});

test('alamat form dan tab Lontara+', () => {
  assert.equal(ALAMAT_FORM, 'https://lontaraplus.go.id/complaint/form');
  assert.equal(diFormLontara('https://lontaraplus.go.id/complaint/form'), true);
  assert.equal(diFormLontara('https://lontaraplus.go.id/#/complaint/form'), true);
  assert.equal(diFormLontara('https://lontaraplus.go.id/complaint'), false);
  assert.equal(tabLontara('https://www.lontaraplus.go.id/home'), true);
  assert.equal(tabLontara('https://lontaraplus.go.id.jahat.com/'), false);
});

test('salinan adaptor di ekstensi sama persis dengan aslinya', () => {
  for (const nama of ['isi-form-lontara.js', 'teruskan-paket.js']) {
    const asli = readFileSync(new URL(`../${nama}`, import.meta.url), 'utf8');
    const salinan = readFileSync(new URL(`./${nama}`, import.meta.url), 'utf8');
    assert.equal(salinan, asli, `${nama} berbeda; jalankan skrip/salin-adaptor-ekstensi.sh`);
  }
});

test('manifest hanya membuka asal dasbor yang sama dengan pesan.js', () => {
  const manifest = JSON.parse(readFileSync(new URL('./manifest.json', import.meta.url), 'utf8'));
  const pola = manifest.externally_connectable.matches.map((m) => m.replace(/\/\*$/, ''));
  for (const asal of pola) assert.equal(asalSah(asal), true, asal);
  assert.deepEqual(manifest.permissions.sort(), ['scripting', 'tabs']);
  assert.equal(manifest.manifest_version, 3);
});
