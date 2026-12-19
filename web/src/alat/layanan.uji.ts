import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cocokkan, labelSumber, periksaDaftar, rapikanTeks, tanggalCek } from './layanan.ts';

// Data uji buatan, bukan keterangan layanan sungguhan.
const BERKAS = {
  layanan: [
    { id: 'a', nama: 'Layanan Alfa', uraian: 'Uraian alfa.', kata_kunci: ['kunci alfa', 'alfa'], tautan_sumber: 'https://www.contoh.go.id/alfa', tanggal_cek: '2026-12-08' },
    { id: 'b', nama: 'Layanan Beta', uraian: 'Uraian beta.', kata_kunci: ['beta'], tautan_sumber: 'https://contoh.go.id/beta', tanggal_cek: '2026-12-18' },
    { id: 'c', nama: 'Tanpa https', uraian: 'x', kata_kunci: ['gamma'], tautan_sumber: 'http://contoh.go.id', tanggal_cek: '2026-12-18' },
    { id: 'contoh-1', nama: '<nama layanan>', uraian: '<uraian>', kata_kunci: ['<kata>'], tautan_sumber: '<alamat>', tanggal_cek: '2026-12-18' },
    { id: 'd', nama: 'Tanggal salah', uraian: 'x', kata_kunci: ['delta'], tautan_sumber: 'https://contoh.go.id', tanggal_cek: '8 Des' },
    'bukan objek',
  ],
};

test('periksaDaftar membuang entri contoh, tanpa https, dan tanggal salah', () => {
  const daftar = periksaDaftar(BERKAS);
  assert.deepEqual(daftar.map((l) => l.id), ['a', 'b']);
  assert.deepEqual(periksaDaftar(null), []);
  assert.deepEqual(periksaDaftar({ layanan: 'x' }), []);
});

test('periksaDaftar pada berkas contoh repo menghasilkan daftar kosong', () => {
  const contoh = { layanan: [{ id: 'contoh-1', nama: '<nama layanan>', uraian: '<dua sampai tiga kalimat>', kata_kunci: ['<kata>'], tautan_sumber: '<alamat halaman resmi>', tanggal_cek: '2026-12-18' }] };
  assert.deepEqual(periksaDaftar(contoh), []);
});

test('rapikanTeks menyamakan huruf dan tanda baca', () => {
  assert.equal(rapikanTeks('Mau bayar PBB, lewat mana?'), ' mau bayar pbb lewat mana ');
});

test('cocokkan memilih kata kunci utuh terbanyak', () => {
  const daftar = periksaDaftar(BERKAS);
  assert.equal(cocokkan('Bagaimana kunci alfa?', daftar)?.id, 'a');
  assert.equal(cocokkan('soal BETA dong', daftar)?.id, 'b');
  assert.equal(cocokkan('alfabet', daftar), null, 'potongan kata tidak dihitung');
  assert.equal(cocokkan('perpanjang SIM di mana', daftar), null);
  assert.equal(cocokkan('   ', daftar), null);
});

test('tanggal dan label sumber', () => {
  assert.equal(tanggalCek('2026-12-08'), '8 Des 2026');
  assert.equal(tanggalCek('salah'), 'salah');
  const [alfa] = periksaDaftar(BERKAS);
  assert.ok(alfa);
  assert.equal(labelSumber(alfa), 'Sumber: laman contoh.go.id, dicek 8 Des 2026');
});
